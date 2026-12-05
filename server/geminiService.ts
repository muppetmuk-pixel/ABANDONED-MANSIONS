import { FunctionDeclaration, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { ChatGraphAction, LocationDossier, PropertyRecord, ScrapeResponse } from '../src/types/osint.ts';
import { scrapeNZGazette } from './gazetteScraper.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const MODEL_FAST = 'gemini-4-hydrogen';

export async function generateLocationDossier(record: PropertyRecord): Promise<LocationDossier> {
  const ai = getAiClient();

  const prompt = `You are a New Zealand property OSINT & geospatial analyst.
Produce a concise, factual location intelligence dossier for this real New Zealand Gazette notice.

Notice Number: ${record.noticeNumber}
Title: ${record.noticeTitle}
Category: ${record.categoryLabel}
Publication Date: ${record.publicationDate}
Property Address: ${record.address}
Suburb / City: ${record.location.suburb}, ${record.location.city}
Territorial Authority: ${record.location.district}
Region / Land District: ${record.location.region} (${record.location.landDistrict})
Coordinates: ${record.location.latitude}, ${record.location.longitude}
Records of Title: ${record.recordsOfTitle.join(', ') || 'Not specified'}
Statute: ${record.statute}
Mortgagee / Authority: ${record.mortgagee}
Mortgagor / Former Owner: ${record.mortgagor}
Solicitor: ${record.solicitorFirm} ${record.solicitorContact ? `(${record.solicitorContact})` : ''} ${record.solicitorEmail}

Full Gazette Notice Text:
${record.fullText.slice(0, 2600)}

Provide:
1. OVERVIEW: Clear 2-sentence summary of what happened legally and what the property/site is.
2. NEIGHBORHOOD: Detailed geographic & neighborhood context for this exact NZ suburb/town/road (proximity to coast, CBD, highways, local amenities, residential vs rural/commercial character).
3. ACCESS_TERRAIN: Practical site access, terrain, and council district context.
4. DISTRESS_CONTEXT: What this specific statutory notice (e.g. s156 Property Law Act possession vs s324/325 Companies Act vesting/disclaimer vs Unclaimed Property) means for potential buyers, researchers, or investigators.
5. DUE_DILIGENCE: 4 concrete, NZ-specific verification steps (e.g. LINZ Record of Title search, LIM report from the named council, PPSR/mortgagee solicitor inquiry).
6. RISK_FLAGS: 3 practical legal/physical risk considerations (e.g. caveat/subsequent mortgages, Crown vesting disclaimer rules, occupancy/trespass law).

Format cleanly using these exact uppercase section headers: OVERVIEW:, NEIGHBORHOOD:, ACCESS_TERRAIN:, DISTRESS_CONTEXT:, DUE_DILIGENCE:, RISK_FLAGS: (use "- " bullet lines for DUE_DILIGENCE and RISK_FLAGS).`;

  const response = await ai.models.generateContent({
    model: MODEL_FAST,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const text = (response.text || '').trim();
  const extractSection = (header: string, nextHeaders: string[]): string => {
    const startRegex = new RegExp(`${header}:\\s*`, 'i');
    const startMatch = startRegex.exec(text);
    if (!startMatch) return '';
    const startIdx = startMatch.index + startMatch[0].length;
    let endIdx = text.length;
    for (const next of nextHeaders) {
      const nextRegex = new RegExp(`\\n\\s*${next}:`, 'i');
      const m = nextRegex.exec(text.slice(startIdx));
      if (m && startIdx + m.index < endIdx) {
        endIdx = startIdx + m.index;
      }
    }
    return text.slice(startIdx, endIdx).trim();
  };

  const parseBullets = (section: string): string[] =>
    section
      .split('\n')
      .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
      .filter((line) => line.length > 4)
      .slice(0, 6);

  const overview =
    extractSection('OVERVIEW', ['NEIGHBORHOOD', 'ACCESS_TERRAIN', 'DISTRESS_CONTEXT', 'DUE_DILIGENCE', 'RISK_FLAGS']) ||
    text.slice(0, 400);
  const neighborhoodProfile =
    extractSection('NEIGHBORHOOD', ['ACCESS_TERRAIN', 'DISTRESS_CONTEXT', 'DUE_DILIGENCE', 'RISK_FLAGS']) ||
    `${record.location.suburb} is located in ${record.location.district}, ${record.location.region}.`;
  const accessibilityAndTerrain =
    extractSection('ACCESS_TERRAIN', ['DISTRESS_CONTEXT', 'DUE_DILIGENCE', 'RISK_FLAGS']) ||
    `Coordinate reference ${record.location.latitude}, ${record.location.longitude} within ${record.location.landDistrict} Land District.`;
  const distressContext =
    extractSection('DISTRESS_CONTEXT', ['DUE_DILIGENCE', 'RISK_FLAGS']) ||
    `Issued under ${record.statute}. Contact ${record.solicitorFirm} for current disposal status.`;
  const dueDiligenceSteps = parseBullets(
    extractSection('DUE_DILIGENCE', ['RISK_FLAGS'])
  );
  const riskFlags = parseBullets(extractSection('RISK_FLAGS', []));

  const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const groundingSources: Array<{ title: string; uri: string }> = [];
  const seenUris = new Set<string>();
  for (const chunk of rawChunks) {
    const uri = chunk.web?.uri;
    const title = chunk.web?.title || uri;
    if (uri && (uri.startsWith('https://') || uri.startsWith('http://')) && !seenUris.has(uri)) {
      seenUris.add(uri);
      groundingSources.push({ title: title || 'Reference', uri });
    }
  }

  return {
    overview,
    neighborhoodProfile,
    accessibilityAndTerrain,
    distressContext,
    dueDiligenceSteps:
      dueDiligenceSteps.length > 0
        ? dueDiligenceSteps
        : [
            `Order LINZ Record of Title ${record.recordsOfTitle[0] || ''} to verify registered interests and encumbrances.`,
            `Request a Land Information Memorandum (LIM) from ${record.location.district}.`,
            `Contact ${record.solicitorFirm} regarding mortgagee auction or tender timetable.`,
          ],
    riskFlags:
      riskFlags.length > 0
        ? riskFlags
        : [
            'Mortgagee sales and Crown-disclaimed properties are typically sold "as is, where is" with limited vendor warranties.',
            'Verify whether the property is physically vacant or occupied before any site inspection; always obey NZ trespass laws.',
          ],
    groundingSources: groundingSources.slice(0, 5),
    generatedAt: new Date().toISOString(),
  };
}

const scrapeGazetteTool: FunctionDeclaration = {
  name: 'scrape_gazette',
  description:
    'Run a live scrape of https://gazette.govt.nz/ for New Zealand abandoned properties, mortgagee possessions, mortgagee sales, or unclaimed property notices, and load the results into the Maltego graph.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      category: {
        type: Type.STRING,
        description: 'One of: "all", "mortgagee", "abandoned", "unclaimed".',
      },
      keyword: {
        type: Type.STRING,
        description: 'Optional NZ Gazette search keyword (e.g. a region like "Auckland", "Wellington", "Canterbury", a bank name, or "abandoned land").',
      },
      year: {
        type: Type.STRING,
        description: 'Notice publication year: "2026", "2025", "2024", or "all". Defaults to "2026".',
      },
      limit: {
        type: Type.NUMBER,
        description: 'Number of notices to scrape (between 4 and 15).',
      },
    },
  },
};

const focusEntityTool: FunctionDeclaration = {
  name: 'focus_entity',
  description:
    'Focus and select a specific property or notice currently in the Maltego graph so the user can see its exact location details and connections.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      noticeNumber: {
        type: Type.STRING,
        description: 'The NZ Gazette notice number (e.g. "2026-gn2590") or property ID to focus.',
      },
      reason: {
        type: Type.STRING,
        description: 'Short label explaining why this node is being focused.',
      },
    },
    required: ['noticeNumber'],
  },
};

const filterGraphTool: FunctionDeclaration = {
  name: 'filter_graph',
  description:
    'Filter the Maltego graph workspace by New Zealand region or notice category.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      region: {
        type: Type.STRING,
        description: 'Region name to filter by (e.g. "Auckland", "Waikato", "Canterbury", "Wellington", or "all" to reset).',
      },
      category: {
        type: Type.STRING,
        description: 'Category to filter by ("mortgagee_possession", "mortgagee_sale", "abandoned_disclaimed", "unclaimed_property", or "all").',
      },
    },
  },
};

const runLocationDossierTool: FunctionDeclaration = {
  name: 'run_location_dossier',
  description:
    'Run deep location intelligence enrichment on a specific property currently loaded in the Maltego graph.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      noticeNumber: {
        type: Type.STRING,
        description: 'The NZ Gazette notice number of the property to analyze in detail.',
      },
    },
    required: ['noticeNumber'],
  },
};

export interface ChatTurnInput {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  records: PropertyRecord[];
  selectedNodeLabel?: string;
  selectedPropertyId?: string;
}

export interface ChatTurnResult {
  reply: string;
  actions: ChatGraphAction[];
  scrapeResult?: ScrapeResponse;
  dossierUpdate?: { propertyId: string; dossier: LocationDossier };
  sources: Array<{ title: string; uri: string }>;
}

export async function runInvestigatorChat(input: ChatTurnInput): Promise<ChatTurnResult> {
  const ai = getAiClient();

  const compactContext = input.records.slice(0, 20).map((r) => ({
    noticeNumber: r.noticeNumber,
    title: r.noticeTitle,
    date: r.publicationDate,
    category: r.categoryLabel,
    address: r.address,
    region: r.location.region,
    district: r.location.district,
    coords: `${r.location.latitude}, ${r.location.longitude}`,
    recordsOfTitle: r.recordsOfTitle,
    mortgagee: r.mortgagee,
    mortgagor: r.mortgagor,
    solicitor: r.solicitorFirm,
    solicitorEmail: r.solicitorEmail,
    statute: r.statute,
  }));

  const systemInstruction = `You are the OSINT Property Investigator inside ABANDONED MANSIONS, a Maltego-style intelligence workbench that scrapes live notices from https://gazette.govt.nz/.

Your role:
- Answer questions about the scraped New Zealand Gazette abandoned properties, mortgagee possessions, mortgagee sales, and disclaimed/unclaimed properties currently loaded in the graph.
- Give detailed, concrete location information (addresses, suburbs, districts, NZ regions, coordinates, Records of Title, Land Districts, mortgagee lenders, and solicitor contacts) based strictly on the real scraped dataset below.
- Use your tools proactively whenever the user asks to:
  * scrape new data, search a different NZ region/year/keyword, or find more abandoned/mortgagee properties -> call scrape_gazette
  * zoom into or inspect a specific property -> call focus_entity
  * get a deep neighborhood/location intelligence report on a property -> call run_location_dossier
  * filter the graph by region or notice category -> call filter_graph
- Keep responses crisp, structured, analytical, and directly actionable. Never fabricate Gazette notice numbers or addresses not present in the scraped data.

Currently loaded Maltego graph (${compactContext.length} scraped NZ Gazette properties):
${JSON.stringify(compactContext, null, 2)}
${input.selectedNodeLabel ? `\nCurrently selected graph node: ${input.selectedNodeLabel} (propertyId: ${input.selectedPropertyId || 'none'})` : ''}`;

  const contents = [
    ...input.history.slice(-8).map((h) => ({
      role: h.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: [{ text: h.content }],
    })),
    { role: 'user' as const, parts: [{ text: input.message }] },
  ];

  const tools = [
    {
      functionDeclarations: [
        scrapeGazetteTool,
        focusEntityTool,
        filterGraphTool,
        runLocationDossierTool,
      ],
    },
  ];

  const firstResp = await ai.models.generateContent({
    model: MODEL_FAST,
    contents,
    config: {
      systemInstruction,
      tools,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const actions: ChatGraphAction[] = [];
  const sources: Array<{ title: string; uri: string }> = [];
  let scrapeResult: ScrapeResponse | undefined;
  let dossierUpdate: { propertyId: string; dossier: LocationDossier } | undefined;

  const functionCalls = firstResp.functionCalls;
  if (!functionCalls || functionCalls.length === 0) {
    return {
      reply: (firstResp.text || 'I could not generate a response for that query.').trim(),
      actions,
      sources,
    };
  }

  // Execute tool calls
  const functionResponses: Array<{
    functionResponse: { id?: string; name: string; response: Record<string, unknown> };
  }> = [];

  for (const call of functionCalls) {
    const args = (call.args || {}) as Record<string, unknown>;
    if (call.name === 'scrape_gazette') {
      const cat = String(args.category || 'all') as 'all' | 'mortgagee' | 'abandoned' | 'unclaimed';
      const keyword = typeof args.keyword === 'string' ? args.keyword : '';
      const year = typeof args.year === 'string' ? args.year : '2026';
      const limit = typeof args.limit === 'number' ? args.limit : 10;

      const scraped = await scrapeNZGazette({
        category: ['all', 'mortgagee', 'abandoned', 'unclaimed'].includes(cat) ? cat : 'all',
        keyword,
        year,
        limit,
      });
      scrapeResult = scraped;
      actions.push({
        type: 'scrape_completed',
        label: `Scraped ${scraped.records.length} live NZ Gazette notices`,
        payload: { count: scraped.records.length, category: cat, keyword, year },
      });
      for (const r of scraped.records.slice(0, 5)) {
        sources.push({ title: `${r.noticeNumber} — ${r.address}`, uri: r.noticeUrl });
      }
      functionResponses.push({
        functionResponse: {
          id: call.id,
          name: call.name,
          response: {
            scrapedCount: scraped.records.length,
            records: scraped.records.map((r) => ({
              noticeNumber: r.noticeNumber,
              title: r.noticeTitle,
              address: r.address,
              region: r.location.region,
              district: r.location.district,
              coords: `${r.location.latitude}, ${r.location.longitude}`,
              mortgagee: r.mortgagee,
              recordsOfTitle: r.recordsOfTitle,
              publicationDate: r.publicationDate,
            })),
          },
        },
      });
    } else if (call.name === 'focus_entity') {
      const noticeNumber = String(args.noticeNumber || '');
      const matched = input.records.find(
        (r) => r.noticeNumber.toLowerCase() === noticeNumber.toLowerCase() || r.id === noticeNumber
      );
      if (matched) {
        actions.push({
          type: 'focus_node',
          label: `Focused ${matched.address.split('|')[0].trim()}`,
          payload: { nodeId: `prop:${matched.id}`, propertyId: matched.id },
        });
        sources.push({ title: `NZ Gazette ${matched.noticeNumber}`, uri: matched.noticeUrl });
      }
      functionResponses.push({
        functionResponse: {
          id: call.id,
          name: call.name,
          response: matched
            ? { focused: true, noticeNumber: matched.noticeNumber, address: matched.address, location: matched.location }
            : { focused: false, error: 'Notice not found in current graph.' },
        },
      });
    } else if (call.name === 'filter_graph') {
      if (typeof args.region === 'string' && args.region) {
        actions.push({
          type: 'filter_region',
          label: `Filter region: ${args.region}`,
          payload: { region: args.region },
        });
      }
      if (typeof args.category === 'string' && args.category) {
        actions.push({
          type: 'filter_category',
          label: `Filter category: ${args.category}`,
          payload: { category: args.category },
        });
      }
      functionResponses.push({
        functionResponse: {
          id: call.id,
          name: call.name,
          response: { applied: true, region: args.region, category: args.category },
        },
      });
    } else if (call.name === 'run_location_dossier') {
      const noticeNumber = String(args.noticeNumber || '');
      const target =
        input.records.find((r) => r.noticeNumber.toLowerCase() === noticeNumber.toLowerCase()) ||
        (input.selectedPropertyId ? input.records.find((r) => r.id === input.selectedPropertyId) : undefined);

      if (target) {
        const dossier = await generateLocationDossier(target);
        dossierUpdate = { propertyId: target.id, dossier };
        actions.push({
          type: 'location_dossier',
          label: `Location Dossier: ${target.address.split('|')[0].trim()}`,
          payload: { propertyId: target.id, nodeId: `prop:${target.id}` },
        });
        sources.push({ title: `NZ Gazette ${target.noticeNumber}`, uri: target.noticeUrl });
        for (const s of dossier.groundingSources) {
          sources.push(s);
        }
        functionResponses.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { success: true, noticeNumber: target.noticeNumber, dossier },
          },
        });
      } else {
        functionResponses.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { success: false, error: 'Property not found in current graph.' },
          },
        });
      }
    }
  }

  const prevModelContent = firstResp.candidates?.[0]?.content;
  const followUpContents = [
    ...contents,
    ...(prevModelContent ? [prevModelContent] : []),
    { role: 'user' as const, parts: functionResponses },
  ];

  const finalResp = await ai.models.generateContent({
    model: MODEL_FAST,
    contents: followUpContents,
    config: {
      systemInstruction,
      tools,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return {
    reply: (finalResp.text || 'Transform executed and graph updated.').trim(),
    actions,
    scrapeResult,
    dossierUpdate,
    sources: sources.slice(0, 6),
  };
}

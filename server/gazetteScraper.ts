import * as cheerio from 'cheerio';
import type {
  EntityType,
  GeoLocationDetail,
  GraphEdge,
  GraphNode,
  NoticeCategory,
  PropertyRecord,
  ScrapeResponse,
} from '../src/types/osint.ts';
import { deterministicJitter, extractPostcode, geocodeNZAddress, matchNZPlace } from './nzLocations.ts';

const GAZETTE_ORIGIN = 'https://gazette.govt.nz';
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const NOTICE_ID_REGEX = /^\d{4}-[a-z]{2}\d{1,6}$/i;

interface RawNoticeStub {
  id: string;
  href: string;
  title: string;
  searchBucket: NoticeCategory;
}

interface ScrapedNoticeRaw {
  id: string;
  url: string;
  title: string;
  noticeType: string;
  publicationDate: string;
  tags: string[];
  bodyText: string;
}

const noticeCache = new Map<string, { data: ScrapedNoticeRaw; fetchedAt: number }>();
const CACHE_TTL_MS = 15 * 60 * 1000;

function assertGazetteUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl, GAZETTE_ORIGIN);
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'gazette.govt.nz') {
    throw new Error('Blocked non-allowlisted scrape target.');
  }
  return parsed.toString();
}

export function isValidNoticeId(id: string): boolean {
  return NOTICE_ID_REGEX.test(id.trim());
}

async function fetchGazetteHtml(rawUrl: string): Promise<string> {
  const safeUrl = assertGazetteUrl(rawUrl);
  const res = await fetch(safeUrl, {
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-NZ,en;q=0.9',
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    throw new Error(`NZ Gazette responded with HTTP ${res.status}`);
  }
  return res.text();
}

function classifyNotice(title: string, body: string, fallback: NoticeCategory): NoticeCategory {
  const combined = `${title} ${body}`.toLowerCase();
  if (combined.includes('rating') && (combined.includes('abandoned land') || combined.includes('sale of land'))) {
    return 'rating_sale';
  }
  if (
    combined.includes('mortgagee sale') ||
    combined.includes('mortgagee auction') ||
    combined.includes('public auction')
  ) {
    return 'mortgagee_sale';
  }
  if (
    combined.includes('entry into possession of mortgaged land') ||
    combined.includes('mortgaged land') ||
    combined.includes('property law act 2007')
  ) {
    return 'mortgagee_possession';
  }
  if (
    combined.includes('disclaimer') ||
    combined.includes('vesting of property') ||
    combined.includes('vesting and disclaimer') ||
    combined.includes('abandoned land') ||
    combined.includes('bona vacantia')
  ) {
    return 'abandoned_disclaimed';
  }
  if (combined.includes('unclaimed property')) {
    return 'unclaimed_property';
  }
  return fallback;
}

function categoryDisplayLabel(category: NoticeCategory): string {
  switch (category) {
    case 'mortgagee_possession':
      return 'Mortgagee Possession';
    case 'mortgagee_sale':
      return 'Mortgagee Sale / Auction';
    case 'abandoned_disclaimed':
      return 'Abandoned / Disclaimed Property';
    case 'unclaimed_property':
      return 'Unclaimed Property';
    case 'rating_sale':
      return 'Abandoned Land Rating Sale';
  }
}

function isPropertyRelevantTitle(title: string): boolean {
  const lower = title.toLowerCase();
  const excluded = [
    'mortgaged goods',
    'betting rules',
    'racing act',
    'radio spectrum',
    'motor vehicle',
    'fisheries',
    'customs',
    'medicines',
    'tariff',
    'speed limit',
    'liquidation',
    'appointment of liquidator',
  ];
  if (excluded.some((term) => lower.includes(term))) {
    return false;
  }
  const included = [
    'mortgaged land',
    'mortgaged property',
    'mortgagee',
    'vesting of property',
    'vesting and disclaimer',
    'disclaimer under section',
    'abandoned land',
    'unclaimed property',
    'entry into possession',
    'sale of land',
    'land declared',
    'real property',
  ];
  return included.some((term) => lower.includes(term));
}

async function searchGazetteStubs(
  keyword: string,
  year: string,
  bucket: NoticeCategory,
  maxItems: number
): Promise<RawNoticeStub[]> {
  const url = new URL('/home/search', GAZETTE_ORIGIN);
  url.searchParams.set('keyword', keyword);
  if (year && year !== 'all' && /^\d{4}$/.test(year)) {
    url.searchParams.set('year', year);
  }
  url.searchParams.set('action_noticeResultsGeneral', 'Search');

  const html = await fetchGazetteHtml(url.toString());
  const $ = cheerio.load(html);
  const stubs: RawNoticeStub[] = [];
  const seen = new Set<string>();

  $('a[href*="/notice/id/"]').each((_, el) => {
    if (stubs.length >= maxItems * 3) return;
    const href = $(el).attr('href') || '';
    const match = href.match(/\/notice\/id\/([0-9]{4}-[a-z]{2}[0-9]+)/i);
    if (!match) return;
    const id = match[1];
    if (seen.has(id)) return;
    const title = $(el).text().replace(/\s+/g, ' ').trim();
    if (!title) return;

    seen.add(id);
    if (isPropertyRelevantTitle(title)) {
      stubs.push({
        id,
        href: `/notice/id/${id}`,
        title,
        searchBucket: bucket,
      });
    }
  });

  return stubs.slice(0, maxItems);
}

export async function fetchNoticeDetail(noticeId: string): Promise<ScrapedNoticeRaw> {
  if (!isValidNoticeId(noticeId)) {
    throw new Error(`Invalid NZ Gazette notice ID: ${noticeId}`);
  }

  const cached = noticeCache.get(noticeId);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.data;
  }

  const url = `${GAZETTE_ORIGIN}/notice/id/${noticeId}`;
  const html = await fetchGazetteHtml(url);
  const $ = cheerio.load(html);

  const title =
    $('.notice h2').first().text().replace(/\s+/g, ' ').trim() ||
    $('h2').first().text().replace(/\s+/g, ' ').trim() ||
    $('title').text().replace(/\s*-\s*\d{4}-[a-z]{2}\d+.*$/i, '').trim() ||
    noticeId;

  const dateSpans = $('.notice-content dl dd span')
    .map((_, el) => $(el).text().trim())
    .get()
    .filter(Boolean);
  const publicationDate =
    dateSpans.length >= 3
      ? `${dateSpans[0]} ${dateSpans[1]} ${dateSpans[2]}`
      : $('.notice-content dl')
          .filter((_, el) => $(el).text().includes('Publication Date'))
          .find('dd')
          .text()
          .replace(/\s+/g, ' ')
          .trim() || noticeId.slice(0, 4);

  const noticeType =
    $('.notice-content dl.notice dd').first().text().replace(/\s+/g, ' ').trim() ||
    (noticeId.includes('-gn')
      ? 'General Notices'
      : noticeId.includes('-go')
        ? 'Departmental'
        : noticeId.includes('-ln')
          ? 'Land Notices'
          : 'NZ Gazette Notice');

  const tags = $('.notice-content dl')
    .filter((_, el) => $(el).find('h3').text().trim().toLowerCase() === 'tags')
    .find('a, li, dd span')
    .map((_, el) => $(el).text().replace(/\s+/g, ' ').trim())
    .get()
    .filter((t) => t.length > 2 && t.length < 80);

  const bodyParagraphs = $('.notice-content .content p, .notice-content .content li, .notice-content .content tr')
    .map((_, el) => $(el).text().replace(/\s+/g, ' ').trim())
    .get()
    .filter(Boolean);

  const bodyText =
    bodyParagraphs.length > 0
      ? bodyParagraphs.join('\n')
      : $('.notice-content .content').text().replace(/\s+/g, ' ').trim();

  const data: ScrapedNoticeRaw = {
    id: noticeId,
    url,
    title,
    noticeType,
    publicationDate,
    tags: [...new Set(tags)].slice(0, 6),
    bodyText,
  };

  noticeCache.set(noticeId, { data, fetchedAt: Date.now() });
  return data;
}

function cleanSnippet(value: string | undefined, maxLen = 140): string {
  if (!value) return '';
  return value
    .replace(/\s+/g, ' ')
    .replace(/^[\s,:;—–-]+|[\s,:;—–-]+$/g, '')
    .slice(0, maxLen)
    .trim();
}

function extractAddressesFromBody(body: string, title: string): string[] {
  const flat = body.replace(/\n+/g, ' ').replace(/\s+/g, ' ');
  const found: string[] = [];

  const patterns = [
    /(?:mortgaged land|property|land|premises)\s+(?:located|situated|known as|at)\s+(?:at\s+)?([^.;(]{8,190}?)(?=\s*(?:contained in|comprised in|being|all that parcel|Record of Title|Records of Title|Computer Freehold|Identifier|Certificate of Title|\(“|\.|$))/gi,
    /(?:situated at|located at|known as)\s+([0-9A-Za-z/,-]+\s+[A-Z][A-Za-z\s.'-]{3,90}(?:Road|Rd|Street|St|Avenue|Ave|Drive|Dr|Lane|Ln|Place|Pl|Crescent|Cres|Terrace|Tce|Close|Way|Rise|Parade|Highway|SH\d+|Esplanade|Boulevard|Court|Grove|Quay|Heights|View)[^.;(]{0,80})/gi,
    /\b(\d+[A-Za-z]?(?:\/\d+[A-Za-z]?)?\s+[A-Z][A-Za-z'\s-]{2,40}\s(?:Road|Street|Avenue|Drive|Lane|Place|Crescent|Terrace|Close|Way|Rise|Parade|Highway|Esplanade|Boulevard|Court|Grove|Quay)(?:,\s*[A-Z][A-Za-z\s'-]{2,35}){0,3}(?:\s+\d{4})?)\b/g,
  ];

  for (const regex of patterns) {
    for (const match of flat.matchAll(regex)) {
      const candidate = cleanSnippet(match[1], 160);
      if (candidate.length >= 8 && !/^(?:the|this|that|its|their|a|an)\s/i.test(candidate)) {
        // Split multi-property clauses like "89 Tapu Heights Rise, Tapu, 111 Tapu Heights Rise, Tapu and 64 Tapu Coroglen Road, Tapu"
        if (/\sand\s+\d+\s+[A-Z]/.test(candidate)) {
          const splitParts = candidate.split(/(?:,\s*(?=\d+[A-Za-z]?(?:\/\d+)?\s+[A-Z])|\s+and\s+(?=\d+[A-Za-z]?(?:\/\d+)?\s+[A-Z]))/);
          for (const part of splitParts) {
            const p = cleanSnippet(part, 120);
            if (p.length >= 8) found.push(p);
          }
        } else {
          found.push(candidate);
        }
      }
    }
    if (found.length > 0) break;
  }

  if (found.length === 0) {
    // Check title after em-dash (e.g. "Land Acquired...—Portobello Road, Dunedin" or "Vesting of Property—Company Ltd")
    const dashMatch = title.match(/[—–-]\s*([A-Z][^—–]{5,90})$/);
    if (dashMatch && !/limited|ltd|trust|holdings/i.test(dashMatch[1])) {
      found.push(cleanSnippet(dashMatch[1], 120));
    }
  }

  if (found.length === 0) {
    // Look for Lot / DP legal parcel descriptions in disclaimed/vesting notices
    const parcelMatch = flat.match(/\b(Lot\s+\d+[^.;]{0,90}(?:DP|Deposited Plan)\s*\d+[^.;]{0,50})/i);
    if (parcelMatch) {
      found.push(cleanSnippet(parcelMatch[1], 130));
    }
  }

  return [...new Set(found)].slice(0, 3);
}

function extractRegexList(text: string, regex: RegExp, max = 5): string[] {
  const set = new Set<string>();
  for (const m of text.matchAll(regex)) {
    const val = cleanSnippet(m[1] || m[0], 60);
    if (val) set.add(val);
    if (set.size >= max) break;
  }
  return [...set];
}

function parseNoticeEntities(raw: ScrapedNoticeRaw, bucket: NoticeCategory) {
  const flat = raw.bodyText.replace(/\n+/g, ' ').replace(/\s+/g, ' ');
  const category = classifyNotice(raw.title, flat, bucket);

  // Records of Title
  const rtSection = flat.match(/Records?\s+of\s+Title\s+([A-Z0-9/,.\s-]{3,90}?)(?=\s*(?:\(|“|”|\.|,|and\s+in|$))/i);
  const recordsOfTitle: string[] = [];
  if (rtSection) {
    const codes = rtSection[1].match(/\b(?:[A-Z]{2}\d+[A-Z]?\/\d+|\d{5,8})\b/g) || [];
    recordsOfTitle.push(...codes);
  }
  const extraTitles = extractRegexList(
    flat,
    /(?:Record of Title|Computer Freehold Register|Certificate of Title|Identifier)\s*(?:No\.?\s*)?([A-Z]{0,3}\d+[A-Z]?(?:\/\d+)?)/gi,
    5
  );
  const allTitles = [...new Set([...recordsOfTitle, ...extraTitles])].slice(0, 5);

  // Mortgage Instruments
  const mortgageInstruments = extractRegexList(
    flat,
    /mortgage\s+instruments?\s+([0-9]+(?:\.[0-9]+)?(?:\s*,\s*[0-9]+(?:\.[0-9]+)?)*(?:\s+and\s+[0-9]+(?:\.[0-9]+)?)?)/gi,
    4
  );

  // Statute
  const statuteMatch = flat.match(
    /(?:section\s+\d+[A-Za-z0-9()\s]*(?:and\s+(?:section\s+)?\d+[A-Za-z0-9()\s]*)?of\s+the\s+[A-Z][A-Za-z\s()]+Act\s+\d{4}|Property Law Act 2007|Companies Act 1993|Companies Act 1955|Local Government \(Rating\) Act 2002)/i
  );
  const statute = statuteMatch ? cleanSnippet(statuteMatch[0], 110) : 'New Zealand Gazette Statutory Notice';

  // Possession / Event date
  const dateMatch = flat.match(
    /(?:entered into possession|vested in the Crown|disclaimed|dated this|on)\s+(?:on\s+)?(\d{1,2}(?:st|nd|rd|th)?\s+(?:day\s+of\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})/i
  );
  const possessionOrEventDate = dateMatch ? cleanSnippet(dateMatch[1], 50) : raw.publicationDate;

  // Mortgagor
  let mortgagor = '';
  const mortgagorMatch =
    flat.match(/Mortgagor(?:s)?:\s*([A-Z][A-Za-z0-9\s,&.'()-]{2,85}?)(?=\s+(?:In the matter|Notice|Issued|Pursuant|Mortgagee|Property|$))/i) ||
    flat.match(/(?:property\s+of|formerly\s+held\s+by|vesting\s+of\s+property[^—–-]*[—–-])\s*([A-Z][A-Za-z0-9\s,&.'()-]{3,85}?)(?=\s*(?:\(|In Liquidation|Struck Off|\.|,|$))/i) ||
    raw.title.match(/[—–-]\s*([A-Z][A-Za-z0-9\s,&.'()-]{3,80}(?:Limited|Ltd|Trust|Holdings|Investments))/i);
  if (mortgagorMatch) {
    mortgagor = cleanSnippet(mortgagorMatch[1], 90);
  }

  // Mortgagee / Vesting Authority
  let mortgagee = '';
  const mortgageeMatch =
    flat.match(/(?:^|[.;]\s+|,\s+)([A-Z][A-Za-z0-9\s,&.'()-]{2,80}?)\s+(?:as\s+mortgagee|being\s+the\s+mortgagee|\(“?Mortgagee”?\))/i) ||
    flat.match(/Mortgagee:\s*([A-Z][A-Za-z0-9\s,&.'()-]{2,85}?)(?=\s+(?:Mortgagor|Address|In the matter|Notice|$))/i);
  if (mortgageeMatch) {
    let candidate = cleanSnippet(mortgageeMatch[1], 90);
    if (candidate.includes('), ')) {
      candidate = candidate.split('), ').pop() || candidate;
    }
    candidate = candidate
      .replace(/^.*(?:mortgage\s+instrument[s]?\s+[0-9.,\s]+|“?mortgages?”?\),?)\s*/i, '')
      .replace(/^(?:and|by|that)\s+/i, '')
      .replace(/\s+(?:being\s+the\s+mortgagee.*|as\s+mortgagee.*|under\s+the\s+mortgage.*)$/i, '')
      .trim();
    if (
      candidate.length >= 3 &&
      !/^(?:company\s+with|a\s+duly\s+incorporated|its\s+registered|registered\s+office)/i.test(candidate)
    ) {
      mortgagee = cleanSnippet(candidate, 80);
    }
  }
  if (!mortgagee && category === 'abandoned_disclaimed') {
    mortgagee = 'The Crown (New Zealand Treasury)';
  }

  // Solicitor / Communications contact
  let solicitorFirm = '';
  let solicitorContact = '';
  let solicitorEmail = '';
  let solicitorAddress = '';

  const emailMatch = flat.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  if (emailMatch) {
    solicitorEmail = emailMatch[0].toLowerCase();
  }

  const commMatch = flat.match(
    /(?:addressed to|enquiries to|contact|solicitors?(?:\s+for\s+the\s+mortgagee)?)[:\s]+([^.]{6,180})/i
  );
  if (commMatch) {
    const commChunk = cleanSnippet(commMatch[1], 160);
    solicitorAddress = commChunk;
    const firmMatch = commChunk.match(
      /^([A-Z][A-Za-z\s&'-]{2,60}(?:Law|Lawyers|Solicitors|Barristers|Partners|Legal|LLP|Limited|Ltd|Treasury))/i
    );
    if (firmMatch) {
      solicitorFirm = cleanSnippet(firmMatch[1], 70);
    } else if (commChunk.includes(',')) {
      const firstPart = cleanSnippet(commChunk.split(',')[0], 70);
      if (!/^(?:the mortgagee|level|po box|c\/o|\d+)/i.test(firstPart)) {
        solicitorFirm = firstPart;
      }
    }
  }

  const attnMatch = flat.match(/(?:Attention|Attn|Contact):\s*([A-Z][A-Za-z\s.'-]{2,55})(?=\s*(?:\(|Email|Phone|,|\.|$))/i);
  if (attnMatch) {
    solicitorContact = cleanSnippet(attnMatch[1], 60);
  }

  const legalDescMatch = flat.match(
    /\b((?:Lot\s+\d+|Part\s+Lot\s+\d+|Section\s+\d+|Unit\s+[A-Z0-9]+|Flat\s+\d+)[^.;]{5,110})/i
  );
  const legalDescription = legalDescMatch ? cleanSnippet(legalDescMatch[1], 120) : '';

  const addresses = extractAddressesFromBody(raw.bodyText, raw.title);
  const primaryAddress =
    addresses.length > 0
      ? addresses.join(' | ')
      : mortgagor
        ? `Property linked to ${mortgagor}`
        : raw.title;

  const summary =
    flat.length > 260 ? `${flat.slice(0, 257).trim()}...` : flat || raw.title;

  return {
    category,
    addresses: addresses.length > 0 ? addresses : [primaryAddress],
    recordsOfTitle: allTitles,
    mortgageInstruments,
    statute,
    possessionOrEventDate,
    mortgagee: mortgagee || 'Unspecified Mortgagee / Authority',
    mortgageeAddress: solicitorAddress,
    mortgagor: mortgagor || 'Not Disclosed in Notice',
    solicitorFirm: solicitorFirm || (solicitorEmail ? solicitorEmail.split('@')[1] : 'Direct Mortgagee Contact'),
    solicitorContact,
    solicitorEmail,
    solicitorAddress,
    legalDescription,
    summary,
  };
}

async function resolveLocationDetail(
  address: string,
  fullText: string,
  legalDescription: string,
  recordsOfTitle: string[],
  enableLiveGeocode: boolean
): Promise<GeoLocationDetail> {
  const combined = `${address} ${fullText}`;
  const place = matchNZPlace(address) || matchNZPlace(combined);
  const resolvedPlace =
    place.region === 'New Zealand (National)' ? matchNZPlace(combined) : place;

  const postcode = extractPostcode(address) || extractPostcode(fullText);

  let lat = resolvedPlace.lat;
  let lng = resolvedPlace.lng;
  let coordinateSource: GeoLocationDetail['coordinateSource'] = 'nz_gazetteer';

  // Use live Nominatim geocoding when we have a real street address
  const looksLikeStreet =
    /\d+\s+[A-Za-z]/.test(address) ||
    /(?:Road|Street|Avenue|Drive|Lane|Place|Crescent|Terrace|Rise|Way|Close|Highway)/i.test(address);

  if (enableLiveGeocode && looksLikeStreet) {
    const firstStreet = address.split('|')[0].trim();
    const geo = await geocodeNZAddress(firstStreet);
    if (geo) {
      lat = geo.lat;
      lng = geo.lng;
      coordinateSource = 'nominatim';
    }
  }

  if (coordinateSource === 'nz_gazetteer') {
    const jitter = deterministicJitter(`${address}-${recordsOfTitle.join(',')}`, 0.018);
    lat = Number((lat + jitter.dLat).toFixed(5));
    lng = Number((lng + jitter.dLng).toFixed(5));
  } else {
    lat = Number(lat.toFixed(5));
    lng = Number(lng.toFixed(5));
  }

  const lower = combined.toLowerCase();
  let propertyType = 'Residential / Freehold Land';
  if (lower.includes('commercial') || lower.includes('industrial') || lower.includes('warehouse')) {
    propertyType = 'Commercial / Industrial Property';
  } else if (lower.includes('rural') || lower.includes('farm') || lower.includes('hectare') || lower.includes('lifestyle')) {
    propertyType = 'Rural / Lifestyle Block';
  } else if (lower.includes('unit') || lower.includes('apartment') || lower.includes('flat')) {
    propertyType = 'Unit Title / Multi-Unit Residential';
  } else if (lower.includes('lease') || lower.includes('disclaimer')) {
    propertyType = 'Disclaimed / Crown-Vested Interest';
  }

  const addressParts = address.split('|')[0].split(',').map((s) => s.trim()).filter(Boolean);
  const suburb =
    addressParts.length >= 2
      ? addressParts[1].replace(/\d{4}/g, '').trim() || resolvedPlace.city
      : resolvedPlace.city;

  const mapsQuery = encodeURIComponent(
    looksLikeStreet ? `${address.split('|')[0].trim()}, New Zealand` : `${resolvedPlace.city}, ${resolvedPlace.region}, New Zealand`
  );

  return {
    address,
    suburb,
    city: resolvedPlace.city,
    district: resolvedPlace.district,
    region: resolvedPlace.region,
    postcode: postcode || 'N/A',
    landDistrict: resolvedPlace.landDistrict,
    latitude: lat,
    longitude: lng,
    coordinateSource,
    legalDescription:
      legalDescription ||
      (recordsOfTitle.length > 0
        ? `Contained in Record of Title ${recordsOfTitle.join(', ')} (${resolvedPlace.landDistrict} Land District)`
        : `${resolvedPlace.landDistrict} Land District parcel`),
    propertyType,
    zoningContext: `${resolvedPlace.district} jurisdiction · ${resolvedPlace.landDistrict} Land Registration District`,
    accessNotes: looksLikeStreet
      ? `Street-addressed parcel in ${suburb}, ${resolvedPlace.region}. Verify boundary and access via LINZ Title search.`
      : `Regional statutory notice in ${resolvedPlace.region}. Cross-reference parcel via LINZ Landonline.`,
    nearbyLandmarks: [resolvedPlace.city, resolvedPlace.district.replace(/\s+Council.*$/, ''), resolvedPlace.region],
    googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`,
    linzSearchHint:
      recordsOfTitle.length > 0
        ? `LINZ Record of Title: ${recordsOfTitle[0]} (${resolvedPlace.landDistrict})`
        : `Search LINZ Data Service for ${suburb}, ${resolvedPlace.region}`,
  };
}

export function buildMaltegoGraph(records: PropertyRecord[]): {
  nodes: GraphNode[];
  edges: GraphEdge[];
} {
  const nodeMap = new Map<string, GraphNode>();
  const edgeMap = new Map<string, GraphEdge>();

  const ensureNode = (
    id: string,
    type: EntityType,
    label: string,
    sublabel: string,
    metadata: Record<string, string | string[] | number | undefined>,
    propertyId?: string,
    noticeId?: string
  ) => {
    const existing = nodeMap.get(id);
    if (existing) {
      existing.weight += 1;
      return existing;
    }
    const node: GraphNode = {
      id,
      type,
      label: label.length > 34 ? `${label.slice(0, 31)}...` : label,
      sublabel: sublabel.length > 36 ? `${sublabel.slice(0, 33)}...` : sublabel,
      x: 0,
      y: 0,
      weight: 1,
      propertyId,
      noticeId,
      metadata: { fullLabel: label, ...metadata },
    };
    nodeMap.set(id, node);
    return node;
  };

  const ensureEdge = (source: string, target: string, relation: string) => {
    const id = `${source}__${relation}__${target}`;
    if (!edgeMap.has(id)) {
      edgeMap.set(id, { id, source, target, relation });
    }
  };

  for (const rec of records) {
    const propId = `prop:${rec.id}`;
    const noticeNodeId = `notice:${rec.noticeNumber}`;
    const regionKey = rec.location.region.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const regionNodeId = `region:${regionKey}`;

    ensureNode(
      propId,
      'property',
      rec.address.split('|')[0].trim(),
      `${rec.location.region} · ${rec.categoryLabel}`,
      {
        address: rec.address,
        region: rec.location.region,
        district: rec.location.district,
        coordinates: `${rec.location.latitude}, ${rec.location.longitude}`,
        category: rec.categoryLabel,
        titles: rec.recordsOfTitle,
      },
      rec.id,
      rec.noticeNumber
    );

    ensureNode(
      noticeNodeId,
      'notice',
      rec.noticeNumber,
      `${rec.publicationDate} · ${rec.categoryLabel}`,
      {
        title: rec.noticeTitle,
        publicationDate: rec.publicationDate,
        statute: rec.statute,
        url: rec.noticeUrl,
      },
      rec.id,
      rec.noticeNumber
    );

    ensureNode(
      regionNodeId,
      'region',
      rec.location.region,
      `${rec.location.landDistrict} Land District`,
      {
        region: rec.location.region,
        landDistrict: rec.location.landDistrict,
        district: rec.location.district,
      }
    );

    ensureEdge(noticeNodeId, propId, 'IDENTIFIES');
    ensureEdge(propId, regionNodeId, 'LOCATED_IN');

    if (rec.mortgagee && rec.mortgagee !== 'Unspecified Mortgagee / Authority') {
      const mKey = rec.mortgagee.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
      const mortgageeNodeId = `mortgagee:${mKey}`;
      ensureNode(
        mortgageeNodeId,
        'mortgagee',
        rec.mortgagee,
        'Mortgagee / Claiming Party',
        {
          role: 'Mortgagee / Authority',
          address: rec.mortgageeAddress,
        },
        rec.id,
        rec.noticeNumber
      );
      ensureEdge(mortgageeNodeId, propId, 'ENFORCES_AGAINST');
    }

    if (rec.mortgagor && rec.mortgagor !== 'Not Disclosed in Notice') {
      const mrKey = rec.mortgagor.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
      const mortgagorNodeId = `mortgagor:${mrKey}`;
      ensureNode(
        mortgagorNodeId,
        'mortgagor',
        rec.mortgagor,
        'Mortgagor / Former Owner',
        {
          role: 'Mortgagor / Owner',
        },
        rec.id,
        rec.noticeNumber
      );
      ensureEdge(mortgagorNodeId, propId, 'OWNED_BY');
    }

    if (rec.solicitorFirm && rec.solicitorFirm !== 'Direct Mortgagee Contact') {
      const sKey = rec.solicitorFirm.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
      const solNodeId = `solicitor:${sKey}`;
      ensureNode(
        solNodeId,
        'solicitor',
        rec.solicitorFirm,
        rec.solicitorEmail || rec.solicitorContact || 'Legal Representative',
        {
          firm: rec.solicitorFirm,
          contact: rec.solicitorContact,
          email: rec.solicitorEmail,
          address: rec.solicitorAddress,
        },
        rec.id,
        rec.noticeNumber
      );
      ensureEdge(solNodeId, noticeNodeId, 'FILED_BY');
    }

    if (rec.recordsOfTitle.length > 0) {
      const rt = rec.recordsOfTitle[0];
      const titleNodeId = `title:${rt.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      ensureNode(
        titleNodeId,
        'title',
        `RT ${rt}`,
        `${rec.location.landDistrict} Title`,
        {
          recordOfTitle: rt,
          allTitles: rec.recordsOfTitle,
          landDistrict: rec.location.landDistrict,
        },
        rec.id,
        rec.noticeNumber
      );
      ensureEdge(propId, titleNodeId, 'TITLE_REF');
    }
  }

  // Compute clean initial radial-cluster layout
  const nodes = [...nodeMap.values()];
  const regions = nodes.filter((n) => n.type === 'region');
  const cx = 640;
  const cy = 400;

  regions.forEach((reg, idx) => {
    const angle = (idx / Math.max(1, regions.length)) * Math.PI * 2 - Math.PI / 2;
    const radius = regions.length === 1 ? 0 : 190;
    reg.x = Math.round(cx + Math.cos(angle) * radius);
    reg.y = Math.round(cy + Math.sin(angle) * radius);
  });

  // Place properties around their region
  const propCountByRegion = new Map<string, number>();
  const edges = [...edgeMap.values()];

  nodes
    .filter((n) => n.type === 'property')
    .forEach((prop, globalIdx) => {
      const regEdge = edges.find((e) => e.source === prop.id && e.relation === 'LOCATED_IN');
      const regNode = regEdge ? nodeMap.get(regEdge.target) : undefined;
      const anchorX = regNode ? regNode.x : cx;
      const anchorY = regNode ? regNode.y : cy;
      const regId = regNode ? regNode.id : 'root';
      const idxInReg = propCountByRegion.get(regId) || 0;
      propCountByRegion.set(regId, idxInReg + 1);

      const angle = (idxInReg * 1.15 + globalIdx * 0.37) % (Math.PI * 2);
      const r = 135 + (idxInReg % 3) * 42;
      prop.x = Math.round(anchorX + Math.cos(angle) * r);
      prop.y = Math.round(anchorY + Math.sin(angle) * r);
    });

  // Place satellite nodes (notices, mortgagees, mortgagors, solicitors, titles) around connected property
  const placed = new Set(nodes.filter((n) => n.type === 'region' || n.type === 'property').map((n) => n.id));
  let satIdx = 0;
  for (const node of nodes) {
    if (placed.has(node.id)) continue;
    satIdx += 1;
    const adjEdge = edges.find((e) => e.source === node.id || e.target === node.id);
    const neighborId = adjEdge ? (adjEdge.source === node.id ? adjEdge.target : adjEdge.source) : '';
    const neighbor = nodeMap.get(neighborId);
    const baseX = neighbor && placed.has(neighbor.id) ? neighbor.x : cx;
    const baseY = neighbor && placed.has(neighbor.id) ? neighbor.y : cy;

    const typeOffset: Record<EntityType, number> = {
      notice: 0.3,
      mortgagee: 1.5,
      mortgagor: 2.7,
      solicitor: 3.9,
      title: 5.1,
      property: 0,
      region: 0,
    };
    const angle = typeOffset[node.type] + (satIdx % 5) * 0.42;
    const dist = 115 + (satIdx % 2) * 35;
    node.x = Math.round(baseX + Math.cos(angle) * dist);
    node.y = Math.round(baseY + Math.sin(angle) * dist);
    placed.add(node.id);
  }

  return { nodes, edges };
}

export interface ScrapeOptions {
  category?: 'all' | 'mortgagee' | 'abandoned' | 'unclaimed';
  keyword?: string;
  year?: string;
  limit?: number;
}

export async function scrapeNZGazette(options: ScrapeOptions = {}): Promise<ScrapeResponse> {
  const category = options.category || 'all';
  const keyword = (options.keyword || '').trim().slice(0, 120);
  const year = options.year || '2026';
  const limit = Math.min(Math.max(Number(options.limit) || 12, 3), 20);
  const warnings: string[] = [];

  const searchPlans: Array<{ query: string; year: string; bucket: NoticeCategory; count: number }> = [];

  if (keyword) {
    searchPlans.push({
      query: keyword,
      year,
      bucket: category === 'abandoned' ? 'abandoned_disclaimed' : category === 'unclaimed' ? 'unclaimed_property' : 'mortgagee_possession',
      count: limit,
    });
  } else if (category === 'mortgagee') {
    searchPlans.push(
      { query: 'Notice of Entry into Possession of Mortgaged Land', year, bucket: 'mortgagee_possession', count: limit },
      { query: 'mortgagee sale land', year, bucket: 'mortgagee_sale', count: Math.ceil(limit / 2) }
    );
  } else if (category === 'abandoned') {
    searchPlans.push(
      { query: 'Notice of Vesting and Disclaimer Under Sections', year, bucket: 'abandoned_disclaimed', count: Math.ceil(limit * 0.6) },
      { query: 'Notice of Vesting of Property Under Section 324', year, bucket: 'abandoned_disclaimed', count: Math.ceil(limit * 0.5) },
      { query: 'Notice of Disclaimer Under Section 325', year: year === '2026' ? '2025' : year, bucket: 'abandoned_disclaimed', count: Math.ceil(limit * 0.4) }
    );
  } else if (category === 'unclaimed') {
    searchPlans.push(
      { query: 'Unclaimed Property', year: year === '2026' ? '2025' : year, bucket: 'unclaimed_property', count: limit }
    );
  } else {
    // 'all': Balanced sweep across live mortgagee possessions, abandoned/disclaimed corporate property, and unclaimed property
    const mCount = Math.ceil(limit * 0.55);
    const aCount = Math.ceil(limit * 0.35);
    const uCount = Math.max(2, limit - mCount - aCount);
    searchPlans.push(
      { query: 'Notice of Entry into Possession of Mortgaged Land', year, bucket: 'mortgagee_possession', count: mCount },
      { query: 'Notice of Vesting of Property Under Section 324', year, bucket: 'abandoned_disclaimed', count: aCount },
      { query: 'Notice of Vesting and Disclaimer Under Sections', year: year === '2026' ? '2025' : year, bucket: 'abandoned_disclaimed', count: Math.ceil(aCount / 2) },
      { query: 'Unclaimed Property', year: year === '2026' ? '2025' : year, bucket: 'unclaimed_property', count: uCount }
    );
  }

  const stubResults = await Promise.allSettled(
    searchPlans.map((plan) => searchGazetteStubs(plan.query, plan.year, plan.bucket, plan.count))
  );

  const mergedStubs: RawNoticeStub[] = [];
  const seenIds = new Set<string>();
  for (const res of stubResults) {
    if (res.status === 'fulfilled') {
      for (const stub of res.value) {
        if (!seenIds.has(stub.id)) {
          seenIds.add(stub.id);
          mergedStubs.push(stub);
        }
      }
    } else {
      warnings.push(`Search subset failed: ${String(res.reason?.message || res.reason)}`);
    }
  }

  // Fallback to 2025 if a narrow 2026 custom keyword returned 0
  if (mergedStubs.length === 0 && year === '2026') {
    try {
      const fallbackQuery = keyword || 'Notice of Entry into Possession of Mortgaged Land';
      const fallbackStubs = await searchGazetteStubs(fallbackQuery, '2025', 'mortgagee_possession', limit);
      mergedStubs.push(...fallbackStubs);
      if (fallbackStubs.length > 0) {
        warnings.push('No matching 2026 notices found for this filter; expanded automatically to 2025 NZ Gazette archive.');
      }
    } catch {
      // ignore
    }
  }

  const selectedStubs = mergedStubs.slice(0, limit);

  // Fetch full notice HTML in small concurrent batches
  const rawNotices: Array<{ raw: ScrapedNoticeRaw; bucket: NoticeCategory }> = [];
  const batchSize = 5;
  for (let i = 0; i < selectedStubs.length; i += batchSize) {
    const chunk = selectedStubs.slice(i, i + batchSize);
    const settled = await Promise.allSettled(
      chunk.map(async (stub) => ({
        raw: await fetchNoticeDetail(stub.id),
        bucket: stub.searchBucket,
      }))
    );
    for (const item of settled) {
      if (item.status === 'fulfilled' && item.value.raw.bodyText.length > 30) {
        rawNotices.push(item.value);
      }
    }
  }

  // Build detailed property records; geocode top 6 street-addressed records live via Nominatim
  let liveGeocodeBudget = 6;
  const records: PropertyRecord[] = [];

  for (const { raw, bucket } of rawNotices) {
    const parsed = parseNoticeEntities(raw, bucket);
    const primaryAddress = parsed.addresses.join(' | ');
    const canLiveGeo = liveGeocodeBudget > 0 && /\d+\s+[A-Za-z]/.test(primaryAddress);
    if (canLiveGeo) liveGeocodeBudget -= 1;

    const location = await resolveLocationDetail(
      primaryAddress,
      raw.bodyText,
      parsed.legalDescription,
      parsed.recordsOfTitle,
      canLiveGeo
    );

    records.push({
      id: raw.id,
      noticeId: raw.id,
      noticeNumber: raw.id,
      noticeUrl: raw.url,
      noticeTitle: raw.title,
      publicationDate: raw.publicationDate,
      category: parsed.category,
      categoryLabel: categoryDisplayLabel(parsed.category),
      address: primaryAddress,
      recordsOfTitle: parsed.recordsOfTitle,
      mortgageInstruments: parsed.mortgageInstruments,
      statute: parsed.statute,
      possessionOrEventDate: parsed.possessionOrEventDate,
      mortgagee: parsed.mortgagee,
      mortgageeAddress: parsed.mortgageeAddress,
      mortgagor: parsed.mortgagor,
      solicitorFirm: parsed.solicitorFirm,
      solicitorContact: parsed.solicitorContact,
      solicitorEmail: parsed.solicitorEmail,
      solicitorAddress: parsed.solicitorAddress,
      summary: parsed.summary,
      fullText: raw.bodyText,
      tags: raw.tags,
      location,
    });
  }

  const { nodes, edges } = buildMaltegoGraph(records);

  const primarySearchUrl = new URL('/home/search', GAZETTE_ORIGIN);
  primarySearchUrl.searchParams.set('keyword', keyword || searchPlans[0]?.query || 'Mortgaged Land');
  if (year && year !== 'all') primarySearchUrl.searchParams.set('year', year);
  primarySearchUrl.searchParams.set('action_noticeResultsGeneral', 'Search');

  return {
    query: { category, keyword, year, limit },
    scrapedAt: new Date().toISOString(),
    sourceUrl: primarySearchUrl.toString(),
    totalNoticesFound: mergedStubs.length,
    records,
    nodes,
    edges,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

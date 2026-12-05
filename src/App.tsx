import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import type {
  ChatGraphAction,
  ChatMessage,
  EntityType,
  GraphEdge,
  GraphLayoutMode,
  GraphNode,
  LocationDossier,
  PropertyRecord,
  ScrapeResponse,
} from './types/osint';
import { computeGraphLayout, ENTITY_ORDER, ENTITY_SPECS } from './utils/graphLayouts';
import { MaltegoGraph } from './components/MaltegoGraph';
import { LocationInspector } from './components/LocationInspector';
import { NZLocationMap } from './components/NZLocationMap';
import { NoticesArchive, PropertiesTable } from './components/DataViews';
import { InvestigatorChat } from './components/InvestigatorChat';

type WorkspaceView = 'graph' | 'properties' | 'notices' | 'map';
type ScrapeCategory = 'all' | 'mortgagee' | 'abandoned' | 'unclaimed';

function formatClock(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('graph');

  // Scraper query state
  const [scrapeCategory, setScrapeCategory] = useState<ScrapeCategory>('all');
  const [scrapeYear, setScrapeYear] = useState<string>('2026');
  const [scrapeKeyword, setScrapeKeyword] = useState<string>('');
  const [scrapeLimit, setScrapeLimit] = useState<number>(12);

  // Live scraped dataset & Maltego graph state
  const [records, setRecords] = useState<PropertyRecord[]>([]);
  const [rawNodes, setRawNodes] = useState<GraphNode[]>([]);
  const [rawEdges, setRawEdges] = useState<GraphEdge[]>([]);
  const [layoutMode, setLayoutMode] = useState<GraphLayoutMode>('organic');
  const [lastScrapedAt, setLastScrapedAt] = useState<string>('');
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  const [scrapeWarnings, setScrapeWarnings] = useState<string[]>([]);
  const [isScraping, setIsScraping] = useState<boolean>(false);
  const [isPivoting, setIsPivoting] = useState<boolean>(false);

  // Entity & Region filters
  const [enabledTypes, setEnabledTypes] = useState<Set<EntityType>>(
    () => new Set(ENTITY_ORDER)
  );
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Selection & Location Dossier state
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [enrichingId, setEnrichingId] = useState<string | null>(null);

  // Investigator Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatBusy, setChatBusy] = useState<boolean>(false);

  const applyScrapePayload = useCallback(
    (data: ScrapeResponse, merge = false) => {
      setLastScrapedAt(data.scrapedAt);
      setScrapeWarnings(data.warnings || []);

      if (!merge) {
        const laidOut = computeGraphLayout(data.nodes, data.edges, layoutMode);
        setRecords(data.records);
        setRawNodes(laidOut);
        setRawEdges(data.edges);
        if (data.records.length > 0) {
          setSelectedPropertyId(data.records[0].id);
          setSelectedNodeId(`prop:${data.records[0].id}`);
        } else {
          setSelectedPropertyId(null);
          setSelectedNodeId(null);
        }
        return;
      }

      // Merge newly pivoted records & graph entities with existing workspace
      setRecords((prev) => {
        const map = new Map(prev.map((r) => [r.id, r]));
        for (const r of data.records) {
          if (!map.has(r.id)) map.set(r.id, r);
        }
        return [...map.values()];
      });

      setRawNodes((prevNodes) => {
        const nodeMap = new Map(prevNodes.map((n) => [n.id, n]));
        for (const n of data.nodes) {
          if (!nodeMap.has(n.id)) nodeMap.set(n.id, n);
        }
        const mergedNodes = [...nodeMap.values()];
        setRawEdges((prevEdges) => {
          const edgeMap = new Map(prevEdges.map((e) => [e.id, e]));
          for (const e of data.edges) {
            if (!edgeMap.has(e.id)) edgeMap.set(e.id, e);
          }
          return [...edgeMap.values()];
        });
        return computeGraphLayout(mergedNodes, [...rawEdges, ...data.edges], layoutMode);
      });
    },
    [layoutMode, rawEdges]
  );

  const runLiveScrape = useCallback(
    async (override?: { category?: ScrapeCategory; keyword?: string; year?: string; limit?: number }) => {
      setIsScraping(true);
      setScrapeError(null);
      try {
        const res = await fetch('/api/scrape', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: override?.category ?? scrapeCategory,
            keyword: override?.keyword ?? scrapeKeyword,
            year: override?.year ?? scrapeYear,
            limit: override?.limit ?? scrapeLimit,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Scrape failed (HTTP ${res.status})`);
        }
        applyScrapePayload(data as ScrapeResponse, false);
      } catch (err) {
        setScrapeError(err instanceof Error ? err.message : 'Unable to reach NZ Gazette scraper.');
      } finally {
        setIsScraping(false);
      }
    },
    [scrapeCategory, scrapeKeyword, scrapeYear, scrapeLimit, applyScrapePayload]
  );

  // Initial live scrape on mount
  useEffect(() => {
    void runLiveScrape({ category: 'all', year: '2026', keyword: '', limit: 12 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recompute positions when layout mode changes
  const handleLayoutChange = useCallback(
    (nextMode: GraphLayoutMode) => {
      setLayoutMode(nextMode);
      setRawNodes((prev) => computeGraphLayout(prev, rawEdges, nextMode, selectedNodeId));
    },
    [rawEdges, selectedNodeId]
  );

  const handleUpdateNodePosition = useCallback((nodeId: string, x: number, y: number) => {
    setRawNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, x, y } : n)));
  }, []);

  // Filter records & graph
  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (regionFilter !== 'all' && r.location.region.toLowerCase() !== regionFilter.toLowerCase()) {
        return false;
      }
      if (categoryFilter !== 'all' && r.category !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [records, regionFilter, categoryFilter]);

  const { visibleNodes, visibleEdges } = useMemo(() => {
    const allowedPropIds = new Set(filteredRecords.map((r) => r.id));
    const allowedNoticeIds = new Set(filteredRecords.map((r) => r.noticeNumber));
    const allowedRegions = new Set(filteredRecords.map((r) => r.location.region.toLowerCase()));

    const filteredNodes = rawNodes.filter((n) => {
      if (!enabledTypes.has(n.type)) return false;
      if (regionFilter === 'all' && categoryFilter === 'all') return true;
      if (n.type === 'region') {
        return allowedRegions.has(String(n.metadata.region || n.label).toLowerCase());
      }
      if (n.propertyId && allowedPropIds.has(n.propertyId)) return true;
      if (n.noticeId && allowedNoticeIds.has(n.noticeId)) return true;
      return false;
    });

    const nodeIdSet = new Set(filteredNodes.map((n) => n.id));
    const filteredEdges = rawEdges.filter((e) => nodeIdSet.has(e.source) && nodeIdSet.has(e.target));
    return { visibleNodes: filteredNodes, visibleEdges: filteredEdges };
  }, [rawNodes, rawEdges, enabledTypes, filteredRecords, regionFilter, categoryFilter]);

  const entityCounts = useMemo(() => {
    const counts: Record<EntityType, number> = {
      property: 0,
      notice: 0,
      mortgagee: 0,
      mortgagor: 0,
      solicitor: 0,
      region: 0,
      title: 0,
    };
    for (const n of rawNodes) {
      counts[n.type] += 1;
    }
    return counts;
  }, [rawNodes]);

  const regionList = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      counts.set(r.location.region, (counts.get(r.location.region) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [records]);

  const selectedNode = useMemo(
    () => rawNodes.find((n) => n.id === selectedNodeId) || null,
    [rawNodes, selectedNodeId]
  );

  const selectedRecord = useMemo(() => {
    if (selectedPropertyId) {
      return records.find((r) => r.id === selectedPropertyId) || null;
    }
    if (selectedNode?.propertyId) {
      return records.find((r) => r.id === selectedNode.propertyId) || null;
    }
    return null;
  }, [records, selectedPropertyId, selectedNode]);

  const handleSelectNode = (node: GraphNode | null) => {
    setSelectedNodeId(node ? node.id : null);
    setSelectedPropertyId(node?.propertyId || null);
  };

  const handleSelectProperty = (record: PropertyRecord) => {
    setSelectedPropertyId(record.id);
    setSelectedNodeId(`prop:${record.id}`);
  };

  const handleGenerateDossier = async (record: PropertyRecord) => {
    setEnrichingId(record.id);
    try {
      const res = await fetch('/api/enrich-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ record }),
      });
      const data = (await res.json()) as { dossier?: LocationDossier; error?: string };
      if (!res.ok || !data.dossier) {
        throw new Error(data.error || 'Could not generate location dossier.');
      }
      setRecords((prev) =>
        prev.map((r) =>
          r.id === record.id ? { ...r, aiEnriched: true, locationDossier: data.dossier } : r
        )
      );
    } catch (err) {
      setScrapeError(err instanceof Error ? err.message : 'Location enrichment error.');
    } finally {
      setEnrichingId(null);
    }
  };

  const handlePivotTransform = async (query: string) => {
    if (!query.trim()) return;
    setIsPivoting(true);
    setScrapeError(null);
    try {
      const res = await fetch('/api/transform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, year: 'all' }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Transform failed.');
      }
      applyScrapePayload(data as ScrapeResponse, true);
    } catch (err) {
      setScrapeError(err instanceof Error ? err.message : 'Pivot transform failed.');
    } finally {
      setIsPivoting(false);
    }
  };

  const handleSendChat = async (text: string) => {
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: formatClock(),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setChatBusy(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: chatMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          records,
          selectedNodeLabel: selectedNode ? String(selectedNode.metadata.fullLabel || selectedNode.label) : undefined,
          selectedPropertyId: selectedRecord?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Investigator chat failed.');
      }

      if (data.scrapeResult) {
        applyScrapePayload(data.scrapeResult as ScrapeResponse, false);
        setRegionFilter('all');
        setCategoryFilter('all');
      }

      if (data.dossierUpdate?.propertyId && data.dossierUpdate?.dossier) {
        setRecords((prev) =>
          prev.map((r) =>
            r.id === data.dossierUpdate.propertyId
              ? { ...r, aiEnriched: true, locationDossier: data.dossierUpdate.dossier }
              : r
          )
        );
        setSelectedPropertyId(data.dossierUpdate.propertyId);
        setSelectedNodeId(`prop:${data.dossierUpdate.propertyId}`);
      }

      // Apply focus / filter actions automatically
      const actions = (data.actions || []) as ChatGraphAction[];
      for (const act of actions) {
        if (act.type === 'focus_node' && typeof act.payload.propertyId === 'string') {
          setSelectedPropertyId(act.payload.propertyId);
          setSelectedNodeId(`prop:${act.payload.propertyId}`);
        } else if (act.type === 'filter_region' && typeof act.payload.region === 'string') {
          setRegionFilter(act.payload.region);
        } else if (act.type === 'filter_category' && typeof act.payload.category === 'string') {
          setCategoryFilter(act.payload.category);
        }
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply || 'No response received.',
        timestamp: formatClock(),
        actions,
        sources: data.sources || [],
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `e-${Date.now()}`,
        role: 'assistant',
        content: `Error: ${err instanceof Error ? err.message : 'Unable to reach investigator service.'}`,
        timestamp: formatClock(),
      };
      setChatMessages((prev) => [...prev, errMsg]);
    } finally {
      setChatBusy(false);
    }
  };

  const handleRunGraphTransform = (node: GraphNode, transformType: 'enrich' | 'pivot' | 'ask') => {
    const fullLabel = String(node.metadata.fullLabel || node.label);
    if (transformType === 'enrich' && node.propertyId) {
      const rec = records.find((r) => r.id === node.propertyId);
      if (rec) void handleGenerateDossier(rec);
    } else if (transformType === 'pivot') {
      void handlePivotTransform(fullLabel);
    } else if (transformType === 'ask') {
      void handleSendChat(
        `Give me a full OSINT and location breakdown for ${fullLabel} (${ENTITY_SPECS[node.type].label}).`
      );
    }
  };

  const handleTriggerChatAction = (action: ChatGraphAction) => {
    if (action.type === 'focus_node' || action.type === 'location_dossier') {
      const propId = typeof action.payload.propertyId === 'string' ? action.payload.propertyId : null;
      if (propId) {
        setSelectedPropertyId(propId);
        setSelectedNodeId(`prop:${propId}`);
        setActiveView('graph');
      }
    } else if (action.type === 'filter_region' && typeof action.payload.region === 'string') {
      setRegionFilter(action.payload.region);
    } else if (action.type === 'filter_category' && typeof action.payload.category === 'string') {
      setCategoryFilter(action.payload.category);
    }
  };

  const handleExportJson = () => {
    const payload = {
      app: 'ABANDONED MANSIONS',
      source: 'https://gazette.govt.nz/',
      exportedAt: new Date().toISOString(),
      records: filteredRecords,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `abandoned-mansions-nz-gazette-${scrapeYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleEntityType = (type: EntityType) => {
    setEnabledTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        if (next.size > 1) next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  };

  const navItems: Array<{ id: WorkspaceView; label: string }> = [
    { id: 'graph', label: 'Graph' },
    { id: 'properties', label: 'Properties' },
    { id: 'notices', label: 'Notices' },
    { id: 'map', label: 'Location Map' },
  ];

  return (
    <div className="h-screen flex flex-col bg-[#0B0F17] text-slate-100 overflow-hidden">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="flex items-center justify-between gap-8 px-5 h-14 bg-[#0E1420] border-b border-slate-800 shrink-0">
        {/* Zone 1: Single-line Wordmark */}
        <a
          href="#graph"
          onClick={(e) => {
            e.preventDefault();
            setActiveView('graph');
          }}
          className="font-display text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          ABANDONED MANSIONS
        </a>

        {/* Zone 2: 4 Clean Single-Line Nav Links */}
        <nav className="flex items-center gap-6 text-sm font-medium" aria-label="Workspace views">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === item.id
                  ? 'border-amber-400 text-slate-100'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            disabled={isScraping}
            onClick={() => void runLiveScrape()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw size={13} className={isScraping ? 'animate-spin' : ''} />
            <span>{isScraping ? 'Scraping...' : 'Run Scrape'}</span>
          </button>
        </div>
      </header>

      {/* Main 3-Pane Maltego Workbench */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Rail: NZ Gazette Scrape Controls & Maltego Entity Palette */}
        <aside className="w-full lg:w-[264px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-[#0E1420] overflow-y-auto p-4 space-y-6">
          {/* Live Scraper Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runLiveScrape();
            }}
            className="space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-200">NZ Gazette Scraper</h2>
              <span className="text-[11px] font-mono text-slate-500">gazette.govt.nz</span>
            </div>

            <div className="space-y-1">
              <label htmlFor="scrape-category" className="block text-[11px] text-slate-400">
                Notice Scope
              </label>
              <select
                id="scrape-category"
                value={scrapeCategory}
                onChange={(e) => setScrapeCategory(e.target.value as ScrapeCategory)}
                className="w-full px-2.5 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-amber-500/60"
              >
                <option value="all">All Distressed Properties</option>
                <option value="mortgagee">Mortgagee Possession & Sales</option>
                <option value="abandoned">Abandoned & Disclaimed (Crown)</option>
                <option value="unclaimed">Unclaimed Properties</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label htmlFor="scrape-year" className="block text-[11px] text-slate-400">
                  Year
                </label>
                <select
                  id="scrape-year"
                  value={scrapeYear}
                  onChange={(e) => setScrapeYear(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-amber-500/60"
                >
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                  <option value="all">All Years</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="scrape-limit" className="block text-[11px] text-slate-400">
                  Max Notices
                </label>
                <select
                  id="scrape-limit"
                  value={scrapeLimit}
                  onChange={(e) => setScrapeLimit(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-amber-500/60"
                >
                  <option value={8}>8</option>
                  <option value={12}>12</option>
                  <option value={16}>16</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="scrape-keyword" className="block text-[11px] text-slate-400">
                Keyword or Location
              </label>
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  id="scrape-keyword"
                  type="text"
                  value={scrapeKeyword}
                  onChange={(e) => setScrapeKeyword(e.target.value)}
                  placeholder="e.g. Auckland, Tapu, ANZ..."
                  className="w-full pl-8 pr-2.5 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/60"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={isScraping}
                className="flex-1 px-3 py-2 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isScraping ? 'Fetching Notices...' : 'Fetch Live Notices'}
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                disabled={filteredRecords.length === 0}
                className="p-2 rounded-md border border-slate-800 text-slate-400 hover:text-slate-100 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                title="Export JSON dataset"
                aria-label="Export JSON dataset"
              >
                <Download size={14} />
              </button>
            </div>
          </form>

          {/* Maltego Entity Palette */}
          <div className="pt-4 border-t border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-200">Entity Palette</h2>
              {enabledTypes.size < ENTITY_ORDER.length && (
                <button
                  type="button"
                  onClick={() => setEnabledTypes(new Set(ENTITY_ORDER))}
                  className="text-[11px] text-amber-400 hover:underline cursor-pointer"
                >
                  Show All
                </button>
              )}
            </div>
            <div className="space-y-1">
              {ENTITY_ORDER.map((type) => {
                const spec = ENTITY_SPECS[type];
                const active = enabledTypes.has(type);
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => toggleEntityType(type)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0B0F17] text-slate-200 border border-slate-800'
                        : 'text-slate-500 border border-transparent hover:text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: active ? spec.stroke : '#334155' }}
                      />
                      <span className="truncate">{spec.plural}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">
                      {entityCounts[type]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Region Filter */}
          <div className="pt-4 border-t border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-200">Regions</h2>
              {(regionFilter !== 'all' || categoryFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setRegionFilter('all');
                    setCategoryFilter('all');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:underline cursor-pointer"
                >
                  <RotateCcw size={10} />
                  <span>Reset</span>
                </button>
              )}
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setRegionFilter('all')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs cursor-pointer ${
                  regionFilter === 'all'
                    ? 'bg-slate-800/90 text-amber-300 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>All New Zealand</span>
                <span className="font-mono tabular-nums text-[11px]">{records.length}</span>
              </button>
              {regionList.map(([reg, count]) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter(reg)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs cursor-pointer ${
                    regionFilter.toLowerCase() === reg.toLowerCase()
                      ? 'bg-slate-800/90 text-amber-300 font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="truncate">{reg}</span>
                  <span className="font-mono tabular-nums text-[11px]">{count}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Quiet Scrape Timestamp */}
          {lastScrapedAt && (
            <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-500 space-y-0.5">
              <div>Last synced from NZ Gazette</div>
              <div className="font-mono tabular-nums text-slate-400">
                {new Date(lastScrapedAt).toLocaleTimeString()} · {records.length} notices
              </div>
            </div>
          )}
        </aside>

        {/* Center Main Stage + Collapsible Location Inspector */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {scrapeError && (
            <div className="px-4 py-2.5 bg-red-950/70 border-b border-red-800/70 flex items-center justify-between gap-4 text-xs text-red-200">
              <span>{scrapeError}</span>
              <button
                type="button"
                onClick={() => setScrapeError(null)}
                className="text-red-300 hover:text-white underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {scrapeWarnings.length > 0 && !scrapeError && (
            <div className="px-4 py-2 bg-amber-950/40 border-b border-amber-800/50 flex items-center justify-between gap-4 text-xs text-amber-200">
              <span>{scrapeWarnings[0]}</span>
              <button
                type="button"
                onClick={() => setScrapeWarnings([])}
                className="text-amber-300 hover:text-white underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeView === 'graph' && (
            <MaltegoGraph
              nodes={visibleNodes}
              edges={visibleEdges}
              selectedNodeId={selectedNodeId}
              layoutMode={layoutMode}
              loading={isScraping}
              onSelectNode={handleSelectNode}
              onChangeLayout={handleLayoutChange}
              onUpdateNodePosition={handleUpdateNodePosition}
              onRunTransform={handleRunGraphTransform}
            />
          )}

          {activeView === 'properties' && (
            <PropertiesTable
              records={filteredRecords}
              selectedPropertyId={selectedPropertyId}
              loading={isScraping}
              onSelectProperty={handleSelectProperty}
              onFocusInGraph={(rec) => {
                handleSelectProperty(rec);
                setActiveView('graph');
              }}
            />
          )}

          {activeView === 'notices' && (
            <NoticesArchive
              records={filteredRecords}
              selectedPropertyId={selectedPropertyId}
              loading={isScraping}
              onSelectProperty={handleSelectProperty}
              onFocusInGraph={(rec) => {
                handleSelectProperty(rec);
                setActiveView('graph');
              }}
            />
          )}

          {activeView === 'map' && (
            <NZLocationMap
              records={filteredRecords}
              selectedPropertyId={selectedPropertyId}
              onSelectProperty={handleSelectProperty}
              onGenerateDossier={(rec) => void handleGenerateDossier(rec)}
              onFocusInGraph={(rec) => {
                handleSelectProperty(rec);
                setActiveView('graph');
              }}
            />
          )}

          {/* Bottom Docked Property & Location Intelligence Inspector */}
          {(selectedRecord || selectedNode) && (
            <LocationInspector
              record={selectedRecord}
              selectedNode={selectedNode}
              enrichingId={enrichingId}
              pivoting={isPivoting}
              onClose={() => {
                setSelectedNodeId(null);
                setSelectedPropertyId(null);
              }}
              onGenerateDossier={(rec) => void handleGenerateDossier(rec)}
              onPivotQuery={(q) => void handlePivotTransform(q)}
              onAskAboutProperty={(rec) =>
                void handleSendChat(
                  `Provide detailed location intelligence, legal status, and next due diligence steps for ${rec.address} (${rec.noticeNumber}).`
                )
              }
            />
          )}
        </main>

        {/* Right Rail: Live OSINT Investigator Chatbot */}
        <InvestigatorChat
          messages={chatMessages}
          busy={chatBusy}
          selectedContextLabel={
            selectedRecord
              ? `${selectedRecord.address.split('|')[0].trim()} (${selectedRecord.noticeNumber})`
              : selectedNode
                ? String(selectedNode.metadata.fullLabel || selectedNode.label)
                : null
          }
          onSendMessage={(text) => void handleSendChat(text)}
          onClearChat={() => setChatMessages([])}
          onTriggerAction={handleTriggerChatAction}
        />
      </div>
    </div>
  );
}

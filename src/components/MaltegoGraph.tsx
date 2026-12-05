import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Compass,
  ExternalLink,
  FileText,
  Landmark,
  Maximize2,
  MessageSquare,
  Scale,
  Search,
  Sparkles,
  User,
  ZoomIn,
  ZoomOut,
  FileKey2,
} from 'lucide-react';
import type { EntityType, GraphEdge, GraphLayoutMode, GraphNode } from '../types/osint';
import { ENTITY_SPECS } from '../utils/graphLayouts';

interface MaltegoGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeId: string | null;
  layoutMode: GraphLayoutMode;
  loading: boolean;
  onSelectNode: (node: GraphNode | null) => void;
  onChangeLayout: (mode: GraphLayoutMode) => void;
  onUpdateNodePosition: (nodeId: string, x: number, y: number) => void;
  onRunTransform: (node: GraphNode, transformType: 'enrich' | 'pivot' | 'ask') => void;
}

interface ContextMenuState {
  node: GraphNode;
  screenX: number;
  screenY: number;
}

function renderEntityGlyph(type: EntityType, color: string) {
  const props = { size: 15, strokeWidth: 1.8, color };
  switch (type) {
    case 'property':
      return <Building2 {...props} />;
    case 'notice':
      return <FileText {...props} />;
    case 'mortgagee':
      return <Landmark {...props} />;
    case 'mortgagor':
      return <User {...props} />;
    case 'solicitor':
      return <Scale {...props} />;
    case 'region':
      return <Compass {...props} />;
    case 'title':
      return <FileKey2 {...props} />;
  }
}

export const MaltegoGraph: React.FC<MaltegoGraphProps> = ({
  nodes,
  edges,
  selectedNodeId,
  layoutMode,
  loading,
  onSelectNode,
  onChangeLayout,
  onUpdateNodePosition,
  onRunTransform,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(0.88);
  const [isPanning, setIsPanning] = useState(false);
  const [panOrigin, setPanOrigin] = useState({ x: 0, y: 0 });
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [showEdgeLabels, setShowEdgeLabels] = useState(true);

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const activeFocusId = selectedNodeId || hoveredNodeId;
  const connectedIds = useMemo(() => {
    if (!activeFocusId) return null;
    const set = new Set<string>([activeFocusId]);
    for (const e of edges) {
      if (e.source === activeFocusId) set.add(e.target);
      if (e.target === activeFocusId) set.add(e.source);
    }
    return set;
  }, [activeFocusId, edges]);

  const fitToScreen = () => {
    if (!containerRef.current || nodes.length === 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x - 100);
      maxX = Math.max(maxX, n.x + 100);
      minY = Math.min(minY, n.y - 45);
      maxY = Math.max(maxY, n.y + 45);
    }
    const contentW = Math.max(300, maxX - minX);
    const contentH = Math.max(240, maxY - minY);
    const nextZoom = Math.min(1.05, Math.max(0.35, Math.min((rect.width - 72) / contentW, (rect.height - 96) / contentH)));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    setZoom(nextZoom);
    setPan({
      x: rect.width / 2 - midX * nextZoom,
      y: rect.height / 2 - midY * nextZoom,
    });
  };

  useEffect(() => {
    if (nodes.length > 0) {
      const timer = setTimeout(fitToScreen, 40);
      return () => clearTimeout(timer);
    }
  }, [nodes.length, layoutMode]);

  // Close context menu on outside click
  useEffect(() => {
    const close = () => setContextMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.09 : 0.91;
    setZoom((z) => Math.min(2.2, Math.max(0.28, Number((z * factor).toFixed(3)))));
  };

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    setContextMenu(null);
    setIsPanning(true);
    setPanOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (draggingNodeId && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const graphX = (e.clientX - rect.left - pan.x) / zoom;
      const graphY = (e.clientY - rect.top - pan.y) / zoom;
      onUpdateNodePosition(draggingNodeId, Math.round(graphX), Math.round(graphY));
      return;
    }
    if (isPanning) {
      setPan({ x: e.clientX - panOrigin.x, y: e.clientY - panOrigin.y });
    }
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    setDraggingNodeId(null);
  };

  const openContextMenu = (e: React.MouseEvent, node: GraphNode) => {
    e.preventDefault();
    e.stopPropagation();
    onSelectNode(node);
    const rect = containerRef.current?.getBoundingClientRect();
    const x = rect ? e.clientX - rect.left : e.clientX;
    const y = rect ? e.clientY - rect.top : e.clientY;
    setContextMenu({
      node,
      screenX: Math.min(x, (rect?.width || 600) - 240),
      screenY: Math.min(y, (rect?.height || 450) - 210),
    });
  };

  const layouts: Array<{ id: GraphLayoutMode; label: string }> = [
    { id: 'organic', label: 'Organic' },
    { id: 'hierarchical', label: 'Hierarchical' },
    { id: 'radial', label: 'Radial' },
    { id: 'regional', label: 'Regional' },
  ];

  const selectedNode = selectedNodeId ? nodeById.get(selectedNodeId) || null : null;

  return (
    <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden maltego-grid-bg select-none">
      {/* Compact Maltego Graph Toolbar */}
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 bg-[#0E1420]/95 border-b border-slate-800/90 z-10">
        <div className="flex items-center gap-1 p-0.5 bg-[#0B0F17] border border-slate-800 rounded-md">
          {layouts.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => onChangeLayout(l.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layoutMode === l.id
                  ? 'bg-slate-800 text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-400">
          <div className="hidden xl:flex items-center gap-2 font-mono tabular-nums text-slate-400">
            <span>{nodes.length} entities</span>
            <span aria-hidden="true">·</span>
            <span>{edges.length} links</span>
            <span aria-hidden="true">·</span>
            <span>{Math.round(zoom * 100)}%</span>
          </div>

          <button
            type="button"
            onClick={() => setShowEdgeLabels((v) => !v)}
            className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showEdgeLabels
                ? 'border-slate-700 bg-slate-800/70 text-slate-200'
                : 'border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            Link Labels
          </button>

          {selectedNode && (
            <button
              type="button"
              onClick={() => onRunTransform(selectedNode, 'pivot')}
              className="px-2.5 py-1 text-xs font-medium rounded border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pivot Transform
            </button>
          )}

          <div className="flex items-center border border-slate-800 rounded-md overflow-hidden bg-[#0B0F17]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z * 1.15).toFixed(2))))}
              className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors cursor-pointer"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.28, Number((z * 0.87).toFixed(2))))}
              className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 border-x border-slate-800 transition-colors cursor-pointer"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut size={14} />
            </button>
            <button
              type="button"
              onClick={fitToScreen}
              className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors cursor-pointer"
              title="Fit graph to view"
              aria-label="Fit graph to view"
            >
              <Maximize2 size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Interactive SVG Canvas */}
      <div
        ref={containerRef}
        className={`relative flex-1 min-h-[380px] overflow-hidden ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        onWheel={handleWheel}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onClick={() => {
          if (!draggingNodeId) onSelectNode(null);
        }}
      >
        {loading && nodes.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-300">
            <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-400 rounded-full animate-spin" />
            <p className="text-sm font-medium">Scraping live property notices from gazette.govt.nz</p>
            <p className="text-xs text-slate-500">Extracting addresses, Records of Title, mortgagees, and coordinates</p>
          </div>
        ) : nodes.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center px-6">
            <p className="text-base font-medium text-slate-200">No entities match the current filter</p>
            <p className="text-sm text-slate-400 max-w-md">
              Adjust your region or entity filter in the left rail, or click Run Scrape to pull fresh notices from the New Zealand Gazette.
            </p>
          </div>
        ) : (
          <svg className="w-full h-full block">
            <defs>
              <marker
                id="arrow-default"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#475569" />
              </marker>
              <marker
                id="arrow-active"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#F59E0B" />
              </marker>
            </defs>

            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {/* Relationship Edges */}
              {edges.map((edge) => {
                const src = nodeById.get(edge.source);
                const tgt = nodeById.get(edge.target);
                if (!src || !tgt) return null;

                const isHighlighted =
                  !connectedIds ||
                  (activeFocusId && (edge.source === activeFocusId || edge.target === activeFocusId));
                const opacity = connectedIds ? (isHighlighted ? 0.95 : 0.14) : 0.55;

                // Subtle curved quadratic Bezier for Maltego clarity
                const midX = (src.x + tgt.x) / 2;
                const midY = (src.y + tgt.y) / 2;
                const dx = tgt.x - src.x;
                const dy = tgt.y - src.y;
                const offset = 16;
                const len = Math.sqrt(dx * dx + dy * dy) || 1;
                const ctrlX = midX - (dy / len) * offset;
                const ctrlY = midY + (dx / len) * offset;

                const labelX = 0.25 * src.x + 0.5 * ctrlX + 0.25 * tgt.x;
                const labelY = 0.25 * src.y + 0.5 * ctrlY + 0.25 * tgt.y;

                return (
                  <g key={edge.id} style={{ opacity, transition: 'opacity 150ms ease' }}>
                    <path
                      d={`M ${src.x} ${src.y} Q ${ctrlX} ${ctrlY} ${tgt.x} ${tgt.y}`}
                      fill="none"
                      stroke={isHighlighted && activeFocusId ? '#F59E0B' : '#475569'}
                      strokeWidth={isHighlighted && activeFocusId ? 1.8 : 1.1}
                      markerEnd={isHighlighted && activeFocusId ? 'url(#arrow-active)' : 'url(#arrow-default)'}
                    />
                    {showEdgeLabels && (zoom > 0.55 || (isHighlighted && activeFocusId)) && (
                      <text
                        x={labelX}
                        y={labelY - 4}
                        textAnchor="middle"
                        className="font-mono pointer-events-none"
                        fontSize="8.5"
                        fill={isHighlighted && activeFocusId ? '#FCD34D' : '#64748B'}
                      >
                        {edge.relation}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Maltego Entity Nodes */}
              {nodes.map((node) => {
                const spec = ENTITY_SPECS[node.type];
                const isSelected = node.id === selectedNodeId;
                const isDimmed = connectedIds ? !connectedIds.has(node.id) : false;
                const cardW = node.type === 'property' ? 196 : 168;
                const cardH = node.type === 'property' ? 56 : 48;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    style={{
                      opacity: isDimmed ? 0.22 : 1,
                      cursor: draggingNodeId === node.id ? 'grabbing' : 'pointer',
                      transition: draggingNodeId === node.id ? 'none' : 'opacity 150ms ease',
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (e.button === 0) {
                        setDraggingNodeId(node.id);
                      }
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setContextMenu(null);
                      onSelectNode(node);
                    }}
                    onContextMenu={(e) => openContextMenu(e, node)}
                    onMouseEnter={() => setHoveredNodeId(node.id)}
                    onMouseLeave={() => setHoveredNodeId(null)}
                  >
                    {/* Selection outer ring */}
                    {isSelected && (
                      <rect
                        x={-cardW / 2 - 4}
                        y={-cardH / 2 - 4}
                        width={cardW + 8}
                        height={cardH + 8}
                        rx={8}
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth={1.6}
                        strokeDasharray="4 3"
                      />
                    )}

                    {/* Node body */}
                    <rect
                      x={-cardW / 2}
                      y={-cardH / 2}
                      width={cardW}
                      height={cardH}
                      rx={6}
                      fill={spec.fill}
                      stroke={isSelected ? '#F59E0B' : spec.stroke}
                      strokeWidth={isSelected ? 1.8 : 1.15}
                    />

                    {/* Entity Icon Emblem */}
                    <circle
                      cx={-cardW / 2 + 22}
                      cy={0}
                      r={14}
                      fill="#0B0F17"
                      stroke={spec.stroke}
                      strokeWidth={1}
                    />
                    <g transform={`translate(${-cardW / 2 + 14.5}, -7.5)`}>
                      {renderEntityGlyph(node.type, spec.stroke)}
                    </g>

                    {/* Primary Entity Label */}
                    <text
                      x={-cardW / 2 + 44}
                      y={-4}
                      fill="#F1F5F9"
                      fontSize={node.type === 'property' ? '11.5' : '11'}
                      fontWeight="600"
                      className="pointer-events-none"
                    >
                      {node.label.length > 22 ? `${node.label.slice(0, 21)}…` : node.label}
                    </text>

                    {/* Sublabel / Metadata */}
                    <text
                      x={-cardW / 2 + 44}
                      y={12}
                      fill="#94A3B8"
                      fontSize="9.5"
                      className="font-mono pointer-events-none"
                    >
                      {node.sublabel.length > 24 ? `${node.sublabel.slice(0, 23)}…` : node.sublabel}
                    </text>

                    {/* Multi-link Hub Weight Marker */}
                    {node.weight > 1 && (
                      <g transform={`translate(${cardW / 2 - 14}, ${-cardH / 2 + 11})`}>
                        <rect x={-10} y={-8} width={20} height={15} rx={3} fill="#0B0F17" stroke={spec.stroke} strokeWidth={0.9} />
                        <text
                          x={0}
                          y={2.5}
                          textAnchor="middle"
                          fontSize="9"
                          fill={spec.stroke}
                          className="font-mono"
                        >
                          {node.weight}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        )}

        {/* Quiet usage hint bottom-left */}
        <div className="pointer-events-none absolute bottom-3 left-4 text-[11px] text-slate-500 font-mono">
          Drag nodes to arrange · Right-click any entity for Maltego transforms
        </div>

        {/* Maltego Right-Click Transform Menu */}
        {contextMenu && (
          <div
            className="absolute z-30 w-60 bg-[#111827] border border-slate-700 rounded-lg shadow-2xl py-1.5 text-xs"
            style={{ left: contextMenu.screenX, top: contextMenu.screenY }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-1.5 border-b border-slate-800">
              <div className="text-[11px] text-slate-400">{ENTITY_SPECS[contextMenu.node.type].label} Transforms</div>
              <div className="font-medium text-slate-100 truncate">
                {String(contextMenu.node.metadata.fullLabel || contextMenu.node.label)}
              </div>
            </div>

            {contextMenu.node.propertyId && (
              <button
                type="button"
                onClick={() => {
                  onRunTransform(contextMenu.node, 'enrich');
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Sparkles size={13} className="text-amber-400 shrink-0" />
                <span>Run Location Intelligence Dossier</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onRunTransform(contextMenu.node, 'pivot');
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Search size={13} className="text-sky-400 shrink-0" />
              <span>Pivot NZ Gazette for Linked Notices</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onRunTransform(contextMenu.node, 'ask');
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <MessageSquare size={13} className="text-emerald-400 shrink-0" />
              <span>Ask Investigator About Entity</span>
            </button>

            {typeof contextMenu.node.metadata.url === 'string' &&
              contextMenu.node.metadata.url.startsWith('https://gazette.govt.nz/') && (
                <a
                  href={contextMenu.node.metadata.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-slate-300 hover:bg-slate-800 border-t border-slate-800 mt-1 transition-colors"
                  onClick={() => setContextMenu(null)}
                >
                  <ExternalLink size={13} className="text-slate-400 shrink-0" />
                  <span>Open Official Gazette Notice</span>
                </a>
              )}
          </div>
        )}
      </div>
    </div>
  );
};

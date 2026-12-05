import type { EntityType, GraphEdge, GraphLayoutMode, GraphNode } from '../types/osint';

export interface EntityVisualSpec {
  label: string;
  plural: string;
  stroke: string;
  fill: string;
  accentText: string;
  shortCode: string;
}

export const ENTITY_SPECS: Record<EntityType, EntityVisualSpec> = {
  property: {
    label: 'Property',
    plural: 'Properties',
    stroke: '#F59E0B',
    fill: '#1C1912',
    accentText: 'text-amber-400',
    shortCode: 'PROP',
  },
  notice: {
    label: 'Gazette Notice',
    plural: 'Gazette Notices',
    stroke: '#38BDF8',
    fill: '#0E1924',
    accentText: 'text-sky-400',
    shortCode: 'GAZ',
  },
  mortgagee: {
    label: 'Mortgagee',
    plural: 'Mortgagees',
    stroke: '#EF4444',
    fill: '#211216',
    accentText: 'text-red-400',
    shortCode: 'LEND',
  },
  mortgagor: {
    label: 'Mortgagor',
    plural: 'Mortgagors',
    stroke: '#A78BFA',
    fill: '#181426',
    accentText: 'text-violet-400',
    shortCode: 'OWN',
  },
  solicitor: {
    label: 'Solicitor',
    plural: 'Solicitors',
    stroke: '#10B981',
    fill: '#0E1F1B',
    accentText: 'text-emerald-400',
    shortCode: 'LAW',
  },
  region: {
    label: 'NZ Region',
    plural: 'Regions',
    stroke: '#14B8A6',
    fill: '#0D1E21',
    accentText: 'text-teal-400',
    shortCode: 'REG',
  },
  title: {
    label: 'Record of Title',
    plural: 'Records of Title',
    stroke: '#94A3B8',
    fill: '#151B26',
    accentText: 'text-slate-300',
    shortCode: 'RT',
  },
};

export const ENTITY_ORDER: EntityType[] = [
  'property',
  'notice',
  'mortgagee',
  'mortgagor',
  'solicitor',
  'region',
  'title',
];

export function computeGraphLayout(
  inputNodes: GraphNode[],
  edges: GraphEdge[],
  mode: GraphLayoutMode,
  focusNodeId?: string | null
): GraphNode[] {
  if (inputNodes.length === 0) return [];
  const nodes = inputNodes.map((n) => ({ ...n }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const cx = 640;
  const cy = 410;

  if (mode === 'hierarchical') {
    const rowOrder: EntityType[] = [
      'region',
      'notice',
      'property',
      'mortgagee',
      'mortgagor',
      'solicitor',
      'title',
    ];
    const rowY: Record<EntityType, number> = {
      region: 90,
      notice: 220,
      property: 365,
      mortgagee: 510,
      mortgagor: 510,
      solicitor: 650,
      title: 650,
    };

    const grouped = new Map<number, GraphNode[]>();
    for (const type of rowOrder) {
      const y = rowY[type];
      const bucket = grouped.get(y) || [];
      bucket.push(...nodes.filter((n) => n.type === type));
      grouped.set(y, bucket);
    }

    for (const [y, rowNodes] of grouped.entries()) {
      const spacing = Math.min(210, Math.max(155, 1180 / Math.max(1, rowNodes.length)));
      const totalWidth = (rowNodes.length - 1) * spacing;
      const startX = cx - totalWidth / 2;
      rowNodes.forEach((n, idx) => {
        n.x = Math.round(startX + idx * spacing);
        n.y = y + (idx % 2 === 0 ? 0 : 18);
      });
    }
    return nodes;
  }

  if (mode === 'radial') {
    // Center on focused node or highest-degree hub
    const degree = new Map<string, number>();
    for (const e of edges) {
      degree.set(e.source, (degree.get(e.source) || 0) + 1);
      degree.set(e.target, (degree.get(e.target) || 0) + 1);
    }
    const centerNode =
      (focusNodeId ? byId.get(focusNodeId) : undefined) ||
      [...nodes].sort((a, b) => (degree.get(b.id) || 0) - (degree.get(a.id) || 0))[0];

    const visited = new Map<string, number>();
    const queue: Array<{ id: string; depth: number }> = [{ id: centerNode.id, depth: 0 }];
    visited.set(centerNode.id, 0);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const e of edges) {
        const nextId = e.source === curr.id ? e.target : e.target === curr.id ? e.source : null;
        if (nextId && !visited.has(nextId)) {
          visited.set(nextId, curr.depth + 1);
          queue.push({ id: nextId, depth: curr.depth + 1 });
        }
      }
    }

    const rings = new Map<number, GraphNode[]>();
    for (const n of nodes) {
      const d = visited.has(n.id) ? visited.get(n.id)! : 3;
      const list = rings.get(d) || [];
      list.push(n);
      rings.set(d, list);
    }

    for (const [depth, ringNodes] of rings.entries()) {
      if (depth === 0) {
        ringNodes[0].x = cx;
        ringNodes[0].y = cy;
        continue;
      }
      const radius = depth * 175 + Math.max(0, ringNodes.length - 8) * 10;
      ringNodes.forEach((n, i) => {
        const angle = (i / ringNodes.length) * Math.PI * 2 - Math.PI / 2;
        n.x = Math.round(cx + Math.cos(angle) * radius);
        n.y = Math.round(cy + Math.sin(angle) * radius);
      });
    }
    return nodes;
  }

  if (mode === 'regional') {
    const regions = nodes.filter((n) => n.type === 'region');
    const colSpacing = Math.max(260, Math.min(340, 1280 / Math.max(1, regions.length)));
    const startX = cx - ((regions.length - 1) * colSpacing) / 2;
    const regionX = new Map<string, number>();

    regions.forEach((r, idx) => {
      const x = Math.round(startX + idx * colSpacing);
      r.x = x;
      r.y = 100;
      regionX.set(r.id, x);
    });

    const propToRegX = new Map<string, number>();
    const laneCount = new Map<number, number>();

    nodes
      .filter((n) => n.type === 'property')
      .forEach((p) => {
        const regEdge = edges.find((e) => e.source === p.id && e.relation === 'LOCATED_IN');
        const rx = regEdge && regionX.has(regEdge.target) ? regionX.get(regEdge.target)! : cx;
        const count = laneCount.get(rx) || 0;
        laneCount.set(rx, count + 1);
        p.x = rx + (count % 2 === 0 ? -48 : 48);
        p.y = 225 + count * 125;
        propToRegX.set(p.id, rx);
      });

    const placed = new Set(nodes.filter((n) => n.type === 'region' || n.type === 'property').map((n) => n.id));
    let sat = 0;
    for (const n of nodes) {
      if (placed.has(n.id)) continue;
      sat += 1;
      const edge = edges.find((e) => e.source === n.id || e.target === n.id);
      const nbId = edge ? (edge.source === n.id ? edge.target : edge.source) : '';
      const nb = byId.get(nbId);
      const anchorX = nb && placed.has(nb.id) ? nb.x : cx;
      const anchorY = nb && placed.has(nb.id) ? nb.y : cy;
      const side = sat % 2 === 0 ? 1 : -1;
      n.x = Math.round(anchorX + side * (95 + (sat % 3) * 28));
      n.y = Math.round(anchorY + ((sat % 5) - 2) * 34);
      placed.add(n.id);
    }
    return nodes;
  }

  // Organic Force-Directed Relaxation (default Maltego layout)
  // Seed positions evenly on circle if all zeros
  const hasPositions = nodes.some((n) => n.x !== 0 || n.y !== 0);
  if (!hasPositions) {
    nodes.forEach((n, i) => {
      const angle = (i / nodes.length) * Math.PI * 2;
      const r = 180 + (i % 4) * 70;
      n.x = cx + Math.cos(angle) * r;
      n.y = cy + Math.sin(angle) * r;
    });
  }

  const iterations = 65;
  const repulsion = 24000;
  const springLength = 155;
  const springK = 0.045;
  const gravity = 0.012;

  for (let iter = 0; iter < iterations; iter++) {
    const disp = new Map<string, { dx: number; dy: number }>();
    for (const n of nodes) disp.set(n.id, { dx: 0, dy: 0 });

    // Repulsion between all pairs
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        const distSq = dx * dx + dy * dy + 1;
        const dist = Math.sqrt(distSq);
        const minDist = a.type === 'property' || b.type === 'property' ? 140 : 115;
        let force = repulsion / distSq;
        if (dist < minDist) {
          force += (minDist - dist) * 1.4;
        }
        dx = (dx / dist) * force;
        dy = (dy / dist) * force;
        disp.get(a.id)!.dx += dx;
        disp.get(a.id)!.dy += dy;
        disp.get(b.id)!.dx -= dx;
        disp.get(b.id)!.dy -= dy;
      }
    }

    // Spring attraction along edges
    for (const e of edges) {
      const a = byId.get(e.source);
      const b = byId.get(e.target);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const force = (dist - springLength) * springK;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      disp.get(a.id)!.dx += fx;
      disp.get(a.id)!.dy += fy;
      disp.get(b.id)!.dx -= fx;
      disp.get(b.id)!.dy -= fy;
    }

    // Gentle center pull and damped position update
    const cooling = 1 - iter / (iterations * 1.15);
    for (const n of nodes) {
      const d = disp.get(n.id)!;
      d.dx += (cx - n.x) * gravity;
      d.dy += (cy - n.y) * gravity;
      const maxStep = 28 * cooling;
      const mag = Math.sqrt(d.dx * d.dx + d.dy * d.dy) || 1;
      const step = Math.min(mag, maxStep);
      n.x += (d.dx / mag) * step;
      n.y += (d.dy / mag) * step;
    }
  }

  for (const n of nodes) {
    n.x = Math.round(n.x);
    n.y = Math.round(n.y);
  }
  return nodes;
}

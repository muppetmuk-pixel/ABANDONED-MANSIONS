import React, { useMemo, useState } from 'react';
import { ExternalLink, MapPin, Sparkles } from 'lucide-react';
import type { PropertyRecord } from '../types/osint';

interface NZLocationMapProps {
  records: PropertyRecord[];
  selectedPropertyId: string | null;
  onSelectProperty: (record: PropertyRecord) => void;
  onGenerateDossier: (record: PropertyRecord) => void;
  onFocusInGraph: (record: PropertyRecord) => void;
}

// Accurate equirectangular projection calibrated for Aotearoa New Zealand
// Bounds: lat [-34.0 .. -47.6], lng [165.8 .. 179.0]
const MIN_LNG = 165.8;
const MAX_LNG = 179.0;
const MAX_LAT = -34.0;
const MIN_LAT = -47.6;
const SVG_W = 540;
const SVG_H = 660;

function project(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * SVG_W;
  const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * SVG_H;
  return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
}

function buildCoastPath(coords: Array<[number, number]>): string {
  return (
    coords
      .map(([lat, lng], i) => {
        const pt = project(lat, lng);
        return `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`;
      })
      .join(' ') + ' Z'
  );
}

// Simplified authentic NZ coastline polygons (North Island, South Island, Stewart Island)
const NORTH_ISLAND: Array<[number, number]> = [
  [-34.43, 172.68], [-34.40, 173.02], [-34.98, 173.40], [-35.24, 174.16],
  [-35.84, 174.52], [-36.25, 174.78], [-36.68, 174.76], [-36.88, 174.98],
  [-36.50, 175.46], [-36.75, 175.82], [-37.40, 175.95], [-37.72, 176.35],
  [-37.98, 177.22], [-37.54, 177.98], [-37.69, 178.55], [-38.30, 178.32],
  [-38.69, 178.02], [-39.12, 177.88], [-39.06, 177.10], [-39.50, 176.92],
  [-39.88, 177.00], [-40.48, 176.62], [-41.15, 176.02], [-41.61, 175.29],
  [-41.36, 174.82], [-41.29, 174.66], [-40.82, 175.05], [-40.30, 175.22],
  [-39.88, 174.92], [-39.54, 174.16], [-39.26, 173.76], [-39.02, 174.06],
  [-38.68, 174.62], [-38.12, 174.72], [-37.65, 174.82], [-37.35, 174.68],
  [-36.98, 174.48], [-36.40, 174.10], [-35.98, 173.76], [-35.50, 173.36],
  [-35.15, 173.12], [-34.62, 172.80],
];

const SOUTH_ISLAND: Array<[number, number]> = [
  [-40.50, 172.70], [-40.78, 173.02], [-41.25, 173.26], [-40.92, 173.95],
  [-41.25, 174.36], [-41.74, 174.28], [-42.40, 173.70], [-42.95, 173.28],
  [-43.52, 172.76], [-43.82, 173.12], [-43.92, 172.70], [-44.40, 171.26],
  [-45.10, 170.98], [-45.88, 170.72], [-46.12, 170.18], [-46.62, 169.46],
  [-46.66, 168.84], [-46.58, 168.32], [-46.34, 167.86], [-46.22, 166.96],
  [-45.85, 166.46], [-45.25, 166.85], [-44.58, 167.72], [-43.90, 168.86],
  [-43.18, 170.20], [-42.46, 171.20], [-41.75, 171.56], [-41.10, 172.10],
];

const STEWART_ISLAND: Array<[number, number]> = [
  [-46.72, 167.96], [-46.92, 168.22], [-47.24, 167.75], [-47.18, 167.44], [-46.84, 167.66],
];

const MAJOR_CITIES: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'Whangārei', lat: -35.7275, lng: 174.3166 },
  { name: 'Auckland', lat: -36.8485, lng: 174.7633 },
  { name: 'Hamilton', lat: -37.7870, lng: 175.2793 },
  { name: 'Tauranga', lat: -37.6878, lng: 176.1651 },
  { name: 'Napier', lat: -39.4928, lng: 176.9120 },
  { name: 'Wellington', lat: -41.2865, lng: 174.7762 },
  { name: 'Nelson', lat: -41.2706, lng: 173.2840 },
  { name: 'Christchurch', lat: -43.5321, lng: 172.6362 },
  { name: 'Queenstown', lat: -45.0312, lng: 168.6626 },
  { name: 'Dunedin', lat: -45.8788, lng: 170.5028 },
  { name: 'Invercargill', lat: -46.4132, lng: 168.3538 },
];

export const NZLocationMap: React.FC<NZLocationMapProps> = ({
  records,
  selectedPropertyId,
  onSelectProperty,
  onGenerateDossier,
  onFocusInGraph,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const northPath = useMemo(() => buildCoastPath(NORTH_ISLAND), []);
  const southPath = useMemo(() => buildCoastPath(SOUTH_ISLAND), []);
  const stewartPath = useMemo(() => buildCoastPath(STEWART_ISLAND), []);

  const selected = useMemo(
    () => records.find((r) => r.id === selectedPropertyId) || records[0] || null,
    [records, selectedPropertyId]
  );

  const regionSummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) {
      map.set(r.location.region, (map.get(r.location.region) || 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [records]);

  const pinColor = (cat: PropertyRecord['category']) => {
    switch (cat) {
      case 'mortgagee_possession':
      case 'mortgagee_sale':
        return '#F59E0B';
      case 'abandoned_disclaimed':
      case 'rating_sale':
        return '#EF4444';
      case 'unclaimed_property':
        return '#38BDF8';
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-[#090D14]">
      {/* Geospatial SVG Radar Projection */}
      <div className="relative flex-1 min-h-[420px] flex items-center justify-center p-4 overflow-hidden maltego-grid-bg">
        <div className="absolute top-4 left-4 text-xs text-slate-400">
          <div className="font-semibold text-slate-200">New Zealand Property Coordinates</div>
          <div className="font-mono text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {records.length} plotted parcels · WGS84 projection
          </div>
        </div>

        {/* Legend */}
        <div className="absolute bottom-4 left-4 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span>Mortgagee Possession / Sale</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <span>Abandoned / Disclaimed</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
            <span>Unclaimed Property</span>
          </span>
        </div>

        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="h-full max-h-[640px] w-auto max-w-full"
          role="img"
          aria-label="New Zealand Geospatial Property Distribution Map"
        >
          {/* Lat/Lng Graticule Lines */}
          {[-36, -38, -40, -42, -44, -46].map((lat) => {
            const p1 = project(lat, MIN_LNG);
            const p2 = project(lat, MAX_LNG);
            return (
              <g key={`lat-${lat}`}>
                <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#1E293B" strokeDasharray="3 4" strokeWidth={0.8} />
                <text x={8} y={p1.y - 3} fontSize="9" fill="#475569" className="font-mono">
                  {Math.abs(lat)}°S
                </text>
              </g>
            );
          })}
          {[168, 170, 172, 174, 176, 178].map((lng) => {
            const p1 = project(MAX_LAT, lng);
            const p2 = project(MIN_LAT, lng);
            return (
              <g key={`lng-${lng}`}>
                <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#1E293B" strokeDasharray="3 4" strokeWidth={0.8} />
                <text x={p1.x + 3} y={SVG_H - 8} fontSize="9" fill="#475569" className="font-mono">
                  {lng}°E
                </text>
              </g>
            );
          })}

          {/* NZ Landmasses */}
          <path d={northPath} fill="#141D2E" stroke="#334155" strokeWidth={1.2} />
          <path d={southPath} fill="#141D2E" stroke="#334155" strokeWidth={1.2} />
          <path d={stewartPath} fill="#141D2E" stroke="#334155" strokeWidth={1.1} />

          {/* Major City Reference Labels */}
          {MAJOR_CITIES.map((city) => {
            const pt = project(city.lat, city.lng);
            return (
              <g key={city.name} className="pointer-events-none">
                <circle cx={pt.x} cy={pt.y} r={1.8} fill="#64748B" />
                <text x={pt.x + 5} y={pt.y + 3} fontSize="9" fill="#64748B">
                  {city.name}
                </text>
              </g>
            );
          })}

          {/* Scraped Property Pins */}
          {records.map((rec) => {
            const pt = project(rec.location.latitude, rec.location.longitude);
            const isSelected = selected?.id === rec.id;
            const isHovered = hoveredId === rec.id;
            const color = pinColor(rec.category);
            return (
              <g
                key={rec.id}
                transform={`translate(${pt.x}, ${pt.y})`}
                className="cursor-pointer"
                onClick={() => onSelectProperty(rec)}
                onMouseEnter={() => setHoveredId(rec.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                {isSelected && (
                  <circle r={13} fill="none" stroke={color} strokeWidth={1.2} strokeDasharray="3 2" opacity={0.9} />
                )}
                <circle
                  r={isSelected || isHovered ? 6.5 : 4.8}
                  fill={color}
                  stroke="#090D14"
                  strokeWidth={1.5}
                />
                {(isSelected || isHovered) && (
                  <g transform="translate(10, -14)">
                    <rect x={0} y={0} width={166} height={24} rx={4} fill="#0F172A" stroke={color} strokeWidth={0.9} />
                    <text x={7} y={15} fontSize="9.5" fill="#F8FAFC" fontWeight="500">
                      {rec.address.slice(0, 26)}
                      {rec.address.length > 26 ? '…' : ''}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Location Breakdown Side Column */}
      <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#0E1420] overflow-y-auto p-4 space-y-5">
        {selected ? (
          <div className="space-y-3">
            <div className="text-xs text-slate-400">
              <span className="text-amber-400 font-medium">{selected.categoryLabel}</span>
              <span className="mx-1.5">·</span>
              <span className="font-mono text-sky-400">{selected.noticeNumber}</span>
            </div>
            <h3 className="text-sm font-semibold text-slate-100 leading-snug">{selected.address}</h3>
            <dl className="space-y-1.5 text-xs pt-1">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Region</dt>
                <dd className="text-slate-200">{selected.location.region}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">District</dt>
                <dd className="text-slate-200 text-right">{selected.location.district}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Land District</dt>
                <dd className="text-slate-200">{selected.location.landDistrict}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Coordinates</dt>
                <dd className="font-mono text-amber-300">
                  {selected.location.latitude.toFixed(5)}, {selected.location.longitude.toFixed(5)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Record of Title</dt>
                <dd className="font-mono text-slate-200 text-right">
                  {selected.recordsOfTitle.join(', ') || 'See notice'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Mortgagee</dt>
                <dd className="text-slate-200 text-right truncate max-w-[160px]">{selected.mortgagee}</dd>
              </div>
            </dl>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => onGenerateDossier(selected)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                <Sparkles size={13} />
                <span>Location Dossier</span>
              </button>
              <button
                type="button"
                onClick={() => onFocusInGraph(selected)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                Open in Graph
              </button>
            </div>

            <div className="flex items-center gap-4 pt-1 text-xs">
              {selected.noticeUrl.startsWith('https://gazette.govt.nz/') && (
                <a
                  href={selected.noticeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                >
                  <span>NZ Gazette</span>
                  <ExternalLink size={11} />
                </a>
              )}
              {selected.location.googleMapsUrl.startsWith('https://www.google.com/maps/') && (
                <a
                  href={selected.location.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-amber-400 hover:underline"
                >
                  <MapPin size={11} />
                  <span>Google Maps</span>
                </a>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400">Select a pin on the map to inspect its location coordinates and title details.</p>
        )}

        <div className="pt-4 border-t border-slate-800 space-y-2">
          <h4 className="text-xs font-semibold text-slate-300">Regional Distribution</h4>
          <div className="space-y-1.5">
            {regionSummary.map(([region, count]) => (
              <div key={region} className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{region}</span>
                <span className="font-mono tabular-nums text-slate-400">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

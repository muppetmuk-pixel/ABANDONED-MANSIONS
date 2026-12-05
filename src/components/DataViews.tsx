import React, { useMemo, useState } from 'react';
import { ExternalLink, MapPin, Search } from 'lucide-react';
import type { PropertyRecord } from '../types/osint';

interface DataViewProps {
  records: PropertyRecord[];
  selectedPropertyId: string | null;
  loading: boolean;
  onSelectProperty: (record: PropertyRecord) => void;
  onFocusInGraph: (record: PropertyRecord) => void;
}

export const PropertiesTable: React.FC<DataViewProps> = ({
  records,
  selectedPropertyId,
  loading,
  onSelectProperty,
  onFocusInGraph,
}) => {
  const [filterText, setFilterText] = useState('');

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) =>
      [
        r.address,
        r.location.region,
        r.location.district,
        r.noticeNumber,
        r.mortgagee,
        r.mortgagor,
        r.recordsOfTitle.join(' '),
        r.categoryLabel,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [records, filterText]);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#0B0F17] overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-slate-800 bg-[#0E1420]">
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="text-sm font-semibold text-slate-100">Scraped Properties</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{filtered.length} records</span>
        </div>
        <div className="relative w-64">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter address, title, lender..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0B0F17] border border-slate-800 rounded-md text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/60"
          />
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {loading && records.length === 0 ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 bg-slate-900/80 border border-slate-800/60 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No scraped properties match this filter.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#0E1420] border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2.5 px-4 font-medium">Property Address</th>
                <th className="py-2.5 px-3 font-medium">Region & District</th>
                <th className="py-2.5 px-3 font-medium">Classification</th>
                <th className="py-2.5 px-3 font-medium">Record of Title</th>
                <th className="py-2.5 px-3 font-medium">Coordinates</th>
                <th className="py-2.5 px-3 font-medium">Mortgagee / Authority</th>
                <th className="py-2.5 px-3 font-medium text-right">Published</th>
                <th className="py-2.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((rec) => {
                const isSelected = rec.id === selectedPropertyId;
                return (
                  <tr
                    key={rec.id}
                    onClick={() => onSelectProperty(rec)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-amber-500/10' : 'hover:bg-slate-900/70'
                    }`}
                  >
                    <td className="py-3 px-4 max-w-[260px]">
                      <div className="font-medium text-slate-100 truncate">{rec.address}</div>
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">{rec.noticeNumber}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-slate-200">{rec.location.region}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[170px]">{rec.location.district}</div>
                    </td>
                    <td className="py-3 px-3 text-slate-300 whitespace-nowrap">{rec.categoryLabel}</td>
                    <td className="py-3 px-3 font-mono text-slate-300 whitespace-nowrap">
                      {rec.recordsOfTitle.slice(0, 2).join(', ') || '—'}
                    </td>
                    <td className="py-3 px-3 font-mono text-amber-300/90 whitespace-nowrap">
                      {rec.location.latitude.toFixed(4)}, {rec.location.longitude.toFixed(4)}
                    </td>
                    <td className="py-3 px-3 text-slate-300 max-w-[180px] truncate">{rec.mortgagee}</td>
                    <td className="py-3 px-3 font-mono text-slate-400 text-right whitespace-nowrap">
                      {rec.publicationDate}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusInGraph(rec);
                        }}
                        className="text-amber-400 hover:text-amber-300 hover:underline font-medium cursor-pointer"
                      >
                        Graph
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export const NoticesArchive: React.FC<DataViewProps> = ({
  records,
  selectedPropertyId,
  loading,
  onSelectProperty,
  onFocusInGraph,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) =>
      `${r.noticeNumber} ${r.noticeTitle} ${r.address} ${r.fullText}`.toLowerCase().includes(q)
    );
  }, [records, query]);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#0B0F17] overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-slate-800 bg-[#0E1420]">
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="text-sm font-semibold text-slate-100">NZ Gazette Notice Archive</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{filtered.length} verbatim notices</span>
        </div>
        <div className="relative w-64">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notice text..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0B0F17] border border-slate-800 rounded-md text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/60"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-800/80">
        {loading && records.length === 0 ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 bg-slate-900/70 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">No notices match your search.</div>
        ) : (
          filtered.map((rec) => {
            const isSelected = rec.id === selectedPropertyId;
            return (
              <article
                key={rec.id}
                onClick={() => onSelectProperty(rec)}
                className={`px-6 py-5 cursor-pointer transition-colors ${
                  isSelected ? 'bg-amber-500/8' : 'hover:bg-slate-900/50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono text-sky-400">{rec.noticeNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-400">{rec.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rec.publicationDate}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rec.location.region}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onFocusInGraph(rec);
                      }}
                      className="text-amber-400 hover:underline cursor-pointer"
                    >
                      Inspect in Graph
                    </button>
                    {rec.location.googleMapsUrl.startsWith('https://www.google.com/maps/') && (
                      <a
                        href={rec.location.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200"
                      >
                        <MapPin size={12} />
                        <span>Map</span>
                      </a>
                    )}
                    {rec.noticeUrl.startsWith('https://gazette.govt.nz/') && (
                      <a
                        href={rec.noticeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                      >
                        <span>gazette.govt.nz</span>
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                </div>

                <h3 className="text-sm font-semibold text-slate-100 mt-1.5">{rec.noticeTitle}</h3>
                <div className="text-xs text-slate-300 mt-1">
                  Location: <span className="text-slate-100 font-medium">{rec.address}</span>
                  <span className="mx-2 text-slate-600">/</span>
                  <span className="font-mono text-slate-400">
                    {rec.location.latitude.toFixed(4)}, {rec.location.longitude.toFixed(4)}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed mt-2.5 whitespace-pre-line line-clamp-5">
                  {rec.fullText}
                </p>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};

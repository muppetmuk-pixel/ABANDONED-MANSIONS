import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { GraphNode, PropertyRecord } from '../types/osint';
import { ENTITY_SPECS } from '../utils/graphLayouts';

interface LocationInspectorProps {
  record: PropertyRecord | null;
  selectedNode: GraphNode | null;
  enrichingId: string | null;
  pivoting: boolean;
  onClose: () => void;
  onGenerateDossier: (record: PropertyRecord) => void;
  onPivotQuery: (query: string) => void;
  onAskAboutProperty: (record: PropertyRecord) => void;
}

export const LocationInspector: React.FC<LocationInspectorProps> = ({
  record,
  selectedNode,
  enrichingId,
  pivoting,
  onClose,
  onGenerateDossier,
  onPivotQuery,
  onAskAboutProperty,
}) => {
  const [showFullNotice, setShowFullNotice] = useState(false);

  if (!record && !selectedNode) return null;

  // If a non-property hub node (like Region) is selected without a direct propertyId
  if (!record && selectedNode) {
    const spec = ENTITY_SPECS[selectedNode.type];
    const fullLabel = String(selectedNode.metadata.fullLabel || selectedNode.label);
    return (
      <div className="border-t border-slate-800 bg-[#0E1420] px-5 py-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs text-slate-400">
              <span className={spec.accentText}>{spec.label}</span>
              <span className="mx-1.5">·</span>
              <span className="font-mono tabular-nums">{selectedNode.weight} linked records</span>
            </div>
            <h3 className="text-base font-semibold text-slate-100 mt-0.5">{fullLabel}</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pivoting}
              onClick={() => onPivotQuery(fullLabel)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Search size={13} />
              <span>{pivoting ? 'Searching...' : 'Pivot Gazette'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-100 rounded cursor-pointer"
              aria-label="Close inspector"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!record) return null;
  const isEnriching = enrichingId === record.id;
  const dossier = record.locationDossier;
  const safeGazetteUrl = record.noticeUrl.startsWith('https://gazette.govt.nz/')
    ? record.noticeUrl
    : 'https://gazette.govt.nz/';
  const safeMapsUrl = record.location.googleMapsUrl.startsWith('https://www.google.com/maps/')
    ? record.location.googleMapsUrl
    : undefined;

  return (
    <div className="border-t border-slate-800 bg-[#0E1420] max-h-[46%] overflow-y-auto">
      {/* Header Row */}
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-5 py-3.5 bg-[#0E1420]/95 backdrop-blur border-b border-slate-800/80">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span className="text-amber-400 font-medium">{record.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-sky-400">{record.noticeNumber}</span>
            <span aria-hidden="true">·</span>
            <span>Published {record.publicationDate}</span>
            <span aria-hidden="true">·</span>
            <span>{record.location.region}</span>
          </div>
          <h3 className="text-base font-semibold text-slate-100 mt-1 truncate">
            {record.address}
          </h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isEnriching}
            onClick={() => onGenerateDossier(record)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles size={13} />
            <span>{isEnriching ? 'Analyzing...' : dossier ? 'Refresh Dossier' : 'Location Dossier'}</span>
          </button>

          <button
            type="button"
            onClick={() => onAskAboutProperty(record)}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            Ask Chat
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded cursor-pointer"
            aria-label="Close location inspector"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Structured Location & Legal Grid */}
      <div className="px-5 py-4 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Column 1: Detailed Geographic Coordinates & Jurisdiction */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-300">Location & Coordinates</h4>
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Suburb / City</dt>
                <dd className="text-slate-200 text-right">{record.location.suburb}, {record.location.city}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Council District</dt>
                <dd className="text-slate-200 text-right">{record.location.district}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Land District</dt>
                <dd className="text-slate-200 text-right">{record.location.landDistrict}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Postcode</dt>
                <dd className="font-mono text-slate-200 text-right">{record.location.postcode}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Coordinates</dt>
                <dd className="font-mono text-amber-300 text-right">
                  {record.location.latitude.toFixed(5)}, {record.location.longitude.toFixed(5)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Property Class</dt>
                <dd className="text-slate-200 text-right">{record.location.propertyType}</dd>
              </div>
            </dl>
          </div>

          {/* Column 2: Title & Statutory Metadata */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-300">Title & Statutory Authority</h4>
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Records of Title</dt>
                <dd className="font-mono text-slate-100 text-right">
                  {record.recordsOfTitle.length > 0 ? record.recordsOfTitle.join(', ') : 'See notice text'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Mortgage Instrument</dt>
                <dd className="font-mono text-slate-200 text-right">
                  {record.mortgageInstruments.length > 0 ? record.mortgageInstruments.join(', ') : 'N/A'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Action Date</dt>
                <dd className="text-slate-200 text-right">{record.possessionOrEventDate}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Statute</dt>
                <dd className="text-slate-200 mt-0.5">{record.statute}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Legal Description</dt>
                <dd className="text-slate-300 mt-0.5">{record.location.legalDescription}</dd>
              </div>
            </dl>
          </div>

          {/* Column 3: Connected Parties & Verification Links */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-300">Parties & Contacts</h4>
            <dl className="space-y-1.5 text-xs">
              <div>
                <dt className="text-slate-500">Mortgagee / Authority</dt>
                <dd className="text-red-300 font-medium mt-0.5 flex items-center justify-between gap-2">
                  <span className="truncate">{record.mortgagee}</span>
                  {record.mortgagee !== 'Unspecified Mortgagee / Authority' && (
                    <button
                      type="button"
                      disabled={pivoting}
                      onClick={() => onPivotQuery(record.mortgagee)}
                      className="text-[11px] text-sky-400 hover:underline shrink-0 cursor-pointer"
                    >
                      Pivot
                    </button>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Mortgagor / Former Owner</dt>
                <dd className="text-violet-300 mt-0.5">{record.mortgagor}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Solicitor / Contact</dt>
                <dd className="text-emerald-300 mt-0.5">
                  {record.solicitorFirm}
                  {record.solicitorContact ? ` — ${record.solicitorContact}` : ''}
                </dd>
                {record.solicitorEmail && (
                  <dd className="font-mono text-[11px] text-slate-400 mt-0.5">{record.solicitorEmail}</dd>
                )}
              </div>
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <a
                  href={safeGazetteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 hover:underline"
                >
                  <span>NZ Gazette Source</span>
                  <ExternalLink size={12} />
                </a>
                {safeMapsUrl && (
                  <a
                    href={safeMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 hover:underline"
                  >
                    <MapPin size={12} />
                    <span>Google Maps</span>
                  </a>
                )}
              </div>
            </dl>
          </div>
        </div>

        {/* AI-Grounded Deep Location Intelligence Dossier */}
        {dossier && (
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-amber-400">Location Intelligence Dossier</h4>
              <span className="text-[11px] font-mono text-slate-500">
                Grounded via NZ Gazette & Web Search
              </span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">{dossier.overview}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-slate-400 font-medium mb-1">Neighborhood & Geography</div>
                <p className="text-slate-300 leading-relaxed">{dossier.neighborhoodProfile}</p>
              </div>
              <div>
                <div className="text-slate-400 font-medium mb-1">Access, Terrain & Distress Context</div>
                <p className="text-slate-300 leading-relaxed">
                  {dossier.accessibilityAndTerrain} {dossier.distressContext}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-slate-400 font-medium mb-1">NZ Due Diligence Steps</div>
                <ul className="space-y-1 text-slate-300 list-disc pl-4">
                  {dossier.dueDiligenceSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-slate-400 font-medium mb-1">Risk Considerations</div>
                <ul className="space-y-1 text-slate-300 list-disc pl-4">
                  {dossier.riskFlags.map((flag, i) => (
                    <li key={i}>{flag}</li>
                  ))}
                </ul>
              </div>
            </div>
            {dossier.groundingSources.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400 pt-1">
                <span className="text-slate-500">Sources:</span>
                {dossier.groundingSources
                  .filter((src) => src.uri.startsWith('https://') || src.uri.startsWith('http://'))
                  .map((src, i) => (
                    <a
                      key={i}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-400 hover:underline truncate max-w-[240px]"
                    >
                      {src.title}
                    </a>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Expandable Verbatim NZ Gazette Notice Text */}
        <div className="pt-3 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setShowFullNotice((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            {showFullNotice ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>{showFullNotice ? 'Hide Verbatim Gazette Notice' : 'Read Verbatim Gazette Notice'}</span>
          </button>
          {showFullNotice && (
            <p className="mt-2.5 text-xs text-slate-300 leading-relaxed whitespace-pre-line font-mono bg-[#0B0F17] border border-slate-800 rounded-md p-3.5">
              {record.fullText}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export type NoticeCategory =
  | 'mortgagee_possession'
  | 'mortgagee_sale'
  | 'abandoned_disclaimed'
  | 'unclaimed_property'
  | 'rating_sale';

export type EntityType =
  | 'property'
  | 'notice'
  | 'mortgagee'
  | 'mortgagor'
  | 'solicitor'
  | 'region'
  | 'title';

export type GraphLayoutMode = 'organic' | 'hierarchical' | 'radial' | 'regional';

export interface GeoLocationDetail {
  address: string;
  suburb: string;
  city: string;
  district: string;
  region: string;
  postcode: string;
  landDistrict: string;
  latitude: number;
  longitude: number;
  coordinateSource: 'nominatim' | 'nz_gazetteer' | 'ai_estimated';
  legalDescription: string;
  propertyType: string;
  zoningContext: string;
  accessNotes: string;
  nearbyLandmarks: string[];
  googleMapsUrl: string;
  linzSearchHint: string;
}

export interface PropertyRecord {
  id: string;
  noticeId: string;
  noticeNumber: string;
  noticeUrl: string;
  noticeTitle: string;
  publicationDate: string;
  category: NoticeCategory;
  categoryLabel: string;
  address: string;
  recordsOfTitle: string[];
  mortgageInstruments: string[];
  statute: string;
  possessionOrEventDate: string;
  mortgagee: string;
  mortgageeAddress: string;
  mortgagor: string;
  solicitorFirm: string;
  solicitorContact: string;
  solicitorEmail: string;
  solicitorAddress: string;
  summary: string;
  fullText: string;
  tags: string[];
  location: GeoLocationDetail;
  aiEnriched?: boolean;
  locationDossier?: LocationDossier;
}

export interface LocationDossier {
  overview: string;
  neighborhoodProfile: string;
  accessibilityAndTerrain: string;
  distressContext: string;
  dueDiligenceSteps: string[];
  riskFlags: string[];
  groundingSources: Array<{ title: string; uri: string }>;
  generatedAt: string;
}

export interface GraphNode {
  id: string;
  type: EntityType;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  weight: number;
  propertyId?: string;
  noticeId?: string;
  metadata: Record<string, string | string[] | number | undefined>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
}

export interface ScrapeResponse {
  query: {
    category: string;
    keyword: string;
    year: string;
    limit: number;
  };
  scrapedAt: string;
  sourceUrl: string;
  totalNoticesFound: number;
  records: PropertyRecord[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  warnings?: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  actions?: ChatGraphAction[];
  sources?: Array<{ title: string; uri: string }>;
}

export interface ChatGraphAction {
  type: 'scrape_completed' | 'focus_node' | 'filter_region' | 'filter_category' | 'location_dossier';
  label: string;
  payload: Record<string, unknown>;
}

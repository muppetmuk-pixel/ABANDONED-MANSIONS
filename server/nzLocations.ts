export interface NZPlaceRef {
  name: string;
  city: string;
  district: string;
  region: string;
  landDistrict: string;
  lat: number;
  lng: number;
}

const NZ_PLACES: NZPlaceRef[] = [
  // Auckland
  { name: 'auckland', city: 'Auckland', district: 'Auckland Council', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8485, lng: 174.7633 },
  { name: 'albany', city: 'Auckland', district: 'Auckland Council (Upper Harbour)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.7279, lng: 174.7003 },
  { name: 'st heliers', city: 'Auckland', district: 'Auckland Council (Ōrākei)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8505, lng: 174.8588 },
  { name: 'remuera', city: 'Auckland', district: 'Auckland Council (Ōrākei)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8806, lng: 174.8004 },
  { name: 'parnell', city: 'Auckland', district: 'Auckland Council (Waitematā)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8548, lng: 174.7820 },
  { name: 'ponsonby', city: 'Auckland', district: 'Auckland Council (Waitematā)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8565, lng: 174.7453 },
  { name: 'herne bay', city: 'Auckland', district: 'Auckland Council (Waitematā)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8454, lng: 174.7366 },
  { name: 'takapuna', city: 'Auckland', district: 'Auckland Council (Devonport-Takapuna)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.7878, lng: 174.7736 },
  { name: 'devonport', city: 'Auckland', district: 'Auckland Council (Devonport-Takapuna)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8304, lng: 174.7966 },
  { name: 'henderson', city: 'Auckland', district: 'Auckland Council (Henderson-Massey)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8808, lng: 174.6305 },
  { name: 'manukau', city: 'Auckland', district: 'Auckland Council (Ōtara-Papatoetoe)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.9939, lng: 174.8798 },
  { name: 'papakura', city: 'Auckland', district: 'Auckland Council (Papakura)', region: 'Auckland', landDistrict: 'North Auckland', lat: -37.0654, lng: 174.9437 },
  { name: 'pukekohe', city: 'Pukekohe', district: 'Auckland Council (Franklin)', region: 'Auckland', landDistrict: 'North Auckland', lat: -37.2033, lng: 174.9035 },
  { name: 'orewa', city: 'Orewa', district: 'Auckland Council (Hibiscus and Bays)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.5880, lng: 174.6960 },
  { name: 'warkworth', city: 'Warkworth', district: 'Auckland Council (Rodney)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.3999, lng: 174.6641 },
  { name: 'waiheke', city: 'Waiheke Island', district: 'Auckland Council (Waiheke)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.7980, lng: 175.0830 },
  { name: 'howick', city: 'Auckland', district: 'Auckland Council (Howick)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8943, lng: 174.9332 },
  { name: 'flat bush', city: 'Auckland', district: 'Auckland Council (Howick)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.9682, lng: 174.9163 },
  { name: 'mt eden', city: 'Auckland', district: 'Auckland Council (Albert-Eden)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8780, lng: 174.7535 },
  { name: 'mount eden', city: 'Auckland', district: 'Auckland Council (Albert-Eden)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8780, lng: 174.7535 },
  { name: 'epsom', city: 'Auckland', district: 'Auckland Council (Albert-Eden)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8898, lng: 174.7735 },
  { name: 'newmarket', city: 'Auckland', district: 'Auckland Council (Waitematā)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8689, lng: 174.7782 },
  { name: 'pakuranga', city: 'Auckland', district: 'Auckland Council (Howick)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.9125, lng: 174.8758 },
  { name: 'papatoetoe', city: 'Auckland', district: 'Auckland Council (Ōtara-Papatoetoe)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.9774, lng: 174.8559 },
  { name: 'mangere', city: 'Auckland', district: 'Auckland Council (Māngere-Ōtāhuhu)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.9688, lng: 174.7987 },
  { name: 'kumeu', city: 'Kumeū', district: 'Auckland Council (Rodney)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.7747, lng: 174.5529 },
  { name: 'karaka', city: 'Karaka', district: 'Auckland Council (Franklin)', region: 'Auckland', landDistrict: 'North Auckland', lat: -37.0991, lng: 174.8920 },
  { name: 'takanini', city: 'Auckland', district: 'Auckland Council (Papakura)', region: 'Auckland', landDistrict: 'North Auckland', lat: -37.0439, lng: 174.9221 },
  { name: 'te atatu', city: 'Auckland', district: 'Auckland Council (Henderson-Massey)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8467, lng: 174.6512 },
  { name: 'glendowie', city: 'Auckland', district: 'Auckland Council (Ōrākei)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8602, lng: 174.8688 },
  { name: 'silverdale', city: 'Silverdale', district: 'Auckland Council (Hibiscus and Bays)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.6184, lng: 174.6778 },
  { name: 'whangaparaoa', city: 'Whangaparāoa', district: 'Auckland Council (Hibiscus and Bays)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.6345, lng: 174.7524 },
  { name: 'drury', city: 'Drury', district: 'Auckland Council (Franklin)', region: 'Auckland', landDistrict: 'North Auckland', lat: -37.1055, lng: 174.9522 },

  // Northland
  { name: 'whangarei', city: 'Whangārei', district: 'Whangarei District Council', region: 'Northland', landDistrict: 'North Auckland', lat: -35.7275, lng: 174.3166 },
  { name: 'whangārei', city: 'Whangārei', district: 'Whangarei District Council', region: 'Northland', landDistrict: 'North Auckland', lat: -35.7275, lng: 174.3166 },
  { name: 'kerikeri', city: 'Kerikeri', district: 'Far North District Council', region: 'Northland', landDistrict: 'North Auckland', lat: -35.2283, lng: 173.9474 },
  { name: 'kaitaia', city: 'Kaitaia', district: 'Far North District Council', region: 'Northland', landDistrict: 'North Auckland', lat: -35.1125, lng: 173.2628 },
  { name: 'dargaville', city: 'Dargaville', district: 'Kaipara District Council', region: 'Northland', landDistrict: 'North Auckland', lat: -35.9410, lng: 173.8673 },
  { name: 'mangawhai', city: 'Mangawhai', district: 'Kaipara District Council', region: 'Northland', landDistrict: 'North Auckland', lat: -36.1260, lng: 174.5762 },
  { name: 'paihia', city: 'Paihia', district: 'Far North District Council', region: 'Northland', landDistrict: 'North Auckland', lat: -35.2821, lng: 174.0910 },
  { name: 'kaikohe', city: 'Kaikohe', district: 'Far North District Council', region: 'Northland', landDistrict: 'North Auckland', lat: -35.4075, lng: 173.7997 },
  { name: 'far north', city: 'Far North', district: 'Far North District Council', region: 'Northland', landDistrict: 'North Auckland', lat: -35.2000, lng: 173.6000 },

  // Waikato & Coromandel
  { name: 'hamilton', city: 'Hamilton', district: 'Hamilton City Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -37.7870, lng: 175.2793 },
  { name: 'cambridge', city: 'Cambridge', district: 'Waipa District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -37.8901, lng: 175.4701 },
  { name: 'te awamutu', city: 'Te Awamutu', district: 'Waipa District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -38.0106, lng: 175.3249 },
  { name: 'taupo', city: 'Taupō', district: 'Taupo District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -38.6857, lng: 176.0702 },
  { name: 'taupō', city: 'Taupō', district: 'Taupo District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -38.6857, lng: 176.0702 },
  { name: 'thames', city: 'Thames', district: 'Thames-Coromandel District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -37.1383, lng: 175.5401 },
  { name: 'tapu', city: 'Tapu', district: 'Thames-Coromandel District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -36.9854, lng: 175.5036 },
  { name: 'coromandel', city: 'Coromandel', district: 'Thames-Coromandel District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -36.7571, lng: 175.4979 },
  { name: 'whitianga', city: 'Whitianga', district: 'Thames-Coromandel District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -36.8330, lng: 175.7026 },
  { name: 'raglan', city: 'Raglan', district: 'Waikato District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -37.7999, lng: 174.8712 },
  { name: 'huntly', city: 'Huntly', district: 'Waikato District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -37.5594, lng: 175.1583 },
  { name: 'matamata', city: 'Matamata', district: 'Matamata-Piako District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -37.8105, lng: 175.7694 },
  { name: 'morrinsville', city: 'Morrinsville', district: 'Matamata-Piako District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -37.6562, lng: 175.5245 },
  { name: 'tokoroa', city: 'Tokoroa', district: 'South Waikato District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -38.2211, lng: 175.8691 },
  { name: 'waikato', city: 'Waikato', district: 'Waikato District Council', region: 'Waikato', landDistrict: 'South Auckland', lat: -37.7870, lng: 175.2793 },

  // Bay of Plenty
  { name: 'tauranga', city: 'Tauranga', district: 'Tauranga City Council', region: 'Bay of Plenty', landDistrict: 'South Auckland', lat: -37.6878, lng: 176.1651 },
  { name: 'mount maunganui', city: 'Mount Maunganui', district: 'Tauranga City Council', region: 'Bay of Plenty', landDistrict: 'South Auckland', lat: -37.6406, lng: 176.1856 },
  { name: 'papamoa', city: 'Papamoa', district: 'Tauranga City Council', region: 'Bay of Plenty', landDistrict: 'South Auckland', lat: -37.7023, lng: 176.2846 },
  { name: 'rotorua', city: 'Rotorua', district: 'Rotorua Lakes Council', region: 'Bay of Plenty', landDistrict: 'South Auckland', lat: -38.1368, lng: 176.2497 },
  { name: 'whakatane', city: 'Whakatāne', district: 'Whakatāne District Council', region: 'Bay of Plenty', landDistrict: 'South Auckland', lat: -37.9570, lng: 176.9854 },
  { name: 'te puke', city: 'Te Puke', district: 'Western Bay of Plenty District Council', region: 'Bay of Plenty', landDistrict: 'South Auckland', lat: -37.7820, lng: 176.3220 },
  { name: 'katikati', city: 'Katikati', district: 'Western Bay of Plenty District Council', region: 'Bay of Plenty', landDistrict: 'South Auckland', lat: -37.5508, lng: 175.9154 },
  { name: 'te teko', city: 'Te Teko', district: 'Whakatāne District Council', region: 'Bay of Plenty', landDistrict: 'South Auckland', lat: -38.0370, lng: 176.8170 },
  { name: 'hauraki', city: 'Auckland', district: 'Auckland Council (Devonport-Takapuna)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.7995, lng: 174.7825 },
  { name: 'kingsland', city: 'Auckland', district: 'Auckland Council (Albert-Eden)', region: 'Auckland', landDistrict: 'North Auckland', lat: -36.8722, lng: 174.7455 },
  { name: 'opotiki', city: 'Ōpōtiki', district: 'Ōpōtiki District Council', region: 'Bay of Plenty', landDistrict: 'Gisborne', lat: -38.0080, lng: 177.2875 },

  // Gisborne & Hawke's Bay & Taranaki & Manawatū-Whanganui
  { name: 'gisborne', city: 'Gisborne', district: 'Gisborne District Council', region: 'Gisborne', landDistrict: 'Gisborne', lat: -38.6623, lng: 178.0176 },
  { name: 'napier', city: 'Napier', district: 'Napier City Council', region: "Hawke's Bay", landDistrict: "Hawke's Bay", lat: -39.4928, lng: 176.9120 },
  { name: 'hastings', city: 'Hastings', district: 'Hastings District Council', region: "Hawke's Bay", landDistrict: "Hawke's Bay", lat: -39.6381, lng: 176.8492 },
  { name: 'havelock north', city: 'Havelock North', district: 'Hastings District Council', region: "Hawke's Bay", landDistrict: "Hawke's Bay", lat: -39.6699, lng: 176.8794 },
  { name: 'new plymouth', city: 'New Plymouth', district: 'New Plymouth District Council', region: 'Taranaki', landDistrict: 'Taranaki', lat: -39.0556, lng: 174.0752 },
  { name: 'taranaki', city: 'New Plymouth', district: 'New Plymouth District Council', region: 'Taranaki', landDistrict: 'Taranaki', lat: -39.0556, lng: 174.0752 },
  { name: 'hawera', city: 'Hāwera', district: 'South Taranaki District Council', region: 'Taranaki', landDistrict: 'Taranaki', lat: -39.5917, lng: 174.2833 },
  { name: 'palmerston north', city: 'Palmerston North', district: 'Palmerston North City Council', region: 'Manawatū-Whanganui', landDistrict: 'Wellington', lat: -40.3523, lng: 175.6082 },
  { name: 'whanganui', city: 'Whanganui', district: 'Whanganui District Council', region: 'Manawatū-Whanganui', landDistrict: 'Wellington', lat: -39.9301, lng: 175.0479 },
  { name: 'feilding', city: 'Feilding', district: 'Manawatū District Council', region: 'Manawatū-Whanganui', landDistrict: 'Wellington', lat: -40.2252, lng: 175.5653 },
  { name: 'levin', city: 'Levin', district: 'Horowhenua District Council', region: 'Manawatū-Whanganui', landDistrict: 'Wellington', lat: -40.6213, lng: 175.2867 },

  // Wellington
  { name: 'wellington', city: 'Wellington', district: 'Wellington City Council', region: 'Wellington', landDistrict: 'Wellington', lat: -41.2865, lng: 174.7762 },
  { name: 'lower hutt', city: 'Lower Hutt', district: 'Hutt City Council', region: 'Wellington', landDistrict: 'Wellington', lat: -41.2092, lng: 174.9081 },
  { name: 'upper hutt', city: 'Upper Hutt', district: 'Upper Hutt City Council', region: 'Wellington', landDistrict: 'Wellington', lat: -41.1244, lng: 175.0708 },
  { name: 'porirua', city: 'Porirua', district: 'Porirua City Council', region: 'Wellington', landDistrict: 'Wellington', lat: -41.1339, lng: 174.8406 },
  { name: 'paraparaumu', city: 'Paraparaumu', district: 'Kāpiti Coast District Council', region: 'Wellington', landDistrict: 'Wellington', lat: -40.9167, lng: 175.0056 },
  { name: 'kapiti', city: 'Kāpiti Coast', district: 'Kāpiti Coast District Council', region: 'Wellington', landDistrict: 'Wellington', lat: -40.8800, lng: 175.0200 },
  { name: 'masterton', city: 'Masterton', district: 'Masterton District Council', region: 'Wellington', landDistrict: 'Wellington', lat: -40.9511, lng: 175.6573 },
  { name: 'martinborough', city: 'Martinborough', district: 'South Wairarapa District Council', region: 'Wellington', landDistrict: 'Wellington', lat: -41.2179, lng: 175.4581 },
  { name: 'petone', city: 'Lower Hutt', district: 'Hutt City Council', region: 'Wellington', landDistrict: 'Wellington', lat: -41.2248, lng: 174.8764 },
  { name: 'karori', city: 'Wellington', district: 'Wellington City Council', region: 'Wellington', landDistrict: 'Wellington', lat: -41.2849, lng: 174.7365 },

  // Top of South Island
  { name: 'nelson', city: 'Nelson', district: 'Nelson City Council', region: 'Nelson', landDistrict: 'Nelson', lat: -41.2706, lng: 173.2840 },
  { name: 'richmond', city: 'Richmond', district: 'Tasman District Council', region: 'Tasman', landDistrict: 'Nelson', lat: -41.3396, lng: 173.1856 },
  { name: 'motueka', city: 'Motueka', district: 'Tasman District Council', region: 'Tasman', landDistrict: 'Nelson', lat: -41.1130, lng: 173.0124 },
  { name: 'blenheim', city: 'Blenheim', district: 'Marlborough District Council', region: 'Marlborough', landDistrict: 'Marlborough', lat: -41.5134, lng: 173.9612 },
  { name: 'picton', city: 'Picton', district: 'Marlborough District Council', region: 'Marlborough', landDistrict: 'Marlborough', lat: -41.2927, lng: 174.0010 },
  { name: 'greymouth', city: 'Greymouth', district: 'Grey District Council', region: 'West Coast', landDistrict: 'Westland', lat: -42.4504, lng: 171.2108 },
  { name: 'westport', city: 'Westport', district: 'Buller District Council', region: 'West Coast', landDistrict: 'Nelson', lat: -41.7556, lng: 171.6019 },
  { name: 'hokitika', city: 'Hokitika', district: 'Westland District Council', region: 'West Coast', landDistrict: 'Westland', lat: -42.7160, lng: 170.9681 },

  // Canterbury
  { name: 'christchurch', city: 'Christchurch', district: 'Christchurch City Council', region: 'Canterbury', landDistrict: 'Canterbury', lat: -43.5321, lng: 172.6362 },
  { name: 'rolleston', city: 'Rolleston', district: 'Selwyn District Council', region: 'Canterbury', landDistrict: 'Canterbury', lat: -43.5919, lng: 172.3827 },
  { name: 'rangiora', city: 'Rangiora', district: 'Waimakariri District Council', region: 'Canterbury', landDistrict: 'Canterbury', lat: -43.3036, lng: 172.5960 },
  { name: 'kaiapoi', city: 'Kaiapoi', district: 'Waimakariri District Council', region: 'Canterbury', landDistrict: 'Canterbury', lat: -43.3812, lng: 172.6562 },
  { name: 'ashburton', city: 'Ashburton', district: 'Ashburton District Council', region: 'Canterbury', landDistrict: 'Canterbury', lat: -43.9037, lng: 171.7497 },
  { name: 'timaru', city: 'Timaru', district: 'Timaru District Council', region: 'Canterbury', landDistrict: 'Canterbury', lat: -44.3970, lng: 171.2550 },
  { name: 'lyttelton', city: 'Christchurch', district: 'Christchurch City Council', region: 'Canterbury', landDistrict: 'Canterbury', lat: -43.6019, lng: 172.7195 },
  { name: 'lincoln', city: 'Lincoln', district: 'Selwyn District Council', region: 'Canterbury', landDistrict: 'Canterbury', lat: -43.6408, lng: 172.4856 },
  { name: 'canterbury', city: 'Canterbury', district: 'Canterbury Region', region: 'Canterbury', landDistrict: 'Canterbury', lat: -43.5321, lng: 172.6362 },

  // Otago & Southland
  { name: 'dunedin', city: 'Dunedin', district: 'Dunedin City Council', region: 'Otago', landDistrict: 'Otago', lat: -45.8788, lng: 170.5028 },
  { name: 'queenstown', city: 'Queenstown', district: 'Queenstown-Lakes District Council', region: 'Otago', landDistrict: 'Otago', lat: -45.0312, lng: 168.6626 },
  { name: 'wanaka', city: 'Wānaka', district: 'Queenstown-Lakes District Council', region: 'Otago', landDistrict: 'Otago', lat: -44.7032, lng: 169.1321 },
  { name: 'wānaka', city: 'Wānaka', district: 'Queenstown-Lakes District Council', region: 'Otago', landDistrict: 'Otago', lat: -44.7032, lng: 169.1321 },
  { name: 'cromwell', city: 'Cromwell', district: 'Central Otago District Council', region: 'Otago', landDistrict: 'Otago', lat: -45.0398, lng: 169.1986 },
  { name: 'alexandra', city: 'Alexandra', district: 'Central Otago District Council', region: 'Otago', landDistrict: 'Otago', lat: -45.2491, lng: 169.3797 },
  { name: 'oamaru', city: 'Oamaru', district: 'Waitaki District Council', region: 'Otago', landDistrict: 'Otago', lat: -45.0976, lng: 170.9704 },
  { name: 'invercargill', city: 'Invercargill', district: 'Invercargill City Council', region: 'Southland', landDistrict: 'Southland', lat: -46.4132, lng: 168.3538 },
  { name: 'gore', city: 'Gore', district: 'Gore District Council', region: 'Southland', landDistrict: 'Southland', lat: -46.1028, lng: 168.9436 },
  { name: 'te anau', city: 'Te Anau', district: 'Southland District Council', region: 'Southland', landDistrict: 'Southland', lat: -45.4145, lng: 167.7180 },
];

const geocodeCache = new Map<string, { lat: number; lng: number; displayName?: string } | null>();

export function matchNZPlace(text: string): NZPlaceRef {
  const lower = text.toLowerCase();
  // Prefer longest/most specific place match first
  const sorted = [...NZ_PLACES].sort((a, b) => b.name.length - a.name.length);
  for (const place of sorted) {
    const escaped = place.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(lower)) {
      return place;
    }
  }
  // Default NZ centroid (Wellington) if regional text wasn't matched
  return {
    name: 'new zealand',
    city: 'New Zealand',
    district: 'Unassigned Territorial Authority',
    region: 'New Zealand (National)',
    landDistrict: 'New Zealand',
    lat: -41.2865,
    lng: 174.7762,
  };
}

export function extractPostcode(text: string): string {
  const matches = text.match(/\b(\d{4})\b/g);
  if (!matches) return '';
  for (const code of matches) {
    const num = Number(code);
    // Avoid matching years 1990-2030 as postcodes unless valid NZ postcode ranges (0100-9893)
    if (num >= 100 && num <= 9893 && !(num >= 1980 && num <= 2035)) {
      return code;
    }
  }
  return '';
}

export function deterministicJitter(seed: string, scale = 0.015): { dLat: number; dLng: number } {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const norm1 = ((hash & 0xff) / 255 - 0.5) * 2;
  const norm2 = (((hash >> 8) & 0xff) / 255 - 0.5) * 2;
  return { dLat: norm1 * scale, dLng: norm2 * scale };
}

export async function geocodeNZAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  const clean = address.trim();
  if (!clean || clean.length < 5) return null;
  const key = clean.toLowerCase();
  if (geocodeCache.has(key)) {
    const cached = geocodeCache.get(key);
    return cached ? { lat: cached.lat, lng: cached.lng } : null;
  }

  try {
    const query = clean.toLowerCase().includes('new zealand') ? clean : `${clean}, New Zealand`;
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'json');
    url.searchParams.set('countrycodes', 'nz');
    url.searchParams.set('limit', '1');

    // Allowlist check
    if (url.protocol !== 'https:' || url.hostname !== 'nominatim.openstreetmap.org') {
      return null;
    }

    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'AbandonedMansionsNZ/1.0 (NZ Gazette Property Research)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) {
      geocodeCache.set(key, null);
      return null;
    }

    const data = (await res.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
    if (Array.isArray(data) && data.length > 0 && data[0].lat && data[0].lon) {
      const lat = Number.parseFloat(data[0].lat);
      const lng = Number.parseFloat(data[0].lon);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat <= -33 && lat >= -48 && lng >= 165 && lng <= 180) {
        geocodeCache.set(key, { lat, lng, displayName: data[0].display_name });
        return { lat, lng };
      }
    }
    geocodeCache.set(key, null);
    return null;
  } catch {
    geocodeCache.set(key, null);
    return null;
  }
}

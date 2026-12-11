import type { Place, Region, RegionId } from './types';

export const REGIONS: Region[] = [
  {
    id: 'dhaka',
    name: 'Dhaka',
    nameBn: 'ঢাকা',
    center: [90.4005, 23.7795],
    bbox: [90.335, 23.705, 90.462, 23.875],
    rows: 8,
    cols: 9,
    gridLabel: 'Dhaka Metro core',
  },
  {
    id: 'savar',
    name: 'Savar',
    nameBn: 'সাভার',
    center: [90.272, 23.855],
    bbox: [90.222, 23.79, 90.355, 23.93],
    rows: 5,
    cols: 5,
    gridLabel: 'Savar–Ashulia belt',
  },
  {
    id: 'gazipur',
    name: 'Gazipur',
    nameBn: 'গাজীপুর',
    center: [90.412, 23.968],
    bbox: [90.345, 23.885, 90.475, 24.06],
    rows: 5,
    cols: 5,
    gridLabel: 'Gazipur–Tongi corridor',
  },
  {
    id: 'chattogram',
    name: 'Chattogram',
    nameBn: 'চট্টগ্রাম',
    center: [91.805, 22.335],
    bbox: [91.758, 22.228, 91.855, 22.4],
    rows: 6,
    cols: 6,
    gridLabel: 'Chattogram port city',
  },
];

export const REGION_MAP: Record<RegionId, Region> = Object.fromEntries(
  REGIONS.map((r) => [r.id, r]),
) as Record<RegionId, Region>;

const P = (
  regionId: RegionId,
  name: string,
  nameBn: string,
  lat: number,
  lng: number,
  category: Place['category'],
  address?: string,
): Place => ({
  id: `place-${regionId}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  name,
  nameBn,
  lat,
  lng,
  regionId,
  category,
  address,
});

export const PLACES: Place[] = [
  // Dhaka
  P('dhaka', 'Shahbagh', 'শাহবাগ', 23.7389, 90.3958, 'landmark', 'Shahbagh, Dhaka 1000'),
  P('dhaka', 'Dhanmondi 27', 'ধানমন্ডি ২৭', 23.7461, 90.3742, 'landmark', 'Dhanmondi, Dhaka 1209'),
  P('dhaka', 'Gulshan 2 Circle', 'গুলশান ২', 23.7925, 90.4078, 'office', 'Gulshan 2, Dhaka 1212'),
  P('dhaka', 'Banani', 'বনানী', 23.7936, 90.4043, 'landmark', 'Banani, Dhaka 1213'),
  P('dhaka', 'Motijheel C/A', 'মতিঝিল', 23.7289, 90.4173, 'office', 'Motijheel, Dhaka 1000'),
  P('dhaka', 'Farmgate', 'ফার্মগেট', 23.7573, 90.3908, 'transport', 'Farmgate, Dhaka 1215'),
  P('dhaka', 'Mirpur 10', 'মিরপুর ১০', 23.8069, 90.3687, 'transport', 'Mirpur 10, Dhaka 1216'),
  P('dhaka', 'Uttara Sector 7', 'উত্তরা ৭', 23.8687, 90.3917, 'landmark', 'Uttara, Dhaka 1230'),
  P('dhaka', 'Sadarghat Launch Terminal', 'সদরঘাট', 23.7104, 90.4075, 'transport', 'Sadarghat, Old Dhaka'),
  P('dhaka', 'Bashundhara City', 'বসুন্ধরা সিটি', 23.7509, 90.3904, 'market', 'Panthapath, Dhaka 1215'),
  P('dhaka', 'Hatirjheel', 'হাতিরঝিল', 23.7533, 90.4136, 'park', 'Hatirjheel, Dhaka'),
  P('dhaka', 'Jatrabari', 'যাত্রাবাড়ী', 23.7104, 90.4346, 'transport', 'Jatrabari, Dhaka 1204'),
  P('dhaka', 'Hazrat Shahjalal Airport', 'শাহজালাল বিমানবন্দর', 23.8516, 90.4035, 'transport', 'Airport, Dhaka 1229'),
  P('dhaka', 'Dhaka Medical College', 'ঢাকা মেডিকেল', 23.7256, 90.3971, 'health', 'Bakshibazar, Dhaka 1000'),
  P('dhaka', 'New Market', 'নিউ মার্কেট', 23.7331, 90.384, 'market', 'Azimpur, Dhaka 1205'),
  P('dhaka', 'Mohakhali Bus Terminal', 'মহাখালী', 23.7776, 90.4007, 'transport', 'Mohakhali, Dhaka 1212'),
  P('dhaka', 'Badda Link Road', 'বাড্ডা', 23.7807, 90.4267, 'landmark', 'Badda, Dhaka 1212'),
  P('dhaka', 'Kamalapur Railway Station', 'কমলাপুর', 23.7324, 90.4256, 'transport', 'Kamalapur, Dhaka 1000'),
  P('dhaka', 'University of Dhaka', 'ঢাকা বিশ্ববিদ্যালয়', 23.7338, 90.3927, 'education', 'Nilkhet, Dhaka 1000'),

  // Savar
  P('savar', 'Savar Bus Stand', 'সাভার বাস স্ট্যান্ড', 23.8477, 90.2608, 'transport', 'Savar, Dhaka'),
  P('savar', "Jahangirnagar University", 'জাহাঙ্গীরনগর বিশ্ববিদ্যালয়', 23.881, 90.2673, 'education', 'Savar, Dhaka 1342'),
  P('savar', "National Martyrs' Memorial", 'জাতীয় স্মৃতিসৌধ', 23.911, 90.254, 'landmark', 'Nabinagar, Savar'),
  P('savar', 'Savar EPZ', 'সাভার ইপিজেড', 23.8444, 90.275, 'office', 'Savar Export Processing Zone'),
  P('savar', 'Hemayetpur', 'হেমায়েতপুর', 23.8185, 90.2703, 'landmark', 'Hemayetpur, Savar'),
  P('savar', 'Ashulia', 'আশুলিয়া', 23.9002, 90.305, 'landmark', 'Ashulia, Savar'),
  P('savar', 'Nabinagar', 'নবীনগর', 23.843, 90.29, 'landmark', 'Nabinagar, Savar'),
  P('savar', 'Birulia Bridge', 'বিরুলিয়া', 23.8102, 90.3204, 'landmark', 'Birulia, Savar'),
  P('savar', 'Savar Cantonment', 'সাভার ক্যান্টনমেন্ট', 23.923, 90.268, 'landmark', 'Savar Cantonment'),

  // Gazipur
  P('gazipur', 'Gazipur Chowrasta', 'গাজীপুর চৌরাস্তা', 23.9999, 90.4203, 'landmark', 'Gazipur Sadar'),
  P('gazipur', 'Joydebpur', 'জয়দেবপুর', 24.002, 90.405, 'landmark', 'Joydebpur, Gazipur'),
  P('gazipur', 'Tongi Station', 'টঙ্গী', 23.899, 90.402, 'transport', 'Tongi, Gazipur'),
  P('gazipur', 'Board Bazar', 'বোর্ড বাজার', 23.95, 90.385, 'market', 'Board Bazar, Gazipur'),
  P('gazipur', 'Konabari', 'কোনাবাড়ী', 24.01, 90.355, 'landmark', 'Konabari, Gazipur'),
  P('gazipur', 'Bangabandhu Hi-Tech City', 'হাই-টেক সিটি', 24.0385, 90.3955, 'office', 'Kaliakair, Gazipur'),
  P('gazipur', 'Chandana Chowrasta', 'চান্দনা চৌরাস্তা', 24.028, 90.418, 'landmark', 'Chandana, Gazipur'),
  P('gazipur', 'Bhawal National Park', 'ভাওয়াল জাতীয় উদ্যান', 24.045, 90.462, 'park', 'Gazipur'),

  // Chattogram
  P('chattogram', 'Agrabad', 'আগ্রাবাদ', 22.329, 91.806, 'office', 'Agrabad, Chattogram 4100'),
  P('chattogram', 'GEC Circle', 'জিইসি মোড়', 22.3497, 91.8102, 'landmark', 'GEC, Chattogram'),
  P('chattogram', 'Chawkbazar', 'চকবাজার', 22.345, 91.831, 'market', 'Chawkbazar, Chattogram'),
  P('chattogram', 'Chattogram Port', 'চট্টগ্রাম বন্দর', 22.315, 91.8, 'transport', 'Port Area, Chattogram'),
  P('chattogram', 'Patenga Beach', 'পতেঙ্গা', 22.233, 91.8, 'park', 'Patenga, Chattogram'),
  P('chattogram', 'Pahartali', 'পাহাড়তলী', 22.372, 91.803, 'landmark', 'Pahartali, Chattogram'),
  P('chattogram', 'Muradpur', 'মুরাদপুর', 22.366, 91.828, 'transport', 'Muradpur, Chattogram'),
  P('chattogram', 'Sholoshohor', 'ষোলশহর', 22.357, 91.82, 'transport', 'Sholoshohor, Chattogram'),
  P('chattogram', "Foy's Lake", 'ফয়েজ লেক', 22.374, 91.79, 'park', "Foy's Lake, Chattogram"),
  P('chattogram', 'Chattogram Medical College', 'চট্টগ্রাম মেডিকেল', 22.3572, 91.8266, 'health', 'Panchlaish, Chattogram'),
];

export function placesInRegion(regionId: RegionId): Place[] {
  return PLACES.filter((p) => p.regionId === regionId);
}

export function placeCategoryLabel(category: Place['category']): string {
  const labels: Record<Place['category'], string> = {
    landmark: 'Landmark',
    education: 'Education',
    health: 'Hospital',
    market: 'Market',
    transport: 'Transport',
    park: 'Park & recreation',
    food: 'Food',
    office: 'Office',
    pin: 'Dropped pin',
  };
  return labels[category];
}

export const ROAD_NAMES: Record<RegionId, string[]> = {
  dhaka: [
    'Mirpur Road',
    'Kazi Nazrul Islam Avenue',
    'Airport Road',
    'Gulshan Avenue',
    'Satmasjid Road',
    'Outer Circular Road',
    'New Elephant Road',
    'Pragati Sarani',
    'Hatirjheel Link Road',
    'Dhanmondi 27 Road',
    'Motijheel C/A Road',
    'Badda Link Road',
    'Kamalapur Road',
    'Nilkhet Road',
    'Shahbagh Avenue',
    'Rampura Road',
  ],
  savar: [
    'Savar Bazar Road',
    'Jahangirnagar University Road',
    'Dhaka–Aricha Highway',
    'Nabinagar–Kaliakair Road',
    'Hemayetpur Road',
    'Baipail–Ashulia Road',
    'EPZ Access Road',
    'Savar Cantonment Road',
    'Birulia Link Road',
    'Nabinagar Bypass',
  ],
  gazipur: [
    'Gazipur–Tongi Road',
    'Dhaka–Mymensingh Highway',
    'Joydebpur–Kaliakair Road',
    'Board Bazar Link Road',
    'Konabari Road',
    'Hi-Tech Park Avenue',
    'Chandana–Chowrasta Road',
    'Cherag Ali Road',
    'Tongi Station Road',
    'Bhawal Link Road',
  ],
  chattogram: [
    'Sheikh Mujib Road',
    'CDA Avenue',
    'GEC Circle Road',
    'Muradpur–Chattogram Road',
    'Port Connecting Road',
    'Pahartali–Foy’s Lake Road',
    'Chawkbazar–Muradpur Road',
    'Patenga Road',
    'Agrabad Access Road',
    'Sholoshohor Road',
  ],
};

export function regionForPoint(lat: number, lng: number): RegionId | null {
  for (const r of REGIONS) {
    const [w, s, e, n] = r.bbox;
    if (lng >= w && lng <= e && lat >= s && lat <= n) return r.id;
  }
  return null;
}

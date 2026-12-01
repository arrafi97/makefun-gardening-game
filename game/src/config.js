// KEBUN SENJA — tuning and content tables.
// One job: every number and name the garden runs on, so balancing never
// touches the simulation or the drawing code.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const START_COINS = 60;
export const GOAL_COINS = 600;
export const DAYS_PER_SEASON = 7;
export const TOTAL_DAYS = 28;
export const PLOTS_PER_BED = 8;
export const BED_COUNT = 3;

// A crop pays off on its own schedule: cheap fast leaves versus slow dear
// pumpkins, so the player must choose what the season rewards right now.
export const CROPS = [
  {
    id: 'kangkung',
    name: 'Kangkung',
    days: 2,
    seedCost: 4,
    sell: 8,
    waterNeed: 30,
    season: 'Hujan',
    leaf: '#3fae5a',
    fruit: '#7ed957',
    blurb: 'Cepat panen, murah.',
  },
  {
    id: 'tomat',
    name: 'Tomat',
    days: 3,
    seedCost: 6,
    sell: 14,
    waterNeed: 40,
    season: 'Kemarau',
    leaf: '#2f8f4e',
    fruit: '#e5484d',
    blurb: 'Buah merah meriah.',
  },
  {
    id: 'wortel',
    name: 'Wortel',
    days: 4,
    seedCost: 8,
    sell: 20,
    waterNeed: 35,
    season: 'Gugur',
    leaf: '#4caf50',
    fruit: '#ff8c2e',
    blurb: 'Akar manis di tanah.',
  },
  {
    id: 'cabai',
    name: 'Cabai',
    days: 4,
    seedCost: 10,
    sell: 26,
    waterNeed: 45,
    season: 'Kemarau',
    leaf: '#2e7d46',
    fruit: '#d92626',
    blurb: 'Pedas, harga naik.',
  },
  {
    id: 'jagung',
    name: 'Jagung',
    days: 5,
    seedCost: 12,
    sell: 34,
    waterNeed: 50,
    season: 'Semi',
    leaf: '#5da24a',
    fruit: '#ffd23e',
    blurb: 'Tinggi, butuh air.',
  },
  {
    id: 'labu',
    name: 'Labu',
    days: 6,
    seedCost: 15,
    sell: 48,
    waterNeed: 55,
    season: 'Gugur',
    leaf: '#3e8e41',
    fruit: '#ff7a1a',
    blurb: 'Lambat, paling mahal.',
  },
];

// Four seasons, seven days each. Each season names the crops it rewards:
// they grow faster and sell for a quarter more while it lasts.
export const SEASONS = [
  { id: 'Semi', name: 'Semi', bonus: ['jagung', 'kangkung'], sky: ['#ffd9a0', '#ffb36b'], tint: '#ffe9c4' },
  { id: 'Kemarau', name: 'Kemarau', bonus: ['tomat', 'cabai'], sky: ['#ffe08a', '#ff9e57'], tint: '#ffedbe' },
  { id: 'Hujan', name: 'Hujan', bonus: ['kangkung', 'wortel'], sky: ['#b8d4e8', '#7fa8c9'], tint: '#d6e6f2' },
  { id: 'Gugur', name: 'Gugur', bonus: ['wortel', 'labu'], sky: ['#f7c489', '#e08a4e'], tint: '#f2d3a7' },
];

export const WEATHER = {
  cerah: { name: 'Cerah', icon: '☀', rain: false },
  mendung: { name: 'Mendung', icon: '☁', rain: false },
  hujan: { name: 'Hujan', icon: '🌧', rain: true },
};

export const PUPUK_COST = 5;
export const PEST_CHANCE = 0.14;
export const MOISTURE_DECAY = 30;
export const MOISTURE_DECAY_KEMARAU = 42;
export const MOISTURE_DECAY_HUJAN = 14;
export const RAIN_MOISTURE = 45;
export const GROW_MOISTURE_MIN = 35;
export const WATER_SET = 100;

export const TOOLS = [
  { id: 'benih', name: 'Benih', key: '1–6', hint: 'Pilih benih, klik bedeng' },
  { id: 'siram', name: 'Siram', key: 'W', hint: 'Klik bedeng yang kering' },
  { id: 'panen', name: 'Panen', key: 'E', hint: 'Klik tanaman matang' },
  { id: 'pupuk', name: 'Pupuk', key: 'F', hint: 'Klik bedeng, tumbuh cepat' },
  { id: 'cabut', name: 'Cabut', key: 'R', hint: 'Cabut tanaman layu' },
];

export function cropById(id) {
  return CROPS.find((c) => c.id === id) || null;
}

export function seasonOfDay(day) {
  const index = Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
  return SEASONS[index];
}

export function seasonDayNumber(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function seasonBonusCropIds(day) {
  return seasonOfDay(day).bonus;
}

export function isBonusCrop(cropId, day) {
  return seasonOfDay(day).bonus.includes(cropId);
}

export function sellPrice(crop, day) {
  const base = crop.sell;
  return isBonusCrop(crop.id, day) ? Math.round(base * 1.25) : base;
}

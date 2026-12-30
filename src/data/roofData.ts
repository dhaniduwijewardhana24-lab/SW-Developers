export type RoofFinishId =
  | 'welsh-penrhyn'
  | 'spanish-galicia'
  | 'westmorland-green'
  | 'heritage-terracotta'
  | 'staffs-blue'
  | 'cotswold-buff'
  | 'vmz-quartz-zinc'
  | 'anthracite-zinc'
  | 'aged-copper'
  | 'concrete-slate-grey';

export type FinishPattern = 'slate' | 'clay' | 'zinc' | 'concrete';

export interface RoofFinish {
  id: RoofFinishId;
  name: string;
  shortName: string;
  family: string;
  color: string;
  secondaryColor: string;
  ridgeColor: string;
  pattern: FinishPattern;
  roughness: number;
  metalness: number;
  lifespan: string;
  grade: string;
  maintenance: string;
  pricePerSqmLow: number;
  pricePerSqmHigh: number;
  overlayTint: string;
  description: string;
}

export type EnvironmentId = 'estate' | 'city' | 'suburb';
export type CameraPresetId = 'front' | 'aerial' | 'walkaround';
export type LightingPresetId = 'morning' | 'golden' | 'dusk' | 'night';

export type HousePhotoAngle = 'front' | 'back' | 'left' | 'right';

export interface HouseProfile {
  roofStyle: 'gable' | 'hip' | 'mansard' | 'cross_gable' | 'flat_modern';
  pitchDegrees: number;
  stories: number;
  wallMaterial: 'brick' | 'stone' | 'render' | 'clapboard' | 'mixed_brick_stone';
  wallColorHex: string;
  accentStoneHex: string;
  trimColorHex: string;
  detectedRoofHex: string;
  suggestedFinishId: RoofFinishId;
  hasDormers: boolean;
  dormerCount: number;
  hasCenterGable: boolean;
  hasGarageWing: boolean;
  chimneyCount: number;
  windowColumns: number;
  hasPorchCanopy: boolean;
  estimatedAreaSqm: number;
  architecturalNotes: string;
  customPhotos?: Partial<Record<HousePhotoAngle, string>>;
}

function adjustHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function createCustomRoofFinish(hex: string, base: RoofFinish): RoofFinish {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : base.color;
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return {
    ...base,
    name: `Custom Colour (${clean.toUpperCase()})`,
    shortName: `Custom ${clean.toUpperCase()}`,
    color: clean,
    secondaryColor: adjustHex(clean, 1.15),
    ridgeColor: adjustHex(clean, 0.78),
    overlayTint: `rgba(${r}, ${g}, ${b}, 0.52)`,
  };
}

export const DEFAULT_HOUSE_PROFILE: HouseProfile = {
  roofStyle: 'cross_gable',
  pitchDegrees: 41,
  stories: 2,
  wallMaterial: 'render',
  wallColorHex: '#ECE8DF',
  accentStoneHex: '#6F7175',
  trimColorHex: '#1D2026',
  detectedRoofHex: '#33373E',
  suggestedFinishId: 'welsh-penrhyn',
  hasDormers: true,
  dormerCount: 2,
  hasCenterGable: true,
  hasGarageWing: true,
  chimneyCount: 1,
  windowColumns: 3,
  hasPorchCanopy: true,
  estimatedAreaSqm: 185,
  architecturalNotes:
    'Transitional two-storey stucco, clapboard and grey ledgestone residence with steep charcoal pitched roof, twin gabled dormers, left double-height glazed gable wing, stone chimney, columned front porch, and attached double garage wing.',
};

export const ROOF_FINISHES: RoofFinish[] = [
  {
    id: 'welsh-penrhyn',
    name: 'Welsh Penrhyn Slate (Charcoal)',
    shortName: 'Welsh Charcoal',
    family: 'Natural Slate',
    color: '#2F353E',
    secondaryColor: '#3C434E',
    ridgeColor: '#252A31',
    pattern: 'slate',
    roughness: 0.56,
    metalness: 0.14,
    lifespan: '100+ Year Lifespan',
    grade: 'Weatherproof Grade A',
    maintenance: 'Low Maintenance',
    pricePerSqmLow: 155,
    pricePerSqmHigh: 195,
    overlayTint: 'rgba(42, 48, 57, 0.52)',
    description: 'Quarried in North Wales with a deep heather-grey cleavage that weathers gracefully through British winters.',
  },
  {
    id: 'spanish-galicia',
    name: 'Spanish Galicia Slate (Blue-Black)',
    shortName: 'Galicia Blue-Black',
    family: 'Natural Slate',
    color: '#262F3D',
    secondaryColor: '#344052',
    ridgeColor: '#1F2630',
    pattern: 'slate',
    roughness: 0.5,
    metalness: 0.18,
    lifespan: '80+ Year Lifespan',
    grade: 'Weatherproof Grade A',
    maintenance: 'Low Maintenance',
    pricePerSqmLow: 135,
    pricePerSqmHigh: 170,
    overlayTint: 'rgba(32, 43, 58, 0.54)',
    description: 'Fine-grained architectural slate with crisp uniform thickness and a subtle deep blue sheen in morning sun.',
  },
  {
    id: 'westmorland-green',
    name: 'Westmorland Slate (Cumbrian Green)',
    shortName: 'Cumbrian Green',
    family: 'Natural Slate',
    color: '#46544D',
    secondaryColor: '#56665E',
    ridgeColor: '#36413C',
    pattern: 'slate',
    roughness: 0.62,
    metalness: 0.1,
    lifespan: '100+ Year Lifespan',
    grade: 'Weatherproof Grade A',
    maintenance: 'Low Maintenance',
    pricePerSqmLow: 175,
    pricePerSqmHigh: 220,
    overlayTint: 'rgba(62, 79, 71, 0.50)',
    description: 'Distinctive olive-sage stone prized on listed country estates and heritage Home Counties properties.',
  },
  {
    id: 'heritage-terracotta',
    name: 'Heritage Terracotta (Clay Plain)',
    shortName: 'Heritage Clay',
    family: 'Clay Plain Tile',
    color: '#8D4932',
    secondaryColor: '#A1563D',
    ridgeColor: '#723926',
    pattern: 'clay',
    roughness: 0.78,
    metalness: 0.04,
    lifespan: '70+ Year Lifespan',
    grade: 'Frostproof Grade A',
    maintenance: 'Low Maintenance',
    pricePerSqmLow: 120,
    pricePerSqmHigh: 155,
    overlayTint: 'rgba(138, 68, 45, 0.48)',
    description: 'Kiln-fired English red clay with gentle natural shade variation suited to Surrey and Sussex vernacular homes.',
  },
  {
    id: 'staffs-blue',
    name: 'Staffordshire Blue Brindle (Clay)',
    shortName: 'Blue Brindle',
    family: 'Clay Plain Tile',
    color: '#47434B',
    secondaryColor: '#5A4E4E',
    ridgeColor: '#36323A',
    pattern: 'clay',
    roughness: 0.74,
    metalness: 0.08,
    lifespan: '70+ Year Lifespan',
    grade: 'Frostproof Grade A',
    maintenance: 'Low Maintenance',
    pricePerSqmLow: 125,
    pricePerSqmHigh: 162,
    overlayTint: 'rgba(68, 62, 72, 0.50)',
    description: 'Traditional double-camber clay tiles blending smoked charcoal, plum, and warm iron undertones.',
  },
  {
    id: 'cotswold-buff',
    name: 'Cotswold Sandstone (Buff Clay)',
    shortName: 'Cotswold Buff',
    family: 'Clay Plain Tile',
    color: '#A58B69',
    secondaryColor: '#B89F7E',
    ridgeColor: '#876F51',
    pattern: 'clay',
    roughness: 0.8,
    metalness: 0.03,
    lifespan: '65+ Year Lifespan',
    grade: 'Frostproof Grade A',
    maintenance: 'Low Maintenance',
    pricePerSqmLow: 122,
    pricePerSqmHigh: 158,
    overlayTint: 'rgba(158, 130, 96, 0.44)',
    description: 'Warm limestone-toned handmade clay tiles bringing soft balance to honey-brick elevations.',
  },
  {
    id: 'vmz-quartz-zinc',
    name: 'VMZ Quartz-Zinc (Standing Seam)',
    shortName: 'Quartz Zinc',
    family: 'Standing Seam Metal',
    color: '#7A8086',
    secondaryColor: '#8B9198',
    ridgeColor: '#60666C',
    pattern: 'zinc',
    roughness: 0.34,
    metalness: 0.82,
    lifespan: '50+ Year Lifespan',
    grade: 'Marine Grade A',
    maintenance: 'Minimal Maintenance',
    pricePerSqmLow: 165,
    pricePerSqmHigh: 210,
    overlayTint: 'rgba(116, 123, 130, 0.48)',
    description: 'Pre-weathered velvety grey titanium-zinc formed on site for crisp architectural extensions and dormers.',
  },
  {
    id: 'anthracite-zinc',
    name: 'Anthracite Pre-Weathered Zinc',
    shortName: 'Anthracite Zinc',
    family: 'Standing Seam Metal',
    color: '#2A2D33',
    secondaryColor: '#363A42',
    ridgeColor: '#1E2025',
    pattern: 'zinc',
    roughness: 0.3,
    metalness: 0.85,
    lifespan: '50+ Year Lifespan',
    grade: 'Marine Grade A',
    maintenance: 'Minimal Maintenance',
    pricePerSqmLow: 170,
    pricePerSqmHigh: 215,
    overlayTint: 'rgba(38, 42, 48, 0.56)',
    description: 'Matte dark standing seam cladding delivering razor-sharp shadow lines against contemporary glazing.',
  },
  {
    id: 'aged-copper',
    name: 'Architectural Bronze Copper',
    shortName: 'Aged Copper',
    family: 'Standing Seam Metal',
    color: '#6C503C',
    secondaryColor: '#7E5E47',
    ridgeColor: '#543D2D',
    pattern: 'zinc',
    roughness: 0.36,
    metalness: 0.84,
    lifespan: '75+ Year Lifespan',
    grade: 'Heritage Grade A',
    maintenance: 'Minimal Maintenance',
    pricePerSqmLow: 210,
    pricePerSqmHigh: 265,
    overlayTint: 'rgba(104, 74, 54, 0.50)',
    description: 'Hand-seamed Nordic bronze copper that develops a rich protective patina over decades of exposure.',
  },
  {
    id: 'concrete-slate-grey',
    name: 'Interlocking Concrete (Slate Grey)',
    shortName: 'Concrete Slate',
    family: 'Concrete Tile',
    color: '#4F555C',
    secondaryColor: '#5E656D',
    ridgeColor: '#3F444A',
    pattern: 'concrete',
    roughness: 0.82,
    metalness: 0.04,
    lifespan: '50+ Year Lifespan',
    grade: 'Weatherproof Grade B+',
    maintenance: 'Low Maintenance',
    pricePerSqmLow: 95,
    pricePerSqmHigh: 125,
    overlayTint: 'rgba(78, 84, 92, 0.48)',
    description: 'Cost-effective smooth interlocking roof tiles offering dependable wind-uplift resistance for family homes.',
  },
];

export const ENVIRONMENTS: Array<{
  id: EnvironmentId;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'estate',
    label: 'Garden Estate',
    subtitle: 'Lush country setting with manicured lawn, woodland & children playing tag',
  },
  {
    id: 'city',
    label: 'UK City',
    subtitle: 'British streetscape with red double-decker buses, black cabs, zebra crossings & Night View traffic',
  },
  {
    id: 'suburb',
    label: 'US Suburb',
    subtitle: 'Close-knit neighbourhood with neighbouring homes, driveway hoops & commuters',
  },
];

export const SITE_IMAGES = {
  hero: '/src/assets/images/hero_slate_residence_1798648882473.jpg',
  beforeRoof: '/src/assets/images/user_before_house_1798649009096.jpg',
  afterRoof: '/src/assets/images/user_after_house_1798648994356.jpg',
  zincService: '/src/assets/images/service_zinc_standing_seam_1798648883238.jpg',
  leadworkService: '/src/assets/images/service_leadwork_gutter_1798648884537.jpg',
  droneSurvey: '/src/assets/images/service_drone_survey_1798648885373.jpg',
} as const;

export const SERVICES = [
  {
    number: '01',
    title: 'Full Roof Replacements',
    tag: 'Completed in 7–12 days',
    text: 'Complete strip-out, new breathable felt, treated timber battens, and your choice of slate, clay, or concrete tiles. Handled by one dedicated team from scaffolding to cleanup.',
    image: SITE_IMAGES.hero,
    alt: 'Completed British brick and limestone residence with newly fitted dark Welsh slate roof',
  },
  {
    number: '02',
    title: 'Standing Seam & Zinc Roofing',
    tag: '50-year lifespan',
    text: 'Modern, lightweight metal roofs custom-formed on site. Ideal for contemporary extensions, low-pitched roofs, and dormer windows.',
    image: SITE_IMAGES.zincService,
    alt: 'Modern London extension featuring dark anthracite standing seam zinc roof and oak glazing',
  },
  {
    number: '03',
    title: '24/7 Storm & Leak Repairs',
    tag: 'Rapid response',
    text: 'Emergency weatherproofing within 4 hours, slipped tile replacements, chimney repointing, and full photo reports for your home insurer.',
    image: SITE_IMAGES.droneSurvey,
    alt: 'Elevated aerial drone survey photograph inspecting natural slate roof valleys and chimneys',
  },
  {
    number: '04',
    title: 'Leadwork & Bespoke Guttering',
    tag: 'Traditional craft',
    text: 'Code 4 & 5 milled lead flashing, valley gutters, and cast-iron or aluminium rainwater systems built to last decades.',
    image: SITE_IMAGES.leadworkService,
    alt: 'Close-up of traditional Code 5 milled lead flashing and cast-iron rainwater hopper against slate tiles',
  },
] as const;

export const QUOTE_SERVICES = [
  'Full Roof Replacement',
  'Storm Damage & Emergency Repairs',
  'Natural Slate or Clay Tiling',
  'Zinc or Standing Seam Metal',
  'Guttering, Fascias & Leadwork',
  'Roof Survey & Leak Inspection',
] as const;

export const CALCULATOR_MATERIALS = [
  {
    id: 'concrete',
    label: 'Concrete Interlocking Tiles',
    note: 'Cost-effective & durable',
    lowRate: 98,
    highRate: 128,
    finishId: 'concrete-slate-grey' as RoofFinishId,
  },
  {
    id: 'clay',
    label: 'Traditional Clay Plain Tiles',
    note: 'Classic British look',
    lowRate: 121,
    highRate: 158,
    finishId: 'heritage-terracotta' as RoofFinishId,
  },
  {
    id: 'slate-zinc',
    label: 'Natural Slate or Zinc',
    note: 'Premium finish',
    lowRate: 148,
    highRate: 192,
    finishId: 'welsh-penrhyn' as RoofFinishId,
  },
] as const;

export const CALCULATOR_TIMESCALES = [
  { id: 'planning', label: 'Planning ahead (3+ months)', multiplier: 1 },
  { id: 'six-weeks', label: 'Within 6 weeks', multiplier: 1.04 },
  { id: 'urgent', label: 'Urgent repair', multiplier: 1.1 },
] as const;

export const REVIEWS = [
  {
    quote:
      'SW Developers flew a drone over our roof, showed us the cracked felt on an iPad, and had the whole roof retiled in just over a week. Very tidy crew.',
    author: 'Sarah Jenkins',
    location: 'Guildford',
    project: 'Full Welsh Slate Re-Roof · 9 Days',
  },
  {
    quote:
      "We tested three slate colours in the SW Developers 3D studio before choosing Welsh charcoal. The finished roof looks brilliant and the quote didn't change by a penny.",
    author: 'David & Claire Patel',
    location: 'Richmond',
    project: 'Welsh Penrhyn Charcoal Slate',
  },
  {
    quote:
      'Fast response after high winds damaged our ridge tiles. Fair price, clear photos of the repair, and polite lads.',
    author: 'Mark Thompson',
    location: 'St Albans',
    project: 'Storm Ridge Repair & Leadwork',
  },
] as const;

export const FAQS = [
  {
    question: 'How long does a full re-roof take?',
    answer:
      'Most standard 3- to 4-bedroom houses take between 7 and 10 working days, depending on the weather and material choice.',
  },
  {
    question: 'Do you arrange the scaffolding and skip?',
    answer:
      'Yes. Everything is included in our fixed quote—scaffolding, waste removal, materials, and final site cleanup.',
  },
  {
    question: 'What guarantee do I get?',
    answer:
      "All full roof replacements come with our 25-year workmanship guarantee, alongside the manufacturer's material warranty (up to 50 years).",
  },
  {
    question: 'Is the drone survey really free?',
    answer:
      'Yes, 100% free with no obligation. You get a copy of the aerial photos and a written quote whether you hire SW Developers or not.',
  },
] as const;

export function formatGBP(amount: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0,
  }).format(Math.round(amount / 100) * 100);
}

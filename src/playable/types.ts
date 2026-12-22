export type ZoneId =
  | 'Playa'
  | 'Selva interior'
  | 'Acantilado'
  | 'Cueva'
  | 'Manglar'
  | 'Campamento';

export type WeatherType = 'Soleado' | 'Lluvia tropical' | 'Tormenta' | 'Niebla';
export type TideType = 'Marea baja' | 'Marea alta';
export type BodyTemp = 'Hipotermia' | 'Óptima' | 'Golpe de calor';

export type ItemCategory =
  | 'Herramientas'
  | 'Armas y defensa'
  | 'Materiales'
  | 'Comida y agua'
  | 'Medicina';

export type ItemCondition = 'Fresco' | 'Usado' | 'Podrido' | 'Roto';

export type EscapeRouteId = 'radio' | 'balsa' | 'baliza';

export type EquippedTool = 'mano' | 'hacha' | 'lanza' | 'antorcha' | 'pico';

export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  unitWeightKg: number;
  category: ItemCategory;
  condition: ItemCondition;
  spoilSeconds?: number;
}

export type ResourceKind =
  | 'tree'
  | 'palm'
  | 'rock'
  | 'flint_rock'
  | 'driftwood'
  | 'bush_red'
  | 'bush_black'
  | 'herb'
  | 'crate'
  | 'radio_wreck'
  | 'spring'
  | 'ship_wreck'
  | 'mangrove_tree'
  | 'fishing_spot'
  | 'shell_pile'
  | 'mushroom_patch'
  | 'barrel';

export interface ResourceNode {
  id: string;
  kind: ResourceKind;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  respawnTimer: number; // >0 means harvested/depleted
  hitFlash: number;
  shake: number;
  variant: number;
}

export type CreatureKind = 'crab' | 'deer' | 'boar' | 'snake' | 'croc' | 'shadow';

export interface Creature {
  id: string;
  kind: CreatureKind;
  name: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  aggressive: boolean;
  state: 'idle' | 'wander' | 'chase' | 'windup' | 'flee' | 'cooldown';
  stateTimer: number;
  hitFlash: number;
  facing: number;
}

export interface GroundDrop {
  id: string;
  name: string;
  quantity: number;
  unitWeightKg: number;
  category: ItemCategory;
  condition: ItemCondition;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bobPhase: number;
}

export interface WorldStructure {
  id: string;
  kind: 'campfire' | 'shelter' | 'trap';
  x: number;
  y: number;
  radius: number;
  fuel: number; // 0-100 for campfire
  trapTimer?: number; // countdown until trap catches prey
  trapCaught?: boolean; // true when ready to collect
}

export interface EscapeSite {
  id: EscapeRouteId;
  x: number;
  y: number;
  radius: number;
  stage: number;
  maxStage: number;
  label: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  category: ItemCategory | 'Campamento';
  description: string;
  energyCost: number;
  requiresCampfire?: boolean;
  ingredients: { name: string; quantity: number }[];
  resultItem?: {
    name: string;
    quantity: number;
    unitWeightKg: number;
    category: ItemCategory;
    condition: ItemCondition;
  };
  structureKind?: 'campfire' | 'shelter' | 'trap';
  unlockBackpack?: boolean;
}

export interface GameSnapshot {
  status: 'title' | 'playing' | 'paused' | 'dead' | 'escaped';
  day: number;
  clock: string;
  minutes: number;
  weather: WeatherType;
  tide: TideType;
  zone: ZoneId;

  health: number;
  energy: number;
  hunger: number;
  thirst: number;
  sanity: number;
  temperature: BodyTemp;
  weightKg: number;
  maxWeightKg: number;
  hasBackpack: boolean;
  hasShield: boolean;
  hasRawMeat: boolean;
  nearCampfire: boolean;
  nearShelter: boolean;
  equipped: EquippedTool;

  injuries: string[];
  inventory: InventoryItem[];
  escape: Record<EscapeRouteId, { stage: number; maxStage: number; label: string }>;
  activePrompt: string | null;
  toast: string | null;

  stats: {
    resourcesGathered: number;
    creaturesDefeated: number;
    itemsCrafted: number;
  };
  endTitle?: string;
  endSummary?: string;
  escapedBy?: EscapeRouteId;
  audioOn: boolean;
  hasSave: boolean;
  savedDay?: number;
}

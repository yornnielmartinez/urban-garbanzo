import type {
  Creature,
  EscapeSite,
  GroundDrop,
  ResourceKind,
  ResourceNode,
  TideType,
  ZoneId,
} from './types.ts';

export const WORLD_W = 3200;
export const WORLD_H = 2400;
export const CENTER_X = 1600;
export const CENTER_Y = 1220;

export const SPAWN_X = 1480;
export const SPAWN_Y = 1690;

export const CAMP_X = 1480;
export const CAMP_Y = 1580;

export function islandElevation(x: number, y: number): number {
  const dx = (x - CENTER_X) / 1180;
  const dy = (y - CENTER_Y) / 860;
  const distSq = dx * dx + dy * dy;
  const angle = Math.atan2(dy, dx);

  // Organic rocky coastline harmonics
  const lobe =
    0.16 * Math.sin(angle * 3 + 0.5) +
    0.11 * Math.cos(angle * 5 - 0.8) +
    0.06 * Math.sin(angle * 7 + 1.4) +
    0.04 * Math.cos(angle * 11 + x * 0.002) +
    0.03 * Math.sin(y * 0.0035 - x * 0.0018);

  // Slight southern bay where the shipwreck sits
  const bayDx = (x - 1480) / 360;
  const bayDy = (y - 2060) / 220;
  const bayCut = Math.max(0, 1 - (bayDx * bayDx + bayDy * bayDy)) * 0.22;

  // Higher northern ridge for Acantilado & Cueva
  const northLift = y < 1100 ? ((1100 - y) / 1100) * 0.16 : 0;

  return Math.max(0, 1 - distSq + lobe - bayCut + northLift);
}

export function isWalkable(x: number, y: number, tide: TideType): boolean {
  if (x < 90 || y < 90 || x > WORLD_W - 90 || y > WORLD_H - 90) return false;
  const threshold = tide === 'Marea alta' ? 0.165 : 0.115;
  return islandElevation(x, y) >= threshold;
}

export function zoneAt(x: number, y: number): ZoneId {
  const campDist = Math.hypot(x - CAMP_X, y - CAMP_Y);
  if (campDist < 185) return 'Campamento';

  const elev = islandElevation(x, y);
  if (elev < 0.34 && y > 1420 && x < 1940) return 'Playa';
  if (elev < 0.3 && x < 900) return 'Playa';

  if (y < 930) {
    return x >= 1760 ? 'Cueva' : 'Acantilado';
  }
  if (x > 1860 && y >= 1180) return 'Manglar';
  if (elev < 0.28) return 'Playa';
  return 'Selva interior';
}

// Deterministic pseudo-random helper so every fresh island is balanced
function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export interface InitialWorldData {
  resources: ResourceNode[];
  creatures: Creature[];
  escapeSites: EscapeSite[];
  groundDrops: GroundDrop[];
}

export function generateInitialWorld(): InitialWorldData {
  const rng = mulberry32(20260417);
  const resources: ResourceNode[] = [];
  const creatures: Creature[] = [];
  let nid = 1;
  let cid = 1;

  const escapeSites: EscapeSite[] = [
    {
      id: 'balsa',
      x: 1320,
      y: 1850,
      radius: 56,
      stage: 0,
      maxStage: 4,
      label: 'Balsa oceánica',
    },
    {
      id: 'baliza',
      x: 1080,
      y: 690,
      radius: 50,
      stage: 0,
      maxStage: 3,
      label: 'Baliza de emergencia',
    },
    {
      id: 'radio',
      x: 1510,
      y: 625,
      radius: 48,
      stage: 0,
      maxStage: 4,
      label: 'Torre de radio',
    },
  ];

  const isClear = (x: number, y: number, pad: number): boolean => {
    if (islandElevation(x, y) < 0.2) return false;
    if (Math.hypot(x - SPAWN_X, y - SPAWN_Y) < 120 + pad) return false;
    if (Math.hypot(x - CAMP_X, y - CAMP_Y) < 125 + pad) return false;
    for (const s of escapeSites) {
      if (Math.hypot(x - s.x, y - s.y) < s.radius + 78 + pad) return false;
    }
    for (const r of resources) {
      if (Math.hypot(x - r.x, y - r.y) < r.radius + pad + 18) return false;
    }
    return true;
  };

  const addRes = (kind: ResourceKind, x: number, y: number, radius: number, hp: number) => {
    resources.push({
      id: `r_${nid++}`,
      kind,
      x,
      y,
      radius,
      hp,
      maxHp: hp,
      respawnTimer: 0,
      hitFlash: 0,
      shake: 0,
      variant: Math.floor(rng() * 4),
    });
  };

  // Guaranteed landmarks near spawn, cave & mangrove
  addRes('ship_wreck', 1650, 1845, 58, 999);
  addRes('crate', 1565, 1775, 24, 24);
  addRes('crate', 1405, 1755, 24, 24);
  addRes('driftwood', 1390, 1665, 22, 18);
  addRes('spring', 2080, 690, 56, 999);

  // Guaranteed radio wreckage pieces (Manglar + Cueva + Acantilado)
  addRes('radio_wreck', 2160, 1480, 32, 34);
  addRes('radio_wreck', 2260, 1610, 32, 34);
  addRes('radio_wreck', 1940, 820, 32, 34);

  // Extra crates along coast & mangrove
  const extraCrates: [number, number][] = [
    [1180, 1760],
    [1810, 1720],
    [2060, 1660],
    [2320, 1340],
    [820, 1410],
    [1290, 740],
    [1880, 650],
  ];
  for (const [cx, cy] of extraCrates) {
    if (isClear(cx, cy, 12)) addRes('crate', cx, cy, 24, 24);
  }

  // Scatter biome resources
  const tryPlace = (
    count: number,
    predicate: (zone: ZoneId, elev: number, x: number, y: number) => boolean,
    kind: ResourceKind,
    radius: number,
    hp: number,
    pad = 22,
  ) => {
    let placed = 0;
    for (let attempt = 0; attempt < count * 28 && placed < count; attempt++) {
      const x = 180 + rng() * (WORLD_W - 360);
      const y = 180 + rng() * (WORLD_H - 360);
      const elev = islandElevation(x, y);
      const zone = zoneAt(x, y);
      if (!predicate(zone, elev, x, y)) continue;
      if (!isClear(x, y, pad)) continue;
      addRes(kind, x, y, radius, hp);
      placed++;
    }
  };

  // Playa palms & driftwood
  tryPlace(22, (z, e) => z === 'Playa' && e > 0.19, 'palm', 22, 34, 24);
  tryPlace(18, (z, e) => z === 'Playa' && e > 0.17, 'driftwood', 18, 16, 16);

  // Selva trees, bushes & herbs
  tryPlace(54, (z) => z === 'Selva interior', 'tree', 25, 42, 26);
  tryPlace(18, (z) => z === 'Selva interior' || z === 'Playa', 'bush_red', 19, 14, 18);
  tryPlace(12, (z) => z === 'Selva interior' || z === 'Manglar', 'bush_black', 19, 14, 18);
  tryPlace(16, (z) => z === 'Selva interior' || z === 'Cueva' || z === 'Manglar', 'herb', 16, 10, 14);

  // Acantilado rocks & flint veins
  tryPlace(24, (z) => z === 'Acantilado', 'rock', 26, 48, 22);
  tryPlace(10, (z) => z === 'Acantilado', 'flint_rock', 24, 42, 22);
  tryPlace(10, (z) => z === 'Selva interior', 'rock', 24, 42, 24);

  // Cueva basalt, flint veins & medicinal herbs
  tryPlace(16, (z) => z === 'Cueva', 'rock', 25, 48, 22);
  tryPlace(14, (z) => z === 'Cueva', 'flint_rock', 24, 40, 22);
  tryPlace(6, (z) => z === 'Cueva', 'driftwood', 18, 16, 16);

  // Manglar trees & scrap driftwood
  tryPlace(28, (z) => z === 'Manglar', 'mangrove_tree', 27, 46, 26);
  tryPlace(12, (z) => z === 'Manglar', 'driftwood', 18, 16, 16);

  // New interactive activities: fishing spots, shell piles, wild mushrooms, shipwreck barrels
  const fishingCoords: [number, number][] = [
    [1140, 1890],
    [1760, 1885],
    [2240, 1690],
    [760, 1520],
  ];
  for (const [fx, fy] of fishingCoords) {
    addRes('fishing_spot', fx, fy, 34, 999);
  }
  tryPlace(14, (z, e) => z === 'Playa' && e > 0.16, 'shell_pile', 18, 10, 14);
  tryPlace(16, (z) => z === 'Selva interior' || z === 'Cueva', 'mushroom_patch', 18, 10, 14);
  const barrelCoords: [number, number][] = [
    [1520, 1835],
    [1345, 1735],
    [1940, 1680],
    [2190, 1405],
    [940, 1590],
    [1980, 745],
  ];
  for (const [bx, by] of barrelCoords) {
    if (isClear(bx, by, 10)) addRes('barrel', bx, by, 21, 18);
  }

  // Creatures by biome
  const spawnCreature = (
    kind: Creature['kind'],
    name: string,
    zoneMatch: (z: ZoneId, e: number) => boolean,
    hp: number,
    damage: number,
    speed: number,
    aggressive: boolean,
    radius: number,
  ) => {
    for (let attempt = 0; attempt < 90; attempt++) {
      const x = 220 + rng() * (WORLD_W - 440);
      const y = 220 + rng() * (WORLD_H - 440);
      const elev = islandElevation(x, y);
      const z = zoneAt(x, y);
      if (elev < 0.22 || !zoneMatch(z, elev)) continue;
      if (Math.hypot(x - SPAWN_X, y - SPAWN_Y) < 260) continue;
      creatures.push({
        id: `c_${cid++}`,
        kind,
        name,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius,
        hp,
        maxHp: hp,
        damage,
        speed,
        aggressive,
        state: 'wander',
        stateTimer: 1 + rng() * 3,
        hitFlash: 0,
        facing: rng() * Math.PI * 2,
      });
      return;
    }
  };

  for (let i = 0; i < 8; i++) spawnCreature('crab', 'Cangrejo', (z) => z === 'Playa', 20, 4, 72, false, 13);
  for (let i = 0; i < 7; i++) spawnCreature('deer', 'Ciervo enano', (z) => z === 'Selva interior', 38, 0, 128, false, 18);
  for (let i = 0; i < 6; i++) spawnCreature('boar', 'Jabalí salvaje', (z) => z === 'Selva interior' || z === 'Acantilado', 58, 14, 108, true, 19);
  for (let i = 0; i < 6; i++) spawnCreature('snake', 'Serpiente venenosa', (z) => z === 'Selva interior' || z === 'Manglar', 28, 11, 86, true, 12);
  for (let i = 0; i < 5; i++) spawnCreature('croc', 'Cocodrilo de manglar', (z) => z === 'Manglar', 86, 20, 88, true, 24);

  // Place starter loot right next to the shipwreck spawn for immediate tactile pickup
  const groundDrops: GroundDrop[] = [
    {
      id: 'd_init_1',
      name: 'Pedernal',
      quantity: 1,
      unitWeightKg: 0.25,
      category: 'Herramientas',
      condition: 'Usado',
      x: SPAWN_X - 58,
      y: SPAWN_Y - 12,
      vx: 0,
      vy: 0,
      bobPhase: 0.4,
    },
    {
      id: 'd_init_2',
      name: 'Piedra afilada',
      quantity: 1,
      unitWeightKg: 0.45,
      category: 'Herramientas',
      condition: 'Usado',
      x: SPAWN_X + 64,
      y: SPAWN_Y - 16,
      vx: 0,
      vy: 0,
      bobPhase: 1.5,
    },
    {
      id: 'd_init_3',
      name: 'Madera seca',
      quantity: 2,
      unitWeightKg: 0.6,
      category: 'Materiales',
      condition: 'Fresco',
      x: SPAWN_X - 24,
      y: SPAWN_Y + 46,
      vx: 0,
      vy: 0,
      bobPhase: 2.3,
    },
    {
      id: 'd_init_4',
      name: 'Tela de naufragio',
      quantity: 1,
      unitWeightKg: 0.6,
      category: 'Materiales',
      condition: 'Usado',
      x: SPAWN_X + 52,
      y: SPAWN_Y + 44,
      vx: 0,
      vy: 0,
      bobPhase: 3.1,
    },
    {
      id: 'd_init_5',
      name: 'Fibra',
      quantity: 3,
      unitWeightKg: 0.2,
      category: 'Materiales',
      condition: 'Fresco',
      x: SPAWN_X - 10,
      y: SPAWN_Y - 62,
      vx: 0,
      vy: 0,
      bobPhase: 4.0,
    },
    {
      id: 'd_init_6',
      name: 'Coco',
      quantity: 1,
      unitWeightKg: 0.75,
      category: 'Comida y agua',
      condition: 'Fresco',
      x: SPAWN_X + 94,
      y: SPAWN_Y + 18,
      vx: 0,
      vy: 0,
      bobPhase: 5.0,
    },
  ];

  return { resources, creatures, escapeSites, groundDrops };
}

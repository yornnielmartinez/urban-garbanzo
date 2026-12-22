import { resetExtras, spikeHits, openChest } from './extras';
import { ESCAPE_STAGE_COSTS, ITEM_META, RECIPES } from './recipes.ts';
import { PlayableAudio } from './sound.ts';
import type {
  BodyTemp,
  Creature,
  EquippedTool,
  EscapeRouteId,
  EscapeSite,
  FloatingText,
  GameSnapshot,
  GroundDrop,
  InventoryItem,
  ItemCategory,
  ItemCondition,
  Particle,
  ResourceNode,
  TideType,
  WeatherType,
  WorldStructure,
} from './types.ts';
import { RealisticRenderer } from './renderer.ts';
import { bakeRealisticTerrain } from './textures.ts';
import {
  SPAWN_X,
  SPAWN_Y,
  WORLD_H,
  WORLD_W,
  generateInitialWorld,
  isWalkable,
  zoneAt,
} from './worldGen.ts';

const SAVE_KEY = 'isla_cuervo_playable_v1';
const SNAPSHOT_INTERVAL = 0.1; // 10 Hz throttled React HUD updates

interface SavedState {
  day: number;
  minutes: number;
  weather: WeatherType;
  tide: TideType;
  playerX: number;
  playerY: number;
  health: number;
  energy: number;
  hunger: number;
  thirst: number;
  sanity: number;
  hasBackpack: boolean;
  equipped: EquippedTool;
  injuries: string[];
  inventory: InventoryItem[];
  structures: WorldStructure[];
  escapeSites: EscapeSite[];
  resources: ResourceNode[];
  creatures: Creature[];
  groundDrops: GroundDrop[];
  stats: {
    resourcesGathered: number;
    creaturesDefeated: number;
    itemsCrafted: number;
  };
  radioWreckGiven: number;
}

interface ActionTarget {
  type: 'resource' | 'creature' | 'drop' | 'escape' | 'campfire' | 'shelter' | 'trap';
  id: string;
  label: string;
  x: number;
  y: number;
  dist: number;
}

export class IslaCuervoGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onSnapshot: (snap: GameSnapshot) => void;
  private audio = new PlayableAudio();

  private renderer: RealisticRenderer;

  private rafId: number | null = null;
  private lastFrame = 0;
  private elapsed = 0;
  private snapshotAccum = 0;
  private saveAccum = 0;
  private resizeObserver: ResizeObserver | null = null;

  private viewW = 1280;
  private viewH = 720;

  // Input state
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private modalOpen = false;

  // Core game state
  private status: GameSnapshot['status'] = 'title';
  private day = 1;
  private minutes = 9 * 60 + 20; // 09:20 Day 1
  private weather: WeatherType = 'Soleado';
  private weatherTimer = 95;
  private tide: TideType = 'Marea baja';
  private lightningAlpha = 0;
  private nextLightning = 14;

  // Player state
  private px = SPAWN_X;
  private py = SPAWN_Y;
  private pFacing = -Math.PI / 2;
  private pWalkCycle = 0;
  private pSpeedCur = 0;
  private swingTimer = 0;
  private swingDuration = 0.24;
  private swingAngle = 0;
  private attackCooldown = 0;
  private hurtFlash = 0;
  private dashTimer = 0;
  private dashDuration = 0.24;
  private dashCooldown = 0;
  private dashDirX = 0;
  private dashDirY = 0;
  private nextBirdTimer = 14;
  private scarfTrail: { x: number; y: number }[] = [];

  private health = 92;
  private energy = 90;
  private hunger = 86;
  private thirst = 82;
  private sanity = 88;
  private temperature: BodyTemp = 'Óptima';
  private hasBackpack = false;
  private equipped: EquippedTool = 'mano';
  private injuries: string[] = ['Rasguño leve en el hombro'];

  private inventory: InventoryItem[] = [];
  private resources: ResourceNode[] = [];
  private creatures: Creature[] = [];
  private groundDrops: GroundDrop[] = [];
  private dropCooldowns = new Map<string, number>();
  private structures: WorldStructure[] = [];
  private escapeSites: EscapeSite[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private radioWreckGiven = 0;
  private shipSalvageDay = 0;
  private shadowSpawnTimer = 26;

  private camX = SPAWN_X;
  private camY = SPAWN_Y;
  private shakeMag = 0;
  private hitstopTimer = 0;

  private toast: string | null = null;
  private toastTimer = 0;
  private endTitle?: string;
  private endSummary?: string;
  private escapedBy?: EscapeRouteId;

  private stats = {
    resourcesGathered: 0,
    creaturesDefeated: 0,
    itemsCrafted: 0,
  };

  private activeTarget: ActionTarget | null = null;
  private savedDay?: number;
  private hasSave = false;
  private idCounter = 1;

  // Pre-generated rain drops for smooth weather visuals
  private rainDrops: { x: number; y: number; len: number; speed: number }[] = [];
  private footprints: { x: number; y: number; angle: number; life: number }[] = [];
  private footprintAccum = 0;
  private gamepadButtonsPrev: boolean[] = [];

  constructor(canvas: HTMLCanvasElement, onSnapshot: (snap: GameSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D no disponible');
    this.ctx = context;
    this.onSnapshot = onSnapshot;

    const terrainAssets = bakeRealisticTerrain();
    this.renderer = new RealisticRenderer(terrainAssets);

    for (let i = 0; i < 110; i++) {
      this.rainDrops.push({
        x: Math.random(),
        y: Math.random(),
        len: 12 + Math.random() * 14,
        speed: 0.75 + Math.random() * 0.55,
      });
    }

    this.checkSaveMeta();
    this.initFreshWorldState();
    this.bindEvents();
    this.handleResize();
    this.emitSnapshot();

    this.lastFrame = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private nextId(prefix: string): string {
    return `${prefix}_${Date.now().toString(36)}_${this.idCounter++}`;
  }

  private checkSaveMeta() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedState;
        if (parsed && typeof parsed.day === 'number') {
          this.hasSave = true;
          this.savedDay = parsed.day;
        }
      }
    } catch {
      this.hasSave = false;
    }
  }


  private initFreshWorldState() {
    const initial = generateInitialWorld();
    this.resources = initial.resources;
    this.creatures = initial.creatures;
    this.escapeSites = initial.escapeSites;
    this.groundDrops = initial.groundDrops;
    this.structures = [];
    this.particles = [];
    this.floatingTexts = [];
    this.footprints = [];
    this.dropCooldowns.clear();
    this.radioWreckGiven = 0;
    this.shipSalvageDay = 0;

    resetExtras({ x: SPAWN_X, y: SPAWN_Y }, WORLD_W, WORLD_H);
    this.day = 1;
    this.minutes = 9 * 60 + 20;
    this.weather = 'Soleado';
    this.weatherTimer = 95;
    this.tide = 'Marea baja';
    this.lightningAlpha = 0;

    this.px = SPAWN_X;
    this.py = SPAWN_Y;
    this.camX = SPAWN_X;
    this.camY = SPAWN_Y;
    this.pFacing = -Math.PI / 2;
    this.scarfTrail = Array.from({ length: 6 }, () => ({ x: SPAWN_X, y: SPAWN_Y }));

    this.health = 92;
    this.energy = 90;
    this.hunger = 86;
    this.thirst = 82;
    this.sanity = 88;
    this.temperature = 'Óptima';
    this.hasBackpack = false;
    this.equipped = 'mano';
    this.injuries = ['Rasguño leve en el hombro'];

    this.inventory = [
      { id: this.nextId('i'), name: 'Coco', quantity: 1, unitWeightKg: 0.75, category: 'Comida y agua', condition: 'Fresco' },
      { id: this.nextId('i'), name: 'Agua dulce', quantity: 1, unitWeightKg: 0.7, category: 'Comida y agua', condition: 'Fresco' },
      { id: this.nextId('i'), name: 'Madera', quantity: 2, unitWeightKg: 0.8, category: 'Materiales', condition: 'Fresco' },
    ];

    this.stats = {
      resourcesGathered: 0,
      creaturesDefeated: 0,
      itemsCrafted: 0,
    };
    this.endTitle = undefined;
    this.endSummary = undefined;
    this.escapedBy = undefined;
  }

  public startNewGame() {
    this.audio.enableOnGesture();
    this.audio.playUiClick();
    this.initFreshWorldState();
    this.status = 'playing';
    this.showToast('Recoge restos con [E] · Esquiva ataques con [Q]');
    this.saveState();
    this.emitSnapshot();
  }

  public continueGame() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) {
        this.startNewGame();
        return;
      }
      const s = JSON.parse(raw) as SavedState;
      this.day = s.day;
      this.minutes = s.minutes;
      this.weather = s.weather;
      this.tide = s.tide;
      this.px = s.playerX;
      this.py = s.playerY;
      this.camX = s.playerX;
      this.camY = s.playerY;
      this.scarfTrail = Array.from({ length: 6 }, () => ({ x: this.px, y: this.py }));
      this.health = s.health;
      this.energy = s.energy;
      this.hunger = s.hunger;
      this.thirst = s.thirst;
      this.sanity = s.sanity;
      this.hasBackpack = s.hasBackpack;
      this.equipped = s.equipped;
      this.injuries = s.injuries || [];
      this.inventory = s.inventory || [];
      this.structures = s.structures || [];
      this.escapeSites = s.escapeSites || [];
      this.resources = s.resources || [];
      this.creatures = s.creatures || [];
      this.groundDrops = s.groundDrops || [];
      this.stats = s.stats || { resourcesGathered: 0, creaturesDefeated: 0, itemsCrafted: 0 };
      this.radioWreckGiven = s.radioWreckGiven || 0;
      this.status = 'playing';
      this.audio.enableOnGesture();
      this.audio.playUiClick();
      this.syncAmbienceNow();
      this.showToast(`Día ${this.day} reanudado`);
      this.emitSnapshot();
    } catch {
      this.startNewGame();
    }
  }

  private saveState() {
    if (this.status !== 'playing' && this.status !== 'paused') return;
    try {
      const payload: SavedState = {
        day: this.day,
        minutes: this.minutes,
        weather: this.weather,
        tide: this.tide,
        playerX: this.px,
        playerY: this.py,
        health: this.health,
        energy: this.energy,
        hunger: this.hunger,
        thirst: this.thirst,
        sanity: this.sanity,
        hasBackpack: this.hasBackpack,
        equipped: this.equipped,
        injuries: this.injuries,
        inventory: this.inventory,
        structures: this.structures,
        escapeSites: this.escapeSites,
        resources: this.resources,
        creatures: this.creatures,
        groundDrops: this.groundDrops,
        stats: this.stats,
        radioWreckGiven: this.radioWreckGiven,
      };
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      this.hasSave = true;
      this.savedDay = this.day;
    } catch {
      // ignore storage quota errors
    }
  }

  private clearSave() {
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    this.hasSave = false;
    this.savedDay = undefined;
  }

  public setPaused(paused: boolean) {
    if (this.status !== 'playing' && this.status !== 'paused') return;
    this.status = paused ? 'paused' : 'playing';
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    if (paused) this.saveState();
    this.emitSnapshot();
  }

  public toggleAudio(): boolean {
    const on = this.audio.toggle();
    this.syncAmbienceNow();
    if (on) this.audio.playUiClick();
    this.emitSnapshot();
    return on;
  }

  public playUiClick() {
    this.audio.playUiClick();
  }

  private syncAmbienceNow() {
    let fireProx = 0;
    for (const st of this.structures) {
      if (st.kind === 'campfire' && st.fuel > 0) {
        const d = Math.hypot(st.x - this.px, st.y - this.py);
        fireProx = Math.max(fireProx, Math.max(0, 1 - d / 320));
      }
    }
    const z = zoneAt(this.px, this.py);
    this.audio.syncAmbience(this.weather, fireProx, this.isNight(), z === 'Playa');
  }

  public setMoveVector(dx: number, dy: number) {
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      this.touchMoveX = dx / mag;
      this.touchMoveY = dy / mag;
    } else {
      this.touchMoveX = dx;
      this.touchMoveY = dy;
    }
  }

  public setSprint(active: boolean) {
    this.touchSprint = active;
  }

  public triggerDash() {
    if (this.status !== 'playing' || this.dashCooldown > 0 || this.dashTimer > 0) return;
    if (this.energy < 12) {
      this.showToast('Sin energía suficiente para esquivar');
      return;
    }
    let dx = this.touchMoveX;
    let dy = this.touchMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    const len = Math.hypot(dx, dy);
    if (len > 0.1) {
      this.dashDirX = dx / len;
      this.dashDirY = dy / len;
      this.pFacing = Math.atan2(this.dashDirY, this.dashDirX);
    } else {
      this.dashDirX = Math.cos(this.pFacing);
      this.dashDirY = Math.sin(this.pFacing);
    }
    this.dashTimer = this.dashDuration;
    this.dashCooldown = 0.72;
    this.energy = Math.max(0, this.energy - 12);
    this.spawnParticles(this.px, this.py + 8, '#cfc1a3', 9);
    this.audio.playDash();
  }

  public setModalOpen(open: boolean) {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.touchSprint = false;
    }
  }

  public equipTool(tool: EquippedTool) {
    if (tool === 'hacha' && this.countItem('Hacha primitiva') <= 0) {
      this.showToast('Necesitas fabricar un Hacha primitiva');
      return;
    }
    if (tool === 'lanza' && this.countItem('Lanza') <= 0) {
      this.showToast('Necesitas fabricar una Lanza');
      return;
    }
    if (tool === 'antorcha' && this.countItem('Antorcha') <= 0) {
      this.showToast('Necesitas fabricar una Antorcha');
      return;
    }
    if (tool === 'pico' && this.countItem('Pico de hueso') <= 0) {
      this.showToast('No llevas un Pico');
      return;
    }
    this.equipped = tool;
    this.audio.playEquip();
    this.emitSnapshot();
  }

  public quickUseFoodOrMed() {
    const priority = [
      'Antiséptico',
      'Vendaje',
      'Infusión herbal',
      'Sopa de setas',
      'Pescado asado',
      'Carne ahumada',
      'Coco',
      'Agua dulce',
      'Almeja',
      'Bayas rojas',
      'Seta silvestre',
      'Pescado fresco',
    ];
    for (const name of priority) {
      const item = this.inventory.find((i) => i.name === name && i.quantity > 0);
      if (item) {
        this.useItem(item.id);
        return;
      }
    }
    this.showToast('No llevas comida, agua ni vendajes');
  }

  public sleep() {
    if (this.status !== 'playing') return;
    const nearShelter = this.isNearStructure('shelter', 110);
    const nearFire = this.isNearActiveCampfire(140);
    if (!nearShelter && !nearFire) {
      this.showToast('Acércate a un Refugio o una Fogata encendida para dormir');
      return;
    }
    this.minutes += 6 * 60;
    while (this.minutes >= 24 * 60) {
      this.minutes -= 24 * 60;
      this.day += 1;
    }
    const heal = nearShelter ? 28 : 14;
    this.health = Math.min(100, this.health + heal);
    this.energy = Math.min(100, this.energy + 62);
    this.sanity = Math.min(100, this.sanity + (nearShelter ? 26 : 16));
    this.hunger = Math.max(5, this.hunger - 12);
    this.thirst = Math.max(5, this.thirst - 14);
    this.addFloat(this.px, this.py - 32, `+${heal} Salud · +62 Energía`, '#8fd19e');
    this.showToast(nearShelter ? 'Descansaste bajo el refugio (+6 h)' : 'Dormiste junto a la fogata (+6 h)');
    this.audio.playCraft();
    this.saveState();
    this.emitSnapshot();
  }

  public useItem(itemId: string) {
    const item = this.inventory.find((i) => i.id === itemId);
    if (!item) return;

    if (item.name === 'Hacha primitiva') {
      this.equipped = 'hacha';
      this.showToast('Hacha primitiva equipada');
      this.emitSnapshot();
      return;
    }
    if (item.name === 'Lanza') {
      this.equipped = 'lanza';
      this.showToast('Lanza equipada');
      this.emitSnapshot();
      return;
    }
    if (item.name === 'Antorcha') {
      this.equipped = 'antorcha';
      this.audio.playEquip();
      this.showToast('Antorcha encendida y equipada');
      this.emitSnapshot();
      return;
    }
    if (item.name === 'Pico de hueso') {
      this.equipped = 'pico';
      this.audio.playEquip();
      this.showToast('Pico de hueso equipado');
      this.emitSnapshot();
      return;
    }

    if (item.condition === 'Podrido') {
      this.health = Math.max(0, this.health - 12);
      this.hunger = Math.min(100, this.hunger + 8);
      this.sanity = Math.max(0, this.sanity - 8);
      this.addFloat(this.px, this.py - 28, '¡Podrido! -12 Salud', '#e06b5c');
      this.audio.playHurt();
      this.consumeInventoryItem(item.name, 1);
      this.emitSnapshot();
      return;
    }

    if (item.name === 'Coco') {
      this.hunger = Math.min(100, this.hunger + 16);
      this.thirst = Math.min(100, this.thirst + 18);
      this.energy = Math.min(100, this.energy + 8);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+16 Hambre · +18 Sed', '#8fd19e');
      this.audio.playEat();
    } else if (item.name === 'Agua dulce') {
      this.thirst = Math.min(100, this.thirst + 34);
      this.energy = Math.min(100, this.energy + 6);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+34 Sed', '#7db6db');
      this.audio.playDrink();
    } else if (item.name === 'Bayas rojas') {
      this.hunger = Math.min(100, this.hunger + 12);
      this.thirst = Math.min(100, this.thirst + 7);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+12 Hambre', '#d98a36');
      this.audio.playEat();
    } else if (item.name === 'Bayas negras') {
      this.health = Math.max(0, this.health - 15);
      this.sanity = Math.max(0, this.sanity - 10);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '¡Tóxicas! -15 Salud', '#e06b5c');
      this.audio.playHurt();
    } else if (item.name === 'Carne cruda') {
      this.hunger = Math.min(100, this.hunger + 22);
      this.health = Math.max(0, this.health - 6);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+22 Hambre · -6 Salud', '#d98a36');
      this.audio.playEat();
    } else if (item.name === 'Carne ahumada') {
      this.hunger = Math.min(100, this.hunger + 40);
      this.energy = Math.min(100, this.energy + 18);
      this.sanity = Math.min(100, this.sanity + 6);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+40 Hambre · +18 Energía', '#8fd19e');
      this.audio.playEat();
    } else if (item.name === 'Cangrejo') {
      this.hunger = Math.min(100, this.hunger + 18);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+18 Hambre', '#d98a36');
      this.audio.playEat();
    } else if (item.name === 'Vendaje') {
      this.health = Math.min(100, this.health + 24);
      this.injuries = [];
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+24 Salud · Herida cerrada', '#8fd19e');
      this.audio.playCraft();
    } else if (item.name === 'Infusión herbal') {
      this.health = Math.min(100, this.health + 18);
      this.sanity = Math.min(100, this.sanity + 22);
      this.thirst = Math.min(100, this.thirst + 22);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+18 Salud · +22 Cordura', '#8fd19e');
      this.audio.playDrink();
    } else if (item.name === 'Antiséptico') {
      this.health = Math.min(100, this.health + 38);
      this.sanity = Math.min(100, this.sanity + 12);
      this.injuries = [];
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+38 Salud · Heridas curadas', '#7fd196');
      this.audio.playCraft();
    } else if (item.name === 'Pescado fresco') {
      this.hunger = Math.min(100, this.hunger + 20);
      this.thirst = Math.min(100, this.thirst + 4);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+20 Hambre', '#d98a36');
      this.audio.playEat();
    } else if (item.name === 'Pescado asado') {
      this.hunger = Math.min(100, this.hunger + 36);
      this.energy = Math.min(100, this.energy + 20);
      this.sanity = Math.min(100, this.sanity + 8);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+36 Hambre · +20 Energía', '#8fd19e');
      this.audio.playEat();
    } else if (item.name === 'Almeja') {
      this.hunger = Math.min(100, this.hunger + 11);
      this.thirst = Math.min(100, this.thirst + 6);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+11 Hambre · +6 Sed', '#7db6db');
      this.audio.playEat();
    } else if (item.name === 'Seta silvestre') {
      this.hunger = Math.min(100, this.hunger + 10);
      this.energy = Math.min(100, this.energy + 6);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+10 Hambre', '#d98a36');
      this.audio.playEat();
    } else if (item.name === 'Sopa de setas') {
      this.hunger = Math.min(100, this.hunger + 28);
      this.thirst = Math.min(100, this.thirst + 26);
      this.health = Math.min(100, this.health + 12);
      this.sanity = Math.min(100, this.sanity + 12);
      this.consumeInventoryItem(item.name, 1);
      this.addFloat(this.px, this.py - 28, '+28 HAM · +26 SED · +12 SAL', '#8fd19e');
      this.audio.playDrink();
    } else {
      this.showToast(`${item.name}: material para crafteo o escape`);
    }

    this.checkDeath();
    this.emitSnapshot();
  }

  public dropItem(itemId: string) {
    const item = this.inventory.find((i) => i.id === itemId);
    if (!item) return;

    const dropId = this.nextId('drop');
    const ox = Math.cos(this.pFacing) * 34;
    const oy = Math.sin(this.pFacing) * 34;
    this.groundDrops.push({
      id: dropId,
      name: item.name,
      quantity: 1,
      unitWeightKg: item.unitWeightKg,
      category: item.category,
      condition: item.condition,
      x: this.px + ox,
      y: this.py + oy,
      vx: Math.cos(this.pFacing) * 55,
      vy: Math.sin(this.pFacing) * 55,
      bobPhase: Math.random() * Math.PI * 2,
    });
    this.dropCooldowns.set(dropId, 2.2);
    this.consumeInventoryItem(item.name, 1);
    this.addFloat(this.px, this.py - 24, `Soltaste ${item.name}`, '#d9d0bd');
    this.audio.playDrop();
    this.emitSnapshot();
  }

  public craftRecipe(recipeId: string): boolean {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    if (recipe.unlockBackpack && this.hasBackpack) {
      this.showToast('Ya llevas puesta la Mochila de fibra');
      return false;
    }
    if (recipe.requiresCampfire && !this.isNearActiveCampfire(140)) {
      this.showToast('Necesitas estar junto a una fogata encendida');
      return false;
    }
    if (this.energy < recipe.energyCost) {
      this.showToast('Estás muy agotado para fabricar esto');
      return false;
    }
    for (const ing of recipe.ingredients) {
      if (this.countItem(ing.name) < ing.quantity) {
        this.showToast(`Te falta: ${ing.name}`);
        return false;
      }
    }

    for (const ing of recipe.ingredients) {
      this.consumeInventoryItem(ing.name, ing.quantity);
    }
    this.energy = Math.max(0, this.energy - recipe.energyCost);
    this.stats.itemsCrafted += 1;

    if (recipe.unlockBackpack) {
      this.hasBackpack = true;
      this.addFloat(this.px, this.py - 32, 'Carga máxima: 23 kg', '#8fd19e');
      this.showToast('Mochila de fibra equipada (+8 kg)');
    } else if (recipe.structureKind) {
      const sx = this.px + Math.cos(this.pFacing) * 52;
      const sy = this.py + Math.sin(this.pFacing) * 52;
      this.structures.push({
        id: this.nextId('st'),
        kind: recipe.structureKind,
        x: sx,
        y: sy,
        radius: recipe.structureKind === 'campfire' ? 24 : recipe.structureKind === 'trap' ? 20 : 42,
        fuel: 100,
        trapTimer: recipe.structureKind === 'trap' ? 28 : undefined,
        trapCaught: recipe.structureKind === 'trap' ? false : undefined,
      });
      this.spawnParticles(
        sx,
        sy,
        recipe.structureKind === 'campfire' ? '#e8963c' : recipe.structureKind === 'trap' ? '#c9b48d' : '#a98558',
        14,
      );
      const floatMsg =
        recipe.structureKind === 'campfire'
          ? 'Fogata colocada'
          : recipe.structureKind === 'trap'
            ? 'Trampa armada'
            : 'Refugio levantado';
      this.addFloat(sx, sy - 26, floatMsg, '#e8c17d');
      this.showToast(
        recipe.structureKind === 'campfire'
          ? 'Fogata encendida: calor, luz y cocina cerca'
          : recipe.structureKind === 'trap'
            ? 'Trampa lista: volverá a llenarse con presas pronto'
            : 'Refugio construido: te protege de la lluvia y permite dormir',
      );
    } else if (recipe.resultItem) {
      const added = this.addItem(
        recipe.resultItem.name,
        recipe.resultItem.quantity,
        recipe.resultItem.unitWeightKg,
        recipe.resultItem.category,
        recipe.resultItem.condition,
      );
      if (!added) {
        this.spawnDrop(this.px, this.py, recipe.resultItem.name, recipe.resultItem.quantity);
        this.showToast(`Inventario lleno: ${recipe.resultItem.name} cayó al suelo`);
      } else {
        this.addFloat(this.px, this.py - 30, `+${recipe.resultItem.quantity} ${recipe.resultItem.name}`, '#e8c17d');
        this.showToast(`Fabricaste ${recipe.resultItem.name}`);
      }
      if (recipe.resultItem.name === 'Hacha primitiva') this.equipped = 'hacha';
      if (recipe.resultItem.name === 'Pico de hueso') this.equipped = 'pico';
      if (recipe.resultItem.name === 'Lanza') this.equipped = 'lanza';
      if (recipe.resultItem.name === 'Antorcha') this.equipped = 'antorcha';
    }

    this.audio.playCraft();
    this.saveState();
    this.emitSnapshot();
    return true;
  }

  private maxWeightKg(): number {
    return this.hasBackpack ? 23 : 15;
  }

  private currentWeightKg(): number {
    return Number(
      this.inventory.reduce((sum, i) => sum + i.quantity * i.unitWeightKg, 0).toFixed(2),
    );
  }

  private countItem(name: string): number {
    return this.inventory
      .filter((i) => i.name === name)
      .reduce((sum, i) => sum + i.quantity, 0);
  }

  private addItem(
    name: string,
    qty: number,
    unitWeightKg?: number,
    category?: ItemCategory,
    condition?: ItemCondition,
  ): boolean {
    const meta = ITEM_META[name] ?? {
      unitWeightKg: 0.4,
      category: 'Materiales' as ItemCategory,
      condition: 'Fresco' as ItemCondition,
    };
    const w = unitWeightKg ?? meta.unitWeightKg;
    if (this.currentWeightKg() + w * qty > this.maxWeightKg() + 0.001) {
      return false;
    }

    const cat = category ?? meta.category;
    const cond = condition ?? meta.condition;
    const existing = this.inventory.find(
      (i) => i.name === name && i.condition === cond && !meta.spoilSeconds,
    );
    if (existing) {
      existing.quantity += qty;
    } else {
      const spoilableExisting = this.inventory.find((i) => i.name === name && i.condition === cond);
      if (spoilableExisting) {
        spoilableExisting.quantity += qty;
      } else {
        this.inventory.push({
          id: this.nextId('i'),
          name,
          quantity: qty,
          unitWeightKg: w,
          category: cat,
          condition: cond,
          spoilSeconds: meta.spoilSeconds,
        });
      }
    }
    return true;
  }

  private consumeInventoryItem(name: string, qty: number) {
    let left = qty;
    for (let idx = this.inventory.length - 1; idx >= 0 && left > 0; idx--) {
      const it = this.inventory[idx];
      if (it.name !== name) continue;
      if (it.quantity <= left) {
        left -= it.quantity;
        this.inventory.splice(idx, 1);
      } else {
        it.quantity -= left;
        left = 0;
      }
    }
    if (this.equipped === 'hacha' && this.countItem('Hacha primitiva') <= 0) this.equipped = 'mano';
    if (this.equipped === 'lanza' && this.countItem('Lanza') <= 0) this.equipped = 'mano';
    if (this.equipped === 'antorcha' && this.countItem('Antorcha') <= 0) this.equipped = 'mano';
  }

  private spawnDrop(x: number, y: number, name: string, quantity = 1) {
    const meta = ITEM_META[name] ?? {
      unitWeightKg: 0.4,
      category: 'Materiales' as ItemCategory,
      condition: 'Fresco' as ItemCondition,
    };
    const angle = Math.random() * Math.PI * 2;
    const speed = 45 + Math.random() * 55;
    this.groundDrops.push({
      id: this.nextId('drop'),
      name,
      quantity,
      unitWeightKg: meta.unitWeightKg,
      category: meta.category,
      condition: meta.condition,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private isNearActiveCampfire(radius: number): boolean {
    return this.structures.some(
      (s) => s.kind === 'campfire' && s.fuel > 0 && Math.hypot(s.x - this.px, s.y - this.py) <= radius,
    );
  }

  private isNearStructure(kind: WorldStructure['kind'], radius: number): boolean {
    return this.structures.some(
      (s) => s.kind === kind && Math.hypot(s.x - this.px, s.y - this.py) <= radius,
    );
  }

  private showToast(msg: string) {
    this.toast = msg;
    this.toastTimer = 3.2;
  }

  private addFloat(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.25,
      maxLife: 1.25,
    });
  }

  private spawnParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 35 + Math.random() * 115;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 28,
        size: 2.5 + Math.random() * 3.5,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        gravity: 220,
      });
    }
  }

  public triggerAction() {
    if (this.status !== 'playing' || this.attackCooldown > 0) return;

    this.swingTimer = this.swingDuration;
    this.attackCooldown = this.equipped === 'lanza' ? 0.28 : 0.26;
    this.swingAngle = this.pFacing;
    this.audio.playSwing();

    const target = this.findNearestTarget(86);
    if (!target) return;

    this.pFacing = Math.atan2(target.y - this.py, target.x - this.px);
    this.swingAngle = this.pFacing;

    if (target.type === 'drop') {
      const drop = this.groundDrops.find((d) => d.id === target.id);
      if (drop) this.collectDrop(drop);
      return;
    }

    if (target.type === 'campfire') {
      const fire = this.structures.find((s) => s.id === target.id);
      if (!fire) return;
      if (this.countItem('Madera seca') > 0) {
        this.consumeInventoryItem('Madera seca', 1);
        fire.fuel = Math.min(100, fire.fuel + 45);
        this.addFloat(fire.x, fire.y - 26, '+Leña · Fogata viva', '#f0a64c');
        this.spawnParticles(fire.x, fire.y, '#f5b04d', 10);
        this.audio.playCraft();
      } else if (this.countItem('Madera') > 0) {
        this.consumeInventoryItem('Madera', 1);
        fire.fuel = Math.min(100, fire.fuel + 35);
        this.addFloat(fire.x, fire.y - 26, '+Leña · Fogata viva', '#f0a64c');
        this.spawnParticles(fire.x, fire.y, '#f5b04d', 10);
        this.audio.playCraft();
      } else {
        this.showToast('Necesitas Madera o Madera seca para avivar la fogata');
      }
      this.emitSnapshot();
      return;
    }

    if (target.type === 'shelter') {
      this.sleep();
      return;
    }

    if (target.type === 'trap') {
      const trap = this.structures.find((s) => s.id === target.id);
      if (!trap) return;
      if (trap.trapCaught) {
        trap.trapCaught = false;
        trap.trapTimer = 32;
        const prey = Math.random() < 0.55 ? 'Cangrejo' : 'Carne cruda';
        this.spawnDrop(trap.x, trap.y + 8, prey, 1);
        if (Math.random() < 0.45) this.spawnDrop(trap.x, trap.y + 12, 'Hueso', 1);
        this.stats.resourcesGathered += 1;
        this.spawnParticles(trap.x, trap.y, '#e8c17d', 10);
        this.addFloat(trap.x, trap.y - 24, `¡${prey} atrapado!`, '#8fd19e');
        this.audio.playPickup();
        this.saveState();
      } else {
        const secs = Math.max(1, Math.ceil(trap.trapTimer ?? 20));
        this.showToast(`Trampa armada: revisa en ~${secs} s`);
      }
      this.emitSnapshot();
      return;
    }

    if (target.type === 'escape') {
      const site = this.escapeSites.find((s) => s.id === target.id);
      if (site) this.advanceEscapeSite(site);
      return;
    }

    if (target.type === 'creature') {
      const c = this.creatures.find((cr) => cr.id === target.id);
      if (!c) return;
      const dmg =
        this.equipped === 'lanza'
          ? 26
          : this.equipped === 'hacha'
            ? 19
            : this.equipped === 'antorcha'
              ? 16
              : 9;
      c.hp -= dmg;
      c.hitFlash = 0.2;
      const push = 95;
      const ang = Math.atan2(c.y - this.py, c.x - this.px);
      c.vx += Math.cos(ang) * push;
      c.vy += Math.sin(ang) * push;
      if (c.kind === 'deer' || c.kind === 'crab') {
        c.state = 'flee';
        c.stateTimer = 2.6;
      } else {
        c.state = 'chase';
      }
      this.energy = Math.max(0, this.energy - 2.4);
      this.hitstopTimer = 0.036;
      this.shakeMag = Math.max(this.shakeMag, 4.5);
      this.spawnParticles(c.x, c.y, c.kind === 'shadow' ? '#6d5e87' : '#d65a4f', 10);
      this.addFloat(c.x, c.y - c.radius - 6, `-${dmg}`, '#f3d4b8');
      this.audio.playChop();

      if (c.hp <= 0) {
        this.onCreatureKilled(c);
      }
      this.emitSnapshot();
      return;
    }

    if (target.type === 'resource') {
      const r = this.resources.find((res) => res.id === target.id);
      if (!r || r.respawnTimer > 0) return;

      if (r.kind === 'spring') {
        this.thirst = Math.min(100, this.thirst + 45);
        this.energy = Math.min(100, this.energy + 8);
        if (this.countItem('Agua dulce') < 3 && this.addItem('Agua dulce', 1)) {
          this.addFloat(this.px, this.py - 32, 'Bebiste · +1 Agua dulce', '#7db6db');
        } else {
          this.addFloat(this.px, this.py - 32, '+45 Sed', '#7db6db');
        }
        this.spawnParticles(r.x, r.y, '#72b6de', 10);
        this.audio.playDrink();
        this.emitSnapshot();
        return;
      }

      if (r.kind === 'fishing_spot') {
        const hasRod = this.countItem('Caña de pescar') > 0;
        const chance = hasRod ? 1 : this.equipped === 'lanza' ? 0.72 : 0.48;
        this.energy = Math.max(0, this.energy - 3.5);
        this.spawnParticles(r.x, r.y, '#88d2e8', 12);
        this.audio.playDrink();
        if (Math.random() < chance) {
          this.spawnDrop(this.px, this.py - 10, 'Pescado fresco', 1);
          this.stats.resourcesGathered += 1;
          this.addFloat(r.x, r.y - 24, '¡Pescado fresco!', '#89d4eb');
          r.respawnTimer = 26;
          this.showToast(hasRod ? '¡Buena pesca con tu caña!' : 'Atrapaste un pez en la orilla');
        } else {
          this.addFloat(r.x, r.y - 24, 'Se escapó el pez', '#cfc4ae');
          this.showToast('Sin suerte. Fabrica una Caña de pescar para asegurar capturas');
        }
        this.emitSnapshot();
        return;
      }

      if (r.kind === 'ship_wreck') {
        if (this.shipSalvageDay >= this.day) {
          this.showToast('Ya registraste el casco hoy. Vuelve mañana');
          return;
        }
        this.shipSalvageDay = this.day;
        this.energy = Math.max(0, this.energy - 5);
        this.shakeMag = Math.max(this.shakeMag, 3.5);
        this.spawnParticles(r.x, r.y, '#a98558', 12);
        this.audio.playChop();
        this.spawnDrop(this.px, this.py + 8, 'Madera', 1);
        this.spawnDrop(this.px, this.py - 8, Math.random() < 0.5 ? 'Tela de naufragio' : 'Cuerda', 1);
        if (Math.random() < 0.5) this.spawnDrop(this.px + 10, this.py, 'Agua dulce', 1);
        this.stats.resourcesGathered += 1;
        this.addFloat(r.x, r.y - 32, 'Restos rescatados del casco', '#f2c779');
        this.saveState();
        this.emitSnapshot();
        return;
      }

      const isRock = r.kind === 'rock' || r.kind === 'flint_rock' || r.kind === 'radio_wreck';
      const power = isRock
        ? this.equipped === 'pico'
          ? 24
          : this.equipped === 'hacha'
            ? 14
            : 8
        : this.equipped === 'hacha'
          ? 22
          : this.equipped === 'lanza'
            ? 12
            : 10;

      r.hp -= power;
      r.hitFlash = 0.16;
      r.shake = 0.18;
      this.energy = Math.max(0, this.energy - 1.8);
      this.hitstopTimer = 0.03;
      this.shakeMag = Math.max(this.shakeMag, 3.2);

      const pColor = isRock
        ? '#9aa0a3'
        : r.kind === 'bush_red'
          ? '#c4493b'
          : r.kind === 'bush_black'
            ? '#47364d'
            : r.kind === 'herb'
              ? '#6ab578'
              : r.kind === 'mushroom_patch'
                ? '#e07a5f'
                : r.kind === 'shell_pile'
                  ? '#ede2cb'
                  : '#a98558';
      this.spawnParticles(r.x, r.y, pColor, 8);
      if (isRock) this.audio.playMine();
      else if (
        r.kind === 'bush_red' ||
        r.kind === 'bush_black' ||
        r.kind === 'herb' ||
        r.kind === 'mushroom_patch' ||
        r.kind === 'shell_pile'
      ) {
        this.audio.playRustle();
      } else {
        this.audio.playChop();
      }

      if (r.hp <= 0) {
        this.onResourceHarvested(r);
      }
      this.emitSnapshot();
    }
  }

  private onCreatureKilled(c: Creature) {
    this.creatures = this.creatures.filter((cr) => cr.id !== c.id);
    this.stats.creaturesDefeated += 1;
    if (c.kind === 'crab') {
      this.spawnDrop(c.x, c.y, 'Cangrejo', 1);
    } else if (c.kind === 'deer') {
      this.spawnDrop(c.x, c.y, 'Carne cruda', 2);
      this.spawnDrop(c.x, c.y, 'Piel', 1);
      this.spawnDrop(c.x, c.y, 'Hueso', 1);
    } else if (c.kind === 'boar') {
      this.spawnDrop(c.x, c.y, 'Carne cruda', 2);
      this.spawnDrop(c.x, c.y, 'Piel', 1);
      this.spawnDrop(c.x, c.y, 'Hueso', 1);
    } else if (c.kind === 'snake') {
      this.spawnDrop(c.x, c.y, 'Carne cruda', 1);
      this.spawnDrop(c.x, c.y, 'Hueso', 1);
    } else if (c.kind === 'croc') {
      this.spawnDrop(c.x, c.y, 'Carne cruda', 2);
      this.spawnDrop(c.x, c.y, 'Piel', 2);
      this.spawnDrop(c.x, c.y, 'Hueso', 1);
    } else if (c.kind === 'shadow') {
      this.spawnDrop(c.x, c.y, 'Resina', 1);
      this.sanity = Math.min(100, this.sanity + 12);
    }
    this.addFloat(c.x, c.y - 16, `${c.name} vencido`, '#f3d4b8');
  }

  private onResourceHarvested(r: ResourceNode) {
    this.stats.resourcesGathered += 1;
    r.respawnTimer = r.kind === 'crate' || r.kind === 'radio_wreck' ? 999999 : 135;
    r.hp = 0;

    if (r.kind === 'tree' || r.kind === 'mangrove_tree') {
      this.spawnDrop(r.x, r.y, 'Madera', 2);
      this.spawnDrop(r.x, r.y, 'Tronco', 1);
      if (Math.random() < 0.72) this.spawnDrop(r.x, r.y, 'Resina', 1);
      if (Math.random() < 0.55) this.spawnDrop(r.x, r.y, 'Fibra', 1);
    } else if (r.kind === 'palm') {
      this.spawnDrop(r.x, r.y, 'Madera', 2);
      this.spawnDrop(r.x, r.y, 'Fibra', 2);
      this.spawnDrop(r.x, r.y, 'Coco', 1);
    } else if (r.kind === 'driftwood') {
      this.spawnDrop(r.x, r.y, 'Madera seca', 2);
      this.spawnDrop(r.x, r.y, 'Fibra', 1);
    } else if (r.kind === 'rock') {
      this.spawnDrop(r.x, r.y, 'Piedra', 2);
      if (Math.random() < 0.55) this.spawnDrop(r.x, r.y, 'Piedra afilada', 1);
    } else if (r.kind === 'flint_rock') {
      this.spawnDrop(r.x, r.y, 'Pedernal', 1);
      this.spawnDrop(r.x, r.y, 'Piedra afilada', 1);
      this.spawnDrop(r.x, r.y, 'Piedra', 1);
    } else if (r.kind === 'bush_red') {
      this.spawnDrop(r.x, r.y, 'Bayas rojas', 2);
      this.spawnDrop(r.x, r.y, 'Fibra', 1);
    } else if (r.kind === 'bush_black') {
      this.spawnDrop(r.x, r.y, 'Bayas negras', 2);
      this.spawnDrop(r.x, r.y, 'Fibra', 1);
    } else if (r.kind === 'herb') {
      this.spawnDrop(r.x, r.y, 'Hierbas medicinales', 2);
    } else if (r.kind === 'shell_pile') {
      this.spawnDrop(r.x, r.y, 'Almeja', 2);
      if (Math.random() < 0.4) this.spawnDrop(r.x, r.y, 'Piedra afilada', 1);
    } else if (r.kind === 'mushroom_patch') {
      this.spawnDrop(r.x, r.y, 'Seta silvestre', 2);
      if (Math.random() < 0.35) this.spawnDrop(r.x, r.y, 'Hierbas medicinales', 1);
    } else if (r.kind === 'barrel') {
      this.spawnDrop(r.x, r.y, 'Agua dulce', 1);
      this.spawnDrop(r.x, r.y, Math.random() < 0.5 ? 'Cuerda' : 'Resina', 1);
      if (Math.random() < 0.55) this.spawnDrop(r.x, r.y, 'Tela de naufragio', 1);
    } else if (r.kind === 'crate') {
      this.spawnDrop(r.x, r.y, 'Tela de naufragio', 2);
      this.spawnDrop(r.x, r.y, 'Cuerda', 1);
      if (Math.random() < 0.65) this.spawnDrop(r.x, r.y, 'Agua dulce', 1);
      if (Math.random() < 0.45) this.spawnDrop(r.x, r.y, 'Madera seca', 1);
    } else if (r.kind === 'radio_wreck') {
      if (this.radioWreckGiven === 0) {
        this.spawnDrop(r.x, r.y, 'Radio averiada', 1);
      } else if (this.radioWreckGiven === 1) {
        this.spawnDrop(r.x, r.y, 'Bobina de cobre', 1);
      } else {
        this.spawnDrop(r.x, r.y, 'Batería marina', 1);
      }
      this.radioWreckGiven += 1;
      this.spawnDrop(r.x, r.y, 'Resina', 1);
    }
    this.saveState();
  }

  private collectDrop(drop: GroundDrop) {
    const added = this.addItem(
      drop.name,
      drop.quantity,
      drop.unitWeightKg,
      drop.category,
      drop.condition,
    );
    if (!added) {
      this.showToast(`Mochila llena (${this.currentWeightKg()}/${this.maxWeightKg()} kg). Suelta algo en Mochila.`);
      return;
    }
    this.groundDrops = this.groundDrops.filter((d) => d.id !== drop.id);
    this.addFloat(drop.x, drop.y - 16, `+${drop.quantity} ${drop.name}`, '#e8dfce');
    this.audio.playPickup();
    this.emitSnapshot();
  }

  private advanceEscapeSite(site: EscapeSite) {
    const stages = ESCAPE_STAGE_COSTS[site.id];
    const next = stages[site.stage];
    if (!next) return;

    for (const req of next.req) {
      if (this.countItem(req.name) < req.quantity) {
        const missing = next.req
          .map((r) => `${r.quantity} ${r.name}`)
          .join(' + ');
        this.showToast(`${site.label}: necesitas ${missing}`);
        return;
      }
    }

    for (const req of next.req) {
      this.consumeInventoryItem(req.name, req.quantity);
    }
    site.stage += 1;
    this.spawnParticles(site.x, site.y, '#f2b857', 22);
    this.shakeMag = Math.max(this.shakeMag, 6);
    this.audio.playCraft();

    if (site.stage >= site.maxStage) {
      this.status = 'escaped';
      this.escapedBy = site.id;
      this.audio.playVictory();
      this.clearSave();
      if (site.id === 'balsa') {
        this.endTitle = 'Zarpaste de Isla Cuervo';
        this.endSummary = `En el día ${this.day}, tu balsa cruzó la rompiente hacia el océano abierto.`;
      } else if (site.id === 'baliza') {
        this.endTitle = 'Señal divisada en el acantilado';
        this.endSummary = `La columna de fuego y humo de tu baliza atrajo a un carguero en el día ${this.day}.`;
      } else {
        this.endTitle = 'Rescate confirmado por radio';
        this.endSummary = `En el día ${this.day}, tu señal SOS llegó al guarda costas antes de la tormenta.`;
      }
    } else {
      this.addFloat(site.x, site.y - 42, `${site.label} (${site.stage}/${site.maxStage})`, '#f2c779');
      this.showToast(`Avanzaste ${site.label}: ${next.name}`);
      this.saveState();
    }
    this.emitSnapshot();
  }

  private findNearestTarget(maxDist: number): ActionTarget | null {
    let best: ActionTarget | null = null;
    let bestScore = maxDist;

    // Prioritize escape sites, drops, campfires, shelters, creatures, resources
    for (const s of this.escapeSites) {
      const d = Math.hypot(s.x - this.px, s.y - this.py) - s.radius;
      if (d < bestScore) {
        const nextStage = ESCAPE_STAGE_COSTS[s.id][s.stage];
        bestScore = d;
        best = {
          type: 'escape',
          id: s.id,
          label: nextStage ? `${s.label}: ${nextStage.name}` : s.label,
          x: s.x,
          y: s.y,
          dist: d,
        };
      }
    }

    for (const dItem of this.groundDrops) {
      if ((this.dropCooldowns.get(dItem.id) ?? 0) > 0) continue;
      const d = Math.hypot(dItem.x - this.px, dItem.y - this.py);
      if (d < Math.min(bestScore, 58)) {
        bestScore = d;
        best = {
          type: 'drop',
          id: dItem.id,
          label: `Recoger ${dItem.name}`,
          x: dItem.x,
          y: dItem.y,
          dist: d,
        };
      }
    }

    for (const st of this.structures) {
      const d = Math.hypot(st.x - this.px, st.y - this.py) - st.radius;
      if (d < Math.min(bestScore, 62)) {
        bestScore = d;
        best = {
          type: st.kind,
          id: st.id,
          label:
            st.kind === 'campfire'
              ? 'Avivar fogata'
              : st.kind === 'trap'
                ? st.trapCaught
                  ? 'Recoger presa'
                  : 'Revisar trampa'
                : 'Dormir en refugio',
          x: st.x,
          y: st.y,
          dist: d,
        };
      }
    }

    for (const c of this.creatures) {
      const d = Math.hypot(c.x - this.px, c.y - this.py) - c.radius;
      if (d < bestScore) {
        bestScore = d;
        best = {
          type: 'creature',
          id: c.id,
          label: `Atacar ${c.name}`,
          x: c.x,
          y: c.y,
          dist: d,
        };
      }
    }

    for (const r of this.resources) {
      if (r.respawnTimer > 0) continue;
      const d = Math.hypot(r.x - this.px, r.y - this.py) - r.radius;
      if (d < bestScore) {
        bestScore = d;
        const label =
          r.kind === 'spring'
            ? 'Beber agua dulce'
            : r.kind === 'tree' || r.kind === 'mangrove_tree'
              ? 'Talar árbol'
              : r.kind === 'palm'
                ? 'Talar palmera'
                : r.kind === 'driftwood'
                  ? 'Recoger madera seca'
                  : r.kind === 'rock'
                    ? 'Picar roca'
                    : r.kind === 'flint_rock'
                      ? 'Extraer pedernal'
                      : r.kind === 'crate'
                        ? 'Abrir caja'
                        : r.kind === 'radio_wreck'
                          ? 'Desmontar radio'
                          : r.kind === 'herb'
                            ? 'Recolectar hierbas'
                            : r.kind === 'ship_wreck'
                              ? this.shipSalvageDay < this.day
                                ? 'Registrar naufragio'
                                : 'Casco registrado'
                              : r.kind === 'fishing_spot'
                                ? 'Pescar'
                                : r.kind === 'shell_pile'
                                  ? 'Recoger almejas'
                                  : r.kind === 'mushroom_patch'
                                    ? 'Recolectar setas'
                                    : r.kind === 'barrel'
                                      ? 'Abrir barril'
                                      : 'Cosechar bayas';
        best = { type: 'resource', id: r.id, label, x: r.x, y: r.y, dist: d };
      }
    }

    return best;
  }

  private checkDeath() {
    if (this.health > 0 || this.status !== 'playing') return;
    this.status = 'dead';
    this.clearSave();
    this.endTitle = 'La isla reclamó tu vida';
    this.endSummary = `Sobreviviste ${this.day} ${this.day === 1 ? 'día' : 'días'} en Isla Cuervo.`;
    this.audio.playHurt();
  }

  private isNight(): boolean {
    const h = this.minutes / 60;
    return h >= 20 || h < 5.75;
  }

  private update(dt: number) {
    this.elapsed += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }

    if (this.status !== 'playing') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Clocks, weather & tides (1 real sec = ~2.6 game minutes -> full day ~9 min)
    this.minutes += dt * 2.6;
    if (this.minutes >= 24 * 60) {
      this.minutes -= 24 * 60;
      this.day += 1;
      this.showToast(`Amanece el Día ${this.day}`);
    }
    this.tide = Math.sin((this.minutes / (24 * 60)) * Math.PI * 2) > 0.15 ? 'Marea alta' : 'Marea baja';

    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      const roll = Math.random();
      this.weather =
        roll < 0.48
          ? 'Soleado'
          : roll < 0.72
            ? 'Lluvia tropical'
            : roll < 0.88
              ? 'Niebla'
              : 'Tormenta';
      this.weatherTimer = 65 + Math.random() * 55;
      this.syncAmbienceNow();
      this.showToast(`Clima: ${this.weather}`);
    }

    if (this.weather === 'Tormenta') {
      this.nextLightning -= dt;
      if (this.nextLightning <= 0) {
        this.lightningAlpha = 0.62;
        this.audio.playThunder();
        this.nextLightning = 9 + Math.random() * 14;
      }
    }
    this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.45);

    // Cooldowns & animations
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.shakeMag = Math.max(0, this.shakeMag - dt * 18);

    // Occasional distant coastal seabird calls in daylight
    this.nextBirdTimer -= dt;
    if (this.nextBirdTimer <= 0) {
      if (!this.isNight() && this.weather !== 'Tormenta') this.audio.playBird();
      this.nextBirdTimer = 14 + Math.random() * 20;
    }
    this.syncAmbienceNow();

    // Trampas de pinchos y cofres (la esquiva los salta)
    if (spikeHits(this.px, this.py, this.elapsed, this.dashTimer > 0)) {
      this.health = Math.max(0, this.health - 9);
      this.hurtFlash = 0.3;
      this.shakeMag = 6;
      this.addFloat(this.px, this.py - 28, '-9 ¡Pinchos!', '#ff8a75');
    }
    const chest = openChest(this.px, this.py, this.day);
    if (chest) {
      const loot = ['Madera', 'Fibra', 'Resina', 'Hueso', 'Piel', 'Carne cruda'];
      for (let i = 0; i < 3; i++) this.spawnDrop(chest.x, chest.y + 26, loot[Math.floor(Math.random() * loot.length)], 1);
      this.spawnParticles(chest.x, chest.y - 10, '#ffd873', 16);
      this.showToast('¡Cofre abierto!');
    }
    // Polvo al caminar
    if (this.pSpeedCur > 20 && Math.random() < dt * 7) {
      this.particles.push({ x: this.px, y: this.py + 10, vx: (Math.random() - 0.5) * 24, vy: -14, size: 3, color: '#cdb88f', life: 0.4, maxLife: 0.7, gravity: 20 });
    }

    // Player movement (keyboard + mobile virtual joystick + Android TV D-pad/gamepad)
    let mx = this.touchMoveX;
    let my = this.touchMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;

    let padSprint = false;
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads.find((g) => g && g.connected) ?? null;
    if (pad) {
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (Math.hypot(ax, ay) > 0.22) {
        mx += ax;
        my += ay;
      }
      if (pad.buttons[12]?.pressed) my -= 1; // D-pad Up
      if (pad.buttons[13]?.pressed) my += 1; // D-pad Down
      if (pad.buttons[14]?.pressed) mx -= 1; // D-pad Left
      if (pad.buttons[15]?.pressed) mx += 1; // D-pad Right
      if (pad.buttons[6]?.pressed || pad.buttons[7]?.pressed) padSprint = true;

      const pressedNow = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
      const justPressed = (idx: number) => pressedNow(idx) && !this.gamepadButtonsPrev[idx];

      if (justPressed(0)) this.triggerAction(); // A / Cross / TV OK
      if (justPressed(1)) this.triggerDash(); // B / Circle
      if (justPressed(2)) this.quickUseFoodOrMed(); // X / Square
      if (justPressed(9)) this.setPaused(true); // Start
      if (justPressed(4) || justPressed(5)) {
        const order: EquippedTool[] = ['mano', 'hacha', 'pico', 'lanza', 'antorcha'];
        const curIdx = order.indexOf(this.equipped);
        const dir = justPressed(5) ? 1 : -1;
        for (let step = 1; step <= order.length; step++) {
          const next = order[(curIdx + dir * step + order.length) % order.length];
          const owned =
            next === 'mano' ||
            (next === 'hacha' && this.countItem('Hacha primitiva') > 0) ||
            (next === 'pico' && this.countItem('Pico de hueso') > 0) ||
            (next === 'lanza' && this.countItem('Lanza') > 0) ||
            (next === 'antorcha' && this.countItem('Antorcha') > 0);
          if (owned) {
            this.equipTool(next);
            break;
          }
        }
      }
      this.gamepadButtonsPrev = pad.buttons.map((b) => Boolean(b?.pressed));
    }

    const mag = Math.hypot(mx, my);
    const sprinting =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint || padSprint) &&
      this.energy > 5 &&
      mag > 0.1;

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      const dashSpeed = 430;
      this.movePlayerWithCollisions(this.dashDirX * dashSpeed * dt, this.dashDirY * dashSpeed * dt);
      this.pSpeedCur = dashSpeed;
      if (Math.random() < dt * 28) {
        this.particles.push({
          x: this.px + (Math.random() - 0.5) * 10,
          y: this.py + 8,
          vx: -this.dashDirX * 45 + (Math.random() - 0.5) * 20,
          vy: -this.dashDirY * 45 - 10,
          size: 4 + Math.random() * 3,
          color: 'rgba(218, 206, 180, 0.45)',
          life: 0.35,
          maxLife: 0.35,
        });
      }
    } else if (mag > 0.05) {
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      const overweight = this.currentWeightKg() > this.maxWeightKg() ? 0.68 : 1;
      const baseSpeed = (sprinting ? 245 : 170) * overweight;
      const dx = nx * baseSpeed * dt;
      const dy = ny * baseSpeed * dt;
      this.movePlayerWithCollisions(dx, dy);
      this.pFacing = Math.atan2(ny, nx);
      this.pWalkCycle += dt * (sprinting ? 14 : 9.5);
      this.pSpeedCur = baseSpeed;
      if (sprinting) {
        this.energy = Math.max(0, this.energy - dt * 7.5);
        if (Math.random() < dt * 11) {
          this.particles.push({
            x: this.px - nx * 8 + (Math.random() - 0.5) * 6,
            y: this.py + 9,
            vx: -nx * 18 + (Math.random() - 0.5) * 16,
            vy: -14 - Math.random() * 10,
            size: 3 + Math.random() * 2.5,
            color: zoneAt(this.px, this.py) === 'Manglar' ? 'rgba(90, 120, 96, 0.4)' : 'rgba(205, 188, 152, 0.4)',
            life: 0.36,
            maxLife: 0.36,
          });
        }
      }
      this.footprintAccum += dt;
      if (this.footprintAccum >= (sprinting ? 0.2 : 0.3)) {
        this.footprintAccum = 0;
        const side = Math.sin(this.pWalkCycle) >= 0 ? 4 : -4;
        const pxFoot = this.px - Math.sin(this.pFacing) * side;
        const pyFoot = this.py + 8 + Math.cos(this.pFacing) * side * 0.4;
        this.footprints.push({ x: pxFoot, y: pyFoot, angle: this.pFacing, life: 4.5 });
        if (this.footprints.length > 34) this.footprints.shift();
        this.audio.playFootstep(zoneAt(this.px, this.py), sprinting);
      }
    } else {
      this.pSpeedCur = 0;
    }

    for (let i = this.footprints.length - 1; i >= 0; i--) {
      this.footprints[i].life -= dt;
      if (this.footprints[i].life <= 0) this.footprints.splice(i, 1);
    }

    // Scarf follow trail
    if (this.scarfTrail.length > 0) {
      this.scarfTrail[0].x = this.px - Math.cos(this.pFacing) * 7;
      this.scarfTrail[0].y = this.py - 16;
      for (let i = 1; i < this.scarfTrail.length; i++) {
        const prev = this.scarfTrail[i - 1];
        const cur = this.scarfTrail[i];
        cur.x += (prev.x - cur.x) * Math.min(1, dt * 16) + Math.sin(this.elapsed * 5 + i) * 0.3;
        cur.y += (prev.y - cur.y) * Math.min(1, dt * 16);
      }
    }

    // Survival vitals decay
    const nearFire = this.isNearActiveCampfire(140);
    const nearShelter = this.isNearStructure('shelter', 110);
    const night = this.isNight();
    const coldWet = this.weather === 'Tormenta' || this.weather === 'Lluvia tropical' || night;

    this.hunger = Math.max(0, this.hunger - dt * 0.24);
    this.thirst = Math.max(0, this.thirst - dt * 0.34);
    if (mag < 0.05) {
      this.energy = Math.min(100, this.energy + dt * (nearFire ? 2.6 : 1.3));
    }

    if (nearFire || nearShelter) {
      this.temperature = 'Óptima';
      this.sanity = Math.min(100, this.sanity + dt * 0.6);
    } else if (coldWet && this.equipped !== 'antorcha') {
      this.temperature = 'Hipotermia';
      this.sanity = Math.max(0, this.sanity - dt * (night ? 0.85 : 0.35));
      this.health = Math.max(0, this.health - dt * 0.25);
    } else if (this.weather === 'Soleado' && this.minutes > 12 * 60 && this.minutes < 16 * 60) {
      this.temperature = 'Golpe de calor';
      this.thirst = Math.max(0, this.thirst - dt * 0.22);
    } else {
      this.temperature = 'Óptima';
    }

    if (this.hunger <= 0) this.health = Math.max(0, this.health - dt * 1.1);
    if (this.thirst <= 0) this.health = Math.max(0, this.health - dt * 1.35);

    // Inventory spoilage
    for (const item of this.inventory) {
      if (item.spoilSeconds !== undefined && item.condition !== 'Podrido') {
        item.spoilSeconds -= dt;
        if (item.spoilSeconds <= 0) {
          item.condition = 'Podrido';
          this.showToast(`${item.name} se ha echado a perder`);
        }
      }
    }

    // Structures (campfire fuel & ambient embers)
    for (const st of this.structures) {
      if (st.kind === 'campfire' && st.fuel > 0) {
        st.fuel = Math.max(0, st.fuel - dt * (this.weather === 'Tormenta' ? 0.9 : 0.32));
        if (Math.random() < dt * 7) {
          this.particles.push({
            x: st.x + (Math.random() - 0.5) * 14,
            y: st.y - 6,
            vx: (Math.random() - 0.5) * 18,
            vy: -32 - Math.random() * 28,
            size: 2 + Math.random() * 2.5,
            color: Math.random() < 0.5 ? '#f7b952' : '#d96734',
            life: 0.45 + Math.random() * 0.4,
            maxLife: 0.85,
          });
        }
        // Soft rising smoke plume drifting with wind
        if (Math.random() < dt * 3.8) {
          this.particles.push({
            x: st.x + (Math.random() - 0.5) * 10,
            y: st.y - 18,
            vx: 14 + Math.random() * 10,
            vy: -28 - Math.random() * 14,
            size: 6 + Math.random() * 6,
            color: 'rgba(182, 188, 186, 0.34)',
            life: 1.5 + Math.random() * 0.8,
            maxLife: 2.3,
          });
        }
      } else if (st.kind === 'trap' && !st.trapCaught) {
        st.trapTimer = (st.trapTimer ?? 28) - dt;
        if (st.trapTimer <= 0) {
          st.trapCaught = true;
          this.addFloat(st.x, st.y - 24, '¡Trampa llena!', '#f2c779');
          this.spawnParticles(st.x, st.y, '#e8c17d', 8);
          this.audio.playPickup();
        }
      }
    }

    // Respawning resource nodes & hit feedback
    for (const r of this.resources) {
      if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - dt);
      if (r.shake > 0) r.shake = Math.max(0, r.shake - dt);
      if (r.respawnTimer > 0 && r.respawnTimer < 50000) {
        r.respawnTimer -= dt;
        if (r.respawnTimer <= 0) r.hp = r.maxHp;
      }
    }

    // Ground drops physics + auto-pickup
    for (const [id, t] of this.dropCooldowns) {
      if (t - dt <= 0) this.dropCooldowns.delete(id);
      else this.dropCooldowns.set(id, t - dt);
    }

    for (let i = this.groundDrops.length - 1; i >= 0; i--) {
      const d = this.groundDrops[i];
      d.bobPhase += dt * 4;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= Math.pow(0.05, dt);
      d.vy *= Math.pow(0.05, dt);

      const dist = Math.hypot(d.x - this.px, d.y - this.py);
      if ((this.dropCooldowns.get(d.id) ?? 0) <= 0 && dist < 44) {
        const added = this.addItem(d.name, d.quantity, d.unitWeightKg, d.category, d.condition);
        if (added) {
          this.addFloat(d.x, d.y - 14, `+${d.quantity} ${d.name}`, '#e8dfce');
          this.audio.playPickup();
          this.groundDrops.splice(i, 1);
        }
      }
    }

    // Nocturnal shadow predator spawning (faster if player carries raw meat!)
    const hasRawMeat = this.countItem('Carne cruda') > 0;
    if (night) {
      this.shadowSpawnTimer -= dt * (hasRawMeat ? 1.85 : 1);
      if (this.shadowSpawnTimer <= 0) {
        this.shadowSpawnTimer = 28 + Math.random() * 14;
        const activeShadows = this.creatures.filter((c) => c.kind === 'shadow').length;
        if (activeShadows < 2) {
          const ang = Math.random() * Math.PI * 2;
          const sx = Math.max(200, Math.min(WORLD_W - 200, this.px + Math.cos(ang) * 380));
          const sy = Math.max(200, Math.min(WORLD_H - 200, this.py + Math.sin(ang) * 380));
          this.creatures.push({
            id: this.nextId('sh'),
            kind: 'shadow',
            name: 'Acechador nocturno',
            x: sx,
            y: sy,
            homeX: sx,
            homeY: sy,
            vx: 0,
            vy: 0,
            radius: 17,
            hp: 46,
            maxHp: 46,
            damage: 16,
            speed: 132,
            aggressive: true,
            state: 'chase',
            stateTimer: 4,
            hitFlash: 0,
            facing: 0,
          });
          this.showToast('Algo acecha en la oscuridad... usa fuego o antorcha');
        }
      }
    }

    // Creatures AI
    this.updateCreatures(dt, hasRawMeat);

    // Particles & floating texts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.gravity) p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      f.y -= dt * 34;
    }

    // Smooth camera follow
    this.camX += (this.px - this.camX) * Math.min(1, dt * 8.5);
    this.camY += (this.py - this.camY) * Math.min(1, dt * 8.5);

    this.activeTarget = this.findNearestTarget(86);
    this.checkDeath();

    this.saveAccum += dt;
    if (this.saveAccum >= 15) {
      this.saveAccum = 0;
      this.saveState();
    }
  }

  private updateCreatures(dt: number, hasRawMeat: boolean) {
    const playerTorch = this.equipped === 'antorcha';

    for (let i = this.creatures.length - 1; i >= 0; i--) {
      const c = this.creatures[i];
      c.hitFlash = Math.max(0, c.hitFlash - dt);
      c.stateTimer -= dt;

      // Shadow creatures vanish in daylight
      if (c.kind === 'shadow' && !this.isNight()) {
        this.creatures.splice(i, 1);
        continue;
      }

      const dx = this.px - c.x;
      const dy = this.py - c.y;
      const dist = Math.hypot(dx, dy);
      const aggroRadius = c.kind === 'shadow' ? 420 : hasRawMeat ? 235 : 175;

      // Fire/torch repels shadow creatures
      const fireRepel = this.structures.find(
        (s) => s.kind === 'campfire' && s.fuel > 0 && Math.hypot(c.x - s.x, c.y - s.y) < 130,
      );
      if (c.kind === 'shadow' && (fireRepel || (playerTorch && dist < 115))) {
        const rx = fireRepel ? c.x - fireRepel.x : c.x - this.px;
        const ry = fireRepel ? c.y - fireRepel.y : c.y - this.py;
        const rLen = Math.max(1, Math.hypot(rx, ry));
        c.vx = (rx / rLen) * c.speed * 1.1;
        c.vy = (ry / rLen) * c.speed * 1.1;
        c.state = 'flee';
        c.stateTimer = 1.2;
      } else if (c.state === 'flee') {
        const ang = Math.atan2(c.y - this.py, c.x - this.px);
        c.vx = Math.cos(ang) * c.speed;
        c.vy = Math.sin(ang) * c.speed;
        if (c.stateTimer <= 0 || dist > 260) c.state = 'wander';
      } else if (c.aggressive && dist < aggroRadius && c.state !== 'cooldown' && c.state !== 'windup') {
        c.state = 'chase';
      }

      if (c.state === 'chase') {
        if (dist > aggroRadius * 1.45 && c.kind !== 'shadow') {
          c.state = 'wander';
        } else if (dist < c.radius + 32) {
          c.state = 'windup';
          c.stateTimer = 0.42;
          c.vx = 0;
          c.vy = 0;
          if (c.aggressive) this.audio.playGrowl();
        } else {
          c.vx = (dx / Math.max(1, dist)) * c.speed;
          c.vy = (dy / Math.max(1, dist)) * c.speed;
          c.facing = Math.atan2(dy, dx);
        }
      } else if (c.state === 'windup') {
        if (c.stateTimer <= 0) {
          // Player is invulnerable while dodge rolling!
          if (dist < c.radius + 46 && this.dashTimer <= 0) {
            const hasShield = this.countItem('Escudo de corteza') > 0;
            const dmg = hasShield ? Math.max(2, Math.round(c.damage * 0.65)) : c.damage;
            this.health = Math.max(0, this.health - dmg);
            this.hurtFlash = 0.28;
            this.shakeMag = Math.max(this.shakeMag, hasShield ? 4.2 : 6.5);
            this.addFloat(
              this.px,
              this.py - 32,
              hasShield ? `-${dmg} (Escudo)` : `-${dmg}`,
              hasShield ? '#f2c779' : '#e06b5c',
            );
            this.audio.playHurt();
            if (Math.random() < (hasShield ? 0.18 : 0.35) && this.injuries.length < 3 && c.kind !== 'shadow') {
              this.injuries.push(`Mordedura de ${c.name.toLowerCase()}`);
            }
          } else if (dist < c.radius + 46 && this.dashTimer > 0) {
            this.addFloat(this.px, this.py - 34, '¡Esquivado!', '#7fd196');
          }
          c.state = 'cooldown';
          c.stateTimer = 0.9;
        }
      } else if (c.state === 'cooldown') {
        c.vx *= 0.85;
        c.vy *= 0.85;
        if (c.stateTimer <= 0) c.state = 'chase';
      } else if (c.state === 'wander') {
        if (c.stateTimer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          c.facing = ang;
          const moving = Math.random() < 0.6;
          c.vx = moving ? Math.cos(ang) * c.speed * 0.42 : 0;
          c.vy = moving ? Math.sin(ang) * c.speed * 0.42 : 0;
          c.stateTimer = 1.6 + Math.random() * 2.5;
        }
        // Passive creatures flee if player gets very close
        if (!c.aggressive && dist < 85 && c.kind === 'deer') {
          c.state = 'flee';
          c.stateTimer = 2.0;
        }
      }

      const nx = c.x + c.vx * dt;
      const ny = c.y + c.vy * dt;
      if (isWalkable(nx, c.y, this.tide) || c.kind === 'shadow') c.x = nx;
      else c.vx = -c.vx;
      if (isWalkable(c.x, ny, this.tide) || c.kind === 'shadow') c.y = ny;
      else c.vy = -c.vy;
    }
  }

  private movePlayerWithCollisions(dx: number, dy: number) {
    const canStand = (tx: number, ty: number) => {
      if (!isWalkable(tx, ty, this.tide)) return false;
      for (const r of this.resources) {
        if (
          r.respawnTimer > 0 ||
          r.kind === 'herb' ||
          r.kind === 'driftwood' ||
          r.kind === 'shell_pile' ||
          r.kind === 'mushroom_patch'
        ) {
          continue;
        }
        if (Math.hypot(tx - r.x, ty - r.y) < r.radius + 12) return false;
      }
      return true;
    };

    if (canStand(this.px + dx, this.py)) this.px += dx;
    if (canStand(this.px, this.py + dy)) this.py += dy;
  }

  // ===== RENDERING =====

  private render() {
    const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

    this.renderer.render(this.ctx, {
      w: this.viewW,
      day: this.day,
      h: this.viewH,
      elapsed: this.elapsed,
      minutes: this.minutes,
      weather: this.weather,
      tide: this.tide,
      camX: this.camX,
      camY: this.camY,
      shakeX,
      shakeY,
      px: this.px,
      py: this.py,
      pFacing: this.pFacing,
      pWalkCycle: this.pWalkCycle,
      pSpeedCur: this.pSpeedCur,
      hasBackpack: this.hasBackpack,
      equipped: this.equipped,
      swingTimer: this.swingTimer,
      swingDuration: this.swingDuration,
      swingAngle: this.swingAngle,
      hurtFlash: this.hurtFlash,
      dashTimer: this.dashTimer,
      dashDuration: this.dashDuration,
      health: this.health,
      temperature: this.temperature,
      lightningAlpha: this.lightningAlpha,
      scarfTrail: this.scarfTrail,
      footprints: this.footprints,
      resources: this.resources,
      structures: this.structures,
      escapeSites: this.escapeSites,
      groundDrops: this.groundDrops,
      creatures: this.creatures,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      activeTarget: this.activeTarget,
      status: this.status,
      rainDrops: this.rainDrops,
    });
  }

  private emitSnapshot() {
    const h = Math.floor(this.minutes / 60) % 24;
    const m = Math.floor(this.minutes % 60);
    const clock = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

    const escape: GameSnapshot['escape'] = {
      radio: { stage: 0, maxStage: 4, label: 'Torre de radio' },
      balsa: { stage: 0, maxStage: 4, label: 'Balsa oceánica' },
      baliza: { stage: 0, maxStage: 3, label: 'Baliza de emergencia' },
    };
    for (const s of this.escapeSites) {
      escape[s.id] = { stage: s.stage, maxStage: s.maxStage, label: s.label };
    }

    this.onSnapshot({
      status: this.status,
      day: this.day,
      clock,
      minutes: this.minutes,
      weather: this.weather,
      tide: this.tide,
      zone: zoneAt(this.px, this.py),
      health: Math.round(this.health),
      energy: Math.round(this.energy),
      hunger: Math.round(this.hunger),
      thirst: Math.round(this.thirst),
      sanity: Math.round(this.sanity),
      temperature: this.temperature,
      weightKg: this.currentWeightKg(),
      maxWeightKg: this.maxWeightKg(),
      hasBackpack: this.hasBackpack,
      hasShield: this.countItem('Escudo de corteza') > 0,
      hasRawMeat: this.countItem('Carne cruda') > 0,
      nearCampfire: this.isNearActiveCampfire(140),
      nearShelter: this.isNearStructure('shelter', 110),
      equipped: this.equipped,
      injuries: [...this.injuries],
      inventory: this.inventory.map((i) => ({ ...i })),
      escape,
      activePrompt: this.activeTarget ? this.activeTarget.label : null,
      toast: this.toast,
      stats: { ...this.stats },
      endTitle: this.endTitle,
      endSummary: this.endSummary,
      escapedBy: this.escapedBy,
      audioOn: this.audio.isEnabled(),
      hasSave: this.hasSave,
      savedDay: this.savedDay,
    });
  }

  private quality = 1;
  private slowTime = 0;

  private loop = (now: number) => {
    // Si va por debajo de ~40 FPS durante 2 s, baja un escalón la resolución
    const frame = now - this.lastFrame;
    if (this.status === 'playing' && frame > 25 && frame < 250) this.slowTime += frame;
    else this.slowTime = Math.max(0, this.slowTime - frame * 0.5);
    if (this.slowTime > 2000 && this.quality > 0.5) {
      this.quality -= 0.15;
      this.slowTime = 0;
      this.handleResize();
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;

    this.update(dt);
    this.render();

    this.snapshotAccum += dt;
    if (this.snapshotAccum >= SNAPSHOT_INTERVAL && this.status === 'playing') {
      this.snapshotAccum = 0;
      this.emitSnapshot();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private handleResize = () => {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    // Límite de píxeles: los TV intentan dibujar en 1080p/4K y no pueden
    const isTV = /TV|AFT|BRAVIA|SmartTV/i.test(navigator.userAgent) || (window.innerWidth >= 900 && !('ontouchstart' in window) && /Android/i.test(navigator.userAgent));
    const maxPixels = (isTV ? 1280 * 720 : 1920 * 1080) * this.quality;
    this.viewW = Math.max(320, width);
    this.viewH = Math.max(320, height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(maxPixels / (this.viewW * this.viewH)));
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.modalOpen) return;
    if (this.status !== 'playing') {
      if (
        (e.code === 'Escape' ||
          e.code === 'KeyP' ||
          e.key === 'GoBack' ||
          e.key === 'BrowserBack') &&
        this.status === 'paused'
      ) {
        this.setPaused(false);
      }
      return;
    }

    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space' ||
      e.code === 'Enter' ||
      e.code === 'NumpadEnter'
    ) {
      e.preventDefault();
    }

    this.keys.add(e.code);

    if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
      this.triggerAction();
    } else if (e.code === 'Digit1') {
      this.equipTool('mano');
    } else if (e.code === 'Digit2') {
      this.equipTool('hacha');
    } else if (e.code === 'Digit3') {
      this.equipTool('pico');
    } else if (e.code === 'Digit4') {
      this.equipTool('lanza');
    } else if (e.code === 'Digit5') {
      this.equipTool('antorcha');
    } else if (e.code === 'Digit6') {
      this.quickUseFoodOrMed();
    } else if (e.code === 'KeyQ') {
      this.triggerDash();
    } else if (e.code === 'KeyR') {
      this.sleep();
    } else if (
      e.code === 'Escape' ||
      e.code === 'KeyP' ||
      e.key === 'GoBack' ||
      e.key === 'BrowserBack' ||
      e.code === 'Backspace'
    ) {
      this.setPaused(true);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  };

  private onCanvasPointerDown = (e: PointerEvent) => {
    if (this.status !== 'playing' || this.modalOpen || e.pointerType === 'touch') return;
    const rect = this.canvas.getBoundingClientRect();
    const wx = e.clientX - rect.left + (this.camX - this.viewW / 2);
    const wy = e.clientY - rect.top + (this.camY - this.viewH / 2);
    this.pFacing = Math.atan2(wy - this.py, wx - this.px);
    this.triggerAction();
  };

  private onVisibilityChange = () => {
    if (document.hidden && this.status === 'playing') this.saveState();
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('pointerdown', this.onCanvasPointerDown);

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  public dispose() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    this.audio.dispose();
  }
}

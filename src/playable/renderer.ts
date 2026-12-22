import { drawExtras } from './extras';
import type { MicroProp, TerrainAssets } from './textures.ts';
import type {
  Creature,
  EquippedTool,
  EscapeSite,
  FloatingText,
  GroundDrop,
  Particle,
  ResourceNode,
  TideType,
  WeatherType,
  WorldStructure,
} from './types.ts';
import { CAMP_X, CAMP_Y, WORLD_H, WORLD_W, islandElevation } from './worldGen.ts';

export interface RenderContextState {
  w: number;
  h: number;
  elapsed: number;
  minutes: number;
  weather: WeatherType;
  tide: TideType;
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  px: number;
  py: number;
  pFacing: number;
  pWalkCycle: number;
  pSpeedCur: number;
  hasBackpack: boolean;
  equipped: EquippedTool;
  swingTimer: number;
  swingDuration: number;
  swingAngle: number;
  hurtFlash: number;
  dashTimer: number;
  dashDuration: number;
  health: number;
  temperature: string;
  lightningAlpha: number;
  scarfTrail: { x: number; y: number }[];
  footprints: { x: number; y: number; angle: number; life: number }[];
  resources: ResourceNode[];
  structures: WorldStructure[];
  escapeSites: EscapeSite[];
  groundDrops: GroundDrop[];
  creatures: Creature[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  activeTarget: { label: string; x: number; y: number } | null;
  status: string;
  day: number;
  rainDrops: { x: number; y: number; len: number; speed: number }[];
}

export class RealisticRenderer {
  private assets: TerrainAssets;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private birds: { x: number; y: number; vx: number; vy: number; phase: number; scale: number }[] = [];
  private fireflies: { x: number; y: number; phase: number; speed: number }[] = [];
  private clouds: { x: number; y: number; rx: number; ry: number; speed: number; alpha: number }[] = [];

  constructor(assets: TerrainAssets) {
    this.assets = assets;
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = 480;
    this.lightCanvas.height = 270;
    const lctx = this.lightCanvas.getContext('2d');
    if (!lctx) throw new Error('Lightmap no disponible');
    this.lightCtx = lctx;

    // Soaring coastal seabirds
    for (let i = 0; i < 6; i++) {
      this.birds.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        vx: 28 + Math.random() * 24,
        vy: (Math.random() - 0.5) * 14,
        phase: Math.random() * Math.PI * 2,
        scale: 0.75 + Math.random() * 0.55,
      });
    }

    // Jungle pollen / night fireflies
    for (let i = 0; i < 42; i++) {
      this.fireflies.push({
        x: 700 + Math.random() * 1850,
        y: 650 + Math.random() * 1200,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 0.9,
      });
    }

    // Drifting soft cloud shadows across the island
    for (let i = 0; i < 7; i++) {
      this.clouds.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        rx: 260 + Math.random() * 220,
        ry: 150 + Math.random() * 110,
        speed: 14 + Math.random() * 14,
        alpha: 0.08 + Math.random() * 0.06,
      });
    }
  }

  private sprites = new Map<string, HTMLCanvasElement>();

  // Los degradados se calculan una sola vez y luego se copian
  private glow(inner: string, outer: string, stop: number): HTMLCanvasElement {
    const key = inner + stop;
    let c = this.sprites.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d')!;
      const grad = g.createRadialGradient(128, 128, 128 * stop, 128, 128, 128);
      grad.addColorStop(0, inner);
      grad.addColorStop(1, outer);
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
      this.sprites.set(key, c);
    }
    return c;
  }

  private getSunVector(minutes: number): { sx: number; sy: number; golden: number; night: number } {
    const hour = minutes / 60;
    // Solar arc from 05:30 (east) to 19:30 (west)
    const dayProg = Math.max(0, Math.min(1, (hour - 5.5) / 14));
    const sx = (dayProg - 0.5) * 1.9; // shadow points opposite the sun
    const sy = 0.45 + Math.sin(dayProg * Math.PI) * 0.25;

    let golden = 0;
    if (hour >= 5.5 && hour <= 8.5) golden = 1 - Math.abs(hour - 7.0) / 1.5;
    else if (hour >= 16.5 && hour <= 20.0) golden = 1 - Math.abs(hour - 18.2) / 1.8;
    golden = Math.max(0, Math.min(1, golden));

    let night = 0;
    if (hour >= 19.5 || hour < 5.5) night = 1;
    else if (hour >= 17.5) night = (hour - 17.5) / 2;
    else if (hour < 7.5) night = (7.5 - hour) / 2;

    return { sx, sy, golden, night: Math.max(0, Math.min(1, night)) };
  }

  public render(ctx: CanvasRenderingContext2D, s: RenderContextState) {
    const { w, h, elapsed } = s;
    const viewLeft = s.camX - w / 2 + s.shakeX;
    const viewTop = s.camY - h / 2 + s.shakeY;
    const sun = this.getSunVector(s.minutes);

    // Abyss ocean backdrop
    ctx.fillStyle = '#091c27';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(-viewLeft, -viewTop);

    // 1. Baked high-detail relief-shaded terrain
    ctx.drawImage(this.assets.terrainCanvas, 0, 0, WORLD_W, WORLD_H);

    // 2. Animated ocean shimmer, sun specular glints & rolling shoreline foam
    this.renderOceanAndFoam(ctx, viewLeft, viewTop, w, h, elapsed, sun.night, s.tide);

    // 3. Soft footprints left in sand & damp earth
    this.renderFootprints(ctx, s.footprints);

    // 4. Micro-detail ground flora & shells (culled to viewport)
    this.renderMicroProps(ctx, viewLeft, viewTop, w, h, elapsed);

    // 5. Subtle camp clearing weathered rope border
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 168, 92, 0.14)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 12]);
    ctx.beginPath();
    ctx.arc(CAMP_X, CAMP_Y, 150, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 6. Escape site ground rings & foundations
    for (const site of s.escapeSites) {
      this.renderEscapeSite(ctx, site, elapsed, sun.sx, sun.sy);
    }

    drawExtras(ctx, elapsed, s.day, viewLeft, viewTop, w, h);

    // 7. Depth-sorted solid world entities
    const drawList: { y: number; fn: () => void }[] = [];

    for (const r of s.resources) {
      if (r.respawnTimer > 0) continue;
      if (r.x < viewLeft - 130 || r.x > viewLeft + w + 130 || r.y < viewTop - 130 || r.y > viewTop + h + 130) {
        continue;
      }
      drawList.push({ y: r.y, fn: () => this.renderResource(ctx, r, elapsed, sun.sx, sun.sy) });
    }

    for (const st of s.structures) {
      drawList.push({ y: st.y, fn: () => this.renderStructure(ctx, st, elapsed, sun.sx, sun.sy) });
    }

    for (const d of s.groundDrops) {
      drawList.push({ y: d.y - 6, fn: () => this.renderDrop(ctx, d, elapsed) });
    }

    for (const c of s.creatures) {
      if (c.x < viewLeft - 90 || c.x > viewLeft + w + 90 || c.y < viewTop - 90 || c.y > viewTop + h + 90) {
        continue;
      }
      drawList.push({ y: c.y, fn: () => this.renderCreature(ctx, c, elapsed, sun.sx, sun.sy) });
    }

    drawList.push({ y: s.py, fn: () => this.renderPlayer(ctx, s, sun.sx, sun.sy) });
    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.fn();

    // 8. World particles (embers, wood chips, smoke wisps, splash droplets)
    for (const p of s.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 9. Soaring seabirds & ground shadows
    this.renderSeabirds(ctx, viewLeft, viewTop, w, h, elapsed);

    // 10. Drifting pollen (day) or glowing fireflies (dusk/night)
    this.renderAtmosphereMotes(ctx, viewLeft, viewTop, w, h, elapsed, sun.night);

    // 11. Drifting cloud shadows across terrain
    this.renderCloudShadows(ctx, viewLeft, viewTop, w, h, elapsed, s.weather);

    // 12. Warm additive glow halos around active campfires, beacon & torch
    this.renderAdditiveGlows(ctx, s);

    // 13. World-space crisp interaction prompt
    if (s.status === 'playing' && s.activeTarget) {
      this.renderWorldPrompt(ctx, s.activeTarget);
    }

    // 14. Floating harvest/damage feedback numbers
    ctx.textAlign = 'center';
    ctx.font = '600 13px "DM Sans", sans-serif';
    for (const f of s.floatingTexts) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = 'rgba(10, 14, 13, 0.85)';
      ctx.fillText(f.text, f.x + 1, f.y + 1.5);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 15. Dynamic day/night lightmap & golden-hour color grade
    this.renderDayNightLighting(ctx, s, viewLeft, viewTop, sun.night, sun.golden);

    // 16. Rain, fog & storm lightning
    this.renderWeatherOverlay(ctx, s);

    // 17. Subtle cinematic optical vignette (grounds the horizontal viewport!)
    ctx.drawImage(this.glow('rgba(6,10,9,0)', 'rgba(6,10,9,0.42)', 0.5), -w * 0.2, -h * 0.2, w * 1.4, h * 1.4);

    // 18. Low-health heartbeat vignette & hurt flash overlay
    if (s.status === 'playing' && s.health < 32 && s.health > 0) {
      const pulse = Math.pow(Math.max(0, Math.sin(s.elapsed * 4.2)), 4);
      ctx.fillStyle = `rgba(176, 36, 28, ${(0.08 + pulse * 0.16) * (1 - s.health / 34)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (s.hurtFlash > 0) {
      ctx.fillStyle = `rgba(196, 65, 50, ${s.hurtFlash * 0.75})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 19. Crisp horizontal parchment-dark minimap
    if (s.status === 'playing') {
      this.renderEscapeCompass(ctx, s, viewLeft, viewTop);
      this.renderMinimap(ctx, s);
    }
  }

  private renderEscapeCompass(
    ctx: CanvasRenderingContext2D,
    s: RenderContextState,
    viewLeft: number,
    viewTop: number,
  ) {
    // Point subtly toward nearest incomplete escape site if off-screen
    let bestSite: EscapeSite | null = null;
    let bestDist = Infinity;
    for (const site of s.escapeSites) {
      if (site.stage >= site.maxStage) continue;
      const d = Math.hypot(site.x - s.px, site.y - s.py);
      if (d < bestDist) {
        bestDist = d;
        bestSite = site;
      }
    }
    if (!bestSite || bestDist < 220) return;

    const sx = bestSite.x - viewLeft;
    const sy = bestSite.y - viewTop;
    if (sx > 60 && sx < s.w - 60 && sy > 60 && sy < s.h - 60) return;

    const ang = Math.atan2(bestSite.y - s.py, bestSite.x - s.px);
    const orbit = 56;
    const cx = s.px - viewLeft + Math.cos(ang) * orbit;
    const cy = s.py - viewTop + Math.sin(ang) * orbit;
    const color =
      bestSite.id === 'balsa' ? '#7db6db' : bestSite.id === 'baliza' ? '#e89b49' : '#7fd196';
    const meters = Math.round(bestDist / 16);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 14, 13, 0.8)';
    ctx.fillText(`${meters} m`, cx + 0.5, cy + 16);
    ctx.fillStyle = color;
    ctx.fillText(`${meters} m`, cx, cy + 15);
    ctx.restore();
  }

  private castShadow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rx: number,
    ry: number,
    sx: number,
    sy: number,
    alpha = 0.32,
  ) {
    ctx.save();
    ctx.fillStyle = `rgba(8, 12, 10, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x + sx * rx * 0.45, y + sy * ry * 0.35, rx * (1 + Math.abs(sx) * 0.16), ry, sx * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderOceanAndFoam(
    ctx: CanvasRenderingContext2D,
    left: number,
    top: number,
    w: number,
    h: number,
    elapsed: number,
    night: number,
    tide: TideType,
  ) {
    // Rolling open-ocean swells & sun specular glints
    const step = 92;
    const startX = Math.floor(left / step) * step;
    const startY = Math.floor(top / step) * step;

    ctx.lineCap = 'round';
    for (let y = startY; y < top + h + step; y += step) {
      for (let x = startX; x < left + w + step; x += step) {
        const e = islandElevation(x, y);
        if (e > 0.13) continue;
        const offX = Math.sin(elapsed * 1.1 + y * 0.018 + x * 0.008) * 14;
        const offY = Math.cos(elapsed * 0.9 + x * 0.015) * 4;
        const glint = Math.pow(Math.max(0, Math.sin(elapsed * 2.2 + x * 0.04 + y * 0.03)), 4);

        ctx.strokeStyle =
          night > 0.5
            ? 'rgba(130, 175, 200, 0.12)'
            : `rgba(175, 224, 232, ${0.12 + glint * 0.18})`;
        ctx.lineWidth = e > 0.08 ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.moveTo(x - 22 + offX, y + offY);
        ctx.quadraticCurveTo(x + offX, y - 5 + offY, x + 22 + offX, y + offY);
        ctx.stroke();

        // Sparkling sunlight droplets over the ocean
        if (glint > 0.6 && night < 0.45) {
          ctx.fillStyle = `rgba(255, 246, 220, ${(glint - 0.6) * 1.2 * (1 - night)})`;
          ctx.beginPath();
          ctx.arc(x + offX + 4, y + offY - 1, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Animated frothy breaking shoreline foam waves along true island contour
    const tidePush = tide === 'Marea alta' ? -10 : 4;
    for (const fp of this.assets.foamPoints) {
      if (fp.x < left - 60 || fp.x > left + w + 60 || fp.y < top - 60 || fp.y > top + h + 60) {
        continue;
      }
      const wave = (elapsed * 0.55 + fp.phase * 0.16) % 1;
      const dist = tidePush + Math.sin(wave * Math.PI) * 16;
      const fx = fp.x + fp.nx * dist;
      const fy = fp.y + fp.ny * dist;
      const alpha = Math.sin(wave * Math.PI) * (0.45 - night * 0.2);

      const tx = -fp.ny;
      const ty = fp.nx;
      ctx.strokeStyle = `rgba(232, 246, 244, ${Math.max(0, alpha)})`;
      ctx.lineWidth = 3.5 + Math.sin(wave * Math.PI) * 3;
      ctx.beginPath();
      ctx.moveTo(fx - tx * 22, fy - ty * 22);
      ctx.quadraticCurveTo(
        fx + fp.nx * 5,
        fy + fp.ny * 5,
        fx + tx * 22,
        fy + ty * 22,
      );
      ctx.stroke();
    }
  }

  private renderFootprints(
    ctx: CanvasRenderingContext2D,
    prints: { x: number; y: number; angle: number; life: number }[],
  ) {
    for (const p of prints) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = `rgba(42, 34, 24, ${Math.min(0.28, p.life * 0.08)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderMicroProps(
    ctx: CanvasRenderingContext2D,
    left: number,
    top: number,
    w: number,
    h: number,
    elapsed: number,
  ) {
    const props = this.assets.microProps;
    for (const p of props) {
      if (p.x < left - 30 || p.x > left + w + 30 || p.y < top - 30 || p.y > top + h + 30) {
        continue;
      }
      this.drawSingleMicroProp(ctx, p, elapsed);
    }
  }

  private drawSingleMicroProp(ctx: CanvasRenderingContext2D, p: MicroProp, elapsed: number) {
    const sway = Math.sin(elapsed * 2.1 + p.seed * 0.7) * 1.6;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);

    if (p.kind === 'grass') {
      ctx.strokeStyle = '#3a6635';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.quadraticCurveTo(-5 + sway, -5, -7 + sway, -8);
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(sway, -6, 1 + sway, -10);
      ctx.moveTo(4, 2);
      ctx.quadraticCurveTo(5 + sway, -4, 7 + sway, -7);
      ctx.stroke();
    } else if (p.kind === 'fern') {
      ctx.rotate(p.rot);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + sway * 0.025;
        ctx.fillStyle = i % 2 === 0 ? '#2e5d32' : '#40753f';
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 8, Math.sin(a) * 4, 9, 3, a, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.kind === 'shell') {
      ctx.fillStyle = '#e8dfd0';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI, true);
      ctx.lineTo(0, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b8a890';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    } else if (p.kind === 'pebble') {
      ctx.fillStyle = 'rgba(130, 128, 120, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 2.8, p.rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(190, 188, 178, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-1, -1, 1.8, 1, p.rot, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'flower') {
      ctx.fillStyle = '#386436';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8c45e';
      ctx.beginPath();
      ctx.arc(-2, -1, 2, 0, Math.PI * 2);
      ctx.arc(2, 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'leaf_pile') {
      ctx.rotate(p.rot);
      ctx.fillStyle = 'rgba(116, 80, 42, 0.65)';
      ctx.beginPath();
      ctx.ellipse(-3, 0, 5, 2.5, 0.4, 0, Math.PI * 2);
      ctx.ellipse(3, 1, 4.5, 2.4, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'reed') {
      ctx.strokeStyle = '#5a7242';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-2, 3);
      ctx.quadraticCurveTo(-3 + sway, -7, -1 + sway, -14);
      ctx.moveTo(2, 3);
      ctx.quadraticCurveTo(3 + sway, -6, 4 + sway, -12);
      ctx.stroke();
      ctx.fillStyle = '#4e3522';
      ctx.fillRect(-2 + sway, -14, 2.5, 5);
    } else if (p.kind === 'lily') {
      ctx.fillStyle = '#3b6b42';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0.25, Math.PI * 2 - 0.25);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(195,220,205,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderResource(
    ctx: CanvasRenderingContext2D,
    r: ResourceNode,
    elapsed: number,
    sxSun: number,
    sySun: number,
  ) {
    const sx = r.x + (r.shake > 0 ? Math.sin(elapsed * 75) * 4.5 : 0);
    const sy = r.y;
    const sway = Math.sin(elapsed * 1.6 + r.variant * 1.8 + r.x * 0.008) * 3.5;
    const flash = r.hitFlash > 0;

    ctx.save();
    if (r.kind === 'tree' || r.kind === 'mangrove_tree') {
      this.castShadow(ctx, sx, sy + 8, r.radius + 18, r.radius * 0.62, sxSun, sySun, 0.36);

      if (r.kind === 'mangrove_tree') {
        // Murky puddle mirror beneath mangrove prop roots
        ctx.fillStyle = 'rgba(24, 48, 40, 0.55)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 6, 30, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#3e3022';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        for (const ox of [-20, -10, 10, 20]) {
          ctx.beginPath();
          ctx.moveTo(sx + ox * 0.2, sy - 16);
          ctx.quadraticCurveTo(sx + ox * 0.9, sy - 4, sx + ox, sy + 9);
          ctx.stroke();
        }
      }

      // Fluted textured bark trunk
      const trunkGrad = ctx.createLinearGradient(sx - 9, 0, sx + 9, 0);
      trunkGrad.addColorStop(0, r.kind === 'mangrove_tree' ? '#524030' : '#735336');
      trunkGrad.addColorStop(0.55, r.kind === 'mangrove_tree' ? '#3d2f22' : '#533b25');
      trunkGrad.addColorStop(1, '#261b12');
      ctx.fillStyle = trunkGrad;
      ctx.beginPath();
      ctx.moveTo(sx - 10, sy + 6);
      ctx.lineTo(sx - 6, sy - 28);
      ctx.lineTo(sx + 6, sy - 28);
      ctx.lineTo(sx + 10, sy + 6);
      ctx.closePath();
      ctx.fill();
      // Bark furrow lines
      ctx.strokeStyle = 'rgba(22, 15, 10, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx - 3, sy + 4);
      ctx.lineTo(sx - 2, sy - 22);
      ctx.moveTo(sx + 3, sy + 3);
      ctx.lineTo(sx + 2, sy - 24);
      ctx.stroke();

      // Volumetric 5-layer canopy with ambient occlusion & warm rim highlights
      const baseDark = r.kind === 'mangrove_tree' ? '#1c3623' : '#1b3a22';
      const midGreen = r.kind === 'mangrove_tree' ? '#2e5735' : '#2f5e34';
      const litGreen = r.kind === 'mangrove_tree' ? '#487a46' : '#4f8543';
      const rimGreen = '#74a858';

      const cx = sx + sway * 0.5;
      const cy = sy - 38;
      // Layer 1: deep AO crown shadow
      ctx.fillStyle = flash ? '#f5efe2' : baseDark;
      for (const [ox, oy, rad] of [[-14, 6, 17], [14, 7, 16], [0, 9, 20], [0, -2, 22]]) {
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      // Layer 2: mid-tone organic clusters
      ctx.fillStyle = flash ? '#fff9ee' : midGreen;
      for (const [ox, oy, rad] of [[-15, -2, 15], [13, -3, 14], [0, -10, 18], [-5, 3, 14], [8, 2, 13]]) {
        ctx.beginPath();
        ctx.arc(cx + ox + sway * 0.15, cy + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      // Layer 3: sunlit upper-left leaf tufts
      ctx.fillStyle = flash ? '#fff' : litGreen;
      for (const [ox, oy, rad] of [[-13, -8, 10], [-3, -15, 11], [6, -10, 9], [-8, -2, 8]]) {
        ctx.beginPath();
        ctx.arc(cx + ox + sway * 0.25, cy + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      // Layer 4: crisp sunlight specular dapple
      if (!flash) {
        ctx.fillStyle = rimGreen;
        for (const [ox, oy, rad] of [[-12, -12, 5], [-4, -18, 6], [4, -13, 4.2]]) {
          ctx.beginPath();
          ctx.arc(cx + ox + sway * 0.3, cy + oy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (r.kind === 'palm') {
      this.castShadow(ctx, sx + 12, sy + 6, 32, 13, sxSun, sySun, 0.3);
      const lean = (r.variant % 2 === 0 ? 1 : -1) * 14;
      const tx = sx + lean + sway * 0.5;
      const ty = sy - 46;

      // Segmented ringed coconut trunk
      ctx.strokeStyle = '#6c4f31';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy + 4);
      ctx.quadraticCurveTo(sx + lean * 0.5, sy - 20, tx, ty);
      ctx.stroke();

      ctx.strokeStyle = '#916e47';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx - 2, sy + 2);
      ctx.quadraticCurveTo(sx + lean * 0.5 - 2, sy - 20, tx - 2, ty);
      ctx.stroke();

      // Trunk ring marks
      ctx.strokeStyle = 'rgba(38, 26, 15, 0.5)';
      ctx.lineWidth = 1.6;
      for (let i = 1; i <= 7; i++) {
        const t = i / 8;
        const rx = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * (sx + lean * 0.5) + t * t * tx;
        const ry = (1 - t) * (1 - t) * (sy + 4) + 2 * (1 - t) * t * (sy - 20) + t * t * ty;
        ctx.beginPath();
        ctx.moveTo(rx - 4, ry);
        ctx.lineTo(rx + 4, ry);
        ctx.stroke();
      }

      // Arching serrated palm fronds with midribs
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + sway * 0.025 + r.variant * 0.4;
        const fx = tx + Math.cos(a) * 32;
        const fy = ty + Math.sin(a) * 18 + 6;
        const mx = tx + Math.cos(a) * 16;
        const my = ty + Math.sin(a) * 9 - 8;

        ctx.strokeStyle = flash ? '#fff' : i % 2 === 0 ? '#326630' : '#4a8540';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(mx, my, fx, fy);
        ctx.stroke();

        // Sunlit midrib spine
        ctx.strokeStyle = flash ? '#fff' : '#85b864';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(mx, my, fx, fy);
        ctx.stroke();
      }

      // Glossy clustered coconuts
      for (const [ox, oy] of [[-4, 4], [4, 5], [0, 8]]) {
        ctx.fillStyle = '#53371f';
        ctx.beginPath();
        ctx.arc(tx + ox, ty + oy, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8b6139';
        ctx.beginPath();
        ctx.arc(tx + ox - 1.5, ty + oy - 1.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (r.kind === 'rock' || r.kind === 'flint_rock') {
      this.castShadow(ctx, sx, sy + 6, r.radius + 8, r.radius * 0.56, sxSun, sySun, 0.34);
      const isFlint = r.kind === 'flint_rock';

      // Base dark rock facet
      ctx.fillStyle = flash ? '#fff' : isFlint ? '#353d44' : '#525654';
      ctx.beginPath();
      ctx.moveTo(sx - 26, sy + 8);
      ctx.lineTo(sx - 22, sy - 10);
      ctx.lineTo(sx - 6, sy - 24);
      ctx.lineTo(sx + 16, sy - 18);
      ctx.lineTo(sx + 26, sy - 2);
      ctx.lineTo(sx + 23, sy + 10);
      ctx.closePath();
      ctx.fill();

      // Sunlit NW facet
      ctx.fillStyle = flash ? '#fff' : isFlint ? '#586773' : '#7f8480';
      ctx.beginPath();
      ctx.moveTo(sx - 22, sy - 10);
      ctx.lineTo(sx - 6, sy - 24);
      ctx.lineTo(sx + 8, sy - 10);
      ctx.lineTo(sx - 10, sy + 2);
      ctx.closePath();
      ctx.fill();

      // Top ridge bevel highlight
      ctx.fillStyle = flash ? '#fff' : isFlint ? '#8498a6' : '#a4a8a2';
      ctx.beginPath();
      ctx.moveTo(sx - 6, sy - 24);
      ctx.lineTo(sx + 16, sy - 18);
      ctx.lineTo(sx + 8, sy - 10);
      ctx.closePath();
      ctx.fill();

      if (isFlint && !flash) {
        // Gleaming crystalline blue-obsidian flint vein
        ctx.strokeStyle = '#a5d2ea';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sx - 10, sy - 12);
        ctx.lineTo(sx + 2, sy - 6);
        ctx.lineTo(sx + 11, sy - 14);
        ctx.stroke();
      } else if (!flash) {
        // Moss patch clinging to shadowed base
        ctx.fillStyle = 'rgba(72, 108, 58, 0.72)';
        ctx.beginPath();
        ctx.ellipse(sx + 12, sy + 4, 8, 4.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle fracture line
      ctx.strokeStyle = 'rgba(20, 22, 22, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx - 10, sy + 2);
      ctx.lineTo(sx + 6, sy + 5);
      ctx.lineTo(sx + 14, sy - 4);
      ctx.stroke();
    } else if (r.kind === 'driftwood') {
      this.castShadow(ctx, sx, sy + 5, 24, 8, sxSun, sySun, 0.25);
      ctx.strokeStyle = flash ? '#fff' : '#856a4e';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - 20, sy + 2);
      ctx.lineTo(sx + 18, sy - 5);
      ctx.stroke();
      ctx.strokeStyle = '#b49b7d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx - 18, sy);
      ctx.lineTo(sx + 16, sy - 7);
      ctx.stroke();
    } else if (r.kind === 'bush_red' || r.kind === 'bush_black') {
      this.castShadow(ctx, sx, sy + 6, 22, 11, sxSun, sySun, 0.3);
      ctx.fillStyle = flash ? '#fff' : '#214226';
      ctx.beginPath();
      ctx.arc(sx - 7, sy - 2, 13, 0, Math.PI * 2);
      ctx.arc(sx + 7, sy - 2, 13, 0, Math.PI * 2);
      ctx.arc(sx, sy - 10, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#3a6b38';
      ctx.beginPath();
      ctx.arc(sx - 5, sy - 8, 9, 0, Math.PI * 2);
      ctx.arc(sx + 4, sy - 11, 8, 0, Math.PI * 2);
      ctx.fill();
      // Glossy berries with specular dots
      const bc = r.kind === 'bush_red' ? '#c93c2e' : '#351f40';
      const bh = r.kind === 'bush_red' ? '#f29584' : '#9474a6';
      for (const [bx, by] of [[-8, -7], [4, -10], [-2, 1], [8, -2], [-10, 2]]) {
        ctx.fillStyle = bc;
        ctx.beginPath();
        ctx.arc(sx + bx, sy + by, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = bh;
        ctx.beginPath();
        ctx.arc(sx + bx - 1.2, sy + by - 1.2, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (r.kind === 'herb') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + sway * 0.025;
        ctx.fillStyle = flash ? '#fff' : i % 2 === 0 ? '#3f8a52' : '#65b878';
        ctx.beginPath();
        ctx.ellipse(sx + Math.cos(a) * 9, sy + Math.sin(a) * 5, 9, 3.6, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f2e098';
      ctx.beginPath();
      ctx.arc(sx, sy - 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (r.kind === 'crate') {
      this.castShadow(ctx, sx, sy + 11, 24, 11, sxSun, sySun, 0.36);
      // Weathered wood plank body
      const wGrad = ctx.createLinearGradient(sx - 20, sy - 20, sx + 20, sy + 12);
      wGrad.addColorStop(0, flash ? '#fff' : '#a87d4f');
      wGrad.addColorStop(0.5, flash ? '#fff' : '#7e5834');
      wGrad.addColorStop(1, flash ? '#fff' : '#53381f');
      ctx.fillStyle = wGrad;
      ctx.fillRect(sx - 19, sy - 18, 38, 28);
      // Individual plank seams
      ctx.strokeStyle = 'rgba(34, 22, 12, 0.65)';
      ctx.lineWidth = 1.4;
      for (const pyOff of [-10, -2, 5]) {
        ctx.beginPath();
        ctx.moveTo(sx - 19, sy + pyOff);
        ctx.lineTo(sx + 19, sy + pyOff);
        ctx.stroke();
      }
      // Diagonal brace & corner trim
      ctx.strokeStyle = '#4e351e';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(sx - 19, sy - 18, 38, 28);
      ctx.beginPath();
      ctx.moveTo(sx - 17, sy - 16);
      ctx.lineTo(sx + 17, sy + 8);
      ctx.stroke();
      // Rusted iron corner brackets & nails
      ctx.fillStyle = '#3b3733';
      for (const [nx, ny] of [[-16, -15], [16, -15], [-16, 7], [16, 7]]) {
        ctx.fillRect(sx + nx - 2, sy + ny - 2, 4, 4);
      }
    } else if (r.kind === 'radio_wreck') {
      this.castShadow(ctx, sx, sy + 9, 30, 12, sxSun, sySun, 0.36);
      // Rusted steel military console
      ctx.fillStyle = flash ? '#fff' : '#4a5458';
      ctx.beginPath();
      ctx.roundRect(sx - 22, sy - 18, 44, 28, 3);
      ctx.fill();
      ctx.fillStyle = '#687378';
      ctx.fillRect(sx - 20, sy - 16, 40, 12);
      // Rust streak
      ctx.fillStyle = 'rgba(138, 72, 34, 0.55)';
      ctx.fillRect(sx + 4, sy - 16, 8, 24);
      // Dial glass & amber glow
      ctx.fillStyle = '#182422';
      ctx.fillRect(sx - 15, sy - 12, 16, 9);
      ctx.fillStyle = '#d98a36';
      ctx.fillRect(sx - 13, sy - 10, 8, 4);
      // Copper coil & bent antenna
      ctx.strokeStyle = '#b86d3b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx + 10, sy - 6, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#8b979c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sx + 14, sy - 18);
      ctx.lineTo(sx + 24, sy - 46);
      ctx.stroke();
    } else if (r.kind === 'spring') {
      // Crystal volcanic freshwater pool with submerged stones & caustics
      ctx.fillStyle = '#384345';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 66, 48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#526259';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 58, 41, 0, 0, Math.PI * 2);
      ctx.fill();
      const waterGrad = ctx.createRadialGradient(sx - 10, sy - 6, 6, sx, sy, 50);
      waterGrad.addColorStop(0, '#5ec4c2');
      waterGrad.addColorStop(0.55, '#2b8299');
      waterGrad.addColorStop(1, '#1a495c');
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 48, 33, 0, 0, Math.PI * 2);
      ctx.fill();

      // Submerged smooth stones
      ctx.fillStyle = 'rgba(20, 48, 52, 0.35)';
      for (const [ox, oy, sr] of [[-18, 6, 7], [16, -8, 6], [6, 12, 8], [-8, -10, 5]]) {
        ctx.beginPath();
        ctx.ellipse(sx + ox, sy + oy, sr, sr * 0.65, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Animated ripple caustic ring
      const rad = 8 + ((elapsed * 16) % 34);
      ctx.strokeStyle = `rgba(218, 250, 252, ${Math.max(0, 0.55 - rad / 62)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rad, rad * 0.66, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (r.kind === 'ship_wreck') {
      this.castShadow(ctx, sx, sy + 14, 76, 30, sxSun, sySun, 0.38);
      // Weathered grounded schooner hull
      const hullGrad = ctx.createLinearGradient(sx, sy - 28, sx, sy + 28);
      hullGrad.addColorStop(0, '#6e4e34');
      hullGrad.addColorStop(0.6, '#4b3320');
      hullGrad.addColorStop(1, '#2b1d12');
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 70, 30, -0.18, 0, Math.PI * 2);
      ctx.fill();
      // Plank ribs & iron bolts
      ctx.strokeStyle = '#8b6848';
      ctx.lineWidth = 4.2;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(sx + i * 16, sy - 20);
        ctx.quadraticCurveTo(sx + i * 16 - 3, sy + 5, sx + i * 14, sy + 18);
        ctx.stroke();
      }
      // Broken mast & billowing stitched sail cloth
      ctx.strokeStyle = '#5c4028';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy - 6);
      ctx.lineTo(sx - 24, sy - 58);
      ctx.stroke();
      const sailBillow = Math.sin(elapsed * 2.2) * 5;
      ctx.fillStyle = '#ddd0b7';
      ctx.beginPath();
      ctx.moveTo(sx - 24, sy - 56);
      ctx.quadraticCurveTo(sx + 10 + sailBillow, sy - 42, sx + 22, sy - 30);
      ctx.quadraticCurveTo(sx - 2, sy - 20, sx - 12, sy - 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 92, 68, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (r.kind === 'fishing_spot') {
      // Shimmering turquoise reef ring with curving fish silhouettes & ripples
      const ripple1 = 10 + ((elapsed * 18) % 26);
      const ripple2 = 10 + ((elapsed * 18 + 13) % 26);
      const spotGrad = ctx.createRadialGradient(sx, sy, 4, sx, sy, 36);
      spotGrad.addColorStop(0, 'rgba(92, 198, 212, 0.42)');
      spotGrad.addColorStop(0.65, 'rgba(42, 134, 158, 0.25)');
      spotGrad.addColorStop(1, 'rgba(20, 82, 98, 0)');
      ctx.fillStyle = spotGrad;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 38, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      for (const rad of [ripple1, ripple2]) {
        ctx.strokeStyle = `rgba(220, 250, 255, ${Math.max(0, 0.62 - rad / 42)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(sx, sy, rad, rad * 0.66, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Circling fish shadows beneath surface
      for (let i = 0; i < 3; i++) {
        const a = elapsed * 1.45 + i * ((Math.PI * 2) / 3);
        const fx = sx + Math.cos(a) * 18;
        const fy = sy + Math.sin(a) * 11;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = i === 0 ? 'rgba(218, 240, 246, 0.72)' : 'rgba(26, 62, 74, 0.62)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(-10, -3);
        ctx.lineTo(-10, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Tiny sparkling sun glint
      if (Math.sin(elapsed * 5 + r.x) > 0.25) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(sx + 8, sy - 6, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (r.kind === 'shell_pile') {
      // Wet sand depression + pearlescent fan shells & spiral conch
      ctx.fillStyle = 'rgba(116, 98, 68, 0.35)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, 21, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      const shells: [number, number, number, string][] = [
        [-7, 2, -0.3, '#ebe0cc'],
        [6, 3, 0.4, '#d9cbb4'],
        [0, -4, 0.1, '#f5ece0'],
      ];
      for (const [ox, oy, rot, col] of shells) {
        ctx.save();
        ctx.translate(sx + ox, sy + oy);
        ctx.rotate(rot);
        ctx.fillStyle = flash ? '#fff' : col;
        ctx.strokeStyle = '#5c503e';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-6, 2);
        ctx.arc(0, 2, 6, Math.PI, 0);
        ctx.lineTo(0, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (r.kind === 'mushroom_patch') {
      // Mossy forest bed + crimson-spotted & amber mushroom trio
      ctx.fillStyle = 'rgba(42, 68, 36, 0.55)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 4, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      const shrooms: [number, number, number, string][] = [
        [-9, 2, 7.5, '#c95a3e'],
        [8, 3, 6.5, '#d97a38'],
        [0, -4, 9.5, '#b84830'],
      ];
      for (const [ox, oy, rad, capCol] of shrooms) {
        ctx.fillStyle = flash ? '#fff' : '#e6dac2';
        ctx.fillRect(sx + ox - 2.2, sy + oy - 2, 4.4, 8);
        ctx.fillStyle = flash ? '#fff' : capCol;
        ctx.beginPath();
        ctx.arc(sx + ox, sy + oy - 2, rad, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#36140c';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        if (!flash) {
          ctx.fillStyle = '#f5ead4';
          ctx.beginPath();
          ctx.arc(sx + ox - rad * 0.35, sy + oy - rad * 0.55, 1.3, 0, Math.PI * 2);
          ctx.arc(sx + ox + rad * 0.3, sy + oy - rad * 0.4, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (r.kind === 'barrel') {
      this.castShadow(ctx, sx, sy + 11, 20, 9, sxSun, sySun, 0.35);
      // Stave-built shipwreck barrel with rusted iron bands
      const bGrad = ctx.createLinearGradient(sx - 16, sy - 14, sx + 16, sy + 12);
      bGrad.addColorStop(0, flash ? '#fff' : '#9c6e44');
      bGrad.addColorStop(0.55, flash ? '#fff' : '#734e2c');
      bGrad.addColorStop(1, flash ? '#fff' : '#452e19');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.roundRect(sx - 15, sy - 16, 30, 28, 8);
      ctx.fill();
      ctx.strokeStyle = '#24170c';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Top oval lid
      ctx.fillStyle = flash ? '#fff' : '#a87d52';
      ctx.beginPath();
      ctx.ellipse(sx, sy - 15, 14, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Iron hoops
      ctx.strokeStyle = '#3b3733';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx - 15, sy - 6);
      ctx.quadraticCurveTo(sx, sy - 2, sx + 15, sy - 6);
      ctx.moveTo(sx - 15, sy + 5);
      ctx.quadraticCurveTo(sx, sy + 9, sx + 15, sy + 5);
      ctx.stroke();
    }

    if (r.hp < r.maxHp && r.maxHp < 500) {
      const bw = 38;
      ctx.fillStyle = 'rgba(10,14,13,0.85)';
      ctx.fillRect(sx - bw / 2, sy - 62, bw, 5);
      ctx.fillStyle = '#d98a36';
      ctx.fillRect(sx - bw / 2, sy - 62, bw * Math.max(0, r.hp / r.maxHp), 5);
    }
    ctx.restore();
  }

  private renderStructure(
    ctx: CanvasRenderingContext2D,
    st: WorldStructure,
    elapsed: number,
    sxSun: number,
    sySun: number,
  ) {
    if (st.kind === 'campfire') {
      // Charred ash scorch ring
      ctx.fillStyle = 'rgba(20, 16, 13, 0.58)';
      ctx.beginPath();
      ctx.ellipse(st.x, st.y + 1, 24, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted fire-ring river stones
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const rx = st.x + Math.cos(a) * 18;
        const ry = st.y + Math.sin(a) * 11;
        ctx.fillStyle = '#535654';
        ctx.beginPath();
        ctx.ellipse(rx, ry, 6.5, 4.8, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = st.fuel > 0 ? '#a88362' : '#7b7f7c';
        ctx.beginPath();
        ctx.ellipse(rx - 1, ry - 1, 3.2, 2.2, a, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crossed firewood logs
      ctx.strokeStyle = '#4e331e';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(st.x - 11, st.y - 4);
      ctx.lineTo(st.x + 11, st.y + 4);
      ctx.moveTo(st.x + 11, st.y - 4);
      ctx.lineTo(st.x - 11, st.y + 4);
      ctx.stroke();

      if (st.fuel > 0) {
        const f1 = Math.sin(elapsed * 19 + st.x) * 4;
        const f2 = Math.cos(elapsed * 14 + st.y) * 3;
        ctx.fillStyle = '#cf521e';
        ctx.beginPath();
        ctx.moveTo(st.x - 12, st.y + 2);
        ctx.quadraticCurveTo(st.x + f2, st.y - 30 - f1, st.x + 12, st.y + 2);
        ctx.fill();
        ctx.fillStyle = '#f2a438';
        ctx.beginPath();
        ctx.moveTo(st.x - 8, st.y + 2);
        ctx.quadraticCurveTo(st.x - f2 * 0.6, st.y - 22 - f1 * 0.8, st.x + 8, st.y + 2);
        ctx.fill();
        ctx.fillStyle = '#fff0b3';
        ctx.beginPath();
        ctx.moveTo(st.x - 4, st.y + 2);
        ctx.quadraticCurveTo(st.x, st.y - 12, st.x + 4, st.y + 2);
        ctx.fill();
      }
    } else if (st.kind === 'shelter') {
      this.castShadow(ctx, st.x, st.y + 18, 52, 22, sxSun, sySun, 0.42);
      // Timber poles
      ctx.fillStyle = '#6c4c2f';
      ctx.fillRect(st.x - 40, st.y - 12, 8, 30);
      ctx.fillRect(st.x + 32, st.y - 12, 8, 30);
      // Shaded interior recess
      ctx.fillStyle = 'rgba(12, 16, 14, 0.65)';
      ctx.beginPath();
      ctx.moveTo(st.x - 36, st.y + 16);
      ctx.lineTo(st.x, st.y - 26);
      ctx.lineTo(st.x + 36, st.y + 16);
      ctx.closePath();
      ctx.fill();
      // Stitched weathered canvas A-frame roof
      const canvasGrad = ctx.createLinearGradient(st.x - 44, st.y - 36, st.x + 44, st.y + 6);
      canvasGrad.addColorStop(0, '#ddd0b7');
      canvasGrad.addColorStop(0.5, '#c4b496');
      canvasGrad.addColorStop(1, '#94856b');
      ctx.fillStyle = canvasGrad;
      ctx.beginPath();
      ctx.moveTo(st.x - 46, st.y + 6);
      ctx.lineTo(st.x, st.y - 38);
      ctx.lineTo(st.x + 46, st.y + 6);
      ctx.lineTo(st.x + 38, st.y + 10);
      ctx.lineTo(st.x, st.y - 26);
      ctx.lineTo(st.x - 38, st.y + 10);
      ctx.closePath();
      ctx.fill();
      // Rope ridge & stakes
      ctx.strokeStyle = '#5c432b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(st.x - 46, st.y + 6);
      ctx.lineTo(st.x - 56, st.y + 18);
      ctx.moveTo(st.x + 46, st.y + 6);
      ctx.lineTo(st.x + 56, st.y + 18);
      ctx.stroke();
    } else if (st.kind === 'trap') {
      this.castShadow(ctx, st.x, st.y + 6, 22, 10, sxSun, sySun, 0.28);
      const caught = Boolean(st.trapCaught);
      const bounce = caught ? Math.abs(Math.sin(elapsed * 7)) * 4 : 0;

      if (caught) {
        ctx.strokeStyle = `rgba(242, 199, 121, ${0.45 + Math.sin(elapsed * 6) * 0.28})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(st.x, st.y, 26, 17, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(st.x, st.y - bounce);
      // Wooden snare crate frame
      ctx.fillStyle = caught ? 'rgba(118, 84, 48, 0.72)' : 'rgba(62, 48, 32, 0.35)';
      ctx.strokeStyle = '#8b633c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-18, -11, 36, 22, 3);
      ctx.fill();
      ctx.stroke();
      // Woven hemp cross net
      ctx.strokeStyle = '#d4be94';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-16, -9);
      ctx.lineTo(16, 9);
      ctx.moveTo(16, -9);
      ctx.lineTo(-16, 9);
      ctx.moveTo(-6, -11);
      ctx.lineTo(-6, 11);
      ctx.moveTo(6, -11);
      ctx.lineTo(6, 11);
      ctx.stroke();
      // Bait or caught glint
      ctx.fillStyle = caught ? '#f2c779' : '#c94c38';
      ctx.beginPath();
      ctx.arc(0, 0, caught ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (caught) {
        ctx.font = '700 12px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f2c779';
        ctx.fillText('¡Presa!', st.x, st.y - 22 - bounce);
      }
    }
  }

  private renderEscapeSite(
    ctx: CanvasRenderingContext2D,
    s: EscapeSite,
    elapsed: number,
    sxSun: number,
    sySun: number,
  ) {
    ctx.save();
    ctx.strokeStyle = 'rgba(242, 190, 92, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 8]);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.radius, s.radius * 0.68, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (s.id === 'balsa') {
      if (s.stage >= 1) {
        this.castShadow(ctx, s.x, s.y + 12, 42, 18, sxSun, sySun, 0.34);
        for (let i = -2; i <= 2; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#7d5938' : '#68482c';
          ctx.beginPath();
          ctx.roundRect(s.x - 38, s.y + i * 10 - 4, 76, 9, 4);
          ctx.fill();
        }
      }
      if (s.stage >= 2) {
        // Lashed hemp bindings & deck rim
        ctx.strokeStyle = '#d4bd94';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(s.x - 24, s.y - 24);
        ctx.lineTo(s.x - 24, s.y + 24);
        ctx.moveTo(s.x + 24, s.y - 24);
        ctx.lineTo(s.x + 24, s.y + 24);
        ctx.stroke();
      }
      if (s.stage >= 3) {
        const billow = Math.sin(elapsed * 2.5) * 6;
        ctx.strokeStyle = '#5c4028';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x, s.y - 62);
        ctx.stroke();
        ctx.fillStyle = '#ece2cc';
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 58);
        ctx.quadraticCurveTo(s.x + 36 + billow, s.y - 36, s.x + 28, s.y - 12);
        ctx.lineTo(s.x, s.y - 12);
        ctx.closePath();
        ctx.fill();
      }
    } else if (s.id === 'baliza') {
      this.castShadow(ctx, s.x, s.y + 10, 40, 20, sxSun, sySun, 0.36);
      ctx.fillStyle = '#4e5250';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 38, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#737774';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - 3, 28, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      if (s.stage >= 1) {
        ctx.fillStyle = '#6c492c';
        ctx.fillRect(s.x - 20, s.y - 14, 40, 20);
      }
      if (s.stage >= 2) {
        ctx.fillStyle = '#d8cbb3';
        ctx.beginPath();
        ctx.arc(s.x, s.y - 18, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (s.id === 'radio') {
      this.castShadow(ctx, s.x, s.y + 8, 26, 12, sxSun, sySun, 0.36);
      // Guy wires
      ctx.strokeStyle = 'rgba(180, 195, 200, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - 72);
      ctx.lineTo(s.x - 42, s.y + 18);
      ctx.moveTo(s.x, s.y - 72);
      ctx.lineTo(s.x + 42, s.y + 18);
      ctx.stroke();
      // Lattice steel tower
      ctx.strokeStyle = '#9aa6ab';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x - 20, s.y + 12);
      ctx.lineTo(s.x, s.y - 76);
      ctx.lineTo(s.x + 20, s.y + 12);
      ctx.moveTo(s.x - 13, s.y - 22);
      ctx.lineTo(s.x + 13, s.y - 22);
      ctx.moveTo(s.x - 8, s.y - 46);
      ctx.lineTo(s.x + 8, s.y - 46);
      ctx.stroke();
      const pulse = 0.65 + Math.sin(elapsed * 5) * 0.35;
      ctx.fillStyle = s.stage >= 3 ? `rgba(105, 232, 145, ${pulse})` : '#d98a36';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 76, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 14, 13, 0.85)';
    ctx.fillText(`${s.label} · ${s.stage}/${s.maxStage}`, s.x + 1, s.y + s.radius * 0.68 + 18);
    ctx.fillStyle = '#f2c779';
    ctx.fillText(`${s.label} · ${s.stage}/${s.maxStage}`, s.x, s.y + s.radius * 0.68 + 17);
    ctx.restore();
  }

  private renderDrop(ctx: CanvasRenderingContext2D, d: GroundDrop, elapsed: number) {
    const bob = Math.sin(elapsed * 2.8 + d.bobPhase) * 2.6;
    const key = d.name.toLowerCase();

    // Soft grounded contact shadow
    ctx.fillStyle = 'rgba(8, 12, 10, 0.38)';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y + 7, 11, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle pulsing amber rarity halo
    const pulse = 0.16 + Math.sin(elapsed * 3.5 + d.bobPhase) * 0.08;
    const haloColor =
      d.category === 'Comida y agua'
        ? `rgba(232, 155, 73, ${pulse})`
        : d.category === 'Medicina'
          ? `rgba(114, 194, 134, ${pulse})`
          : d.category === 'Herramientas' || d.category === 'Armas y defensa'
            ? `rgba(138, 180, 207, ${pulse})`
            : `rgba(230, 212, 175, ${pulse * 0.85})`;
    ctx.fillStyle = haloColor;
    ctx.beginPath();
    ctx.arc(d.x, d.y - 2 + bob, 14, 0, Math.PI * 2);
    ctx.fill();

    // Bespoke miniature painted item art
    ctx.save();
    ctx.translate(d.x, d.y - 3 + bob);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (key.includes('coco')) {
      ctx.fillStyle = '#6b4426';
      ctx.strokeStyle = '#24160b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9c6b41';
      ctx.beginPath();
      ctx.arc(-2, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b1a0d';
      ctx.beginPath();
      ctx.arc(-1.5, 2, 1, 0, Math.PI * 2);
      ctx.arc(2, 2.5, 1, 0, Math.PI * 2);
      ctx.arc(0.6, 0, 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (key.includes('bayas')) {
      const col = key.includes('negras') ? '#3d244d' : '#c93c2e';
      const hi = key.includes('negras') ? '#9e7ab8' : '#ffb0a3';
      ctx.fillStyle = '#478042';
      ctx.beginPath();
      ctx.ellipse(0, -6, 6, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [bx, by] of [[-3.5, -1], [3.5, -1], [0, 3]]) {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#1f0d0c';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hi;
        ctx.beginPath();
        ctx.arc(bx - 1.1, by - 1.1, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (key.includes('pescado')) {
      const col = key.includes('asado') ? '#b86b35' : '#58a0bf';
      ctx.fillStyle = col;
      ctx.strokeStyle = '#18242b';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(-1, 0, 8, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(11, -4);
      ctx.lineTo(11, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#141e24';
      ctx.beginPath();
      ctx.arc(-5, -1, 1.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (key.includes('carne') || key.includes('cangrejo')) {
      ctx.fillStyle = key.includes('ahumada') ? '#7d4429' : '#bf4136';
      ctx.strokeStyle = '#2e0e0b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.6, 5.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f2e8d2';
      ctx.beginPath();
      ctx.arc(1.5, -0.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (key.includes('almeja')) {
      ctx.fillStyle = '#e6dac4';
      ctx.strokeStyle = '#40382c';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 2, 7.2, Math.PI, 0);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (key.includes('seta')) {
      ctx.fillStyle = '#e8dcc6';
      ctx.fillRect(-2, -1, 4, 7);
      ctx.fillStyle = '#c95a3e';
      ctx.strokeStyle = '#36140c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -1, 7.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff3de';
      ctx.beginPath();
      ctx.arc(-2.5, -4, 1.1, 0, Math.PI * 2);
      ctx.arc(2.8, -3, 1, 0, Math.PI * 2);
      ctx.fill();
    } else if (key.includes('agua')) {
      ctx.fillStyle = '#4c9ec4';
      ctx.strokeStyle = '#143040';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(8, 2, 0, 7.5);
      ctx.quadraticCurveTo(-8, 2, 0, -8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c7edfc';
      ctx.beginPath();
      ctx.arc(-2, 0, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (key.includes('sopa')) {
      ctx.fillStyle = '#805330';
      ctx.strokeStyle = '#24150a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 1, 7.5, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d48d46';
      ctx.beginPath();
      ctx.ellipse(0, 1, 7.2, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (key.includes('vendaje') || key.includes('antiséptico') || key.includes('infusión')) {
      ctx.fillStyle = key.includes('antiséptico') ? '#4ea67b' : '#ebe3d3';
      ctx.strokeStyle = '#212622';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-6.5, -5.5, 13, 11, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = key.includes('antiséptico') ? '#e8fff2' : '#c9493b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -3.2);
      ctx.lineTo(0, 3.2);
      ctx.moveTo(-3.2, 0);
      ctx.lineTo(3.2, 0);
      ctx.stroke();
    } else if (key.includes('hierba')) {
      ctx.fillStyle = '#5bb06a';
      ctx.strokeStyle = '#1b3820';
      ctx.lineWidth = 1.1;
      for (const a of [-0.7, 0.7]) {
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, -2, 3.5, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#f5e296';
      ctx.beginPath();
      ctx.arc(0, -5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (key.includes('madera') || key.includes('tronco')) {
      ctx.strokeStyle = '#241509';
      ctx.lineWidth = key.includes('tronco') ? 9.5 : 7;
      ctx.beginPath();
      ctx.moveTo(-7, 4);
      ctx.lineTo(7, -4);
      ctx.stroke();
      ctx.strokeStyle = key.includes('seca') ? '#b0916b' : '#7a5230';
      ctx.lineWidth = key.includes('tronco') ? 7 : 4.6;
      ctx.beginPath();
      ctx.moveTo(-7, 4);
      ctx.lineTo(7, -4);
      ctx.stroke();
      ctx.fillStyle = '#cfb082';
      ctx.beginPath();
      ctx.arc(7, -4, key.includes('tronco') ? 3.2 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (key.includes('carbón')) {
      ctx.fillStyle = '#2c3030';
      ctx.strokeStyle = '#111313';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-7, 2);
      ctx.lineTo(-4, -6);
      ctx.lineTo(5, -5);
      ctx.lineTo(7, 3);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e86f38';
      ctx.beginPath();
      ctx.arc(2, 1, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (key.includes('pedernal') || key.includes('piedra')) {
      const flint = key.includes('pedernal');
      ctx.fillStyle = flint ? '#4b6170' : '#7c8280';
      ctx.strokeStyle = '#1e2224';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-7, 3);
      ctx.lineTo(-3, -7);
      ctx.lineTo(6, -4);
      ctx.lineTo(7, 5);
      ctx.lineTo(-2, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = flint ? '#9ac6de' : '#b8beba';
      ctx.beginPath();
      ctx.moveTo(-3, -7);
      ctx.lineTo(6, -4);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
    } else if (key.includes('cuerda')) {
      ctx.strokeStyle = '#b8965c';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.5, 4.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#7d6236';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2, 2.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (key.includes('fibra')) {
      ctx.strokeStyle = '#8db063';
      ctx.lineWidth = 2.2;
      for (const ox of [-3, 0, 3]) {
        ctx.beginPath();
        ctx.moveTo(ox - 2, 6);
        ctx.quadraticCurveTo(ox + 2, 0, ox + 3, -6);
        ctx.stroke();
      }
    } else if (key.includes('resina')) {
      ctx.fillStyle = '#e08e24';
      ctx.strokeStyle = '#472806';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.quadraticCurveTo(7.5, 2, 0, 7);
      ctx.quadraticCurveTo(-7.5, 2, 0, -7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe18f';
      ctx.beginPath();
      ctx.arc(-1.8, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (key.includes('hueso')) {
      ctx.strokeStyle = '#423b30';
      ctx.lineWidth = 5.6;
      ctx.beginPath();
      ctx.moveTo(-6, 4);
      ctx.lineTo(6, -4);
      ctx.stroke();
      ctx.strokeStyle = '#ede5d2';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-6, 4);
      ctx.lineTo(6, -4);
      ctx.stroke();
      ctx.fillStyle = '#ede5d2';
      for (const [ox, oy] of [[-7, 2.5], [-5, 5.5], [5, -5.5], [7, -2.5]]) {
        ctx.beginPath();
        ctx.arc(ox, oy, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (key.includes('piel')) {
      ctx.fillStyle = '#9c6a3e';
      ctx.strokeStyle = '#2e1d0f';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-7, -5.5, 14, 11, 2.5);
      ctx.fill();
      ctx.stroke();
    } else if (key.includes('tela')) {
      ctx.fillStyle = '#ded0b4';
      ctx.strokeStyle = '#3d3426';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-7, -4);
      ctx.lineTo(7, -6);
      ctx.lineTo(6, 6);
      ctx.lineTo(-7, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (key.includes('bobina')) {
      ctx.fillStyle = '#c9743c';
      ctx.strokeStyle = '#381d0b';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-6.5, -5, 13, 10, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f2ab72';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-6, -1.5);
      ctx.lineTo(6, -1.5);
      ctx.moveTo(-6, 1.5);
      ctx.lineTo(6, 1.5);
      ctx.stroke();
    } else if (key.includes('batería')) {
      ctx.fillStyle = '#3a4c54';
      ctx.strokeStyle = '#141c20';
      ctx.lineWidth = 1.3;
      ctx.fillRect(-7, -5, 14, 11);
      ctx.strokeRect(-7, -5, 14, 11);
      ctx.fillStyle = '#f5c65b';
      ctx.beginPath();
      ctx.moveTo(1, -3);
      ctx.lineTo(-3, 1);
      ctx.lineTo(1, 1);
      ctx.lineTo(-1, 5);
      ctx.lineTo(4, -1);
      ctx.closePath();
      ctx.fill();
    } else if (key.includes('radio')) {
      ctx.strokeStyle = '#99a8ad';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(7, -11);
      ctx.stroke();
      ctx.fillStyle = '#4f5b5e';
      ctx.strokeStyle = '#181f21';
      ctx.lineWidth = 1.3;
      ctx.fillRect(-7.5, -5, 15, 10.5);
      ctx.strokeRect(-7.5, -5, 15, 10.5);
      ctx.fillStyle = '#d98a36';
      ctx.beginPath();
      ctx.arc(4, 0, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#c9a574';
      ctx.strokeStyle = '#2e2418';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private renderCreature(
    ctx: CanvasRenderingContext2D,
    c: Creature,
    elapsed: number,
    sxSun: number,
    sySun: number,
  ) {
    const flash = c.hitFlash > 0;
    const windup = c.state === 'windup';
    const wob = Math.sin(elapsed * 11 + c.x * 0.08) * 2.2;
    this.castShadow(ctx, c.x, c.y + c.radius * 0.55, c.radius + 3, c.radius * 0.5, sxSun, sySun, 0.34);

    ctx.save();
    ctx.translate(c.x, c.y);

    if (windup) {
      ctx.strokeStyle = 'rgba(224, 88, 68, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, c.radius + 11, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (c.kind === 'crab') {
      ctx.strokeStyle = '#9e3828';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        for (const ly of [-4, 0, 4]) {
          ctx.beginPath();
          ctx.moveTo(side * 9, ly);
          ctx.lineTo(side * 16, ly + wob * 0.4);
          ctx.stroke();
        }
      }
      ctx.fillStyle = flash ? '#fff' : '#c94c38';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e87e5e';
      ctx.beginPath();
      ctx.arc(-11, -7, 4.8, 0, Math.PI * 2);
      ctx.arc(11, -7, 4.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.kind === 'deer') {
      ctx.fillStyle = flash ? '#fff' : '#8c5e38';
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b88b61';
      ctx.beginPath();
      ctx.ellipse(-2, -3, 12, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8c5e38';
      ctx.beginPath();
      ctx.arc(13, -11, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#dcd0b4';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(12, -16);
      ctx.lineTo(17, -26);
      ctx.moveTo(14, -16);
      ctx.lineTo(7, -25);
      ctx.stroke();
    } else if (c.kind === 'boar') {
      ctx.fillStyle = flash ? '#fff' : windup ? '#8f3a30' : '#4a3326';
      ctx.beginPath();
      ctx.ellipse(0, wob * 0.4, 21, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6c4d39';
      ctx.beginPath();
      ctx.ellipse(-2, -5 + wob * 0.4, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8dfd0';
      ctx.beginPath();
      ctx.moveTo(15, -4);
      ctx.lineTo(27, -11);
      ctx.lineTo(19, 3);
      ctx.fill();
    } else if (c.kind === 'snake') {
      ctx.strokeStyle = flash ? '#fff' : '#4f7d32';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, 5);
      ctx.quadraticCurveTo(-2, -12 + wob, 13, 2);
      ctx.stroke();
      ctx.strokeStyle = '#99ba56';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([3, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#e05848';
      ctx.beginPath();
      ctx.arc(16, 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.kind === 'croc') {
      ctx.rotate(Math.atan2(c.vy || 0, c.vx || 1) * 0.12);
      ctx.fillStyle = flash ? '#fff' : '#2d482d';
      ctx.beginPath();
      ctx.ellipse(0, 0, 32, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4f7048';
      for (let i = -20; i <= 16; i += 8) {
        ctx.fillRect(i - 2, -5, 4.5, 4.5);
      }
      ctx.fillStyle = '#e8c45e';
      ctx.beginPath();
      ctx.arc(20, -4, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.kind === 'shadow') {
      const puff = Math.sin(elapsed * 8) * 3;
      ctx.fillStyle = flash ? '#fff' : 'rgba(14, 10, 22, 0.9)';
      ctx.beginPath();
      ctx.arc(0, -6 + wob, 18 + puff * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eb634c';
      ctx.beginPath();
      ctx.arc(-5, -9 + wob, 3.2, 0, Math.PI * 2);
      ctx.arc(5, -9 + wob, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (c.hp < c.maxHp) {
      const bw = 34;
      ctx.fillStyle = 'rgba(10,14,13,0.85)';
      ctx.fillRect(-bw / 2, -c.radius - 18, bw, 4.5);
      ctx.fillStyle = '#c4493b';
      ctx.fillRect(-bw / 2, -c.radius - 18, bw * Math.max(0, c.hp / c.maxHp), 4.5);
    }
    ctx.restore();
  }

  private renderPlayer(ctx: CanvasRenderingContext2D, s: RenderContextState, sxSun: number, sySun: number) {
    const moving = s.pSpeedCur > 5;
    const dashing = s.dashTimer > 0;
    const shiver = s.temperature === 'Hipotermia' ? Math.sin(s.elapsed * 38) * 1.1 : 0;
    const breath = moving ? 0 : Math.sin(s.elapsed * 2.8) * 1.2;
    const bob = dashing ? 6 : moving ? Math.abs(Math.sin(s.pWalkCycle)) * 4.2 : 0;
    const legSwing = moving ? Math.sin(s.pWalkCycle) * 5.8 : 0;
    const armSwing = moving ? -Math.sin(s.pWalkCycle) * 5.2 : Math.sin(s.elapsed * 2.2) * 0.8;

    const dirX = Math.cos(s.pFacing);
    const dirY = Math.sin(s.pFacing);
    const facingBack = dirY < -0.35;
    const tilt = moving ? dirX * 0.14 : 0;
    const blink = Math.sin(s.elapsed * 0.9) > 0.975 && Math.sin(s.elapsed * 19) > 0;

    // Ground selection ring under nearest interactable
    if (s.status === 'playing' && s.activeTarget) {
      const pulse = 0.55 + Math.sin(s.elapsed * 6) * 0.2;
      ctx.save();
      ctx.strokeStyle = `rgba(242, 194, 102, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(s.activeTarget.x, s.activeTarget.y + 4, 24, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Dynamic ground shadow
    this.castShadow(ctx, s.px, s.py + 10, dashing ? 22 : 17, dashing ? 7 : 8, sxSun, sySun, dashing ? 0.24 : 0.38);

    // Dodge roll speed trail
    if (dashing) {
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = '#e8dfce';
      ctx.beginPath();
      ctx.ellipse(s.px - dirX * 14, s.py - 6 - dirY * 10, 14, 11, s.pFacing, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Flowing multi-layered survival scarf
    if (s.scarfTrail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#8f301b';
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      s.scarfTrail.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.strokeStyle = '#cf5638';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = '#e68c6c';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(s.px + shiver, s.py - bob);
    if (dashing) {
      const spin = (1 - s.dashTimer / Math.max(0.01, s.dashDuration)) * Math.PI * 2 * (dirX >= 0 ? 1 : -1);
      ctx.translate(0, -10);
      ctx.rotate(spin);
      ctx.translate(0, 10);
    } else {
      ctx.rotate(tilt);
    }

    const drawBackpack = () => {
      if (!s.hasBackpack) return;
      const bx = -dirX * 5 - 11;
      ctx.fillStyle = '#5c3f24';
      ctx.beginPath();
      ctx.roundRect(bx, -17, 22, 19, 4);
      ctx.fill();
      ctx.strokeStyle = '#9c774c';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Rolled olive bedroll strapped on top
      ctx.fillStyle = '#4b6345';
      ctx.beginPath();
      ctx.roundRect(bx + 1, -21, 20, 6, 3);
      ctx.fill();
      // Leather straps & brass buckle
      ctx.fillStyle = '#d9b56c';
      ctx.fillRect(bx + 6, -12, 3, 4);
      ctx.fillRect(bx + 13, -12, 3, 4);
    };

    // Draw backpack behind body when facing camera
    if (!facingBack) drawBackpack();

    // Articulated legs & leather boots
    const drawLeg = (ox: number, swing: number) => {
      ctx.fillStyle = '#2d332f';
      ctx.beginPath();
      ctx.roundRect(ox - 3.2, 2, 6.4, 7 + swing * 0.35, 2.5);
      ctx.fill();
      ctx.fillStyle = '#241b13';
      ctx.beginPath();
      ctx.roundRect(ox - 3.5, 6 + swing * 0.55, 7, 6, 2.2);
      ctx.fill();
      ctx.fillStyle = '#4d3a29';
      ctx.fillRect(ox - 2.5, 6 + swing * 0.55, 5, 2);
    };
    drawLeg(-5.5, legSwing);
    drawLeg(5.5, -legSwing);

    // Off-hand articulated arm
    const offSide = -1;
    ctx.save();
    ctx.translate(offSide * 11, -11);
    ctx.rotate((armSwing * 0.08) + (s.swingTimer > 0 ? 0.35 : 0));
    ctx.fillStyle = '#41574b';
    ctx.beginPath();
    ctx.roundRect(-3, 0, 6, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#d9ae84';
    ctx.beginPath();
    ctx.arc(0, 12.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Shaded survival coat torso with subtle idle breathing
    const coatW = 24 + breath * 0.6;
    const coatGrad = ctx.createLinearGradient(-12, -16, 12, 8);
    coatGrad.addColorStop(0, s.hurtFlash > 0 ? '#e66c5c' : '#6f8f78');
    coatGrad.addColorStop(0.55, s.hurtFlash > 0 ? '#c44535' : '#4a6454');
    coatGrad.addColorStop(1, s.hurtFlash > 0 ? '#8c2b20' : '#2e4036');
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.roundRect(-coatW / 2, -15, coatW, 22, 7);
    ctx.fill();

    // Collar & diagonal leather satchel strap
    ctx.strokeStyle = '#4e331f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, -14);
    ctx.lineTo(8, 3);
    ctx.stroke();

    // Belt & brass buckle
    ctx.fillStyle = '#3d2817';
    ctx.fillRect(-11.5, 2, 23, 4);
    ctx.fillStyle = '#e0bc6e';
    ctx.fillRect(-3, 2, 6, 4);

    // Scarf neck wrap
    ctx.fillStyle = '#c44e32';
    ctx.beginPath();
    ctx.roundRect(-9.5, -16.5, 19, 5.5, 3);
    ctx.fill();

    // Draw backpack on top when walking away
    if (facingBack) drawBackpack();

    // Expressive shaded head
    const headY = -23 + breath * 0.35;
    const faceGrad = ctx.createRadialGradient(-3 + dirX * 2, headY - 3, 2, 0, headY, 12);
    faceGrad.addColorStop(0, '#f5d2ad');
    faceGrad.addColorStop(1, '#c7986c');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.arc(0, headY, 10.5, 0, Math.PI * 2);
    ctx.fill();

    // Facial features when not strictly facing away
    if (!facingBack) {
      const lookX = dirX * 3.2;
      const lookY = Math.max(-1.5, Math.min(2.2, dirY * 2.2));
      ctx.fillStyle = '#241a12';
      if (blink) {
        ctx.fillRect(lookX - 5, headY + lookY - 0.5, 3, 1.3);
        ctx.fillRect(lookX + 2, headY + lookY - 0.5, 3, 1.3);
      } else {
        ctx.beginPath();
        ctx.arc(lookX - 3.5, headY + lookY, 1.55, 0, Math.PI * 2);
        ctx.arc(lookX + 3.5, headY + lookY, 1.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(lookX - 3.9, headY + lookY - 0.5, 0.55, 0, Math.PI * 2);
        ctx.arc(lookX + 3.1, headY + lookY - 0.5, 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sun-warmed cheekbones
      ctx.fillStyle = 'rgba(204, 110, 82, 0.25)';
      ctx.beginPath();
      ctx.arc(lookX - 5.2, headY + lookY + 2.8, 2.2, 0, Math.PI * 2);
      ctx.arc(lookX + 5.2, headY + lookY + 2.8, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layered windswept dark hair + headband
    ctx.fillStyle = '#261a12';
    ctx.beginPath();
    ctx.arc(0, headY - 3, 10.6, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    if (facingBack) {
      ctx.beginPath();
      ctx.arc(0, headY, 9.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Weathered survivor headband
    ctx.fillStyle = '#b54a30';
    ctx.fillRect(-10.2, headY - 6.5, 20.4, 3);

    // Main hand arm & articulated tool swing animation
    const swingProg = s.swingTimer > 0 ? 1 - s.swingTimer / s.swingDuration : 0;
    // Ease-out snap for snappy anticipation -> strike -> follow-through
    const easedSwing =
      swingProg < 0.2
        ? -0.35 * (swingProg / 0.2)
        : -0.35 + 1.35 * (1 - Math.pow(1 - (swingProg - 0.2) / 0.8, 2));
    const toolAngle =
      s.swingTimer > 0
        ? s.swingAngle - 1.25 + easedSwing * 2.35
        : s.pFacing + 0.42 + armSwing * 0.04;
    const thrust = s.equipped === 'lanza' && s.swingTimer > 0 ? Math.sin(swingProg * Math.PI) * 14 : 0;

    ctx.save();
    ctx.translate(dirX * 4, -8);
    ctx.rotate(toolAngle);
    ctx.translate(thrust, 0);

    // Hand gripping tool
    ctx.fillStyle = '#d9ae84';
    ctx.beginPath();
    ctx.arc(9, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Motion smear arc
    if (s.swingTimer > 0 && s.equipped !== 'lanza') {
      ctx.strokeStyle =
        s.equipped === 'antorcha'
          ? 'rgba(255, 190, 92, 0.72)'
          : 'rgba(255, 245, 220, 0.65)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 38, -0.85, 0.35);
      ctx.stroke();
    }

    if (s.equipped === 'hacha') {
      ctx.strokeStyle = '#6e4e2e';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(32, 0);
      ctx.stroke();
      // Hemp cord lashing
      ctx.strokeStyle = '#d4bd94';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(23, -3);
      ctx.lineTo(27, 3);
      ctx.moveTo(27, -3);
      ctx.lineTo(23, 3);
      ctx.stroke();
      // Flaked stone axe blade
      ctx.fillStyle = '#a6b0b5';
      ctx.beginPath();
      ctx.moveTo(22, -9);
      ctx.lineTo(34, -7);
      ctx.lineTo(33, 7);
      ctx.lineTo(22, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d7e0e4';
      ctx.fillRect(31, -6, 2.5, 12);
    } else if (s.equipped === 'pico') {
      ctx.strokeStyle = '#6e4e2e';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(31, 0);
      ctx.stroke();
      // Curved bone pick head
      ctx.strokeStyle = '#ede3cc';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(27, -12);
      ctx.quadraticCurveTo(34, 0, 27, 12);
      ctx.stroke();
      ctx.strokeStyle = '#c4a170';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(26, -3);
      ctx.lineTo(30, 3);
      ctx.stroke();
    } else if (s.equipped === 'lanza') {
      ctx.strokeStyle = '#7d5938';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(42, 0);
      ctx.stroke();
      // Feather / cord binding
      ctx.strokeStyle = '#c44e32';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(34, -3);
      ctx.lineTo(38, 3);
      ctx.stroke();
      ctx.fillStyle = '#dbe4e8';
      ctx.beginPath();
      ctx.moveTo(37, -5.5);
      ctx.lineTo(54, 0);
      ctx.lineTo(37, 5.5);
      ctx.closePath();
      ctx.fill();
    } else if (s.equipped === 'antorcha') {
      ctx.strokeStyle = '#6e4c2e';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(28, 0);
      ctx.stroke();
      ctx.fillStyle = '#402c1c';
      ctx.fillRect(24, -4, 7, 8);
      ctx.fillStyle = '#e86f24';
      ctx.beginPath();
      ctx.arc(31, 0, 7.5 + Math.sin(s.elapsed * 22) * 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd670';
      ctx.beginPath();
      ctx.arc(31, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  private renderSeabirds(
    ctx: CanvasRenderingContext2D,
    left: number,
    top: number,
    w: number,
    h: number,
    elapsed: number,
  ) {
    for (const b of this.birds) {
      const bx = (b.x + elapsed * b.vx) % WORLD_W;
      const by = (b.y + Math.sin(elapsed * 0.4 + b.phase) * 90 + WORLD_H) % WORLD_H;
      if (bx < left - 60 || bx > left + w + 60 || by < top - 60 || by > top + h + 60) continue;
      const flap = Math.sin(elapsed * 7 + b.phase) * 6 * b.scale;

      // Ground shadow offset far down-right (high altitude cue!)
      ctx.strokeStyle = 'rgba(8, 14, 14, 0.16)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx + 36 - 10 * b.scale, by + 44 + flap * 0.4);
      ctx.quadraticCurveTo(bx + 36, by + 42, bx + 36 + 10 * b.scale, by + 44 + flap * 0.4);
      ctx.stroke();

      // White gull wings
      ctx.strokeStyle = 'rgba(242, 238, 228, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bx - 12 * b.scale, by + flap);
      ctx.quadraticCurveTo(bx - 4 * b.scale, by - 4 * b.scale, bx, by);
      ctx.quadraticCurveTo(bx + 4 * b.scale, by - 4 * b.scale, bx + 12 * b.scale, by + flap);
      ctx.stroke();
    }
  }

  private renderAtmosphereMotes(
    ctx: CanvasRenderingContext2D,
    left: number,
    top: number,
    w: number,
    h: number,
    elapsed: number,
    night: number,
  ) {
    for (const m of this.fireflies) {
      const mx = m.x + Math.sin(elapsed * m.speed + m.phase) * 28;
      const my = m.y + Math.cos(elapsed * m.speed * 0.8 + m.phase) * 22;
      if (mx < left - 20 || mx > left + w + 20 || my < top - 20 || my > top + h + 20) continue;
      const glow = 0.35 + Math.sin(elapsed * 3.2 + m.phase) * 0.35;
      if (night > 0.35) {
        ctx.fillStyle = `rgba(245, 220, 125, ${glow * night})`;
        ctx.beginPath();
        ctx.arc(mx, my, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255, 246, 206, ${glow * 0.25})`;
        ctx.beginPath();
        ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private renderCloudShadows(
    ctx: CanvasRenderingContext2D,
    left: number,
    top: number,
    w: number,
    h: number,
    elapsed: number,
    weather: WeatherType,
  ) {
    const mult = weather === 'Soleado' ? 1 : weather === 'Niebla' ? 1.4 : 1.7;
    for (const c of this.clouds) {
      const cx = ((c.x + elapsed * c.speed) % (WORLD_W + 700)) - 350;
      const cy = c.y;
      if (cx + c.rx < left || cx - c.rx > left + w || cy + c.ry < top || cy - c.ry > top + h) continue;
      ctx.globalAlpha = Math.min(1, c.alpha * mult);
      ctx.drawImage(this.glow('rgba(10,18,22,1)', 'rgba(10,18,22,0)', 0.2), cx - c.rx, cy - c.ry, c.rx * 2, c.ry * 2);
      ctx.globalAlpha = 1;
    }
  }

  private renderAdditiveGlows(ctx: CanvasRenderingContext2D, s: RenderContextState) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flicker = Math.sin(s.elapsed * 16) * 8;
    const drawHalo = (x: number, y: number, r: number, color: string) => {
      ctx.drawImage(this.glow(color, 'rgba(0,0,0,0)', 0.03), x - r, y - r, r * 2, r * 2);
    };

    if (s.equipped === 'antorcha') {
      drawHalo(s.px, s.py - 8, 125 + flicker, 'rgba(245, 165, 65, 0.22)');
    }
    for (const st of s.structures) {
      if (st.kind === 'campfire' && st.fuel > 0) {
        drawHalo(st.x, st.y - 6, 155 + flicker, 'rgba(245, 150, 50, 0.28)');
      }
    }
    ctx.restore();
  }

  private renderWorldPrompt(ctx: CanvasRenderingContext2D, target: { label: string; x: number; y: number }) {
    const text = `[E] ${target.label}`;
    ctx.save();
    ctx.font = '600 12px "DM Sans", sans-serif';
    const tw = ctx.measureText(text).width + 20;
    const bx = target.x - tw / 2;
    const by = target.y - 74;

    ctx.fillStyle = 'rgba(12, 16, 15, 0.9)';
    ctx.strokeStyle = 'rgba(217, 138, 54, 0.8)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, 25, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5ead6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, target.x, by + 13);
    ctx.restore();
  }

  private renderDayNightLighting(
    ctx: CanvasRenderingContext2D,
    s: RenderContextState,
    viewLeft: number,
    viewTop: number,
    night: number,
    golden: number,
  ) {
    // Warm golden-hour atmospheric tint at dawn & dusk
    if (golden > 0.04) {
      ctx.fillStyle = `rgba(232, 148, 62, ${golden * 0.14})`;
      ctx.fillRect(0, 0, s.w, s.h);
    }

    let darkness = night * 0.72;
    if (s.weather === 'Tormenta') darkness = Math.max(darkness, 0.36);
    else if (s.weather === 'Lluvia tropical') darkness = Math.max(darkness, 0.16);
    if (darkness <= 0.02) return;

    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    const sx = lw / s.w;
    const sy = lh / s.h;
    const lctx = this.lightCtx;

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = `rgba(8, 13, 22, ${darkness})`;
    lctx.fillRect(0, 0, lw, lh);

    lctx.globalCompositeOperation = 'destination-out';
    const cutLight = (wx: number, wy: number, radius: number) => {
      const lx = (wx - viewLeft) * sx;
      const ly = (wy - viewTop) * sy;
      const r = radius * sx;
      const grad = lctx.createRadialGradient(lx, ly, r * 0.08, lx, ly, r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(lx, ly, r, 0, Math.PI * 2);
      lctx.fill();
    };

    const flicker = Math.sin(s.elapsed * 16) * 8;
    cutLight(s.px, s.py, s.equipped === 'antorcha' ? 270 + flicker : 145);
    for (const st of s.structures) {
      if (st.kind === 'campfire' && st.fuel > 0) cutLight(st.x, st.y, 285 + flicker);
    }
    ctx.drawImage(this.lightCanvas, 0, 0, s.w, s.h);
  }

  private renderWeatherOverlay(ctx: CanvasRenderingContext2D, s: RenderContextState) {
    if (s.weather === 'Lluvia tropical' || s.weather === 'Tormenta') {
      const targetCount = s.weather === 'Tormenta' ? 95 : 52;
      const count = Math.min(s.rainDrops.length, targetCount);
      ctx.strokeStyle = 'rgba(182, 214, 232, 0.36)';
      ctx.lineWidth = s.weather === 'Tormenta' ? 1.6 : 1.1;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const drop = s.rainDrops[i];
        if (!drop) continue;
        const rx = ((drop.x + s.elapsed * 0.2 * drop.speed) % 1) * s.w;
        const ry = ((drop.y + s.elapsed * 1.2 * drop.speed) % 1) * s.h;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 7, ry + drop.len);
      }
      ctx.stroke();
    }
    if (s.weather === 'Niebla') {
      const fog = ctx.createLinearGradient(0, 0, s.w, s.h);
      fog.addColorStop(0, 'rgba(188, 206, 204, 0.22)');
      fog.addColorStop(0.5, 'rgba(188, 206, 204, 0.1)');
      fog.addColorStop(1, 'rgba(188, 206, 204, 0.26)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, s.w, s.h);
    }
    if (s.lightningAlpha > 0) {
      ctx.fillStyle = `rgba(235, 244, 255, ${s.lightningAlpha})`;
      ctx.fillRect(0, 0, s.w, s.h);
    }
  }

  private renderMinimap(ctx: CanvasRenderingContext2D, s: RenderContextState) {
    const mw = s.h < 460 ? 114 : 148;
    const mh = mw * (WORLD_H / WORLD_W);
    const mx = s.w - mw - 14;
    const my = s.h < 460 ? 54 : 62;

    ctx.save();
    ctx.fillStyle = 'rgba(12, 16, 15, 0.88)';
    ctx.strokeStyle = 'rgba(217, 138, 54, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(mx - 3, my - 3, mw + 6, mh + 6, 8);
    ctx.fill();
    ctx.stroke();

    ctx.drawImage(this.assets.terrainCanvas, mx, my, mw, mh);

    for (const st of s.structures) {
      if (st.kind === 'campfire' && st.fuel > 0) {
        ctx.fillStyle = '#f5a53d';
        ctx.fillRect(mx + (st.x / WORLD_W) * mw - 2, my + (st.y / WORLD_H) * mh - 2, 4, 4);
      }
    }
    for (const site of s.escapeSites) {
      ctx.fillStyle = site.id === 'balsa' ? '#7db6db' : site.id === 'baliza' ? '#e89b49' : '#7fd196';
      ctx.beginPath();
      ctx.arc(mx + (site.x / WORLD_W) * mw, my + (site.y / WORLD_H) * mh, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Directional player arrow on minimap
    const px = mx + (s.px / WORLD_W) * mw;
    const py = my + (s.py / WORLD_H) * mh;
    ctx.translate(px, py);
    ctx.rotate(s.pFacing);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(5.5, 0);
    ctx.lineTo(-4, -3.5);
    ctx.lineTo(-2.2, 0);
    ctx.lineTo(-4, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

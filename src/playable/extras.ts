import { isWalkable } from './worldGen';

const PERIOD = 3.4; // segundos por ciclo de pinchos
type Spot = { x: number; y: number };

function scatter(seed: number, count: number, spawn: Spot, w: number, h: number): Spot[] {
  let n = seed;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const out: Spot[] = [];
  for (let i = 0; i < 6000 && out.length < count; i++) {
    const x = rnd() * w, y = rnd() * h;
    const d = Math.hypot(x - spawn.x, y - spawn.y);
    if (d < 240 || d > 1300 || !isWalkable(x, y, 'Marea baja')) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 160)) continue;
    out.push({ x, y });
  }
  return out;
}

let spikes: Spot[] = [];
let chests: (Spot & { openedDay: number })[] = [];
const hit = new Set<number>();

export function resetExtras(spawn: Spot, w: number, h: number) {
  spikes = scatter(7321, 14, spawn, w, h);
  chests = scatter(991, 7, spawn, w, h).map((c) => ({ ...c, openedDay: 0 }));
  hit.clear();
}

const phase = (i: number, t: number) => (t + i * 0.7) % PERIOD;
const isUp = (p: number) => p > PERIOD - 1.1;

/** Devuelve true si los pinchos acaban de golpear al jugador. */
export function spikeHits(px: number, py: number, t: number, immune: boolean): boolean {
  let hurt = false;
  spikes.forEach((s, i) => {
    if (!isUp(phase(i, t))) { hit.delete(i); return; }
    if (!immune && !hit.has(i) && Math.hypot(px - s.x, py - s.y) < 24) { hit.add(i); hurt = true; }
  });
  return hurt;
}

/** Abre el cofre cercano (uno por día) y devuelve su posición. */
export function openChest(px: number, py: number, day: number): Spot | null {
  const c = chests.find((k) => k.openedDay < day && Math.hypot(px - k.x, py - k.y) < 34);
  if (!c) return null;
  c.openedDay = day;
  return c;
}

export function drawExtras(ctx: CanvasRenderingContext2D, t: number, day: number, left: number, top: number, w: number, h: number) {
  const visible = (s: Spot) => s.x > left - 40 && s.x < left + w + 40 && s.y > top - 40 && s.y < top + h + 40;
  spikes.forEach((s, i) => {
    if (!visible(s)) return;
    const p = phase(i, t);
    const warn = p > PERIOD - 1.6 && !isUp(p);
    const x = s.x + (warn ? Math.sin(t * 60) * 1.5 : 0);
    const rise = isUp(p) ? Math.min(1, (p - (PERIOD - 1.1)) * 8, (PERIOD - p) * 5) : 0;
    ctx.fillStyle = '#4a3525';
    ctx.fillRect(x - 22, s.y - 13, 44, 26);
    ctx.strokeStyle = warn ? '#d9a441' : '#7a5a3a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 22, s.y - 13, 44, 26);
    for (let k = 0; k < 8; k++) {
      const sx = x - 15 + (k % 4) * 10, sy = s.y - 4 + Math.floor(k / 4) * 11;
      ctx.fillStyle = '#1e1610';
      ctx.fillRect(sx - 3, sy - 1, 6, 3);
      if (rise <= 0) continue;
      ctx.fillStyle = '#d8d2c4';
      ctx.beginPath();
      ctx.moveTo(sx - 3, sy);
      ctx.lineTo(sx, sy - 17 * rise);
      ctx.lineTo(sx + 3, sy);
      ctx.fill();
    }
  });
  for (const c of chests) {
    if (!visible(c)) continue;
    const open = c.openedDay >= day;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(c.x - 15, c.y + 6, 32, 6);
    ctx.fillStyle = '#7b4f2a';
    ctx.fillRect(c.x - 15, c.y - 8, 30, 18);
    ctx.fillStyle = open ? '#24170d' : '#9a6636';
    ctx.fillRect(c.x - 16, c.y - (open ? 20 : 17), 32, 9);
    ctx.fillStyle = '#d6b25e';
    ctx.fillRect(c.x - 10, c.y - 8, 3, 18);
    ctx.fillRect(c.x + 7, c.y - 8, 3, 18);
    if (!open) {
      ctx.fillStyle = `rgba(255,230,140,${0.5 + 0.5 * Math.sin(t * 4 + c.x)})`;
      ctx.fillRect(c.x - 2, c.y - 28 - Math.sin(t * 3) * 3, 4, 4);
    }
  }
}

import { useEffect, useRef, useState } from 'react';
import type { EquippedTool, GameSnapshot } from '../../playable/types.ts';
import {
  Apple,
  Axe,
  Flame,
  Hammer,
  Hand,
  Moon,
  Package,
  Pause,
  Pickaxe,
  Shield,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface HudOverlayProps {
  snap: GameSnapshot;
  onMoveVector: (dx: number, dy: number) => void;
  onSprint: (active: boolean) => void;
  onDash: () => void;
  onAction: () => void;
  onEquip: (tool: EquippedTool) => void;
  onQuickUse: () => void;
  onSleep: () => void;
  onOpenInventory: () => void;
  onOpenCraft: () => void;
  onToggleAudio: () => void;
  onPause: () => void;
}

function VitalMini({ label, val, color }: { label: string; val: number; color: string }) {
  return (
    <div className="flex min-w-[46px] flex-col gap-0.5 sm:min-w-[54px]">
      <div className="flex justify-between font-mono text-[9px] leading-none text-[#d6cbb6] tabular-nums sm:text-[10px]">
        <span>{label}</span>
        <span>{val}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242c29]">
        <div className="h-full" style={{ width: `${val}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export function HudOverlay({
  snap,
  onMoveVector,
  onSprint,
  onDash,
  onAction,
  onEquip,
  onQuickUse,
  onSleep,
  onOpenInventory,
  onOpenCraft,
  onToggleAudio,
  onPause,
}: HudOverlayProps) {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprintHeld, setSprintHeld] = useState(false);
  const [useTouchHud, setUseTouchHud] = useState(false);

  // Detect landscape phones & touchscreens accurately so horizontal phones always get thumbstick controls
  useEffect(() => {
    const update = () => {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      setUseTouchHud(coarse || window.innerWidth < 1024 || window.innerHeight < 520);
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  const handleStickStart = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMoveVector(0, 0);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 2 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 2 ? Math.sin(angle) * clamped : 0;
    setKnob({ x: kx, y: ky });
    onMoveVector(kx / maxR, ky / maxR);
  };

  const tempColor =
    snap.temperature === 'Hipotermia'
      ? 'text-[#7db6db]'
      : snap.temperature === 'Golpe de calor'
        ? 'text-[#e06b5c]'
        : 'text-[#8fd19e]';

  const hotbarItems: {
    key: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
    onClick: () => void;
  }[] = [
    { key: '1', label: 'Mano', icon: <Hand className="h-4 w-4" />, active: snap.equipped === 'mano', onClick: () => onEquip('mano') },
    { key: '2', label: 'Hacha', icon: <Axe className="h-4 w-4" />, active: snap.equipped === 'hacha', onClick: () => onEquip('hacha') },
    { key: '3', label: 'Pico', icon: <Pickaxe className="h-4 w-4" />, active: snap.equipped === 'pico', onClick: () => onEquip('pico') },
    { key: '4', label: 'Lanza', icon: <Swords className="h-4 w-4" />, active: snap.equipped === 'lanza', onClick: () => onEquip('lanza') },
    { key: '5', label: 'Antorcha', icon: <Flame className="h-4 w-4" />, active: snap.equipped === 'antorcha', onClick: () => onEquip('antorcha') },
    { key: '6', label: 'Usar', icon: <Apple className="h-4 w-4" />, active: false, onClick: onQuickUse },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between text-[#e8dfce]">
      {/* ULTRA-SLIM HORIZONTAL TOP BAR */}
      <header className="pt-safe flex items-start justify-between gap-2 px-3 pt-2 lg:px-4 lg:pt-2.5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-[#e8dfce]/15 bg-[#0e1211]/86 px-3 py-1.5">
          <div className="flex items-baseline gap-2 font-mono text-[11px] leading-none">
            <span className="font-semibold text-[#f4ecdc] tabular-nums whitespace-nowrap">
              Día {snap.day} · {snap.clock}
            </span>
            <span className="hidden text-[#cfc4ae] sm:inline whitespace-nowrap">
              {snap.zone} · {snap.weather} · {snap.tide}
            </span>
          </div>

          <div className="hidden h-5 w-px bg-[#e8dfce]/15 md:block" />

          <div className="flex items-center gap-2">
            <VitalMini label="SAL" val={snap.health} color="#c4493b" />
            <VitalMini label="EN" val={snap.energy} color="#d98a36" />
            <VitalMini label="HAM" val={snap.hunger} color="#b8984c" />
            <VitalMini label="SED" val={snap.thirst} color="#5b89a6" />
            <VitalMini label="MOR" val={snap.sanity} color="#8c6fa8" />
          </div>

          <div className="hidden items-center gap-2.5 font-mono text-[10px] tabular-nums xl:flex">
            <span className={tempColor}>{snap.temperature}</span>
            {snap.hasShield && (
              <span className="flex items-center gap-1 text-[#f2c779]">
                <Shield className="h-3 w-3" />
                Escudo
              </span>
            )}
            <span className="text-[#cfc4ae]">
              {snap.weightKg.toFixed(1)}/{snap.maxWeightKg} kg
            </span>
          </div>
        </div>

        {/* Right: Audio & Pause */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAudio}
            aria-label="Alternar audio"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e8dfce]/15 bg-[#0e1211]/86 text-[#e8dfce] hover:border-[#d98a36]/70"
          >
            {snap.audioOn ? <Volume2 className="h-4 w-4 text-[#d98a36]" /> : <VolumeX className="h-4 w-4 text-[#9e9482]" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pausa"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e8dfce]/15 bg-[#0e1211]/86 text-[#e8dfce] hover:border-[#d98a36]/70"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Escape route progress strip (clean unboxed text on left edge) */}
      <div className="hidden px-4 sm:flex sm:flex-col sm:items-start">
        <div className="rounded-lg border border-[#e8dfce]/12 bg-[#0e1211]/78 px-2.5 py-1.5 font-mono text-[10px] leading-relaxed tabular-nums">
          <span className="text-[#7db6db]">Balsa {snap.escape.balsa.stage}/{snap.escape.balsa.maxStage}</span>
          <span className="mx-1.5 text-[#6b655a]">·</span>
          <span className="text-[#e89b49]">Baliza {snap.escape.baliza.stage}/{snap.escape.baliza.maxStage}</span>
          <span className="mx-1.5 text-[#6b655a]">·</span>
          <span className="text-[#7fd196]">Radio {snap.escape.radio.stage}/{snap.escape.radio.maxStage}</span>
        </div>
      </div>

      {/* Transient notification */}
      {snap.toast && (
        <div className="mx-auto mb-1.5 max-w-[82vw] rounded-lg border border-[#d98a36]/45 bg-[#0e1211]/92 px-3.5 py-1.5 text-center text-xs font-medium text-[#f4ecdc]">
          {snap.toast}
        </div>
      )}

      {/* HORIZONTAL BOTTOM CONTROLS */}
      <footer className="pb-safe px-3 pb-2.5 lg:px-4 lg:pb-3.5">
        {!useTouchHud ? (
          <div className="flex items-end justify-between gap-4">
            <div className="font-mono text-[11px] text-[#cfc4ae]/85">
              WASD Mover · Shift Correr · Q Esquivar · E / Espacio / Clic Acción · I Mochila · C Crafteo · R Dormir
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-[#e8dfce]/15 bg-[#0e1211]/90 p-1.5">
              {hotbarItems.map((slot) => (
                <button
                  key={slot.key}
                  type="button"
                  onClick={slot.onClick}
                  title={`${slot.key}: ${slot.label}`}
                  className={`relative flex h-11 w-11 flex-col items-center justify-center rounded-lg border text-[#e8dfce] transition ${
                    slot.active
                      ? 'border-[#d98a36] bg-[#d98a36]/20 text-[#f5cfa0]'
                      : 'border-[#e8dfce]/12 bg-[#141a18] hover:border-[#d98a36]/60'
                  }`}
                >
                  <span className="absolute left-1 top-0.5 font-mono text-[9px] text-[#9e9482]">
                    {slot.key}
                  </span>
                  {slot.icon}
                </button>
              ))}

              <div className="mx-1 h-7 w-px bg-[#e8dfce]/15" />

              <button
                type="button"
                onClick={onOpenInventory}
                className="flex h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e8dfce]/15 bg-[#141a18] px-3 text-xs font-medium text-[#f2e8d6] hover:border-[#d98a36]/70"
              >
                <Package className="h-4 w-4 text-[#d98a36]" />
                Mochila (I)
              </button>
              <button
                type="button"
                onClick={onOpenCraft}
                className="flex h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e8dfce]/15 bg-[#141a18] px-3 text-xs font-medium text-[#f2e8d6] hover:border-[#d98a36]/70"
              >
                <Hammer className="h-4 w-4 text-[#d98a36]" />
                Crafteo (C)
              </button>
              <button
                type="button"
                onClick={onSleep}
                className="flex h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e8dfce]/15 bg-[#141a18] px-3 text-xs font-medium text-[#f2e8d6] hover:border-[#d98a36]/70"
              >
                <Moon className="h-4 w-4 text-[#8aa9c9]" />
                Dormir (R)
              </button>
            </div>
          </div>
        ) : (
          /* LANDSCAPE TOUCH CONTROLS (Phones & Tablets / Android APK) */
          <div className="flex items-end justify-between gap-2">
            {/* Compact left thumbstick */}
            <div
              ref={stickRef}
              onPointerDown={handleStickStart}
              onPointerMove={handleStickMove}
              onPointerUp={handleStickEnd}
              onPointerCancel={handleStickEnd}
              style={{ touchAction: 'none' }}
              className="pointer-events-auto relative flex h-24 w-24 items-center justify-center rounded-full border border-[#e8dfce]/30 bg-[#0e1211]/68 select-none sm:h-28 sm:w-28"
              aria-label="Joystick de movimiento"
            >
              <div className="h-12 w-12 rounded-full border border-[#e8dfce]/15 sm:h-14 sm:w-14" />
              <div
                className="absolute h-10 w-10 rounded-full border border-[#f2c779]/85 bg-[#d98a36]/88 shadow-md sm:h-12 sm:w-12"
                style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
              />
            </div>

            {/* Center slim horizontal utility bar */}
            <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-[#e8dfce]/16 bg-[#0e1211]/86 p-1">
              <button
                type="button"
                onClick={onOpenInventory}
                aria-label="Abrir mochila"
                className="flex h-10 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium text-[#f2e8d6] active:scale-95"
              >
                <Package className="h-4 w-4 text-[#d98a36]" />
                <span className="font-mono tabular-nums">
                  {snap.weightKg.toFixed(0)}/{snap.maxWeightKg}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenCraft}
                aria-label="Abrir crafteo"
                className="flex h-10 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium text-[#f2e8d6] active:scale-95"
              >
                <Hammer className="h-4 w-4 text-[#d98a36]" />
                <span className="hidden sm:inline">Crafteo</span>
              </button>
              <button
                type="button"
                onClick={onQuickUse}
                aria-label="Usar comida o vendaje"
                className="flex h-10 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium text-[#f2e8d6] active:scale-95"
              >
                <Apple className="h-4 w-4 text-[#7fd196]" />
                <span className="hidden sm:inline">Curar</span>
              </button>
              <button
                type="button"
                onClick={onSleep}
                aria-label="Dormir"
                className="flex h-10 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium text-[#f2e8d6] active:scale-95"
              >
                <Moon className="h-4 w-4 text-[#8aa9c9]" />
                <span className="hidden sm:inline">Dormir</span>
              </button>
            </div>

            {/* Right thumb cluster: Dash + Sprint pills + Action circle */}
            <div className="pointer-events-auto flex items-end gap-2 select-none">
              <div className="mb-0.5 flex flex-col gap-1.5">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onDash();
                  }}
                  style={{ touchAction: 'none' }}
                  className="min-h-[36px] rounded-full border border-[#e8dfce]/28 bg-[#0e1211]/82 px-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#f2c779] active:scale-95 active:border-[#d98a36] active:bg-[#d98a36]/25"
                >
                  Esquivar
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    setSprintHeld(true);
                    onSprint(true);
                  }}
                  onPointerUp={() => {
                    setSprintHeld(false);
                    onSprint(false);
                  }}
                  onPointerCancel={() => {
                    setSprintHeld(false);
                    onSprint(false);
                  }}
                  style={{ touchAction: 'none' }}
                  className={`min-h-[36px] rounded-full border px-3 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                    sprintHeld
                      ? 'border-[#d98a36] bg-[#d98a36] text-[#121614]'
                      : 'border-[#e8dfce]/28 bg-[#0e1211]/82 text-[#e8dfce]'
                  }`}
                >
                  Correr
                </button>
              </div>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onAction();
                }}
                style={{ touchAction: 'none' }}
                className="flex h-[72px] w-[72px] flex-col items-center justify-center rounded-full border-2 border-[#f2c779]/85 bg-[#d98a36] text-center text-[#121614] shadow-lg active:scale-95 sm:h-20 sm:w-20"
              >
                <span className="text-xs font-bold uppercase tracking-wide">Acción</span>
                {snap.activePrompt && (
                  <span className="mt-0.5 max-w-[60px] truncate text-[9px] font-semibold opacity-90">
                    {snap.activePrompt.split(' ')[0]}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}

import { useState } from 'react';
import { ESCAPE_STAGE_COSTS, RECIPES } from '../../playable/recipes.ts';
import type { EscapeRouteId, GameSnapshot, ItemCategory } from '../../playable/types.ts';
import { ItemIcon } from './ItemIcon.tsx';
import {
  Anchor,
  Flame,
  Hammer,
  Package,
  Play,
  Radio,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface InventoryDrawerProps {
  snap: GameSnapshot;
  onClose: () => void;
  onUse: (id: string) => void;
  onDrop: (id: string) => void;
}

const INV_TABS: ('Todo' | ItemCategory)[] = [
  'Todo',
  'Comida y agua',
  'Materiales',
  'Herramientas',
  'Armas y defensa',
  'Medicina',
];

export function InventoryDrawer({ snap, onClose, onUse, onDrop }: InventoryDrawerProps) {
  const [filter, setFilter] = useState<'Todo' | ItemCategory>('Todo');
  const pct = Math.min(100, Math.round((snap.weightKg / snap.maxWeightKg) * 100));
  const overweight = snap.weightKg > snap.maxWeightKg;
  const loadLabel = overweight ? 'Sobrecarga' : pct > 78 ? 'Pesado' : 'Ligero';

  const items =
    filter === 'Todo' ? snap.inventory : snap.inventory.filter((i) => i.category === filter);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0f0e]/82 p-3 sm:p-5">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-[#d98a36]/30 bg-[#141a18] text-[#e8dfce] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#e8dfce]/10 px-5 py-3">
          <div className="flex items-baseline gap-3">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-[#f4ecdc]">
              <Package className="h-4 w-4 text-[#d98a36]" />
              Mochila
            </h2>
            <span className="font-mono text-xs text-[#b8ae9a] tabular-nums">
              {snap.weightKg.toFixed(1)} / {snap.maxWeightKg} kg · {loadLabel}
              {snap.hasBackpack ? ' · +8 kg' : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar mochila"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e8dfce]/15 bg-[#0e1211] text-[#cfc4ae] hover:border-[#d98a36]/60 hover:text-[#f4ecdc]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Weight bar + category filter */}
        <div className="space-y-2.5 border-b border-[#e8dfce]/10 px-5 py-2.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0e1211]">
            <div
              className={`h-full transition-all ${
                overweight ? 'bg-[#c4493b]' : pct > 78 ? 'bg-[#d98a36]' : 'bg-[#5c8f6a]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-0.5">
            {INV_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  filter === tab
                    ? 'bg-[#d98a36] text-[#121614]'
                    : 'bg-[#0e1211] text-[#b8ae9a] hover:text-[#f2e8d6]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {(snap.hasRawMeat || snap.injuries.length > 0) && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[#e08b7d]">
              {snap.hasRawMeat && <span>Carne cruda en mochila: atrae depredadores</span>}
              {snap.injuries.length > 0 && <span>Heridas: {snap.injuries.join(' · ')}</span>}
            </div>
          )}
        </div>

        {/* 2-column horizontal grid */}
        <div className="journal-scroll flex-1 overflow-y-auto px-5 py-3.5">
          {items.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#9e9482]">
              No hay objetos en esta categoría.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {items.map((item) => {
                const isGear =
                  item.name === 'Hacha primitiva' ||
                  item.name === 'Pico de hueso' ||
                  item.name === 'Lanza' ||
                  item.name === 'Antorcha';
                const canUse =
                  item.category === 'Comida y agua' || item.category === 'Medicina' || isGear;
                const actionLabel = isGear ? 'Equipar' : 'Usar';
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2.5 rounded-lg border border-[#e8dfce]/10 bg-[#0e1211] px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#e8dfce]/12 bg-[#161e1c]">
                        <ItemIcon name={item.name} size={30} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="truncate text-sm font-medium text-[#f2e8d6]">
                            {item.name}
                          </span>
                          <span className="font-mono text-xs text-[#d98a36] tabular-nums">
                            ×{item.quantity}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-x-2 font-mono text-[11px] text-[#9e9482] tabular-nums">
                          <span>{(item.quantity * item.unitWeightKg).toFixed(2)} kg</span>
                          <span>·</span>
                          <span
                            className={
                              item.condition === 'Podrido'
                                ? 'text-[#e06b5c]'
                                : item.condition === 'Roto'
                                  ? 'text-[#d98a36]'
                                  : 'text-[#8db898]'
                            }
                          >
                            {item.condition}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {canUse && (
                        <button
                          type="button"
                          onClick={() => onUse(item.id)}
                          className="min-h-[34px] rounded-md bg-[#d98a36] px-3 text-xs font-semibold text-[#121614] hover:bg-[#e59a47]"
                        >
                          {actionLabel}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDrop(item.id)}
                        title="Soltar al suelo"
                        aria-label={`Soltar ${item.name}`}
                        className="flex h-[34px] w-[34px] items-center justify-center rounded-md border border-[#e8dfce]/15 bg-[#141a18] text-[#cfc4ae] hover:border-[#c4493b]/70 hover:text-[#e06b5c]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface CraftDrawerProps {
  snap: GameSnapshot;
  onClose: () => void;
  onCraft: (recipeId: string) => void;
}

const CRAFT_TABS = ['Todo', 'Herramientas', 'Armas y defensa', 'Campamento', 'Comida y agua', 'Medicina', 'Materiales'] as const;

export function CraftDrawer({ snap, onClose, onCraft }: CraftDrawerProps) {
  const [filter, setFilter] = useState<(typeof CRAFT_TABS)[number]>('Todo');
  const countOf = (name: string) =>
    snap.inventory
      .filter((i) => i.name === name)
      .reduce((s, i) => s + i.quantity, 0);

  const visible =
    filter === 'Todo' ? RECIPES : RECIPES.filter((r) => r.category === filter);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0f0e]/82 p-3 sm:p-5">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-[#d98a36]/30 bg-[#141a18] text-[#e8dfce] shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#e8dfce]/10 px-5 py-3">
          <div className="flex items-baseline gap-3">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-[#f4ecdc]">
              <Hammer className="h-4 w-4 text-[#d98a36]" />
              Crafteo
            </h2>
            <span className="font-mono text-xs text-[#cfc4ae] tabular-nums">
              Energía {snap.energy}/100 · {snap.nearCampfire ? 'Con fogata cercana' : 'Sin fogata cerca'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar crafteo"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e8dfce]/15 bg-[#0e1211] text-[#cfc4ae] hover:border-[#d98a36]/60 hover:text-[#f4ecdc]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category tabs */}
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-[#e8dfce]/10 px-5 py-2.5">
          {CRAFT_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition ${
                filter === tab
                  ? 'bg-[#d98a36] text-[#121614]'
                  : 'bg-[#0e1211] text-[#b8ae9a] hover:text-[#f2e8d6]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* 2-column horizontal recipe grid */}
        <div className="journal-scroll flex-1 overflow-y-auto px-5 py-3.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {visible.map((r) => {
              const ownedBackpack = Boolean(r.unlockBackpack && snap.hasBackpack);
              const needsFire = Boolean(r.requiresCampfire && !snap.nearCampfire);
              const hasAll = r.ingredients.every((ing) => countOf(ing.name) >= ing.quantity);
              const hasEnergy = snap.energy >= r.energyCost;
              const ready = hasAll && hasEnergy && !needsFire && !ownedBackpack;

              return (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-2.5 rounded-lg border border-[#e8dfce]/10 bg-[#0e1211] p-3.5"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#e8dfce]/12 bg-[#161e1c]">
                      <ItemIcon name={r.resultItem?.name ?? r.name} size={32} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#f2e8d6]">{r.name}</span>
                        <span className="shrink-0 font-mono text-[10px] text-[#9e9482]">
                          {r.requiresCampfire ? 'Req. fogata' : `${r.energyCost} EN`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-snug text-[#b8ae9a]">{r.description}</p>
                    </div>
                  </div>
                  <div>
                    <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-1 font-mono text-[11px] tabular-nums">
                      {r.ingredients.map((ing) => {
                        const have = countOf(ing.name);
                        const ok = have >= ing.quantity;
                        return (
                          <span key={ing.name} className={ok ? 'text-[#8fd19e]' : 'text-[#d98474]'}>
                            {ing.name} {have}/{ing.quantity}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => onCraft(r.id)}
                    className={`min-h-[38px] w-full rounded-lg px-4 text-xs font-semibold transition ${
                      ownedBackpack
                        ? 'border border-[#5c8f6a]/40 bg-[#18241c] text-[#8fd19e]'
                        : ready
                          ? 'bg-[#d98a36] text-[#121614] hover:bg-[#e59a47] active:scale-[0.98]'
                          : 'cursor-not-allowed border border-[#e8dfce]/10 bg-[#191f1d] text-[#7a7367]'
                    }`}
                  >
                    {ownedBackpack ? 'Equipada' : r.structureKind ? 'Colocar en mundo' : 'Fabricar'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

interface PauseDrawerProps {
  snap: GameSnapshot;
  audioOn: boolean;
  onResume: () => void;
  onToggleAudio: () => void;
  onRestart: () => void;
}

export function PauseDrawer({ snap, audioOn, onResume, onToggleAudio, onRestart }: PauseDrawerProps) {
  const routes: { id: EscapeRouteId; icon: React.ReactNode; color: string }[] = [
    { id: 'balsa', icon: <Anchor className="h-3.5 w-3.5 text-[#7db6db]" />, color: 'text-[#7db6db]' },
    { id: 'baliza', icon: <Flame className="h-3.5 w-3.5 text-[#e89b49]" />, color: 'text-[#e89b49]' },
    { id: 'radio', icon: <Radio className="h-3.5 w-3.5 text-[#7fd196]" />, color: 'text-[#7fd196]' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f0e]/84 p-3 sm:p-5">
      <div className="grid max-h-[88vh] w-full max-w-2xl grid-cols-1 gap-5 overflow-y-auto rounded-xl border border-[#d98a36]/30 bg-[#141a18] p-5 text-[#e8dfce] shadow-2xl sm:grid-cols-2 sm:p-6">
        {/* Left: Actions & controls */}
        <div className="flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#f4ecdc]">Pausa</h2>
            <p className="mt-1 font-mono text-xs text-[#9e9482] tabular-nums">
              Día {snap.day} · {snap.clock} · {snap.zone}
            </p>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                autoFocus
                onClick={onResume}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#d98a36] px-4 text-sm font-semibold text-[#121614] hover:bg-[#e59a47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5cfa0]"
              >
                <Play className="h-4 w-4" />
                Reanudar
              </button>
              <button
                type="button"
                onClick={onToggleAudio}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#e8dfce]/18 bg-[#0e1211] px-4 text-sm font-medium text-[#f2e8d6] hover:border-[#d98a36]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5cfa0]"
              >
                {audioOn ? <Volume2 className="h-4 w-4 text-[#d98a36]" /> : <VolumeX className="h-4 w-4 text-[#9e9482]" />}
                {audioOn ? 'Audio activo' : 'Audio silenciado'}
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#c4493b]/40 bg-[#1a1312] px-4 text-sm font-medium text-[#e08b7d] hover:border-[#c4493b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5cfa0]"
              >
                <RotateCcw className="h-4 w-4" />
                Reiniciar isla
              </button>
            </div>
          </div>

          <div className="border-t border-[#e8dfce]/10 pt-3 font-mono text-[11px] leading-relaxed text-[#a8a08e]">
            PC: WASD Mover · Shift Correr · Q Esquivar · E / Espacio / Clic Acción · I Mochila · C Crafteo · R Dormir
          </div>
        </div>

        {/* Right: Escape routes journal & stats */}
        <div className="flex flex-col gap-3 border-t border-[#e8dfce]/10 pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
          <div className="font-mono text-xs uppercase tracking-wider text-[#cfc4ae]">
            Rutas de escape
          </div>
          <div className="space-y-2.5">
            {routes.map(({ id, icon, color }) => {
              const info = snap.escape[id];
              const next = ESCAPE_STAGE_COSTS[id][info.stage];
              return (
                <div key={id} className="rounded-lg border border-[#e8dfce]/10 bg-[#0e1211] px-3 py-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className={`flex items-center gap-1.5 ${color}`}>
                      {icon}
                      {info.label}
                    </span>
                    <span className="font-mono text-[11px] text-[#e8dfce] tabular-nums">
                      {info.stage}/{info.maxStage}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#b8ae9a]">
                    {next
                      ? `${next.name}${
                          next.req.length > 0
                            ? ` (${next.req.map((r) => `${r.quantity} ${r.name}`).join(' + ')})`
                            : ''
                        }`
                      : 'Completada'}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-auto grid grid-cols-3 gap-2 pt-2 font-mono text-[11px] tabular-nums">
            <div>
              <div className="text-[#9e9482]">Recursos</div>
              <div className="text-sm font-semibold text-[#f4ecdc]">{snap.stats.resourcesGathered}</div>
            </div>
            <div>
              <div className="text-[#9e9482]">Fauna</div>
              <div className="text-sm font-semibold text-[#f4ecdc]">{snap.stats.creaturesDefeated}</div>
            </div>
            <div>
              <div className="text-[#9e9482]">Crafteos</div>
              <div className="text-sm font-semibold text-[#f4ecdc]">{snap.stats.itemsCrafted}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

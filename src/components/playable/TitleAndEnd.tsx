import portadaImg from '../../assets/images/isla_cuervo_portada_1797950636418.jpg';
import apkIconImg from '../../assets/images/apk_icon_isla_cuervo_1797956086924.jpg';
import playaImg from '../../assets/images/isla_zona_playa_1797950636124.jpg';
import acantiladoImg from '../../assets/images/isla_zona_acantilado_1797950637557.jpg';
import selvaImg from '../../assets/images/isla_zona_selva_1797950636880.jpg';
import type { GameSnapshot } from '../../playable/types.ts';
import { Anchor, Compass, Flame, Radio, RotateCcw } from 'lucide-react';

interface TitleScreenProps {
  hasSave: boolean;
  savedDay?: number;
  onStartNew: () => void;
  onContinue: () => void;
}

const EMBERS = [
  { left: '12%', bottom: '8%', size: 4, dur: '6.8s', delay: '0s', color: '#f5b85b' },
  { left: '24%', bottom: '4%', size: 3, dur: '8.2s', delay: '1.4s', color: '#e87e3c' },
  { left: '38%', bottom: '12%', size: 3.5, dur: '7.4s', delay: '2.8s', color: '#f2c779' },
  { left: '54%', bottom: '6%', size: 2.5, dur: '9.1s', delay: '0.6s', color: '#d98a36' },
  { left: '68%', bottom: '10%', size: 4, dur: '7.9s', delay: '3.2s', color: '#f5b85b' },
  { left: '81%', bottom: '5%', size: 3, dur: '8.6s', delay: '1.9s', color: '#e87e3c' },
  { left: '91%', bottom: '9%', size: 3, dur: '6.5s', delay: '4.1s', color: '#f2c779' },
  { left: '46%', bottom: '2%', size: 2.5, dur: '7.2s', delay: '2.1s', color: '#f5d28e' },
];

const ROUTE_PREVIEWS = [
  {
    id: 'balsa',
    title: 'Balsa oceánica',
    zone: 'Playa sur',
    desc: 'Troncos, cuerda y vela de naufragio.',
    img: playaImg,
    alt: 'Playa sur de Isla Cuervo',
    color: 'text-[#89c4eb]',
    icon: <Anchor className="h-3.5 w-3.5 text-[#89c4eb]" />,
  },
  {
    id: 'baliza',
    title: 'Baliza de fuego',
    zone: 'Acantilado',
    desc: 'Levanta una pira visible desde el mar.',
    img: acantiladoImg,
    alt: 'Acantilado de Isla Cuervo',
    color: 'text-[#f0a552]',
    icon: <Flame className="h-3.5 w-3.5 text-[#f0a552]" />,
  },
  {
    id: 'radio',
    title: 'Torre de radio',
    zone: 'Cima norte',
    desc: 'Rescata la bobina y batería en el manglar.',
    img: selvaImg,
    alt: 'Selva interior de Isla Cuervo',
    color: 'text-[#84d99b]',
    icon: <Radio className="h-3.5 w-3.5 text-[#84d99b]" />,
  },
];

export function TitleScreen({ hasSave, savedDay, onStartNew, onContinue }: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#0b0f0e] text-[#e8dfce]">
      {/* Animated panoramic artwork backdrop */}
      <img
        src={portadaImg}
        alt="Isla Cuervo al amanecer"
        referrerPolicy="no-referrer"
        className="animate-kenburns absolute inset-0 h-full w-full object-cover opacity-72 will-change-transform"
      />

      {/* Multi-layer cinematic scrims for strong legibility */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#090d0c]/92 via-[#0c1210]/68 to-[#0a0f0e]/52" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#090d0c] via-transparent to-[#090d0c]/45" />

      {/* Subtle drifting shoreline mist */}
      <div
        aria-hidden="true"
        className="animate-fog pointer-events-none absolute -bottom-12 left-0 right-0 h-44 bg-gradient-to-t from-[#d6c9b0]/10 via-[#8ca39c]/6 to-transparent will-change-transform"
      />

      {/* Rising campfire embers */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {EMBERS.map((e, i) => (
          <span
            key={i}
            className="animate-ember absolute rounded-full opacity-0 will-change-transform"
            style={{
              left: e.left,
              bottom: e.bottom,
              width: `${e.size}px`,
              height: `${e.size}px`,
              backgroundColor: e.color,
              boxShadow: `0 0 8px ${e.color}`,
              animationDuration: e.dur,
              animationDelay: e.delay,
            }}
          />
        ))}
      </div>

      {/* Main horizontal editorial layout */}
      <div className="pt-safe pb-safe relative z-10 flex h-full w-full flex-col justify-between px-6 py-5 sm:px-10 sm:py-6 lg:px-14 lg:py-9">
        {/* Quiet top bar */}
        <div className="flex items-center justify-between gap-4 text-[11px] font-mono text-[#cfc4ae]/80">
          <span className="whitespace-nowrap">Supervivencia en tiempo real</span>
          <span className="hidden whitespace-nowrap sm:inline">PC · Móvil horizontal · Android TV</span>
        </div>

        {/* Center 2-column split */}
        <div className="my-auto grid grid-cols-1 items-center gap-6 py-2 md:grid-cols-[1.15fr_0.95fr] lg:gap-12">
          {/* Left hero anchor */}
          <div className="flex flex-col items-start text-left">
            {/* Generated APK Icon Crest */}
            <div className="mb-3 flex items-center gap-3">
              <img
                src={apkIconImg}
                alt="Emblema de Isla Cuervo"
                referrerPolicy="no-referrer"
                className="h-12 w-12 shrink-0 rounded-xl border border-[#d98a36]/55 object-cover shadow-lg sm:h-14 sm:w-14"
              />
              <div className="h-px w-14 bg-gradient-to-r from-[#d98a36]/80 to-transparent" />
            </div>

            <h1 className="font-display text-4xl leading-[1.02] font-semibold tracking-tight text-[#f6efe2] text-balance sm:text-5xl lg:text-6xl xl:text-7xl">
              Isla Cuervo
            </h1>

            <p className="mt-2.5 max-w-lg text-xs leading-relaxed text-[#d9cfbb]/92 sm:mt-3 sm:text-sm lg:text-[15px]">
              Explora selvas, acantilados, cuevas y manglares. Pesca en la orilla, coloca trampas, enciende fogatas, esquiva depredadores y elige tu ruta de escape.
            </p>

            {/* Primary CTA group */}
            <div className="mt-4 flex w-full max-w-md flex-col gap-2.5 sm:mt-6 sm:flex-row sm:gap-3">
              {hasSave && (
                <button
                  type="button"
                  autoFocus
                  onClick={onContinue}
                  className="flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#d98a36] px-5 py-2.5 text-sm font-semibold text-[#121614] shadow-lg transition hover:bg-[#e59a47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5cfa0] active:scale-[0.98]"
                >
                  <Compass className="h-4 w-4 shrink-0" />
                  Continuar (Día {savedDay ?? 1})
                </button>
              )}
              <button
                type="button"
                autoFocus={!hasSave}
                onClick={onStartNew}
                className={`flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-5 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5cfa0] active:scale-[0.98] ${
                  hasSave
                    ? 'border border-[#e8dfce]/30 bg-[#131917]/88 text-[#f4ecdc] hover:border-[#d98a36]/75'
                    : 'bg-[#d98a36] text-[#121614] shadow-lg hover:bg-[#e59a47]'
                }`}
              >
                <Anchor className="h-4 w-4 shrink-0" />
                {hasSave ? 'Nueva partida' : 'Comenzar'}
              </button>
            </div>
          </div>

          {/* Right: 3 Escape Route Illustrated Cards (shown on landscape tablets/desktop & wide phones) */}
          <div className="hidden flex-col gap-2.5 md:flex lg:gap-3">
            <div className="font-mono text-[11px] text-[#cfc4ae]/80">
              Tres rutas abiertas para escapar
            </div>
            {ROUTE_PREVIEWS.map((route) => (
              <div
                key={route.id}
                className="group relative flex h-[74px] items-center gap-3.5 overflow-hidden rounded-lg border border-[#e8dfce]/16 bg-[#101514]/88 lg:h-[86px]"
              >
                <div className="relative h-full w-24 shrink-0 overflow-hidden bg-[#1a2220] lg:w-32">
                  <img
                    src={route.img}
                    alt={route.alt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#101514]/85" />
                </div>
                <div className="min-w-0 flex-1 pr-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold lg:text-sm">
                    {route.icon}
                    <span className={route.color}>{route.title}</span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#cfc4ae]/85 lg:text-xs">
                    {route.zone} · {route.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom quiet feature & control strip */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-[#e8dfce]/12 pt-3 font-mono text-[10px] text-[#cfc4ae]/78 sm:text-[11px]">
          <span className="whitespace-nowrap">
            Pesca · Trampas · Setas · Naufragio · Escudo · Refugios
          </span>
          <span className="whitespace-nowrap">
            PC: WASD · Q Esquivar · E Acción · I · C &nbsp;·&nbsp; Móvil: Joystick + Acción
          </span>
        </div>
      </div>
    </div>
  );
}

interface EndScreenProps {
  snap: GameSnapshot;
  onRestart: () => void;
}

export function EndScreen({ snap, onRestart }: EndScreenProps) {
  const escaped = snap.status === 'escaped';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e1211]/90 px-5 text-[#e8dfce]">
      <div className="w-full max-w-md rounded-xl border border-[#d98a36]/35 bg-[#141a18] p-6 text-center shadow-2xl">
        <div
          className={`font-mono text-xs uppercase tracking-[0.2em] ${
            escaped ? 'text-[#7fd196]' : 'text-[#d9695b]'
          }`}
        >
          {escaped ? 'Rescate completado' : 'Fin de la travesía'}
        </div>
        <h2 className="mt-2 font-display text-3xl font-semibold text-[#f4ecdc]">
          {snap.endTitle ?? (escaped ? 'Has escapado' : 'Has caído')}
        </h2>
        <p className="mt-2 text-sm text-[#cfc4ae]">{snap.endSummary}</p>

        <div className="mt-5 grid grid-cols-2 gap-2.5 text-left font-mono text-xs tabular-nums">
          <div className="rounded-lg border border-[#e8dfce]/10 bg-[#0e1211] p-3">
            <div className="text-[#9e9482]">Días</div>
            <div className="mt-0.5 text-lg font-semibold text-[#f2e8d6]">{snap.day}</div>
          </div>
          <div className="rounded-lg border border-[#e8dfce]/10 bg-[#0e1211] p-3">
            <div className="text-[#9e9482]">Recursos</div>
            <div className="mt-0.5 text-lg font-semibold text-[#f2e8d6]">
              {snap.stats.resourcesGathered}
            </div>
          </div>
          <div className="rounded-lg border border-[#e8dfce]/10 bg-[#0e1211] p-3">
            <div className="text-[#9e9482]">Fauna vencida</div>
            <div className="mt-0.5 text-lg font-semibold text-[#f2e8d6]">
              {snap.stats.creaturesDefeated}
            </div>
          </div>
          <div className="rounded-lg border border-[#e8dfce]/10 bg-[#0e1211] p-3">
            <div className="text-[#9e9482]">Crafteos</div>
            <div className="mt-0.5 text-lg font-semibold text-[#f2e8d6]">
              {snap.stats.itemsCrafted}
            </div>
          </div>
        </div>

        <button
          type="button"
          autoFocus
          onClick={onRestart}
          className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#d98a36] px-5 py-3 text-sm font-semibold text-[#121614] transition hover:bg-[#e59a47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5cfa0] active:scale-[0.98]"
        >
          <RotateCcw className="h-4 w-4" />
          Volver a jugar
        </button>
      </div>
    </div>
  );
}

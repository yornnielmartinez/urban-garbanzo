import { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';

export function RotateGuard() {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 920;
      setIsPortraitMobile(portrait);
      if (!portrait) setDismissed(false);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!isPortraitMobile || dismissed) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0e1211]/95 px-6 text-center text-[#e8dfce]">
      <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border border-[#d98a36]/40 bg-[#141a18]">
        <Smartphone className="h-10 w-10 -rotate-90 text-[#d98a36] transition-transform duration-700" />
      </div>
      <h2 className="font-display text-2xl font-semibold text-[#f4ecdc]">
        Gira tu pantalla en horizontal
      </h2>
      <p className="mt-2 max-w-xs text-sm text-[#b8ae9a]">
        Isla Cuervo está diseñado en formato panorámico horizontal para ver mejor el terreno, la fauna y usar los controles táctiles cómodamente.
      </p>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="mt-6 min-h-[44px] rounded-lg border border-[#e8dfce]/25 bg-[#141a18] px-5 py-2.5 text-xs font-medium text-[#e8dfce] transition hover:border-[#d98a36]/60"
      >
        Continuar así de todos modos
      </button>
    </div>
  );
}

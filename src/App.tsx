import { useCallback, useEffect, useRef, useState } from 'react';
import { CraftDrawer, InventoryDrawer, PauseDrawer } from './components/playable/Drawers.tsx';
import { HudOverlay } from './components/playable/HudOverlay.tsx';
import { RotateGuard } from './components/playable/RotateGuard.tsx';
import { EndScreen, TitleScreen } from './components/playable/TitleAndEnd.tsx';
import { IslaCuervoGame } from './playable/engine.ts';
import type { EquippedTool, GameSnapshot } from './playable/types.ts';

type DrawerTab = 'none' | 'inventory' | 'craft';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<IslaCuervoGame | null>(null);
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [drawer, setDrawer] = useState<DrawerTab>('none');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new IslaCuervoGame(canvas, (nextSnap) => {
      setSnap(nextSnap);
    });
    gameRef.current = engine;
    return () => {
      engine.dispose();
      gameRef.current = null;
    };
  }, []);

  // Toggle Mochila (I) / Crafteo (C) from keyboard on PC
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!snap || (snap.status !== 'playing' && snap.status !== 'paused')) return;
      if (e.code === 'KeyI' || e.code === 'Tab') {
        e.preventDefault();
        setDrawer((cur) => {
          const next = cur === 'inventory' ? 'none' : 'inventory';
          if (next !== 'none' && snap.status === 'paused') gameRef.current?.setPaused(false);
          return next;
        });
      } else if (e.code === 'KeyC') {
        setDrawer((cur) => {
          const next = cur === 'craft' ? 'none' : 'craft';
          if (next !== 'none' && snap.status === 'paused') gameRef.current?.setPaused(false);
          return next;
        });
      } else if (e.code === 'Escape' && drawer !== 'none') {
        setDrawer('none');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snap, drawer]);

  useEffect(() => {
    gameRef.current?.setModalOpen(drawer !== 'none');
  }, [drawer]);

  const tryLockLandscape = useCallback(() => {
    try {
      const ori = screen.orientation as ScreenOrientation & {
        lock?: (type: string) => Promise<void>;
      };
      if (ori && typeof ori.lock === 'function') {
        void ori.lock('landscape').catch(() => {});
      }
    } catch {
      // ignore unsupported browsers
    }
  }, []);

  const handleStartNew = useCallback(() => {
    tryLockLandscape();
    setDrawer('none');
    gameRef.current?.startNewGame();
  }, [tryLockLandscape]);

  const handleContinue = useCallback(() => {
    tryLockLandscape();
    setDrawer('none');
    gameRef.current?.continueGame();
  }, [tryLockLandscape]);

  const handleMoveVector = useCallback((dx: number, dy: number) => {
    gameRef.current?.setMoveVector(dx, dy);
  }, []);

  const handleSprint = useCallback((active: boolean) => {
    gameRef.current?.setSprint(active);
  }, []);

  const handleDash = useCallback(() => {
    gameRef.current?.triggerDash();
  }, []);

  const handleAction = useCallback(() => {
    gameRef.current?.triggerAction();
  }, []);

  const handleEquip = useCallback((tool: EquippedTool) => {
    gameRef.current?.equipTool(tool);
  }, []);

  const handleQuickUse = useCallback(() => {
    gameRef.current?.quickUseFoodOrMed();
  }, []);

  const handleSleep = useCallback(() => {
    setDrawer('none');
    gameRef.current?.sleep();
  }, []);

  const handleUseItem = useCallback((id: string) => {
    gameRef.current?.useItem(id);
  }, []);

  const handleDropItem = useCallback((id: string) => {
    gameRef.current?.dropItem(id);
  }, []);

  const handleCraft = useCallback((recipeId: string) => {
    gameRef.current?.craftRecipe(recipeId);
  }, []);

  const handleToggleAudio = useCallback(() => {
    gameRef.current?.toggleAudio();
  }, []);

  const handlePause = useCallback(() => {
    gameRef.current?.playUiClick();
    setDrawer('none');
    gameRef.current?.setPaused(true);
  }, []);

  const handleResume = useCallback(() => {
    gameRef.current?.playUiClick();
    gameRef.current?.setPaused(false);
  }, []);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#0e1211] select-none">
      {/* Isolated real-time 2D survival canvas */}
      <div className="absolute inset-0">
        <canvas
          ref={canvasRef}
          className="block h-full w-full cursor-crosshair"
          style={{ touchAction: 'none' }}
        />
      </div>

      {/* Title Screen */}
      {snap?.status === 'title' && (
        <TitleScreen
          hasSave={snap.hasSave}
          savedDay={snap.savedDay}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
        />
      )}

      {/* Active HUD (PC hotbar + Mobile touch joystick/action) */}
      {snap && (snap.status === 'playing' || snap.status === 'paused') && (
        <HudOverlay
          snap={snap}
          onMoveVector={handleMoveVector}
          onSprint={handleSprint}
          onDash={handleDash}
          onAction={handleAction}
          onEquip={handleEquip}
          onQuickUse={handleQuickUse}
          onSleep={handleSleep}
          onOpenInventory={() => {
            gameRef.current?.playUiClick();
            setDrawer((d) => (d === 'inventory' ? 'none' : 'inventory'));
          }}
          onOpenCraft={() => {
            gameRef.current?.playUiClick();
            setDrawer((d) => (d === 'craft' ? 'none' : 'craft'));
          }}
          onToggleAudio={handleToggleAudio}
          onPause={handlePause}
        />
      )}

      {/* Drawers */}
      {snap && snap.status === 'playing' && drawer === 'inventory' && (
        <InventoryDrawer
          snap={snap}
          onClose={() => {
            gameRef.current?.playUiClick();
            setDrawer('none');
          }}
          onUse={handleUseItem}
          onDrop={handleDropItem}
        />
      )}

      {snap && snap.status === 'playing' && drawer === 'craft' && (
        <CraftDrawer
          snap={snap}
          onClose={() => {
            gameRef.current?.playUiClick();
            setDrawer('none');
          }}
          onCraft={handleCraft}
        />
      )}

      {snap?.status === 'paused' && (
        <PauseDrawer
          snap={snap}
          audioOn={snap.audioOn}
          onResume={handleResume}
          onToggleAudio={handleToggleAudio}
          onRestart={handleStartNew}
        />
      )}

      {/* Death / Victory Modal */}
      {snap && (snap.status === 'dead' || snap.status === 'escaped') && (
        <EndScreen snap={snap} onRestart={handleStartNew} />
      )}

      {/* Portrait mobile rotation prompt */}
      <RotateGuard />
    </div>
  );
}

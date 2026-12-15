import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FloatingPopup, SceneManager } from '../engine/SceneManager';
import { audioManager } from '../game/AudioManager';
import { GameStore } from '../game/GameStore';
import { CodexModal } from './CodexModal';
import { ConstellationTree } from './ConstellationTree';
import { ForgeModal } from './ForgeModal';
import { HudModalKind, HudOverlay } from './HudOverlay';
import { PrestigeModal } from './PrestigeModal';
import { RefineryModal } from './RefineryModal';
import { RelicsModal } from './RelicsModal';
import { SettingsModal } from './SettingsModal';
import { StarmapModal } from './StarmapModal';

export const App: React.FC = () => {
  const store = useMemo(() => new GameStore(), []);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SceneManager | null>(null);

  const [, setTick] = useState(0);
  const [activeModal, setActiveModal] = useState<HudModalKind | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);

  const canFullscreen =
    typeof document !== 'undefined' &&
    Boolean(
      document.fullscreenEnabled ||
        (document as unknown as { webkitFullscreenEnabled?: boolean }).webkitFullscreenEnabled ||
        document.documentElement.requestFullscreen ||
        (document.documentElement as unknown as { webkitRequestFullscreen?: () => Promise<void> })
          .webkitRequestFullscreen,
    );

  useEffect(() => {
    const syncFs = () => {
      const doc = document as unknown as { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  useEffect(() => {
    const unsub = store.subscribe(() => setTick((t) => t + 1));
    const onBeforeUnload = () => store.saveNow();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      unsub();
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [store]);

  useEffect(() => {
    if (!canvasHostRef.current) return;
    const manager = new SceneManager(canvasHostRef.current, store, (popup) => {
      setPopups((prev) => [...prev.slice(-18), popup]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== popup.id));
      }, 820);
    });
    sceneRef.current = manager;
    return () => {
      manager.dispose();
      sceneRef.current = null;
    };
  }, [store]);

  useEffect(() => {
    sceneRef.current?.setModalOpen(activeModal !== null);
  }, [activeModal]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleToggleAutoRotate = () => {
    setAutoRotate((prev) => {
      const next = !prev;
      sceneRef.current?.setAutoRotate(next);
      return next;
    });
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      audioManager.setMuted(next);
      return next;
    });
  };

  const handleToggleFullscreen = () => {
    const doc = document as unknown as {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void>;
    };
    const root = document.documentElement as unknown as {
      requestFullscreen?: () => Promise<void>;
      webkitRequestFullscreen?: () => Promise<void>;
    };
    const active = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
    if (active) {
      if (document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      } else if (doc.webkitExitFullscreen) {
        void doc.webkitExitFullscreen();
      }
    } else if (root.requestFullscreen) {
      void root.requestFullscreen().catch(() => {});
    } else if (root.webkitRequestFullscreen) {
      void root.webkitRequestFullscreen();
    }
  };

  return (
    <div className="app-root">
      {/* Full-bleed 3D Three.js Voxel Canvas */}
      <div className="canvas-host" ref={canvasHostRef} />

      {/* Floating Screen-Space Credit / Crit Numbers */}
      <div className="popup-layer">
        {popups.map((p) => (
          <div
            key={p.id}
            className={`floating-popup ${p.isCrit ? 'crit' : ''}`}
            style={{ left: p.x, top: p.y, color: p.color }}
          >
            {p.text}
          </div>
        ))}
      </div>

      {/* Main Glassmorphic HUD */}
      <HudOverlay
        store={store}
        autoRotate={autoRotate}
        muted={muted}
        isFullscreen={isFullscreen}
        canFullscreen={canFullscreen}
        onToggleAutoRotate={handleToggleAutoRotate}
        onResetCamera={() => sceneRef.current?.resetCamera()}
        onToggleMute={handleToggleMute}
        onToggleFullscreen={handleToggleFullscreen}
        onTriggerXRay={() => sceneRef.current?.triggerXRayPulse()}
        onTriggerSuperWeapon={(k) => sceneRef.current?.triggerSuperWeapon(k)}
        onTriggerCleanupSweep={() => sceneRef.current?.triggerCleanupSweep()}
        onTriggerBlackHole={() => sceneRef.current?.triggerBlackHoleCollapse()}
        onOpenModal={(m) => setActiveModal(m)}
      />

      {/* Toast Notifications */}
      <div className="toast-stack">
        {store.toasts.map((t) => (
          <div key={t.id} className="toast-card" style={{ borderLeftColor: t.accent }}>
            <div className="toast-title" style={{ color: t.accent }}>
              {t.title}
            </div>
            <div className="toast-detail">{t.detail}</div>
          </div>
        ))}
      </div>

      {/* Interactive Overlays */}
      {activeModal === 'skills' && (
        <ConstellationTree store={store} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'starmap' && (
        <StarmapModal store={store} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'relics' && (
        <RelicsModal store={store} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'refinery' && (
        <RefineryModal store={store} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'codex' && (
        <CodexModal store={store} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'forge' && (
        <ForgeModal store={store} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'prestige' && (
        <PrestigeModal store={store} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'settings' && (
        <SettingsModal store={store} onClose={() => setActiveModal(null)} />
      )}
    </div>
  );
};

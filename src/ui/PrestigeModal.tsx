import React from 'react';
import { Flame, Sparkles, X } from 'lucide-react';
import { formatNumber, GameStore } from '../game/GameStore';

interface Props {
  store: GameStore;
  onClose: () => void;
}

export const PrestigeModal: React.FC<Props> = ({ store, onClose }) => {
  const state = store.getState();
  const pending = store.getPendingAstralEssence();
  const canPrestige = store.canPrestige();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" style={{ width: 'min(560px, 94vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Flame size={19} color="#fde047" />
            <span>Supernova Collapse (Prestige)</span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: '#cbd5e1' }}>
            Collapse your excavated sector into a radiant Supernova. You will reset Credits, Core Shards,
            Starlight, celestial unlocks, and standard constellation nodes in exchange for permanent{' '}
            <strong style={{ color: '#fde047' }}>Astral Essence</strong>.
          </p>

          <div className="stat-summary-box">
            <div className="stat-line">
              <span>Supernovas Completed</span>
              <span>{state.supernovaCount}</span>
            </div>
            <div className="stat-line">
              <span>Current Astral Essence</span>
              <span style={{ color: '#fde047' }}>{formatNumber(state.astralEssence)}</span>
            </div>
            <div className="stat-line">
              <span>Essence Gained on Collapse</span>
              <span style={{ color: '#34d399', fontWeight: 700 }}>+{formatNumber(pending)}</span>
            </div>
            <div className="stat-line">
              <span>Retained Permanently</span>
              <span>Supernova Perks, Mastery Crowns, Bloxicon</span>
            </div>
          </div>

          {!canPrestige && (
            <div style={{ fontSize: 12, color: '#fb923c' }}>
              Crack the Core of <strong>Selene (Tier 4)</strong> to unlock Supernova Collapse.
            </div>
          )}

          <button
            className="buy-btn"
            disabled={!canPrestige}
            style={{
              background: 'linear-gradient(135deg, rgba(253, 224, 71, 0.28), rgba(251, 146, 60, 0.3))',
              borderColor: 'rgba(253, 224, 71, 0.65)',
              color: '#fef08a',
              display: 'inline-flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 8,
            }}
            onClick={() => {
              if (store.triggerSupernova()) {
                onClose();
              }
            }}
          >
            <Sparkles size={16} />
            Trigger Supernova (+{formatNumber(pending)} Astral Essence)
          </button>
        </div>
      </div>
    </div>
  );
};

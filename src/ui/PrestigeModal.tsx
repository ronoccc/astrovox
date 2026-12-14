import React from 'react';
import { Flame, Sparkles, X } from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { formatNumber, GameStore } from '../game/GameStore';

interface Props {
  store: GameStore;
  onClose: () => void;
}

export const PrestigeModal: React.FC<Props> = ({ store, onClose }) => {
  const state = store.getState();
  const pendingAstral = store.getPendingAstralEssence();
  const canSupernova = store.canPrestige();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-shell"
        style={{ width: 'min(620px, 95vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title">
            <Flame size={19} color="#fde047" />
            <span>Supernova Prestige (Cycles Completed: {state.supernovaCount})</span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: '#cbd5e1' }}>
            Collapse your current sector into a radiant Supernova to claim permanent{' '}
            <strong style={{ color: '#fde047' }}>Astral Essence</strong> (spent in the North Crown of
            the Constellation Skill Tree) and permanently boost all Damage &amp; Ore Value by{' '}
            <strong style={{ color: '#34d399' }}>+40% per Supernova</strong>.
          </p>

          <div className="stat-summary-box">
            <div className="stat-line">
              <span>Current Astral Essence</span>
              <span style={{ color: '#fde047', fontWeight: 700 }}>
                {formatNumber(state.astralEssence)}
              </span>
            </div>
            <div className="stat-line">
              <span>Essence Gained on Supernova</span>
              <span style={{ color: '#34d399', fontWeight: 700 }}>
                +{formatNumber(pendingAstral)}
              </span>
            </div>
            <div className="stat-line">
              <span>Resets</span>
              <span style={{ color: '#fca5a5' }}>
                Credits, Shards, Starlight, Standard Skills, Raw Ores, Alloys &amp; Fleet
              </span>
            </div>
            <div className="stat-line">
              <span>Kept Permanently</span>
              <span style={{ color: '#7dd3fc' }}>
                Supernova Perks, Relics, Milestones, Mastery, Codex &amp; QoL Auto-Toggles
              </span>
            </div>
          </div>

          {!canSupernova && (
            <div style={{ fontSize: 12.5, color: '#fb923c' }}>
              Crack the Core of <strong>Selene (Tier 5)</strong> to unlock Supernova Prestige.
            </div>
          )}

          <button
            className="buy-btn"
            disabled={!canSupernova}
            style={{
              background:
                'linear-gradient(135deg, rgba(253, 224, 71, 0.28), rgba(251, 146, 60, 0.3))',
              borderColor: 'rgba(253, 224, 71, 0.65)',
              color: '#fef08a',
              display: 'inline-flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 8,
            }}
            onClick={() => {
              if (store.triggerSupernova()) {
                audioManager.playCoreShatter();
                onClose();
              }
            }}
          >
            <Sparkles size={16} /> Trigger Supernova (+{formatNumber(pendingAstral)} Astral Essence)
          </button>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Award, CheckCircle2, X } from 'lucide-react';
import { GameStore } from '../game/GameStore';
import { MILESTONES } from '../game/Milestones';

interface Props {
  store: GameStore;
  onClose: () => void;
}

export const MilestonesModal: React.FC<Props> = ({ store, onClose }) => {
  const unlocked = store.getState().unlockedMilestoneIds;
  const totalVal = MILESTONES.filter((m) => unlocked.includes(m.id)).reduce(
    (s, m) => s + m.valueBonus,
    0,
  );
  const totalDmg = MILESTONES.filter((m) => unlocked.includes(m.id)).reduce(
    (s, m) => s + m.damageBonus,
    0,
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Award size={19} color="#fde047" />
            <span>
              Milestones ({unlocked.length} / {MILESTONES.length} Completed)
            </span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            className="stat-summary-box"
            style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }}
          >
            <div>
              <span style={{ color: '#94a3b8', fontSize: 11 }}>PERMANENT DAMAGE BONUS</span>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 18, fontWeight: 700, color: '#fb923c' }}>
                +{Math.round(totalDmg * 100)}%
              </div>
            </div>
            <div>
              <span style={{ color: '#94a3b8', fontSize: 11 }}>PERMANENT VALUE BONUS</span>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 18, fontWeight: 700, color: '#34d399' }}>
                +{Math.round(totalVal * 100)}%
              </div>
            </div>
          </div>

          <div className="codex-grid">
            {MILESTONES.map((m) => {
              const done = unlocked.includes(m.id);
              return (
                <div
                  key={m.id}
                  className="codex-card"
                  style={{
                    opacity: done ? 1 : 0.52,
                    borderColor: done ? 'rgba(253, 224, 71, 0.55)' : 'rgba(148,163,184,0.16)',
                    background: done ? 'rgba(253, 224, 71, 0.08)' : 'rgba(15, 23, 42, 0.7)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 20 }}>{m.icon}</span>
                    {done && <CheckCircle2 size={16} color="#fde047" />}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{m.name}</div>
                  <div style={{ fontSize: 12, color: '#cbd5e1' }}>{m.description}</div>
                  <div
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 11,
                      color: done ? '#fde047' : '#94a3b8',
                      marginTop: 'auto',
                      paddingTop: 4,
                    }}
                  >
                    {m.rewardText}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

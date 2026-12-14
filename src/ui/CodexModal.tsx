import React, { useState } from 'react';
import { Award, BookOpen, CheckCircle2, Lock, X } from 'lucide-react';
import { DISCOVERABLE_MATERIALS, MATERIALS } from '../engine/VoxelConstants';
import { formatNumber, GameStore } from '../game/GameStore';
import { MILESTONES } from '../game/Milestones';

interface Props {
  store: GameStore;
  onClose: () => void;
}

type CodexTab = 'materials' | 'milestones';

export const CodexModal: React.FC<Props> = ({ store, onClose }) => {
  const [tab, setTab] = useState<CodexTab>('materials');
  const state = store.getState();

  const discoveredCount = DISCOVERABLE_MATERIALS.filter(
    (id) => (state.discoveredMaterials[id] ?? 0) > 0,
  ).length;
  const unlockedMs = state.unlockedMilestoneIds;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <BookOpen size={19} color="#38bdf8" />
            <span>
              Galactic Codex ({discoveredCount}/{DISCOVERABLE_MATERIALS.length} Ores •{' '}
              {unlockedMs.length}/{MILESTONES.length} Milestones)
            </span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className={`branch-pill ${tab === 'materials' ? 'active-pill' : ''}`}
              onClick={() => setTab('materials')}
            >
              <BookOpen size={13} color="#38bdf8" /> Bloxicon ({discoveredCount}/
              {DISCOVERABLE_MATERIALS.length})
            </button>
            <button
              className={`branch-pill ${tab === 'milestones' ? 'active-pill' : ''}`}
              onClick={() => setTab('milestones')}
            >
              <Award size={13} color="#fde047" /> Milestones ({unlockedMs.length}/{MILESTONES.length})
            </button>
          </div>

          {tab === 'materials' && (
            <div className="bloxicon-grid">
              {DISCOVERABLE_MATERIALS.map((id) => {
                const mat = MATERIALS[id];
                const mined = state.discoveredMaterials[id] ?? 0;
                const found = mined > 0;
                const hex = `#${mat.color.toString(16).padStart(6, '0')}`;

                return (
                  <div
                    key={id}
                    className={`material-card ${!found ? 'locked' : ''}`}
                    style={!found ? { opacity: 0.62 } : undefined}
                  >
                    <div
                      className="material-swatch"
                      style={{
                        background: found ? hex : '#1e293b',
                        boxShadow: found && mat.emissive ? `0 0 14px ${hex}` : 'none',
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.5, color: found ? '#f8fafc' : '#94a3b8' }}>
                        {found ? mat.name : '??? Undiscovered'}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>
                        {found ? mat.description : 'Excavate deeper celestial strata to catalog.'}
                      </div>
                      {found && (
                        <div
                          style={{
                            display: 'flex',
                            gap: 10,
                            marginTop: 6,
                            fontFamily: 'var(--font-mono)',
                            fontSize: 11,
                            color: '#cbd5e1',
                          }}
                        >
                          <span>Base: {formatNumber(mat.value)} cr</span>
                          <span>HP: {formatNumber(mat.hardness)}</span>
                          <span style={{ color: '#38bdf8' }}>Mined: {formatNumber(mined)}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'milestones' && (
            <div className="starmap-grid">
              {MILESTONES.map((m) => {
                const done = unlockedMs.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className={`body-card ${done ? 'active' : 'locked'}`}
                    style={!done ? { opacity: 0.72 } : undefined}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 20 }}>{m.icon}</span>
                      {done ? (
                        <span style={{ color: '#34d399', display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700 }}>
                          <CheckCircle2 size={14} /> COMPLETED
                        </span>
                      ) : (
                        <Lock size={14} color="#64748b" />
                      )}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{m.name}</div>
                    <div style={{ fontSize: 12, color: '#cbd5e1' }}>{m.description}</div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: done ? '#34d399' : '#fde047', marginTop: 'auto' }}>
                      Reward: {m.rewardText}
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
};

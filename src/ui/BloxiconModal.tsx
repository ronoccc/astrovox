import React from 'react';
import { BookOpen, X } from 'lucide-react';
import { DISCOVERABLE_MATERIALS, MATERIALS } from '../engine/VoxelConstants';
import { formatNumber, GameStore } from '../game/GameStore';

interface Props {
  store: GameStore;
  onClose: () => void;
}

export const BloxiconModal: React.FC<Props> = ({ store, onClose }) => {
  const state = store.getState();
  const discoveredCount = DISCOVERABLE_MATERIALS.filter(
    (id) => (state.discoveredMaterials[id] ?? 0) > 0,
  ).length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <BookOpen size={19} color="#34d399" />
            <span>
              Bloxicon Codex ({discoveredCount} / {DISCOVERABLE_MATERIALS.length} Discovered)
            </span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="codex-grid">
            {DISCOVERABLE_MATERIALS.map((id) => {
              const def = MATERIALS[id];
              const count = state.discoveredMaterials[id] ?? 0;
              const known = count > 0;
              const hex = `#${def.color.toString(16).padStart(6, '0')}`;

              return (
                <div
                  key={id}
                  className="codex-card"
                  style={{ opacity: known ? 1 : 0.48 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      className="codex-swatch"
                      style={{
                        background: known ? hex : '#1e293b',
                        boxShadow: known && def.emissive ? `0 0 12px ${hex}` : undefined,
                      }}
                    />
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>
                        {known ? def.name : '??? Undiscovered'}
                      </div>
                      <div
                        style={{
                          fontSize: 10,
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                          color: '#94a3b8',
                        }}
                      >
                        {def.category}
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.4 }}>
                    {known ? def.description : 'Mine deeper celestial strata to catalog this material.'}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 11,
                      color: '#94a3b8',
                      marginTop: 'auto',
                      paddingTop: 4,
                    }}
                  >
                    <span>Base: {known ? `${def.value} cr` : '—'}</span>
                    <span>Mined: {formatNumber(count)}</span>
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

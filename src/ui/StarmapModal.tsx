import React, { useState } from 'react';
import { CheckCircle2, Crown, Globe, Lock, RefreshCw, X } from 'lucide-react';
import { CELESTIAL_BODIES } from '../game/CelestialBodies';
import { GALAXIES } from '../game/GalaxyProgression';
import { formatNumber, GameStore } from '../game/GameStore';

interface Props {
  store: GameStore;
  onClose: () => void;
}

export const StarmapModal: React.FC<Props> = ({ store, onClose }) => {
  const state = store.getState();
  const current = store.getCurrentBody();
  const [selectedGalaxy, setSelectedGalaxy] = useState<number>(current.galaxyIndex ?? 0);
  const maxDiameter = CELESTIAL_BODIES[CELESTIAL_BODIES.length - 1].diameter;
  const visibleBodies =
    selectedGalaxy === -1
      ? CELESTIAL_BODIES
      : CELESTIAL_BODIES.filter((b) => b.galaxyIndex === selectedGalaxy);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Globe size={19} color="#38bdf8" />
            <span>Celestial Starmap — True 1×1×1 Base Voxel Scale</span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p style={{ margin: '0 0 12px', fontSize: 13, color: '#94a3b8' }}>
            All 16 celestial archetypes across 4 Galaxies use the exact same{' '}
            <strong style={{ color: '#34d399' }}>1×1×1 base voxel unit</strong> (`9` to `195` voxels diameter).
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {GALAXIES.map((g) => (
              <button
                key={g.id}
                className={`branch-pill ${selectedGalaxy === g.index ? 'active-pill' : ''}`}
                onClick={() => setSelectedGalaxy(g.index)}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: g.accent,
                    boxShadow: `0 0 8px ${g.accent}`,
                  }}
                />
                {g.name}
              </button>
            ))}
            <button
              className={`branch-pill ${selectedGalaxy === -1 ? 'active-pill' : ''}`}
              onClick={() => setSelectedGalaxy(-1)}
            >
              All 16 Tiers
            </button>
          </div>

          <div className="starmap-grid">
            {visibleBodies.map((body) => {
              const unlocked = state.unlockedBodyIds.includes(body.id);
              const cracked = state.crackedBodyIds.includes(body.id);
              const mastered = state.masteredBodyIds.includes(body.id);
              const isCurrent = state.currentBodyId === body.id;
              const approxVoxels = Math.round((4 / 3) * Math.PI * Math.pow(body.radius, 3));
              const scalePct = Math.max(8, (body.diameter / maxDiameter) * 100);
              const accentHex = `#${body.atmosphereColor.toString(16).padStart(6, '0')}`;

              return (
                <div
                  key={body.id}
                  className={`body-card ${isCurrent ? 'active' : ''} ${!unlocked ? 'locked' : ''}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span className="tier-badge">TIER {body.tier}</span>
                      {body.isAnomaly && (
                        <span
                          className="tier-badge"
                          style={{
                            background: 'rgba(45, 212, 191, 0.16)',
                            borderColor: 'rgba(45, 212, 191, 0.45)',
                            color: '#5eead4',
                          }}
                        >
                          ANOMALY
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      {cracked && (
                        <span title="Core Shattered" style={{ color: '#ff3d8b', display: 'flex' }}>
                          <CheckCircle2 size={16} />
                        </span>
                      )}
                      {mastered && (
                        <span title="100% Strip-Mined Mastery" style={{ color: '#fde047', display: 'flex' }}>
                          <Crown size={16} />
                        </span>
                      )}
                      {!unlocked && <Lock size={15} color="#64748b" />}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: 17, fontWeight: 700 }}>{body.name}</div>
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>{body.classification}</div>
                  </div>

                  <p style={{ margin: 0, fontSize: 12, color: '#cbd5e1', lineHeight: 1.45 }}>
                    {body.subtitle}
                  </p>

                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11,
                        marginBottom: 4,
                      }}
                    >
                      <span>Diameter: {body.diameter} vox</span>
                      <span>~{formatNumber(approxVoxels)} vox</span>
                    </div>
                    <div className="scale-visual-bar">
                      <div
                        className="scale-visual-fill"
                        style={{ width: `${scalePct}%`, background: accentHex }}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 11,
                      color: '#94a3b8',
                    }}
                  >
                    <span>Value: {body.valueMultiplier}x</span>
                    <span>
                      Core: +{body.coreShardReward} Shards
                      {body.starlightReward > 0 ? ` / +${body.starlightReward} ★` : ''}
                    </span>
                  </div>

                  <div style={{ marginTop: 'auto', paddingTop: 4 }}>
                    {unlocked ? (
                      <button
                        className="buy-btn"
                        style={{ width: '100%', display: 'inline-flex', justifyContent: 'center', gap: 6 }}
                        onClick={() => {
                          store.selectBody(body.id, true, isCurrent);
                          onClose();
                        }}
                      >
                        {isCurrent ? (
                          <>
                            <RefreshCw size={14} /> Spawn New Procedural Variant
                          </>
                        ) : (
                          'Warp & Mine'
                        )}
                      </button>
                    ) : (
                      <button className="buy-btn secondary" style={{ width: '100%' }} disabled>
                        Crack Tier {body.tier - 1} Core to Unlock
                      </button>
                    )}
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

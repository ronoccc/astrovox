import React, { useState } from 'react';
import { CheckCircle2, Crown, Globe, Lock, Minus, Plus, RefreshCw, Rocket, X } from 'lucide-react';
import { CELESTIAL_BODIES } from '../game/CelestialBodies';
import { getUnlockedFeatures } from '../game/FeatureUnlocks';
import { GALAXIES, materialToRawOre, RAW_ORES } from '../game/GalaxyProgression';
import { formatNumber, GameStore } from '../game/GameStore';
import { MaterialId } from '../engine/VoxelConstants';

interface Props {
  store: GameStore;
  onClose: () => void;
}

export const StarmapModal: React.FC<Props> = ({ store, onClose }) => {
  const state = store.getState();
  const stats = store.getStats();
  const unlockedFeatures = getUnlockedFeatures(state);
  const assignedTotal = store.getAssignedFleetCount();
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
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              margin: '0 0 12px',
              fontSize: 13,
              color: '#94a3b8',
            }}
          >
            <span>
              16 celestial worlds across 4 Galaxies (each Galaxy boosts Credits &amp; Core Shard yields).
            </span>
            {unlockedFeatures.fleetInStarmap && (
              <span
                className="tier-badge"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'rgba(56, 189, 248, 0.16)',
                  borderColor: 'rgba(56, 189, 248, 0.45)',
                  color: '#7dd3fc',
                }}
              >
                <Rocket size={12} /> Idle Fleet: {assignedTotal} / {stats.maxFleetShips} Ships
                {assignedTotal > 0 && ` (+${formatNumber(store.getTotalFleetCreditsPerSec())}/s)`}
              </span>
            )}
          </div>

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

                  <div style={{ marginTop: 'auto', paddingTop: 4, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {unlocked && unlockedFeatures.fleetInStarmap && (() => {
                      const shipsHere = state.fleetAssignments[body.id] ?? 0;
                      const shipRate = store.getFleetShipRateForBody(body.id);
                      const oreKeys = Array.from(
                        new Set(
                          body.primaryMaterials
                            .filter((m) => m !== MaterialId.CoreMatter && m !== MaterialId.AncientRelic)
                            .map((m) => materialToRawOre(m))
                            .filter((k): k is NonNullable<typeof k> => k !== null),
                        ),
                      );
                      const oreLabels = oreKeys
                        .map((k) => RAW_ORES.find((o) => o.key === k)?.name.split(' ').pop() ?? k)
                        .slice(0, 3)
                        .join(', ');
                      return (
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            padding: '5px 8px',
                            borderRadius: 8,
                            background: 'rgba(15, 23, 42, 0.55)',
                            border: '1px solid rgba(148, 163, 184, 0.2)',
                            fontSize: 11,
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#94a3b8' }}>
                              <Rocket size={12} color="#38bdf8" /> Fleet: {shipsHere}
                              <span style={{ color: '#34d399' }}>
                                (+{formatNumber(shipsHere > 0 ? shipsHere * shipRate : shipRate)}/s
                                {shipsHere === 0 ? ' ea' : ''})
                              </span>
                            </span>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <button
                                className="icon-btn"
                                style={{ width: 24, height: 24 }}
                                disabled={shipsHere <= 0}
                                onClick={() => store.assignFleetShip(body.id, -1)}
                                title="Recall 1 Fleet Ship"
                              >
                                <Minus size={12} />
                              </button>
                              <button
                                className="icon-btn"
                                style={{ width: 24, height: 24 }}
                                disabled={assignedTotal >= stats.maxFleetShips}
                                onClick={() => store.assignFleetShip(body.id, 1)}
                                title="Assign 1 Fleet Ship to mine passively"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          </div>
                          {oreLabels && (
                            <div style={{ fontSize: 10, color: '#fb923c' }}>
                              Refinery Ores: {oreLabels}
                            </div>
                          )}
                        </div>
                      );
                    })()}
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

import React from 'react';
import { Minus, Plus, Rocket, X } from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { CELESTIAL_BODIES } from '../game/CelestialBodies';
import { formatNumber, GameStore } from '../game/GameStore';

interface Props {
  store: GameStore;
  onClose: () => void;
}

export const FleetModal: React.FC<Props> = ({ store, onClose }) => {
  const state = store.getState();
  const stats = store.getStats();
  const assigned = store.getAssignedFleetCount();
  const maxShips = stats.maxFleetShips;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Rocket size={19} color="#38bdf8" />
            <span>
              Multi-Planet Idle Fleet ({assigned} / {maxShips} Capital Ships Deployed)
            </span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ margin: 0, fontSize: 13, color: '#94a3b8' }}>
            Assign Capital Mining Ships to any unlocked celestial archetype to harvest{' '}
            <strong style={{ color: '#38bdf8' }}>Credits</strong> and{' '}
            <strong style={{ color: '#34d399' }}>Raw Ores</strong> simultaneously in the background.
            Expand Fleet Capacity via the <strong>Refinery</strong>, <strong>Research Lab</strong>,
            and <strong>Galactic Singularity</strong>!
          </p>

          <div className="starmap-grid">
            {CELESTIAL_BODIES.filter((b) => state.unlockedBodyIds.includes(b.id)).map((body) => {
              const count = state.fleetAssignments[body.id] ?? 0;
              const estCps =
                count * body.valueMultiplier * stats.valueMultiplier * stats.fleetOutputMultiplier * 2.5;

              return (
                <div
                  key={body.id}
                  className={`body-card ${count > 0 ? 'active' : ''}`}
                  style={{ gap: 8 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="tier-badge">TIER {body.tier}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#38bdf8' }}>
                      {count} Ships
                    </span>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>{body.name}</div>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>{body.classification}</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#34d399' }}>
                    +{formatNumber(Math.round(estCps))} cr/s &amp; Raw Ores
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 4 }}>
                    <button
                      className="buy-btn secondary"
                      style={{ flex: 1, display: 'inline-flex', justifyContent: 'center' }}
                      disabled={count <= 0}
                      onClick={() => {
                        if (store.assignFleetShip(body.id, -1)) audioManager.playUpgrade();
                      }}
                    >
                      <Minus size={14} />
                    </button>
                    <button
                      className="buy-btn"
                      style={{ flex: 2, display: 'inline-flex', justifyContent: 'center', gap: 6 }}
                      disabled={assigned >= maxShips}
                      onClick={() => {
                        if (store.assignFleetShip(body.id, 1)) audioManager.playUpgrade();
                      }}
                    >
                      <Plus size={14} /> Assign Ship
                    </button>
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

import React, { useState } from 'react';
import { Award, BarChart3, BookOpen, CheckCircle2, Lock, X } from 'lucide-react';
import { DISCOVERABLE_MATERIALS, MATERIALS } from '../engine/VoxelConstants';
import { CELESTIAL_BODIES } from '../game/CelestialBodies';
import { CreditSource, formatNumber, GameStore } from '../game/GameStore';
import { MILESTONES } from '../game/Milestones';
import { SKILL_MAP } from '../game/SkillTreeData';

interface Props {
  store: GameStore;
  onClose: () => void;
}

type CodexTab = 'materials' | 'milestones' | 'stats';

const CREDIT_SOURCE_META: { key: CreditSource; label: string; color: string }[] = [
  { key: 'manualBeam', label: 'Hold Beam', color: '#38bdf8' },
  { key: 'clickCrit', label: 'Click Crit', color: '#fde047' },
  { key: 'drones', label: 'Orbital Drones', color: '#2dd4bf' },
  { key: 'overdrive', label: 'Overdrive Weapons', color: '#c084fc' },
  { key: 'fleet', label: 'Idle Fleet', color: '#60a5fa' },
  { key: 'meteors', label: 'Golden Meteors', color: '#fb923c' },
  { key: 'salvage', label: 'Black Hole Salvage', color: '#f472b6' },
  { key: 'offline', label: 'Offline Harvest', color: '#34d399' },
];

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export const CodexModal: React.FC<Props> = ({ store, onClose }) => {
  const [tab, setTab] = useState<CodexTab>('materials');
  const state = store.getState();
  const rt = state.runTelemetry;

  const discoveredCount = DISCOVERABLE_MATERIALS.filter(
    (id) => (state.discoveredMaterials[id] ?? 0) > 0,
  ).length;
  const unlockedMs = state.unlockedMilestoneIds;

  const totalSourceCredits = Object.values(rt.creditsBySource).reduce((a, b) => a + b, 0);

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
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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
            <button
              className={`branch-pill ${tab === 'stats' ? 'active-pill' : ''}`}
              onClick={() => setTab('stats')}
            >
              <BarChart3 size={13} color="#34d399" /> Run Stats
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

          {tab === 'stats' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Lifetime Summary */}
              <div className="stat-summary-box">
                <div style={{ fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                  Run Overview
                </div>
                <div className="stat-line">
                  <span>Active Playtime</span>
                  <span style={{ color: '#38bdf8', fontWeight: 700 }}>{formatDuration(rt.activePlaytimeSec)}</span>
                </div>
                <div className="stat-line">
                  <span>Total Credits Earned</span>
                  <span>{formatNumber(state.totalCreditsEarned)}</span>
                </div>
                <div className="stat-line">
                  <span>Total Voxels Mined</span>
                  <span>{formatNumber(state.totalVoxelsMined)}</span>
                </div>
                <div className="stat-line">
                  <span>Weakpoints Hit / Best Chain</span>
                  <span style={{ color: '#fde047' }}>
                    {rt.weakpointsHit} / ×{rt.maxWeakpointChain}
                  </span>
                </div>
                <div className="stat-line">
                  <span>Golden Meteors Intercepted</span>
                  <span>{rt.meteorsIntercepted}</span>
                </div>
                <div className="stat-line">
                  <span>Overdrive Uses (Lance / Bomb / Frenzy)</span>
                  <span>
                    {rt.overdriveUses.solar_lance} / {rt.overdriveUses.antimatter_bomb} /{' '}
                    {rt.overdriveUses.swarm_frenzy}
                  </span>
                </div>
              </div>

              {/* Credits by Source Breakdown */}
              <div className="stat-summary-box" style={{ gap: 8 }}>
                <div style={{ fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                  Credits by Source
                </div>
                {CREDIT_SOURCE_META.map((src) => {
                  const val = rt.creditsBySource[src.key] ?? 0;
                  const pct = totalSourceCredits > 0 ? (val / totalSourceCredits) * 100 : 0;
                  return (
                    <div key={src.key} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <div className="stat-line" style={{ fontSize: 11.5 }}>
                        <span style={{ color: src.color }}>{src.label}</span>
                        <span>
                          {formatNumber(val)} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="bar-track" style={{ height: 5 }}>
                        <div
                          className="bar-fill"
                          style={{ width: `${Math.min(100, pct)}%`, background: src.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pacing Timeline */}
              <div className="stat-summary-box" style={{ gap: 6 }}>
                <div style={{ fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                  Pacing Timeline (Active Playtime)
                </div>
                <div className="stat-line">
                  <span>Skill Tree Unlocked</span>
                  <span>{rt.firstSkillUnlockSec !== null ? formatDuration(rt.firstSkillUnlockSec) : '—'}</span>
                </div>
                <div className="stat-line">
                  <span>First Upgrade Bought</span>
                  <span>{rt.firstUpgradeSec !== null ? formatDuration(rt.firstUpgradeSec) : '—'}</span>
                </div>
                <div className="stat-line">
                  <span>First Supernova</span>
                  <span style={{ color: '#fde047' }}>
                    {rt.firstSupernovaSec !== null ? formatDuration(rt.firstSupernovaSec) : '—'}
                  </span>
                </div>
                {CELESTIAL_BODIES.filter((b) => rt.tierCrackedAtSec[b.id] !== undefined).map((b) => (
                  <div key={b.id} className="stat-line" style={{ fontSize: 11.5 }}>
                    <span>
                      Tier {b.tier} — {b.name} Cracked
                    </span>
                    <span style={{ color: '#34d399' }}>{formatDuration(rt.tierCrackedAtSec[b.id])}</span>
                  </div>
                ))}
              </div>

              {/* Early Build Order */}
              {rt.firstSkillsBought.length > 0 && (
                <div className="stat-summary-box" style={{ gap: 6 }}>
                  <div style={{ fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                    First {rt.firstSkillsBought.length} Upgrades Purchased
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {rt.firstSkillsBought.map((entry, idx) => (
                      <span
                        key={`${entry.skillId}-${entry.level}-${idx}`}
                        className="tier-badge"
                        style={{
                          background: 'rgba(15, 23, 42, 0.7)',
                          borderColor: 'rgba(148, 163, 184, 0.25)',
                          color: '#cbd5e1',
                        }}
                      >
                        #{idx + 1} {SKILL_MAP[entry.skillId]?.name ?? entry.skillId} Lv{entry.level} (
                        {formatDuration(entry.atSec)})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Bomb,
  BookOpen,
  Compass,
  Eye,
  Flame,
  FlaskConical,
  Gem,
  Globe,
  Hammer,
  RefreshCw,
  Rocket,
  RotateCw,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { CELESTIAL_BODIES } from '../game/CelestialBodies';
import { getUnlockedFeatures } from '../game/FeatureUnlocks';
import { formatNumber, GameStore } from '../game/GameStore';
import { SKILL_NODES } from '../game/SkillTreeData';

export type HudModalKind =
  | 'skills'
  | 'starmap'
  | 'bloxicon'
  | 'prestige'
  | 'relics'
  | 'forge'
  | 'milestones'
  | 'refinery'
  | 'fleet'
  | 'research'
  | 'settings';

interface Props {
  store: GameStore;
  autoRotate: boolean;
  muted: boolean;
  onToggleAutoRotate: () => void;
  onResetCamera: () => void;
  onToggleMute: () => void;
  onTriggerXRay: () => void;
  onTriggerSuperWeapon: (kind: 'solar_lance' | 'antimatter_bomb' | 'swarm_frenzy') => void;
  onTriggerBlackHole: () => void;
  onOpenModal: (modal: HudModalKind) => void;
}

export const HudOverlay: React.FC<Props> = ({
  store,
  autoRotate,
  muted,
  onToggleAutoRotate,
  onResetCamera,
  onToggleMute,
  onTriggerXRay,
  onTriggerSuperWeapon,
  onTriggerBlackHole,
  onOpenModal,
}) => {
  const state = store.getState();
  const stats = store.getStats();
  const body = store.getCurrentBody();
  const tel = store.telemetry;
  const perf = store.perfTelemetry;

  const baseBody = CELESTIAL_BODIES[0];
  const scaleRatio = (body.diameter / baseBody.diameter).toFixed(1);
  const excavationPct =
    tel.totalInitialVoxels > 0
      ? ((1 - tel.remainingVoxels / tel.totalInitialVoxels) * 100).toFixed(1)
      : '0.0';
  const corePct =
    tel.totalInitialCoreVoxels > 0
      ? Math.max(0, (tel.remainingCoreVoxels / tel.totalInitialCoreVoxels) * 100)
      : 0;

  const unlocked = getUnlockedFeatures(state);
  const affordableCount = SKILL_NODES.filter((n) => store.canAffordSkill(n.id)).length;
  const showShards = state.coreShards > 0 || state.crackedBodyIds.length > 0 || unlocked.starmap;
  const showStarlight = state.starlight > 0 || state.unlockedBodyIds.includes('halley-x');
  const showAstral = unlocked.prestige;
  const charge = tel.overdriveCharge;

  // Subtle currency pop overshoot on big payouts (Weakpoints, Volatiles, Core Cracks)
  const prevCredRef = useRef(state.credits);
  const prevShardRef = useRef(state.coreShards);
  const [credPopKey, setCredPopKey] = useState(0);
  const [shardPopKey, setShardPopKey] = useState(0);

  useEffect(() => {
    const prev = prevCredRef.current;
    if (state.credits > prev && (state.credits - prev) / Math.max(1, prev) >= 0.04) {
      setCredPopKey((k) => k + 1);
    }
    prevCredRef.current = state.credits;
  }, [state.credits]);

  useEffect(() => {
    if (state.coreShards > prevShardRef.current) {
      setShardPopKey((k) => k + 1);
    }
    prevShardRef.current = state.coreShards;
  }, [state.coreShards]);

  return (
    <div className="hud-layer">
      {/* Top Row */}
      <div className="hud-top">
        {/* Left Column: Brand + Optional Perf Telemetry */}
        <div className="hud-left-col">
          <div className="glass-panel hud-brand-card">
            <div className="brand-row">
              <span className="brand-title">ASTROVOX</span>
              <span className="tier-badge">
                {body.id.startsWith('endless-')
                  ? `ENDLESS Ω-${body.tier - 16}`
                  : body.id.startsWith('custom-')
                    ? 'CUSTOM FORGE'
                    : `TIER ${body.tier} / ${CELESTIAL_BODIES.length}`}
              </span>
            </div>
            <div className="body-name">{body.name}</div>
            <div className="body-class">{body.classification}</div>
            {body.traits && body.traits.length > 0 && (
              <div className="hud-body-traits">
                {body.traits.map((t) => (
                  <span
                    key={t}
                    style={{
                      fontSize: 10,
                      fontFamily: 'var(--font-mono)',
                      padding: '1px 6px',
                      borderRadius: 6,
                      background: 'rgba(192, 132, 252, 0.16)',
                      border: '1px solid rgba(192, 132, 252, 0.35)',
                      color: '#e9d5ff',
                    }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}

            <div className="scale-meter">
              <div className="scale-row">
                <span>Base Voxel Unit</span>
                <span className="scale-unit-pill">1×1×1 = 1m³ (Fixed)</span>
              </div>
              <div className="scale-row">
                <span>Body Diameter</span>
                <span>
                  {body.diameter} vox ({scaleRatio}× Tier 1)
                </span>
              </div>
              <div className="scale-row">
                <span>Remaining Voxels</span>
                <span>
                  {formatNumber(tel.remainingVoxels)} / {formatNumber(tel.totalInitialVoxels)}
                </span>
              </div>
            </div>
          </div>

          {state.settings.showPerfHud && (
            <div className="glass-panel perf-card">
              <div className="scale-row">
                <span>Frame rate</span>
                <span style={{ color: '#34d399' }}>{perf.fps} fps</span>
              </div>
              <div className="scale-row">
                <span>Frame time</span>
                <span>{perf.frameTimeMs} ms</span>
              </div>
              <div className="scale-row">
                <span>Draw calls</span>
                <span>{perf.drawCalls}</span>
              </div>
              <div className="scale-row">
                <span>Triangles</span>
                <span>{formatNumber(perf.triangles)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Center Core & Excavation Progress */}
        <div className="glass-panel hud-center-top">
          <div className="bar-block">
            <div className="bar-header">
              <span style={{ color: '#ff3d8b', fontWeight: 700 }}>
                {tel.coreShattered ? 'CORE SHATTERED ✓' : 'PLANETARY CORE'}
              </span>
              <span>{tel.coreShattered ? '0%' : `${corePct.toFixed(0)}%`}</span>
            </div>
            <div className="bar-track">
              <div
                className="bar-fill core"
                style={{ width: `${tel.coreShattered ? 0 : corePct}%` }}
              />
            </div>
          </div>

          <div className="bar-block">
            <div className="bar-header">
              <span style={{ color: '#7dd3fc' }}>EXCAVATION</span>
              <span>{excavationPct}%</span>
            </div>
            <div className="bar-track">
              <div className="bar-fill excavation" style={{ width: `${excavationPct}%` }} />
            </div>
          </div>

          {store.activeEvent && (
            <div
              className="bar-header"
              style={{
                color: '#fde047',
                fontWeight: 700,
                background: 'rgba(253, 224, 71, 0.14)',
                border: '1px solid rgba(253, 224, 71, 0.4)',
                borderRadius: 8,
                padding: '4px 8px',
              }}
            >
              <span>✦ {store.activeEvent.label}</span>
              <span>{Math.ceil(store.activeEvent.remaining)}s</span>
            </div>
          )}

          {tel.swarmFrenzyRemaining > 0 && (
            <div className="bar-header" style={{ color: '#fde047', fontWeight: 700 }}>
              <span>⚡ SWARM FRENZY ACTIVE</span>
              <span>{tel.swarmFrenzyRemaining.toFixed(1)}s</span>
            </div>
          )}

          {stats.maxComboBonus > 0 && tel.comboHeat > 0.02 && (
            <div className="bar-header" style={{ color: '#fb923c' }}>
              <span>THERMAL COMBO</span>
              <span>+{Math.round(tel.comboHeat * stats.maxComboBonus * 100)}% Value</span>
            </div>
          )}

          {tel.coreShattered && tel.remainingVoxels > 0 && (
            <button
              className="buy-btn"
              style={{
                padding: '7px 10px',
                fontSize: 12,
                marginTop: 2,
                background:
                  'linear-gradient(135deg, rgba(192, 132, 252, 0.3), rgba(255, 61, 139, 0.28))',
                borderColor: 'rgba(192, 132, 252, 0.7)',
                color: '#f5d0fe',
              }}
              onClick={onTriggerBlackHole}
            >
              ◉ Collapse into Black Hole
            </button>
          )}
        </div>

        {/* Right Currency Strip */}
        <div className="glass-panel currency-strip">
          <div className="currency-chip">
            <span className="currency-dot" style={{ background: '#38bdf8', boxShadow: '0 0 8px #38bdf8' }} />
            <div>
              <span className="currency-label">Credits</span>
              <span key={credPopKey} className={`currency-value ${credPopKey > 0 ? 'pop' : ''}`}>
                {formatNumber(state.credits)}
              </span>
            </div>
          </div>

          {showShards && (
            <div className="currency-chip">
              <span className="currency-dot" style={{ background: '#ff3d8b', boxShadow: '0 0 8px #ff3d8b' }} />
              <div>
                <span className="currency-label">Core Shards</span>
                <span key={shardPopKey} className={`currency-value ${shardPopKey > 0 ? 'pop' : ''}`}>
                  {formatNumber(state.coreShards)}
                </span>
              </div>
            </div>
          )}

          {showStarlight && (
            <div className="currency-chip">
              <span className="currency-dot" style={{ background: '#c084fc', boxShadow: '0 0 8px #c084fc' }} />
              <div>
                <span className="currency-label">Starlight</span>
                <span className="currency-value">{formatNumber(state.starlight)}</span>
              </div>
            </div>
          )}

          {showAstral && (
            <div className="currency-chip">
              <span className="currency-dot" style={{ background: '#fde047', boxShadow: '0 0 8px #fde047' }} />
              <div>
                <span className="currency-label">Astral</span>
                <span className="currency-value">{formatNumber(state.astralEssence)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Area: Overdrive Bar + Main Dock */}
      <div className="hud-bottom-stack">
        {/* Overdrive Super-Weapon Strip (revealed once Overdrive unlocks) */}
        {unlocked.overdrive && (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div className="glass-panel overdrive-bar">
              <div className="overdrive-meter">
                <Zap size={14} color="#fde047" />
                <div style={{ flex: 1 }}>
                  <div className="bar-header" style={{ fontSize: 10 }}>
                    <span style={{ color: '#fde047' }}>OVERDRIVE</span>
                    <span>{Math.floor(charge)}%</span>
                  </div>
                  <div className="bar-track" style={{ height: 5 }}>
                    <div
                      className="bar-fill"
                      style={{
                        width: `${charge}%`,
                        background: 'linear-gradient(90deg, #fb923c, #fde047)',
                      }}
                    />
                  </div>
                </div>
              </div>

              <button
                className={`overdrive-btn ${charge >= 50 ? 'ready' : ''}`}
                disabled={charge < 50}
                onClick={() => onTriggerSuperWeapon('solar_lance')}
                title="Pierce straight through the planet (50% Overdrive • Key 1)"
              >
                <Zap size={13} /> Solar Lance <span className="overdrive-key-hint">[1]</span>
              </button>
              <button
                className={`overdrive-btn ${charge >= 75 ? 'ready' : ''}`}
                disabled={charge < 75}
                onClick={() => onTriggerSuperWeapon('antimatter_bomb')}
                title="Detonate massive antimatter crater (75% Overdrive • Key 2)"
              >
                <Bomb size={13} /> Antimatter <span className="overdrive-key-hint">[2]</span>
              </button>
              <button
                className={`overdrive-btn ${charge >= 100 ? 'ready' : ''}`}
                disabled={charge < 100}
                onClick={() => onTriggerSuperWeapon('swarm_frenzy')}
                title="3x Drone Fire Rate & 2x Drone Damage for 10s (100% Overdrive • Key 3)"
              >
                <Flame size={13} /> Frenzy <span className="overdrive-key-hint">[3]</span>
              </button>
            </div>
          </div>
        )}

        {/* Bottom Dock Row */}
        <div className="hud-bottom">
          <div className="glass-panel controls-hint">
            <div>
              <strong>Hold LMB</strong> Beam &nbsp;•&nbsp; <strong>Click</strong> Crit
              {unlocked.overdrive && (
                <>
                  {' '}
                  &nbsp;•&nbsp; <strong>1-3</strong> Overdrive
                </>
              )}
            </div>
            <div>
              <strong>RMB / WASD</strong> Orbit &nbsp;•&nbsp; <strong>Scroll / Q-E</strong> Zoom
            </div>
          </div>

          {unlocked.skillTree && (
            <div className="glass-panel action-dock">
              <button className="dock-btn primary" onClick={() => onOpenModal('skills')}>
                <Sparkles size={16} color="#38bdf8" />
                <span>Skill Tree</span>
                {affordableCount > 0 && <span className="dock-badge">{affordableCount}</span>}
              </button>

              {unlocked.starmap && (
                <button className="dock-btn" onClick={() => onOpenModal('starmap')}>
                  <Globe size={16} color="#34d399" />
                  <span>Starmap</span>
                </button>
              )}

              {unlocked.refinery && (
                <button className="dock-btn" onClick={() => onOpenModal('refinery')}>
                  <Flame size={16} color="#fb923c" />
                  <span>Refinery</span>
                </button>
              )}

              {unlocked.fleet && (
                <button className="dock-btn" onClick={() => onOpenModal('fleet')}>
                  <Rocket size={16} color="#38bdf8" />
                  <span>Fleet</span>
                </button>
              )}

              {unlocked.research && (
                <button className="dock-btn" onClick={() => onOpenModal('research')}>
                  <FlaskConical size={16} color="#2dd4bf" />
                  <span>Lab</span>
                </button>
              )}

              {unlocked.relics && (
                <button className="dock-btn" onClick={() => onOpenModal('relics')}>
                  <Gem size={16} color="#c084fc" />
                  <span>Relics</span>
                  {state.ownedRelicIds.length > state.equippedRelicIds.length &&
                    state.equippedRelicIds.length < store.getMaxRelicSlots() && (
                      <span className="dock-badge" style={{ background: '#c084fc', color: '#1e0836' }}>
                        !
                      </span>
                    )}
                </button>
              )}

              {unlocked.forge && (
                <button className="dock-btn" onClick={() => onOpenModal('forge')}>
                  <Hammer size={16} color="#fb923c" />
                  <span>Forge</span>
                </button>
              )}

              {unlocked.bloxicon && (
                <button className="dock-btn" onClick={() => onOpenModal('bloxicon')}>
                  <BookOpen size={16} color="#cbd5e1" />
                  <span>Bloxicon</span>
                </button>
              )}

              {unlocked.milestones && (
                <button className="dock-btn" onClick={() => onOpenModal('milestones')}>
                  <Award size={16} color="#fde047" />
                  <span>Milestones</span>
                </button>
              )}

              {stats.xrayUnlocked && (
                <button
                  className="dock-btn"
                  disabled={tel.xrayCooldown > 0 && tel.xrayRemaining <= 0}
                  onClick={onTriggerXRay}
                  title="Highlight hidden ore veins & core through rock (X)"
                >
                  <Eye size={16} color="#c084fc" />
                  <span>
                    {tel.xrayRemaining > 0
                      ? `X-Ray ${Math.ceil(tel.xrayRemaining)}s`
                      : tel.xrayCooldown > 0
                        ? `CD ${Math.ceil(tel.xrayCooldown)}s`
                        : 'X-Ray'}
                  </span>
                </button>
              )}

              {showAstral && (
                <button className="dock-btn supernova" onClick={() => onOpenModal('prestige')}>
                  <Flame size={16} color="#fde047" />
                  <span>Prestige</span>
                </button>
              )}
            </div>
          )}

          <div className="glass-panel utility-cluster">
            <button
              className="icon-btn"
              onClick={() =>
                body.id.startsWith('endless-')
                  ? store.launchEndlessSector(state.endlessSectorLevel)
                  : body.id.startsWith('custom-')
                    ? store.launchCustomBody(body)
                    : store.selectBody(body.id, true, true)
              }
              title="Roll New Procedural Planet Variant in Current Tier"
            >
              <RefreshCw size={16} />
            </button>
            <button
              className={`icon-btn ${autoRotate ? 'active' : ''}`}
              onClick={onToggleAutoRotate}
              title="Toggle Auto-Orbit"
            >
              <RotateCw size={16} />
            </button>
            <button className="icon-btn" onClick={onResetCamera} title="Reset Camera (R)">
              <Compass size={16} />
            </button>
            <button
              className="icon-btn"
              onClick={onToggleMute}
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <button
              className="icon-btn"
              onClick={() => onOpenModal('settings')}
              title="Settings & Save Manager"
            >
              <Settings size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

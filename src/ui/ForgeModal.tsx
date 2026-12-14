import React, { useState } from 'react';
import { Compass, Dices, Hammer, Infinity as InfinityIcon, X } from 'lucide-react';
import {
  createCustomBody,
  CustomAnomalyKind,
  CustomPaletteTheme,
} from '../game/CustomBodyForge';
import { formatNumber, GameStore } from '../game/GameStore';

interface Props {
  store: GameStore;
  onClose: () => void;
}

const ANOMALIES: { id: CustomAnomalyKind; label: string }[] = [
  { id: 'none', label: 'Pure Sphere' },
  { id: 'ring', label: 'Voxel Ring' },
  { id: 'dualRings', label: 'Dual Dyson Rings' },
  { id: 'cometTail', label: 'Crystal Comet Tail' },
  { id: 'polarJets', label: 'Polar Plasma Jets' },
];

const THEMES: { id: CustomPaletteTheme; label: string; color: string }[] = [
  { id: 'obsidian', label: 'Obsidian & Neon', color: '#c96bff' },
  { id: 'crystal', label: 'Cryo-Crystal', color: '#2dd4bf' },
  { id: 'terrestrial', label: 'Terrestrial', color: '#38bdf8' },
  { id: 'solar', label: 'Crimson Solar', color: '#fb923c' },
  { id: 'dyson', label: 'Dyson Singularity', color: '#fde047' },
];

export const ForgeModal: React.FC<Props> = ({ store, onClose }) => {
  const state = store.getState();
  const [name, setName] = useState('Aether Forge-01');
  const [diameter, setDiameter] = useState(29);
  const [anomaly, setAnomaly] = useState<CustomAnomalyKind>('ring');
  const [theme, setTheme] = useState<CustomPaletteTheme>('obsidian');
  const [seed, setSeed] = useState(42719);

  const approxVoxels = Math.round((4 / 3) * Math.PI * Math.pow(diameter / 2, 3));

  const handleForge = () => {
    const custom = createCustomBody({ name, diameter, anomaly, theme, seed });
    store.launchCustomBody(custom);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" style={{ width: 'min(760px, 95vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Hammer size={19} color="#fb923c" />
            <span>Celestial Forge &amp; Endless Deep-Space</span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Endless Deep-Space Sector Banner */}
          <div
            className="stat-summary-box"
            style={{
              borderColor: 'rgba(45, 212, 191, 0.45)',
              background: 'linear-gradient(135deg, rgba(45,212,191,0.12), rgba(192,132,252,0.12))',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
                <InfinityIcon size={18} color="#2dd4bf" />
                <span>Endless Deep-Space Sector Ω-{state.endlessSectorLevel}</span>
              </div>
              <span className="tier-badge">ENDLESS TIER {16 + state.endlessSectorLevel}</span>
            </div>
            <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
              Procedurally scaling celestial anomalies beyond Tier 16 (Chronos-Ω) with guaranteed Relic
              Module drops and scaling Core Shards &amp; Starlight.
            </div>
            <button
              className="buy-btn"
              style={{ display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: 8 }}
              onClick={() => {
                store.launchEndlessSector(state.endlessSectorLevel);
                onClose();
              }}
            >
              <Compass size={15} />
              Warp to Endless Sector Ω-{state.endlessSectorLevel}
            </button>
          </div>

          {/* Custom Celestial Forge (Sandbox-Only) */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#f8fafc' }}>
              Custom Sandbox Body Generator
            </div>
            <span
              className="tier-badge"
              style={{
                background: 'rgba(148, 163, 184, 0.16)',
                borderColor: 'rgba(148, 163, 184, 0.4)',
                color: '#cbd5e1',
              }}
            >
              SANDBOX — NO REWARDS
            </span>
          </div>

          <div className="forge-two-col">
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: '#94a3b8' }}>
              Body Name
              <input
                className="forge-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={28}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: '#94a3b8' }}>
              World Seed
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="forge-input"
                  type="number"
                  value={seed}
                  onChange={(e) => setSeed(Number(e.target.value) || 1)}
                  style={{ flex: 1 }}
                />
                <button
                  className="icon-btn"
                  title="Random Seed"
                  onClick={() => setSeed(Math.floor(10000 + Math.random() * 899999))}
                >
                  <Dices size={16} />
                </button>
              </div>
            </label>
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: '#94a3b8' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)' }}>
              <span>Diameter: {diameter} voxels</span>
              <span style={{ color: '#38bdf8' }}>~{formatNumber(approxVoxels)} solid 1×1×1 voxels</span>
            </div>
            <input
              type="range"
              min={9}
              max={195}
              step={2}
              value={diameter}
              onChange={(e) => setDiameter(Number(e.target.value))}
            />
          </label>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>Structural Anomaly</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {ANOMALIES.map((a) => (
                <button
                  key={a.id}
                  className={`branch-pill ${anomaly === a.id ? 'active-pill' : ''}`}
                  onClick={() => setAnomaly(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>Material &amp; Glow Theme</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  className={`branch-pill ${theme === t.id ? 'active-pill' : ''}`}
                  onClick={() => setTheme(t.id)}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: t.color,
                      boxShadow: `0 0 8px ${t.color}`,
                    }}
                  />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <button className="buy-btn" onClick={handleForge}>
            Forge &amp; Warp to {name || 'Custom World'} ({diameter}³ Scale)
          </button>
        </div>
      </div>
    </div>
  );
};

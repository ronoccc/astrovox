import React from 'react';
import { Flame, X } from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { RAW_ORES, RawOreKey } from '../game/GalaxyProgression';
import { formatNumber, GameStore } from '../game/GameStore';
import { ALLOY_RECIPES, getAlloyCosts } from '../game/ProgressionSystems';

interface Props {
  store: GameStore;
  onClose: () => void;
}

export const RefineryModal: React.FC<Props> = ({ store, onClose }) => {
  const state = store.getState();
  const autoSmeltUnlocked = state.completedResearch.includes('res_auto_smelt');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Flame size={19} color="#fb923c" />
            <span>Orbital Refinery &amp; Alloy Smelting</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {autoSmeltUnlocked && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={state.settings.autoSmelt}
                  onChange={(e) => store.updateSettings({ autoSmelt: e.target.checked })}
                />
                Auto-Smelt
              </label>
            )}
            <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Raw Ore Stockpile */}
          <div className="stat-summary-box">
            <div style={{ fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 4 }}>
              Raw Ore Stockpile (Mined Directly &amp; by Background Fleets)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {RAW_ORES.map((ore) => (
                <div key={ore.key} className="currency-chip" style={{ padding: '5px 10px' }}>
                  <span
                    className="currency-dot"
                    style={{ background: ore.color, boxShadow: `0 0 8px ${ore.color}` }}
                  />
                  <div>
                    <span className="currency-label">{ore.name}</span>
                    <span className="currency-value" style={{ fontSize: 13 }}>
                      {formatNumber(Math.floor(state.rawOres[ore.key] ?? 0))}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Alloy Recipes */}
          <div className="starmap-grid">
            {ALLOY_RECIPES.map((recipe) => {
              const lv = state.alloys[recipe.id] ?? 0;
              const maxed = lv >= recipe.maxLevel;
              const costs = getAlloyCosts(recipe, lv);
              const canSmelt = store.canSmeltAlloy(recipe.id);

              return (
                <div key={recipe.id} className="body-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 20 }}>{recipe.icon}</span>
                    <span className="tier-badge">
                      LV {lv} / {recipe.maxLevel}
                    </span>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: recipe.color }}>{recipe.name}</div>
                  <div style={{ fontSize: 12, color: '#cbd5e1' }}>{recipe.description}</div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#34d399' }}>
                    {recipe.effectPerLevel}
                  </div>

                  {!maxed && (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 8,
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11,
                        marginTop: 4,
                      }}
                    >
                      {Object.entries(costs).map(([k, amt]) => {
                        const meta = RAW_ORES.find((o) => o.key === (k as RawOreKey));
                        const have = Math.floor(state.rawOres[k as RawOreKey] ?? 0);
                        const ok = have >= (amt ?? 0);
                        return (
                          <span key={k} style={{ color: ok ? '#34d399' : '#f87171' }}>
                            {meta?.name ?? k}: {formatNumber(have)}/{formatNumber(amt ?? 0)}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <button
                    className="buy-btn"
                    style={{ marginTop: 'auto' }}
                    disabled={maxed || !canSmelt}
                    onClick={() => {
                      if (store.smeltAlloy(recipe.id)) audioManager.playUpgrade();
                    }}
                  >
                    {maxed ? 'Maxed' : 'Smelt Alloy (+1)'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

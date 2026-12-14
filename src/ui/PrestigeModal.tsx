import React, { useState } from 'react';
import { Flame, Orbit, Sparkles, Star, X } from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { formatNumber, GameStore } from '../game/GameStore';
import { COSMIC_PERKS, getCosmicPerkCost } from '../game/ProgressionSystems';

interface Props {
  store: GameStore;
  onClose: () => void;
}

type PrestigeTab = 'supernova' | 'singularity' | 'ascension';

export const PrestigeModal: React.FC<Props> = ({ store, onClose }) => {
  const [tab, setTab] = useState<PrestigeTab>('supernova');
  const state = store.getState();

  const pendingAstral = store.getPendingAstralEssence();
  const canSupernova = store.canPrestige();

  const pendingSing = store.getPendingSingularityCores();
  const canSing = store.canSingularity();

  const pendingAsc = store.getPendingAscensionShards();
  const canAsc = store.canAscend();

  const layerPerks = COSMIC_PERKS.filter((p) => p.layer === tab);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" style={{ width: 'min(760px, 95vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Flame size={19} color="#fde047" />
            <span>3-Layer Cosmic Prestige Ladder</span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Layer Tabs */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className={`branch-pill ${tab === 'supernova' ? 'active-pill' : ''}`}
              onClick={() => setTab('supernova')}
            >
              <Flame size={13} color="#fde047" /> Layer 1: Supernova ({state.supernovaCount})
            </button>
            <button
              className={`branch-pill ${tab === 'singularity' ? 'active-pill' : ''}`}
              onClick={() => setTab('singularity')}
            >
              <Orbit size={13} color="#c084fc" /> Layer 2: Galactic Singularity ({state.singularityCount})
            </button>
            <button
              className={`branch-pill ${tab === 'ascension' ? 'active-pill' : ''}`}
              onClick={() => setTab('ascension')}
            >
              <Star size={13} color="#38f9b5" /> Layer 3: Cosmic Ascension ({state.ascensionCount})
            </button>
          </div>

          {tab === 'supernova' && (
            <>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#cbd5e1' }}>
                Collapse your excavated sector into a radiant Supernova. Resets Credits, Shards, Starlight,
                and standard Constellation nodes in exchange for permanent{' '}
                <strong style={{ color: '#fde047' }}>Astral Essence</strong> (spent in the North Crown of the
                Constellation Skill Tree).
              </p>
              <div className="stat-summary-box">
                <div className="stat-line">
                  <span>Current Astral Essence</span>
                  <span style={{ color: '#fde047' }}>{formatNumber(state.astralEssence)}</span>
                </div>
                <div className="stat-line">
                  <span>Essence Gained on Supernova</span>
                  <span style={{ color: '#34d399', fontWeight: 700 }}>+{formatNumber(pendingAstral)}</span>
                </div>
                <div className="stat-line">
                  <span>Retained Permanently</span>
                  <span>Supernova Perks, Relics, Milestones, Mastery, Research</span>
                </div>
              </div>
              {!canSupernova && (
                <div style={{ fontSize: 12, color: '#fb923c' }}>
                  Crack the Core of <strong>Terravox (Tier 5)</strong> to unlock Layer 1 Supernova.
                </div>
              )}
              <button
                className="buy-btn"
                disabled={!canSupernova}
                style={{
                  background: 'linear-gradient(135deg, rgba(253, 224, 71, 0.28), rgba(251, 146, 60, 0.3))',
                  borderColor: 'rgba(253, 224, 71, 0.65)',
                  color: '#fef08a',
                  display: 'inline-flex',
                  justifyContent: 'center',
                  gap: 8,
                }}
                onClick={() => {
                  if (store.triggerSupernova()) {
                    audioManager.playCoreShatter();
                    onClose();
                  }
                }}
              >
                <Sparkles size={16} /> Trigger Supernova (+{formatNumber(pendingAstral)} Astral Essence)
              </button>
            </>
          )}

          {tab === 'singularity' && (
            <>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#cbd5e1' }}>
                Collapse your entire Supernova layer into a{' '}
                <strong style={{ color: '#c084fc' }}>Galactic Singularity</strong> for{' '}
                <strong style={{ color: '#c084fc' }}>Singularity Cores</strong>. Unlocks massive global
                multipliers, Armada Hyper-Docks, and Galaxy IV Void Expanse.
              </p>
              <div className="stat-summary-box">
                <div className="stat-line">
                  <span>Singularity Cores</span>
                  <span style={{ color: '#c084fc', fontWeight: 700 }}>
                    {formatNumber(state.singularityCores)}
                  </span>
                </div>
                <div className="stat-line">
                  <span>Cores Gained on Singularity</span>
                  <span style={{ color: '#34d399', fontWeight: 700 }}>+{formatNumber(pendingSing)}</span>
                </div>
              </div>
              {!canSing && (
                <div style={{ fontSize: 12, color: '#fb923c' }}>
                  Complete <strong>3 Supernovas</strong> or crack <strong>Aethelgard (Tier 9)</strong> to unlock
                  Galactic Singularity.
                </div>
              )}
              <button
                className="buy-btn"
                disabled={!canSing}
                style={{
                  background: 'linear-gradient(135deg, rgba(192, 132, 252, 0.3), rgba(255, 61, 139, 0.28))',
                  borderColor: 'rgba(192, 132, 252, 0.65)',
                  color: '#f5d0fe',
                }}
                onClick={() => {
                  if (store.triggerGalacticSingularity()) {
                    audioManager.playBlackHoleImplosion();
                    onClose();
                  }
                }}
              >
                Collapse Galactic Singularity (+{formatNumber(pendingSing)} Singularity Cores)
              </button>
            </>
          )}

          {tab === 'ascension' && (
            <>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#cbd5e1' }}>
                Transcend galactic physics into <strong style={{ color: '#38f9b5' }}>Cosmic Ascension</strong>{' '}
                for <strong style={{ color: '#38f9b5' }}>Ascension Shards</strong>. Grants exponential ×4
                universe multipliers, omnipresent beam ricochets, and infinite refinery scaling.
              </p>
              <div className="stat-summary-box">
                <div className="stat-line">
                  <span>Ascension Shards</span>
                  <span style={{ color: '#38f9b5', fontWeight: 700 }}>
                    {formatNumber(state.ascensionShards)}
                  </span>
                </div>
                <div className="stat-line">
                  <span>Shards Gained on Ascension</span>
                  <span style={{ color: '#34d399', fontWeight: 700 }}>+{formatNumber(pendingAsc)}</span>
                </div>
              </div>
              {!canAsc && (
                <div style={{ fontSize: 12, color: '#fb923c' }}>
                  Complete <strong>3 Galactic Singularities</strong> to unlock Cosmic Ascension.
                </div>
              )}
              <button
                className="buy-btn"
                disabled={!canAsc}
                style={{
                  background: 'linear-gradient(135deg, rgba(56, 249, 181, 0.25), rgba(56, 189, 248, 0.25))',
                  borderColor: 'rgba(56, 249, 181, 0.65)',
                  color: '#a7f3d0',
                }}
                onClick={() => {
                  if (store.triggerCosmicAscension()) {
                    audioManager.playCoreShatter();
                    onClose();
                  }
                }}
              >
                Ascend Universe (+{formatNumber(pendingAsc)} Ascension Shards)
              </button>
            </>
          )}

          {/* Layer 2 & 3 Cosmic Perk Upgrades */}
          {layerPerks.length > 0 && (
            <div className="starmap-grid">
              {layerPerks.map((perk) => {
                const lv = state.cosmicPerks[perk.id] ?? 0;
                const maxed = lv >= perk.maxLevel;
                const cost = getCosmicPerkCost(perk, lv);
                const bal =
                  perk.layer === 'singularity' ? state.singularityCores : state.ascensionShards;
                const unitLabel = perk.layer === 'singularity' ? 'Cores' : 'Shards';
                return (
                  <div key={perk.id} className="body-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 20 }}>{perk.icon}</span>
                      <span className="tier-badge">
                        LV {lv} / {perk.maxLevel}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{perk.name}</div>
                    <div style={{ fontSize: 12, color: '#cbd5e1' }}>{perk.description}</div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#34d399' }}>
                      {perk.effectPerLevel}
                    </div>
                    <button
                      className="buy-btn"
                      style={{ marginTop: 'auto' }}
                      disabled={maxed || bal < cost}
                      onClick={() => {
                        if (store.buyCosmicPerk(perk.id)) audioManager.playUpgrade();
                      }}
                    >
                      {maxed ? 'Maxed' : `Upgrade (${cost} ${unitLabel})`}
                    </button>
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

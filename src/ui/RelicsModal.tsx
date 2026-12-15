import React from 'react';
import { Gem, X } from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { GameStore } from '../game/GameStore';
import {
  getRelicLevelMultiplier,
  MAX_RELIC_LEVEL,
  RARITY_COLORS,
  RELIC_MAP,
  RELIC_MODULES,
} from '../game/RelicSystem';

interface Props {
  store: GameStore;
  onClose: () => void;
}

export const RelicsModal: React.FC<Props> = ({ store, onClose }) => {
  const state = store.getState();
  const maxSlots = store.getMaxRelicSlots();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Gem size={19} color="#c084fc" />
            <span>
              Relic Loadout ({state.equippedRelicIds.length} / {maxSlots} Equipped)
            </span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <p style={{ margin: 0, fontSize: 13, color: '#94a3b8' }}>
            Crack planetary Cores and mine buried <strong>Ancient Relic</strong> voxels to discover
            equippable Relic Modules. Duplicate drops automatically <strong>Fuse</strong> up to{' '}
            <strong style={{ color: '#fde047' }}>Lv {MAX_RELIC_LEVEL}</strong> (+25% power per level)!
          </p>

          {/* Active Rig Loadout Slots */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: 12,
            }}
          >
            {Array.from({ length: maxSlots }).map((_, idx) => {
              const rid = state.equippedRelicIds[idx];
              const def = rid ? RELIC_MAP[rid] : null;
              const style = def ? RARITY_COLORS[def.rarity] : null;
              const lv = def ? store.getRelicLevel(def.id) : 0;
              const lvPct = lv > 1 ? Math.round((getRelicLevelMultiplier(lv) - 1) * 100) : 0;

              return (
                <div
                  key={idx}
                  className="stat-summary-box"
                  style={{
                    minHeight: 112,
                    borderColor: style ? style.border : 'rgba(148,163,184,0.2)',
                    background: style ? style.bg : 'rgba(15,23,42,0.55)',
                    justifyContent: 'space-between',
                  }}
                >
                  {def ? (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 20 }}>{def.icon}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span
                            className="tier-badge"
                            style={{ fontSize: 9.5, padding: '1px 6px' }}
                          >
                            LV {lv}
                          </span>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              color: style!.text,
                            }}
                          >
                            {def.rarity}
                          </span>
                        </div>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{def.name}</div>
                      <div style={{ fontSize: 11, color: '#e2e8f0' }}>
                        {def.effectText}
                        {lvPct > 0 && (
                          <span style={{ color: '#34d399', fontWeight: 700 }}> (+{lvPct}% Fusion)</span>
                        )}
                      </div>
                      {def.specialText && (
                        <div
                          style={{
                            fontSize: 10.5,
                            color: '#fde047',
                            background: 'rgba(253, 224, 71, 0.12)',
                            border: '1px solid rgba(253, 224, 71, 0.3)',
                            borderRadius: 6,
                            padding: '3px 6px',
                          }}
                        >
                          ✦ {def.specialText}
                        </div>
                      )}
                      <button
                        className="buy-btn secondary"
                        style={{ padding: '5px 8px', fontSize: 11, marginTop: 4 }}
                        onClick={() => {
                          store.unequipRelic(def.id);
                          audioManager.playUpgrade();
                        }}
                      >
                        Unequip
                      </button>
                    </>
                  ) : (
                    <div
                      style={{
                        margin: 'auto',
                        textAlign: 'center',
                        color: '#64748b',
                        fontSize: 12,
                      }}
                    >
                      Empty Rig Slot #{idx + 1}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Full Relic Vault */}
          <div style={{ fontSize: 13, fontWeight: 700, color: '#cbd5e1' }}>
            Relic Vault ({state.ownedRelicIds.length} / {RELIC_MODULES.length} Collected)
          </div>

          <div className="codex-grid">
            {RELIC_MODULES.map((relic) => {
              const owned = state.ownedRelicIds.includes(relic.id);
              const equipped = state.equippedRelicIds.includes(relic.id);
              const rColor = RARITY_COLORS[relic.rarity];
              const lv = store.getRelicLevel(relic.id);
              const lvPct = lv > 1 ? Math.round((getRelicLevelMultiplier(lv) - 1) * 100) : 0;

              return (
                <div
                  key={relic.id}
                  className="codex-card"
                  style={{
                    opacity: owned ? 1 : 0.45,
                    borderColor: owned ? rColor.border : 'rgba(148,163,184,0.16)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 20 }}>{owned ? relic.icon : '?'}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {owned && (
                        <span className="tier-badge" style={{ fontSize: 9.5, padding: '1px 6px' }}>
                          LV {lv}/{MAX_RELIC_LEVEL}
                        </span>
                      )}
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          color: rColor.text,
                        }}
                      >
                        {relic.rarity}
                      </span>
                    </div>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {owned ? relic.name : 'Undiscovered Relic'}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#cbd5e1', lineHeight: 1.4 }}>
                    {owned ? (
                      <>
                        {relic.effectText}
                        {lvPct > 0 && (
                          <span style={{ color: '#34d399', fontWeight: 700 }}> (+{lvPct}% Fusion)</span>
                        )}
                      </>
                    ) : (
                      'Crack higher-tier Cores or mine Ancient Relics to find.'
                    )}
                  </div>
                  {owned && relic.specialText && (
                    <div
                      style={{
                        fontSize: 10.5,
                        color: '#fde047',
                        background: 'rgba(253, 224, 71, 0.12)',
                        border: '1px solid rgba(253, 224, 71, 0.3)',
                        borderRadius: 6,
                        padding: '3px 6px',
                      }}
                    >
                      ✦ {relic.specialText}
                    </div>
                  )}
                  {owned && (
                    <button
                      className={`buy-btn ${equipped ? 'secondary' : ''}`}
                      style={{ padding: '7px 10px', fontSize: 12, marginTop: 'auto' }}
                      disabled={!equipped && state.equippedRelicIds.length >= maxSlots}
                      onClick={() => {
                        if (equipped) store.unequipRelic(relic.id);
                        else store.equipRelic(relic.id);
                        audioManager.playUpgrade();
                      }}
                    >
                      {equipped
                        ? 'Unequip'
                        : state.equippedRelicIds.length >= maxSlots
                          ? 'Slots Full'
                          : 'Equip'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

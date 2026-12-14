import React from 'react';
import { CheckCircle2, Cpu, FlaskConical, X } from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { formatNumber, GameStore } from '../game/GameStore';
import { RESEARCH_PROJECTS } from '../game/ProgressionSystems';

interface Props {
  store: GameStore;
  onClose: () => void;
}

export const ResearchModal: React.FC<Props> = ({ store, onClose }) => {
  const state = store.getState();
  const active = state.activeResearch;
  const now = Date.now();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <FlaskConical size={19} color="#2dd4bf" />
            <span>Research Lab &amp; Automation Protocols</span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Unlocked Automation Toggles */}
          {state.completedResearch.length > 0 && (
            <div className="stat-summary-box" style={{ gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#38bdf8' }}>
                <Cpu size={14} /> ACTIVE AUTOMATION PROTOCOLS
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12.5 }}>
                {state.completedResearch.includes('res_auto_overdrive') && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={state.settings.autoOverdrive}
                      onChange={(e) => store.updateSettings({ autoOverdrive: e.target.checked })}
                    />
                    Auto-Overdrive (100%)
                  </label>
                )}
                {state.completedResearch.includes('res_auto_smelt') && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={state.settings.autoSmelt}
                      onChange={(e) => store.updateSettings({ autoSmelt: e.target.checked })}
                    />
                    Auto-Smelt Alloys
                  </label>
                )}
                {state.completedResearch.includes('res_auto_skills') && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={state.settings.autoBuySkills}
                      onChange={(e) => store.updateSettings({ autoBuySkills: e.target.checked })}
                    />
                    Auto-Buy Credit Skills
                  </label>
                )}
                {state.completedResearch.includes('res_auto_warp') && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={state.settings.autoAdvanceBody}
                      onChange={(e) => store.updateSettings({ autoAdvanceBody: e.target.checked })}
                    />
                    Auto-Advance Starmap
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Research Projects Grid */}
          <div className="starmap-grid">
            {RESEARCH_PROJECTS.map((proj) => {
              const completed = state.completedResearch.includes(proj.id);
              const inProgress = active?.projectId === proj.id;
              const canStart = store.canStartResearch(proj.id);
              const pct =
                inProgress && active
                  ? Math.min(100, Math.max(0, ((now - active.startedAt) / (active.endsAt - active.startedAt)) * 100))
                  : 0;
              const remSec =
                inProgress && active ? Math.max(0, Math.ceil((active.endsAt - now) / 1000)) : proj.durationSec;

              return (
                <div
                  key={proj.id}
                  className={`body-card ${inProgress ? 'active' : ''}`}
                  style={{
                    borderColor: completed ? 'rgba(52, 211, 153, 0.5)' : undefined,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 20 }}>{proj.icon}</span>
                    {completed ? (
                      <span style={{ color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700 }}>
                        <CheckCircle2 size={14} /> COMPLETE
                      </span>
                    ) : (
                      <span className="tier-badge">{remSec}s</span>
                    )}
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>{proj.name}</div>
                  <div style={{ fontSize: 12, color: '#cbd5e1' }}>{proj.description}</div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#2dd4bf' }}>{proj.effectText}</div>

                  {inProgress && (
                    <div className="bar-track" style={{ marginTop: 4 }}>
                      <div className="bar-fill excavation" style={{ width: `${pct}%` }} />
                    </div>
                  )}

                  {!completed && !inProgress && (
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#94a3b8' }}>
                      Cost: {formatNumber(proj.creditCost)} cr • {proj.shardCost} Shards
                      {proj.starlightCost ? ` • ${proj.starlightCost} ★` : ''}
                    </div>
                  )}

                  <button
                    className="buy-btn"
                    style={{ marginTop: 'auto' }}
                    disabled={completed || inProgress || !canStart}
                    onClick={() => {
                      if (store.startResearch(proj.id)) audioManager.playUpgrade();
                    }}
                  >
                    {completed ? 'Researched' : inProgress ? `Researching (${remSec}s)...` : 'Start Research'}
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

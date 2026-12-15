import React, { useState } from 'react';
import { BarChart3, Copy, Download, Settings, Trash2, Upload, X } from 'lucide-react';
import { GameStore, WeakpointIndicatorMode } from '../game/GameStore';

interface Props {
  store: GameStore;
  onClose: () => void;
}

export const SettingsModal: React.FC<Props> = ({ store, onClose }) => {
  const settings = store.getState().settings;
  const [importText, setImportText] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExport = async () => {
    const str = store.exportSaveString();
    try {
      await navigator.clipboard.writeText(str);
      setStatus('Save string copied to clipboard!');
    } catch {
      setImportText(str);
      setStatus('Save string placed in box below — copy it manually.');
    }
  };

  const handleCopyTelemetry = async () => {
    const json = store.exportBalanceTelemetryJson();
    try {
      await navigator.clipboard.writeText(json);
      setStatus('Balance telemetry JSON copied to clipboard!');
    } catch {
      setImportText(json);
      setStatus('Balance telemetry placed in box below — copy it manually.');
    }
  };

  const handleImport = () => {
    if (!importText.trim()) return;
    const ok = store.importSaveString(importText);
    setStatus(ok ? 'Save imported successfully!' : 'Invalid save string.');
    if (ok) setImportText('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-shell" style={{ width: 'min(540px, 94vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Settings size={19} color="#38bdf8" />
            <span>Settings &amp; Save Manager</span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)' }}>
              <span>Bloom Glow Intensity</span>
              <span>{settings.bloomStrength.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1.35}
              step={0.04}
              value={settings.bloomStrength}
              onChange={(e) => store.updateSettings({ bloomStrength: Number(e.target.value) })}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)' }}>
              <span>Master Audio Volume</span>
              <span>{Math.round(settings.audioVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.audioVolume}
              onChange={(e) => store.updateSettings({ audioVolume: Number(e.target.value) })}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)' }}>
              <span>Camera Shake Strength</span>
              <span>{Math.round((settings.shakeStrength ?? 0.85) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.shakeStrength ?? 0.85}
              onChange={(e) => store.updateSettings({ shakeStrength: Number(e.target.value) })}
            />
          </label>

          <label
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <span>Idle Auto-Collapse (Black Hole after Core Shatter)</span>
            <input
              type="checkbox"
              checked={settings.autoCollapse}
              onChange={(e) => store.updateSettings({ autoCollapse: e.target.checked })}
            />
          </label>

          {store.hasAutoOverdriveUnlocked() && (
            <label
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              <span>Auto-Overdrive (Fire Super-Weapon at 100%)</span>
              <input
                type="checkbox"
                checked={settings.autoOverdrive}
                onChange={(e) => store.updateSettings({ autoOverdrive: e.target.checked })}
              />
            </label>
          )}

          {store.hasAutoAdvanceUnlocked() && (
            <label
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              <span>Auto-Advance (Warp to Highest Unlocked World on Collapse)</span>
              <input
                type="checkbox"
                checked={settings.autoAdvanceBody}
                onChange={(e) => store.updateSettings({ autoAdvanceBody: e.target.checked })}
              />
            </label>
          )}

          {store.hasAutoSmeltUnlocked() && (
            <label
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              <span>Auto-Smelt Affordable Refinery Alloys</span>
              <input
                type="checkbox"
                checked={settings.autoSmelt}
                onChange={(e) => store.updateSettings({ autoSmelt: e.target.checked })}
              />
            </label>
          )}

          {store.hasAutoBuySkillsUnlocked() && (
            <label
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              <span>Auto-Buy Affordable Credit Skills</span>
              <input
                type="checkbox"
                checked={settings.autoBuySkills}
                onChange={(e) => store.updateSettings({ autoBuySkills: e.target.checked })}
              />
            </label>
          )}

          <label
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <span>Screen-Space Ambient Occlusion (GTAO)</span>
            <input
              type="checkbox"
              checked={settings.enableAO}
              onChange={(e) => store.updateSettings({ enableAO: e.target.checked })}
            />
          </label>

          <label
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <span>Soft Voxel Self-Shadows (PCF Shadows)</span>
            <input
              type="checkbox"
              checked={settings.enableShadows}
              onChange={(e) => store.updateSettings({ enableShadows: e.target.checked })}
            />
          </label>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              fontSize: 13,
            }}
          >
            <div>
              <div>Weakpoint Edge Indicator</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>
                Auto hides after early tutorial hits or idle mode
              </div>
            </div>
            <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'always', label: 'Always' },
                  { id: 'off', label: 'Off' },
                ] as { id: WeakpointIndicatorMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`auto-pill ${(settings.weakpointIndicatorMode ?? 'auto') === opt.id ? 'on' : ''}`}
                  onClick={() => store.updateSettings({ weakpointIndicatorMode: opt.id })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <span>Show Performance Telemetry (FPS / Draw Calls / Triangles)</span>
            <input
              type="checkbox"
              checked={settings.showPerfHud}
              onChange={(e) => store.updateSettings({ showPerfHud: e.target.checked })}
            />
          </label>

          <div className="stat-summary-box" style={{ gap: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#cbd5e1' }}>Save Persistence</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                className="buy-btn secondary"
                style={{ flex: 1, display: 'inline-flex', justifyContent: 'center', gap: 6 }}
                onClick={handleExport}
              >
                <Copy size={14} /> Export Save
              </button>
              <button
                className="buy-btn secondary"
                style={{ flex: 1, display: 'inline-flex', justifyContent: 'center', gap: 6 }}
                onClick={handleImport}
              >
                <Upload size={14} /> Import Save
              </button>
              <button
                className="buy-btn secondary"
                style={{ flex: '1 1 100%', display: 'inline-flex', justifyContent: 'center', gap: 6 }}
                onClick={handleCopyTelemetry}
              >
                <BarChart3 size={14} color="#34d399" /> Copy Balance Telemetry JSON
              </button>
            </div>
            <textarea
              className="forge-input"
              rows={2}
              placeholder="Paste exported save string here..."
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              style={{ resize: 'none', fontFamily: 'var(--font-mono)', fontSize: 11 }}
            />
            {status && <div style={{ fontSize: 11.5, color: '#34d399' }}>{status}</div>}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
            <button
              className="buy-btn secondary"
              style={{
                borderColor: 'rgba(248, 113, 113, 0.45)',
                color: '#fca5a5',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                } else {
                  store.resetSave();
                  setConfirmReset(false);
                  setStatus('Save reset to fresh start.');
                }
              }}
            >
              <Trash2 size={14} />
              {confirmReset ? 'Click Again to Confirm Full Reset' : 'Reset Save'}
            </button>
            <button
              className="buy-btn secondary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              onClick={() => {
                store.saveNow();
                setStatus('Saved to localStorage!');
              }}
            >
              <Download size={14} /> Save Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

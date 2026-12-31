import React, { useState } from 'react';
import { Download, KeyRound, Moon, Sun, Upload, X } from 'lucide-react';
import { DEFAULT_NVIDIA_MODEL, NVIDIA_MODELS } from '../utils/quizGenerator';

export default function SettingsModal({
  settings,
  onSaveSettings,
  onExportData,
  onImportData,
  onClose,
}) {
  const [apiKey, setApiKey] = useState(settings.nvidiaApiKey || '');
  const [model, setModel] = useState(settings.nvidiaModel || DEFAULT_NVIDIA_MODEL);
  const [dailyMinutes, setDailyMinutes] = useState(settings.defaultDailyMinutes || 30);
  const [theme, setTheme] = useState(settings.theme || 'light');

  const isPresetModel = NVIDIA_MODELS.some((m) => m.id === model);
  const [useCustomModel, setUseCustomModel] = useState(!isPresetModel);

  const handleSave = () => {
    onSaveSettings({
      ...settings,
      nvidiaApiKey: apiKey.trim(),
      nvidiaModel: model.trim() || DEFAULT_NVIDIA_MODEL,
      defaultDailyMinutes: Number(dailyMinutes) || 30,
      theme,
    });
    onClose();
  };

  const handleFileImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onImportData(parsed);
        onClose();
      } catch {
        alert('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Settings & Backup</h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="field">
            <label className="label">Appearance</label>
            <div className="chip-group">
              <button
                type="button"
                className={`chip ${theme === 'light' ? 'active' : ''}`}
                onClick={() => setTheme('light')}
              >
                <span className="row" style={{ gap: 6 }}>
                  <Sun size={14} /> Light
                </span>
              </button>
              <button
                type="button"
                className={`chip ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => setTheme('dark')}
              >
                <span className="row" style={{ gap: 6 }}>
                  <Moon size={14} /> Dark
                </span>
              </button>
            </div>
          </div>

          <div className="field">
            <label className="label">Default Daily Study Goal (minutes)</label>
            <select
              className="select"
              value={dailyMinutes}
              onChange={(e) => setDailyMinutes(Number(e.target.value))}
            >
              {[15, 20, 30, 45, 60, 90].map((m) => (
                <option key={m} value={m}>
                  {m} minutes per day
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="label">
              <span className="row" style={{ gap: 6 }}>
                <KeyRound size={14} /> NVIDIA API Key (build.nvidia.com)
              </span>
            </label>
            <input
              type="password"
              className="input"
              placeholder="nvapi-..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <p className="helper-text">
              Stored only in your browser’s localStorage and sent via the local proxy (<code>/api/nvidia/chat</code>) to avoid CORS issues. Get a free key at{' '}
              <a
                href="https://build.nvidia.com/explore/discover"
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--accent)' }}
              >
                build.nvidia.com
              </a>.
            </p>
          </div>

          <div className="field">
            <label className="label">NVIDIA Model</label>
            <select
              className="select"
              value={useCustomModel ? '__custom__' : model}
              onChange={(e) => {
                if (e.target.value === '__custom__') {
                  setUseCustomModel(true);
                } else {
                  setUseCustomModel(false);
                  setModel(e.target.value);
                }
              }}
            >
              {NVIDIA_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
              <option value="__custom__">Custom model ID…</option>
            </select>
            {useCustomModel && (
              <input
                className="input mt-2"
                placeholder="e.g. meta/llama-3.3-70b-instruct"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
            )}
          </div>

          <div
            style={{
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 14,
              marginTop: 18,
            }}
          >
            <div className="label">Backup & Restore Progress</div>
            <p className="helper-text mb-3">
              All courses, notes, quiz scores, and streaks are saved automatically in your browser.
            </p>
            <div className="row row-wrap">
              <button type="button" className="btn btn-secondary btn-sm" onClick={onExportData}>
                <Download size={14} /> Export JSON Backup
              </button>
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Import Backup
                <input
                  type="file"
                  accept="application/json"
                  style={{ display: 'none' }}
                  onChange={handleFileImport}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}

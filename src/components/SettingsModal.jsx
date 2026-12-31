import React, { useState } from 'react';
import { Download, KeyRound, Moon, Sun, Upload, X } from 'lucide-react';

export default function SettingsModal({
  settings,
  onSaveSettings,
  onExportData,
  onImportData,
  onClose,
}) {
  const [apiKey, setApiKey] = useState(settings.geminiApiKey || '');
  const [dailyMinutes, setDailyMinutes] = useState(settings.defaultDailyMinutes || 30);
  const [theme, setTheme] = useState(settings.theme || 'light');

  const handleSave = () => {
    onSaveSettings({
      ...settings,
      geminiApiKey: apiKey.trim(),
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
                <KeyRound size={14} /> Gemini API Key (Optional)
              </span>
            </label>
            <input
              type="password"
              className="input"
              placeholder="AIza..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <p className="helper-text">
              Stored only in your browser’s localStorage. Enables 1-click AI practice quizzes generated directly from lecture transcripts and notes.
            </p>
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

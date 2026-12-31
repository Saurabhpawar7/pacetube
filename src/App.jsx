import React, { useEffect, useState } from 'react';
import { Moon, PlayCircle, Plus, Settings, Sun } from 'lucide-react';
import { SAMPLE_COURSES } from './data/sampleCourses';
import { toDateKey } from './utils/pacing';
import Dashboard from './components/Dashboard';
import CoursePlayerView from './components/CoursePlayerView';
import ImportModal from './components/ImportModal';
import SettingsModal from './components/SettingsModal';

import { DEFAULT_NVIDIA_MODEL } from './utils/quizGenerator';

const STORAGE_KEY = 'pacetube_state_v1';

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.courses)) {
        return {
          courses: parsed.courses,
          studyLogDates: parsed.studyLogDates || [],
          settings: {
            theme: 'light',
            defaultDailyMinutes: 30,
            nvidiaApiKey: '',
            nvidiaModel: DEFAULT_NVIDIA_MODEL,
            ...(parsed.settings || {}),
            ...(parsed.settings?.nvidiaModel === 'meta/llama-3.3-70b-instruct'
              ? { nvidiaModel: DEFAULT_NVIDIA_MODEL }
              : {}),
          },
        };
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    courses: SAMPLE_COURSES,
    studyLogDates: [toDateKey(new Date(Date.now() - 86400000))],
    settings: {
      theme: 'light',
      defaultDailyMinutes: 30,
      nvidiaApiKey: '',
      nvidiaModel: DEFAULT_NVIDIA_MODEL,
    },
  };
}

export default function App() {
  const [state, setState] = useState(loadInitialState);
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [selectedDayId, setSelectedDayId] = useState(null);
  const [showImport, setShowImport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.settings.theme || 'light');
  }, [state.settings.theme]);

  const addToast = (message) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  const handleCreateCourse = (newCourse) => {
    setState((prev) => ({
      ...prev,
      courses: [newCourse, ...prev.courses],
    }));
    setShowImport(false);
    setSelectedCourseId(newCourse.id);
    setSelectedDayId('day-1');
    addToast(`Created "${newCourse.title}" (${newCourse.dailyMinutes} min/day plan)!`);
  };

  const handleDeleteCourse = (courseId) => {
    if (!confirm('Delete this course and its progress?')) return;
    setState((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.id !== courseId),
    }));
    if (selectedCourseId === courseId) {
      setSelectedCourseId(null);
      setSelectedDayId(null);
    }
    addToast('Course deleted.');
  };

  const handleUpdateCourse = (courseId, updater) => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => (c.id === courseId ? updater(c) : c)),
    }));
  };

  const handleMarkDayComplete = (courseId, dayId, completed) => {
    const today = toDateKey(new Date());
    setState((prev) => ({
      ...prev,
      studyLogDates: completed
        ? Array.from(new Set([...(prev.studyLogDates || []), today]))
        : prev.studyLogDates,
      courses: prev.courses.map((c) => {
        if (c.id !== courseId) return c;
        const set = new Set(c.completedDayIds || []);
        if (completed) set.add(dayId);
        else set.delete(dayId);
        return { ...c, completedDayIds: Array.from(set) };
      }),
    }));
    if (completed) addToast('Day marked complete! Streak updated.');
  };

  const handleSaveSettings = (nextSettings) => {
    setState((prev) => ({ ...prev, settings: nextSettings }));
    addToast('Settings saved.');
  };

  const handleToggleTheme = () => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  };

  const handleExportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pacetube-backup-${toDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Backup exported!');
  };

  const handleImportData = (data) => {
    if (!data || !Array.isArray(data.courses)) {
      addToast('Invalid backup file.');
      return;
    }
    setState({
      courses: data.courses,
      studyLogDates: data.studyLogDates || [],
      settings: { ...state.settings, ...(data.settings || {}) },
    });
    setSelectedCourseId(null);
    addToast('Backup restored!');
  };

  const selectedCourse = state.courses.find((c) => c.id === selectedCourseId) || null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          type="button"
          className="brand"
          onClick={() => {
            setSelectedCourseId(null);
            setSelectedDayId(null);
          }}
        >
          <span className="brand-icon">
            <PlayCircle size={19} />
          </span>
          <span>PaceTube</span>
          <span className="brand-badge">30m/day</span>
        </button>

        <div className="topbar-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowImport(true)}>
            <Plus size={15} /> Add Course
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            title="Toggle light/dark mode"
            onClick={handleToggleTheme}
          >
            {state.settings.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            title="Settings & Backup"
            onClick={() => setShowSettings(true)}
          >
            <Settings size={17} />
          </button>
        </div>
      </header>

      {selectedCourse ? (
        <CoursePlayerView
          course={selectedCourse}
          initialDayId={selectedDayId}
          nvidiaApiKey={state.settings.nvidiaApiKey}
          nvidiaModel={state.settings.nvidiaModel}
          onBack={() => {
            setSelectedCourseId(null);
            setSelectedDayId(null);
          }}
          onUpdateCourse={handleUpdateCourse}
          onMarkDayComplete={handleMarkDayComplete}
          onOpenSettings={() => setShowSettings(true)}
          onToast={addToast}
        />
      ) : (
        <Dashboard
          courses={state.courses}
          studyLogDates={state.studyLogDates}
          onOpenCourse={(courseId, dayId) => {
            setSelectedCourseId(courseId);
            setSelectedDayId(dayId || null);
          }}
          onOpenImport={() => setShowImport(true)}
          onDeleteCourse={handleDeleteCourse}
        />
      )}

      {showImport && (
        <ImportModal
          defaultDailyMinutes={state.settings.defaultDailyMinutes || 30}
          onClose={() => setShowImport(false)}
          onCreateCourse={handleCreateCourse}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={state.settings}
          onSaveSettings={handleSaveSettings}
          onExportData={handleExportData}
          onImportData={handleImportData}
          onClose={() => setShowSettings(false)}
        />
      )}

      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  HelpCircle,
  Loader2,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { getCourseProgress } from '../utils/pacing';
import { formatDurationHuman, formatTime } from '../utils/youtube';
import YouTubePlayer from './YouTubePlayer';
import QuizPanel from './QuizPanel';

export default function CoursePlayerView({
  course,
  initialDayId,
  nvidiaApiKey,
  nvidiaModel,
  onBack,
  onUpdateCourse,
  onMarkDayComplete,
  onOpenSettings,
  onToast,
}) {
  const progress = getCourseProgress(course);
  const { days } = progress;

  const [activeDayId, setActiveDayId] = useState(
    initialDayId || progress.nextDay?.id || days[0]?.id
  );
  const [segmentIdx, setSegmentIdx] = useState(0);
  const [activeTab, setActiveTab] = useState('quiz'); // 'quiz' | 'notes' | 'pace'
  const [lectureFinishedBanner, setLectureFinishedBanner] = useState(false);
  const [loadingTranscript, setLoadingTranscript] = useState(false);

  const activeDay = days.find((d) => d.id === activeDayId) || days[0];
  const activeSegment = activeDay?.segments?.[segmentIdx] || activeDay?.segments?.[0];
  const isCompleted = activeDay ? (course.completedDayIds || []).includes(activeDay.id) : false;
  const currentNotes = activeDay ? course.notesByDay?.[activeDay.id] || '' : '';
  const currentQuestions = activeDay ? course.quizzesByDay?.[activeDay.id] || [] : [];
  const lastScore = activeDay ? course.quizScoresByDay?.[activeDay.id] : null;

  useEffect(() => {
    setSegmentIdx(0);
    setLectureFinishedBanner(false);
  }, [activeDayId]);

  if (!activeDay || !activeSegment) {
    return (
      <div className="container">
        <button type="button" className="btn btn-secondary btn-sm mb-4" onClick={onBack}>
          <ArrowLeft size={14} /> Back to Dashboard
        </button>
        <div className="empty-state">This course has no videos yet.</div>
      </div>
    );
  }

  const handleSegmentEnded = () => {
    if (segmentIdx < activeDay.segments.length - 1) {
      setSegmentIdx((i) => i + 1);
      onToast?.(`Moving to part ${segmentIdx + 2} of Day ${activeDay.dayNumber}!`);
    } else {
      setLectureFinishedBanner(true);
      setActiveTab('quiz');
      onToast?.(`Lecture complete! Time for Day ${activeDay.dayNumber} practice questions.`);
      setTimeout(() => {
        document.getElementById('study-tabs-anchor')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  };

  const handleDurationDiscovered = (videoId, realSeconds) => {
    const existing = course.videos.find((v) => v.id === videoId);
    if (!existing) return;
    // Only auto-update if significantly different (> 15s) and we didn't have exact duration
    if (Math.abs((existing.durationSeconds || 0) - realSeconds) > 15 && !existing.durationLocked) {
      onUpdateCourse(course.id, (prev) => ({
        ...prev,
        videos: prev.videos.map((v) =>
          v.id === videoId ? { ...v, durationSeconds: realSeconds, durationLocked: true } : v
        ),
      }));
    }
  };

  const handleNotesChange = (val) => {
    onUpdateCourse(course.id, (prev) => ({
      ...prev,
      notesByDay: { ...(prev.notesByDay || {}), [activeDay.id]: val },
    }));
  };

  const handleFetchTranscript = async () => {
    setLoadingTranscript(true);
    try {
      const res = await fetch(
        `/api/yt/transcript?videoId=${encodeURIComponent(activeSegment.videoId)}`
      );
      const data = await res.json();
      if (!data.segments || !data.segments.length) {
        onToast?.('No public captions found for this video. Paste your own notes anytime!');
        return;
      }
      const start = activeSegment.startSeconds || 0;
      const end = activeSegment.endSeconds || Infinity;
      const sliceText = data.segments
        .filter((s) => s.start >= start && s.start <= end)
        .map((s) => s.text)
        .join(' ')
        .slice(0, 6000);

      if (!sliceText) {
        onToast?.('No transcript lines in this timestamp range.');
        return;
      }
      handleNotesChange(currentNotes ? `${currentNotes}\n\n${sliceText}` : sliceText);
      onToast?.('Transcript loaded for today’s segment! You can now generate a sharp quiz.');
    } catch {
      onToast?.('Could not load transcript automatically. Paste notes manually.');
    } finally {
      setLoadingTranscript(false);
    }
  };

  const handleSaveQuestions = (questions) => {
    onUpdateCourse(course.id, (prev) => ({
      ...prev,
      quizzesByDay: { ...(prev.quizzesByDay || {}), [activeDay.id]: questions },
    }));
  };

  const handleQuizCompleted = ({ score, total }) => {
    const pct = total > 0 ? Math.round((score / total) * 100) : 0;
    onUpdateCourse(course.id, (prev) => {
      const prevScore = prev.quizScoresByDay?.[activeDay.id];
      const bestPercent = Math.max(prevScore?.bestPercent || 0, pct);
      return {
        ...prev,
        quizScoresByDay: {
          ...(prev.quizScoresByDay || {}),
          [activeDay.id]: {
            score,
            total,
            bestPercent,
            completedAt: new Date().toISOString(),
          },
        },
      };
    });
    if (pct >= 70) {
      onMarkDayComplete(course.id, activeDay.id, true);
    }
  };

  const handleChangeDailyMinutes = (minutes) => {
    onUpdateCourse(course.id, (prev) => ({
      ...prev,
      dailyMinutes: minutes,
    }));
    onToast?.(`Course re-paced to ${minutes} minutes per day!`);
  };

  const nextDay = days[days.findIndex((d) => d.id === activeDay.id) + 1];

  return (
    <div className="workspace-layout">
      {/* Syllabus Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '4px 6px', marginBottom: 8 }}
            onClick={onBack}
          >
            <ArrowLeft size={14} /> All Courses
          </button>
          <h2 style={{ margin: '0 0 6px', fontSize: '1rem', fontWeight: 700, lineHeight: 1.3 }}>
            {course.title}
          </h2>
          <div className="row-between text-xs muted mb-2">
            <span>
              {progress.completedCount} / {progress.totalDays} days complete
            </span>
            <strong>{progress.percent}%</strong>
          </div>
          <div className="progress-bar" style={{ height: 6 }}>
            <div
              className={`progress-fill ${progress.isFinished ? 'success' : ''}`}
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>

        <div className="sidebar-list">
          {days.map((d) => {
            const done = (course.completedDayIds || []).includes(d.id);
            const active = d.id === activeDay.id;
            const score = course.quizScoresByDay?.[d.id];
            const qCount = course.quizzesByDay?.[d.id]?.length || 0;

            return (
              <button
                key={d.id}
                type="button"
                className={`day-item ${active ? 'active' : ''} ${done ? 'completed' : ''}`}
                onClick={() => setActiveDayId(d.id)}
              >
                <div className="day-status-dot">
                  {done ? <CheckCircle2 size={14} /> : d.dayNumber}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="day-item-title">
                    Day {d.dayNumber}: {d.title}
                  </div>
                  <div className="day-item-meta">
                    <span className="row" style={{ gap: 3 }}>
                      <Clock size={11} /> {formatDurationHuman(d.totalSeconds)}
                    </span>
                    {score ? (
                      <span style={{ color: 'var(--success)', fontWeight: 600 }}>
                        Quiz {score.bestPercent}%
                      </span>
                    ) : qCount > 0 ? (
                      <span>{qCount} Qs</span>
                    ) : null}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Content */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="panel">
          <YouTubePlayer
            segment={activeSegment}
            onSegmentEnded={handleSegmentEnded}
            onDurationDiscovered={handleDurationDiscovered}
          />

          <div className="panel-pad">
            <div className="row-between row-wrap">
              <div>
                <div className="row" style={{ gap: 8, marginBottom: 6 }}>
                  <span className="pill pill-accent">Day {activeDay.dayNumber}</span>
                  <span className="pill" style={{ background: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}>
                    <Clock size={12} /> {formatDurationHuman(activeDay.totalSeconds)} session
                  </span>
                  {isCompleted && (
                    <span className="pill pill-success">
                      <CheckCircle2 size={12} /> Completed
                    </span>
                  )}
                </div>
                <h1 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
                  {activeDay.title}
                </h1>
              </div>

              <div className="row" style={{ gap: 8 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${isCompleted ? 'btn-success' : 'btn-secondary'}`}
                  onClick={() => onMarkDayComplete(course.id, activeDay.id, !isCompleted)}
                >
                  <CheckCircle2 size={14} />
                  {isCompleted ? 'Day Done' : 'Mark Complete'}
                </button>
                {nextDay && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setActiveDayId(nextDay.id)}
                  >
                    Day {nextDay.dayNumber} →
                  </button>
                )}
              </div>
            </div>

            {activeDay.segments.length > 1 && (
              <div className="segment-chips">
                {activeDay.segments.map((seg, idx) => (
                  <button
                    key={seg.segmentId}
                    type="button"
                    className={`segment-chip ${idx === segmentIdx ? 'active' : ''}`}
                    onClick={() => setSegmentIdx(idx)}
                  >
                    <Play size={11} /> {idx + 1}. {seg.videoTitle} ({formatTime(seg.startSeconds)}–
                    {formatTime(seg.endSeconds)})
                  </button>
                ))}
              </div>
            )}

            {lectureFinishedBanner && (
              <div className="lecture-complete-cta">
                <div>
                  <strong style={{ display: 'block', fontSize: '0.96rem' }}>
                    🎉 Today’s lecture is complete!
                  </strong>
                  <span className="text-xs muted">
                    Reinforce what you just watched with a quick practice quiz below.
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setActiveTab('quiz');
                    document.getElementById('study-tabs-anchor')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  Start Practice Quiz →
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Quiz / Notes / Pacing Tabs */}
        <div className="panel" id="study-tabs-anchor">
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${activeTab === 'quiz' ? 'active' : ''}`}
              onClick={() => setActiveTab('quiz')}
            >
              <HelpCircle size={15} /> Practice Quiz ({currentQuestions.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'notes' ? 'active' : ''}`}
              onClick={() => setActiveTab('notes')}
            >
              <FileText size={15} /> Notes & Transcript
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'pace' ? 'active' : ''}`}
              onClick={() => setActiveTab('pace')}
            >
              <SlidersHorizontal size={15} /> Daily Pace ({course.dailyMinutes || 30}m)
            </button>
          </div>

          <div className="panel-pad">
            {activeTab === 'quiz' && (
              <QuizPanel
                courseTitle={course.title}
                day={activeDay}
                notes={currentNotes}
                questions={currentQuestions}
                lastScore={lastScore}
                nvidiaApiKey={nvidiaApiKey}
                nvidiaModel={nvidiaModel}
                onSaveQuestions={handleSaveQuestions}
                onQuizCompleted={handleQuizCompleted}
                onOpenSettings={onOpenSettings}
                onToast={onToast}
              />
            )}

            {activeTab === 'notes' && (
              <div>
                <div className="row-between row-wrap mb-3">
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>
                      Day {activeDay.dayNumber} Lecture Notes / Transcript
                    </h3>
                    <p className="muted text-xs" style={{ margin: '2px 0 0' }}>
                      Add notes or load captions from today’s timestamp range to generate tailored quiz questions.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={loadingTranscript}
                    onClick={handleFetchTranscript}
                  >
                    {loadingTranscript ? <Loader2 size={14} /> : <Download size={14} />}
                    {loadingTranscript ? 'Loading…' : 'Load YT Transcript'}
                  </button>
                </div>
                <textarea
                  className="textarea"
                  style={{ minHeight: 220 }}
                  placeholder="Write your key takeaways here or paste the YouTube transcript for today's 30-min lecture..."
                  value={currentNotes}
                  onChange={(e) => handleNotesChange(e.target.value)}
                />
                <div className="row-between mt-3">
                  <span className="text-xs muted">Auto-saved locally</span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setActiveTab('quiz')}
                  >
                    Generate Quiz from Notes →
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'pace' && (
              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: '1rem', fontWeight: 700 }}>
                  Adjust Daily Study Pace
                </h3>
                <p className="muted text-sm mb-4">
                  Changing your daily target automatically re-slices this course into new daily timestamped sessions.
                </p>
                <div className="chip-group">
                  {[15, 20, 30, 45, 60, 90].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`chip ${(course.dailyMinutes || 30) === m ? 'active' : ''}`}
                      onClick={() => handleChangeDailyMinutes(m)}
                    >
                      {m} min/day
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

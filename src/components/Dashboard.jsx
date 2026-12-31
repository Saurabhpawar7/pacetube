import React from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Clock,
  Flame,
  Play,
  Plus,
  Trash2,
  Youtube,
} from 'lucide-react';
import { computeStreak, getCourseProgress } from '../utils/pacing';
import { formatDurationHuman, getThumbnail } from '../utils/youtube';

export default function Dashboard({
  courses,
  studyLogDates,
  onOpenCourse,
  onOpenImport,
  onDeleteCourse,
}) {
  const streak = computeStreak(studyLogDates);

  const stats = courses.reduce(
    (acc, course) => {
      const p = getCourseProgress(course);
      acc.totalCompletedDays += p.completedCount;
      acc.totalMinutesWatched += Math.round(p.completedSeconds / 60);
      const scores = Object.values(course.quizScoresByDay || {});
      acc.quizzesPassed += scores.filter((s) => s.bestPercent >= 70).length;
      if (!acc.focusCourse && p.nextDay && !p.isFinished) {
        acc.focusCourse = { course, progress: p };
      }
      return acc;
    },
    { totalCompletedDays: 0, totalMinutesWatched: 0, quizzesPassed: 0, focusCourse: null }
  );

  const focus = stats.focusCourse;

  return (
    <main className="container">
      {focus ? (
        <section className="hero-card">
          <div>
            <div className="hero-eyebrow">
              <Clock size={13} /> Today’s {focus.course.dailyMinutes || 30}-Min Session
            </div>
            <h1 className="hero-title">
              Day {focus.progress.nextDay.dayNumber}: {focus.progress.nextDay.title}
            </h1>
            <p className="hero-subtitle">
              From <strong>{focus.course.title}</strong> ·{' '}
              {formatDurationHuman(focus.progress.nextDay.totalSeconds)} lecture followed by a
              quick practice quiz to lock in what you learned.
            </p>
            <div className="hero-actions">
              <button
                type="button"
                className="btn hero-btn-light btn-lg"
                onClick={() => onOpenCourse(focus.course.id, focus.progress.nextDay.id)}
              >
                <Play size={17} fill="currentColor" /> Start Today’s Lesson
              </button>
              <button
                type="button"
                className="btn hero-btn-glass btn-lg"
                onClick={onOpenImport}
              >
                <Plus size={17} /> Import YouTube Course
              </button>
            </div>
          </div>

          <div
            className="hero-thumb-box"
            style={{ cursor: 'pointer' }}
            onClick={() => onOpenCourse(focus.course.id, focus.progress.nextDay.id)}
          >
            <img
              src={
                focus.progress.nextDay.segments?.[0]?.thumbnail ||
                getThumbnail(focus.course.videos?.[0]?.id)
              }
              alt=""
            />
            <div className="hero-thumb-overlay">
              <div>
                Day {focus.progress.nextDay.dayNumber} of {focus.progress.totalDays} ·{' '}
                {focus.progress.percent}% course complete
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="hero-card" style={{ gridTemplateColumns: '1fr' }}>
          <div>
            <div className="hero-eyebrow">
              <Youtube size={13} /> Your Personal YouTube Academy
            </div>
            <h1 className="hero-title">Turn any YouTube video or playlist into a daily course</h1>
            <p className="hero-subtitle">
              Automatically split long videos into 30-minute daily lessons and practice with
              interactive quizzes right after each lecture.
            </p>
            <div className="hero-actions">
              <button type="button" className="btn hero-btn-light btn-lg" onClick={onOpenImport}>
                <Plus size={17} /> Import First Video / Playlist
              </button>
            </div>
          </div>
        </section>
      )}

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'rgba(245, 158, 11, 0.14)', color: '#d97706' }}>
            <Flame size={20} />
          </div>
          <div>
            <div className="stat-value">
              {streak} {streak === 1 ? 'day' : 'days'}
            </div>
            <div className="stat-label">Study Streak</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Clock size={20} />
          </div>
          <div>
            <div className="stat-value">{stats.totalMinutesWatched}m</div>
            <div className="stat-label">Minutes Completed</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
            <Calendar size={20} />
          </div>
          <div>
            <div className="stat-value">{stats.totalCompletedDays}</div>
            <div className="stat-label">Daily Lessons Done</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'rgba(139, 92, 246, 0.15)', color: '#7c3aed' }}>
            <Award size={20} />
          </div>
          <div>
            <div className="stat-value">{stats.quizzesPassed}</div>
            <div className="stat-label">Quizzes Passed</div>
          </div>
        </div>
      </section>

      <div className="section-header">
        <h2 className="section-title">Your Courses ({courses.length})</h2>
        <button type="button" className="btn btn-primary btn-sm" onClick={onOpenImport}>
          <Plus size={15} /> New Course
        </button>
      </div>

      {courses.length === 0 ? (
        <div className="empty-state">
          <BookOpen size={36} color="var(--accent)" />
          <h3 style={{ margin: '12px 0 6px' }}>No courses yet</h3>
          <p className="muted text-sm" style={{ marginBottom: 18 }}>
            Paste any YouTube video or playlist link to generate your 30-min/day study plan.
          </p>
          <button type="button" className="btn btn-primary" onClick={onOpenImport}>
            <Plus size={15} /> Import YouTube Course
          </button>
        </div>
      ) : (
        <div className="courses-grid">
          {courses.map((course) => {
            const p = getCourseProgress(course);
            const firstVideo = course.videos?.[0];
            return (
              <article key={course.id} className="course-card">
                <div
                  className="course-thumb"
                  onClick={() => onOpenCourse(course.id, p.nextDay?.id)}
                >
                  <img
                    src={firstVideo?.thumbnail || getThumbnail(firstVideo?.id)}
                    alt={course.title}
                  />
                  <div className="course-badge-row">
                    <span className="pill pill-dark">
                      {course.sourceType === 'playlist' ? 'Playlist' : 'Full Video'}
                    </span>
                    <span className="pill pill-dark">
                      <Clock size={11} /> {course.dailyMinutes || 30}m/day
                    </span>
                  </div>
                </div>

                <div className="course-body">
                  <h3 className="course-title">{course.title}</h3>
                  <div className="course-meta">
                    <span>
                      {p.completedCount}/{p.totalDays} days done
                    </span>
                    <span>•</span>
                    <span>{formatDurationHuman(p.totalSeconds)} total</span>
                  </div>

                  <div className="row-between text-xs mb-2">
                    <span className="muted">Progress</span>
                    <strong style={{ color: p.isFinished ? 'var(--success)' : 'var(--accent)' }}>
                      {p.percent}%
                    </strong>
                  </div>
                  <div className="progress-bar">
                    <div
                      className={`progress-fill ${p.isFinished ? 'success' : ''}`}
                      style={{ width: `${p.percent}%` }}
                    />
                  </div>

                  <div className="course-footer">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onOpenCourse(course.id, p.nextDay?.id)}
                    >
                      <Play size={13} fill="currentColor" />
                      {p.isFinished
                        ? 'Review Course'
                        : p.completedCount === 0
                        ? 'Start Day 1'
                        : `Resume Day ${p.nextDay?.dayNumber}`}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-icon"
                      title="Delete course"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCourse(course.id);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

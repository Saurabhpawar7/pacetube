import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Clock,
  Link2,
  Loader2,
  Plus,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import {
  formatDurationHuman,
  formatTime,
  getThumbnail,
  parseDurationInput,
  parseYouTubeUrl,
} from '../utils/youtube';
import { buildDailyPlan } from '../utils/pacing';

const DAILY_PRESETS = [15, 20, 30, 45, 60, 90];

export default function ImportModal({ defaultDailyMinutes = 30, onClose, onCreateCourse }) {
  const [urlInput, setUrlInput] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [dailyMinutes, setDailyMinutes] = useState(defaultDailyMinutes);
  const [videos, setVideos] = useState([]);
  const [sourceType, setSourceType] = useState('video');
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // Quick manual add row
  const [manualUrl, setManualUrl] = useState('');
  const [manualTitle, setManualTitle] = useState('');
  const [manualDur, setManualDur] = useState('30m');

  const planPreview = useMemo(
    () => (videos.length ? buildDailyPlan(videos, dailyMinutes) : []),
    [videos, dailyMinutes]
  );

  const handleFetchFromUrl = async () => {
    setError('');
    setInfo('');
    const { videoId, playlistId } = parseYouTubeUrl(urlInput);
    if (!videoId && !playlistId) {
      setError('Paste a valid YouTube video URL (youtube.com/watch?v=... or youtu.be/...) or playlist URL.');
      return;
    }

    setFetching(true);
    try {
      const qs = playlistId
        ? `playlistId=${encodeURIComponent(playlistId)}`
        : `videoId=${encodeURIComponent(videoId)}`;
      const res = await fetch(`/api/yt/resolve?${qs}`);
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Could not load metadata from YouTube.');

      if (data.videos && data.videos.length > 0) {
        setVideos(
          data.videos.map((v) => ({
            id: v.id,
            title: v.title,
            durationSeconds: v.durationSeconds || dailyMinutes * 60,
            thumbnail: v.thumbnail || getThumbnail(v.id),
          }))
        );
        setSourceType(data.type || (playlistId ? 'playlist' : 'video'));
        if (!courseTitle.trim() && data.title) {
          setCourseTitle(data.title);
        }
        setInfo(
          data.type === 'playlist'
            ? `Loaded ${data.videos.length} videos from playlist! Adjust daily pace or durations below.`
            : `Loaded video (${formatDurationHuman(data.videos[0].durationSeconds)}). We'll auto-split it into ${dailyMinutes}-min daily lectures.`
        );
      } else {
        throw new Error('No videos found at that URL.');
      }
    } catch (err) {
      // Graceful fallback when offline or YouTube blocks server scrape
      if (videoId) {
        setVideos([
          {
            id: videoId,
            title: courseTitle.trim() || 'YouTube Video Course',
            durationSeconds: 3600,
            thumbnail: getThumbnail(videoId),
          },
        ]);
        setSourceType('video');
        setInfo(
          'Added video using URL directly (auto-fetch was unavailable). Set the duration below — the player will also auto-detect exact length when it loads!'
        );
      } else {
        setError(
          `Could not auto-fetch playlist (${err.message}). You can add individual video links below instead.`
        );
      }
    } finally {
      setFetching(false);
    }
  };

  const handleAddManualVideo = () => {
    setError('');
    const { videoId } = parseYouTubeUrl(manualUrl);
    if (!videoId) {
      setError('Enter a valid YouTube video URL to add.');
      return;
    }
    const dur = parseDurationInput(manualDur) || dailyMinutes * 60;
    setVideos((prev) => [
      ...prev,
      {
        id: videoId,
        title: manualTitle.trim() || `Lecture ${prev.length + 1}`,
        durationSeconds: dur,
        thumbnail: getThumbnail(videoId),
      },
    ]);
    if (videos.length >= 1) setSourceType('playlist');
    setManualUrl('');
    setManualTitle('');
  };

  const handleUpdateDuration = (idx, value) => {
    const secs = parseDurationInput(value);
    setVideos((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, durationSeconds: secs > 0 ? secs : v.durationSeconds } : v))
    );
  };

  const handleUpdateTitle = (idx, title) => {
    setVideos((prev) => prev.map((v, i) => (i === idx ? { ...v, title } : v)));
  };

  const handleRemoveVideo = (idx) => {
    setVideos((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!videos.length) {
      setError('Fetch a YouTube URL or add at least one video first.');
      return;
    }
    const finalTitle = courseTitle.trim() || videos[0].title || 'My YouTube Course';
    onCreateCourse({
      id: `course-${Date.now()}`,
      title: finalTitle,
      sourceType,
      sourceUrl: urlInput.trim() || `https://www.youtube.com/watch?v=${videos[0].id}`,
      dailyMinutes,
      createdAt: new Date().toISOString(),
      videos,
      completedDayIds: [],
      notesByDay: {},
      quizzesByDay: {},
      quizScoresByDay: {},
    });
  };

  const totalDurationSec = videos.reduce((acc, v) => acc + (v.durationSeconds || 0), 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="row">
            <Youtube size={20} color="#ef4444" />
            <h2 className="modal-title">Create Course from YouTube</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>{error}</div>
            </div>
          )}
          {info && (
            <div className="alert alert-success">
              <div>{info}</div>
            </div>
          )}

          <div className="field">
            <label className="label">YouTube Video or Playlist URL</label>
            <div className="row">
              <div style={{ position: 'relative', flex: 1 }}>
                <input
                  className="input"
                  placeholder="https://www.youtube.com/watch?v=... or playlist?list=..."
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={fetching || !urlInput.trim()}
                onClick={handleFetchFromUrl}
              >
                {fetching ? <Loader2 size={15} className="spin" /> : <Link2 size={15} />}
                {fetching ? 'Loading…' : 'Import'}
              </button>
            </div>
            <p className="helper-text">
              Long single videos are automatically split into {dailyMinutes}-minute timestamped daily sessions!
            </p>
          </div>

          <div className="field">
            <label className="label">Course Title</label>
            <input
              className="input"
              placeholder="e.g. React Full Course (30 min/day)"
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="label">Daily Study Goal (Minutes per Day)</label>
            <div className="chip-group">
              {DAILY_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`chip ${dailyMinutes === m ? 'active' : ''}`}
                  onClick={() => setDailyMinutes(m)}
                >
                  {m} min/day
                </button>
              ))}
            </div>
          </div>

          {videos.length > 0 && (
            <div className="field">
              <div className="row-between">
                <label className="label" style={{ margin: 0 }}>
                  Imported Videos ({videos.length} · {formatDurationHuman(totalDurationSec)})
                </label>
                <span className="pill pill-accent">
                  <Calendar size={12} /> {planPreview.length} Daily Sessions
                </span>
              </div>

              <div className="preview-list">
                {videos.map((v, idx) => (
                  <div key={`${v.id}-${idx}`} className="preview-item">
                    <img src={v.thumbnail || getThumbnail(v.id)} alt="" />
                    <input
                      className="input"
                      style={{ padding: '5px 8px', fontSize: '0.8rem', flex: 1 }}
                      value={v.title}
                      onChange={(e) => handleUpdateTitle(idx, e.target.value)}
                    />
                    <input
                      className="input"
                      style={{ width: 78, padding: '5px 8px', fontSize: '0.78rem', textAlign: 'center' }}
                      defaultValue={formatTime(v.durationSeconds)}
                      key={`${v.id}-${v.durationSeconds}`}
                      onBlur={(e) => handleUpdateDuration(idx, e.target.value)}
                      title="Duration (e.g. 1:30:00, 45m, or 12:30)"
                    />
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-icon"
                      style={{ width: 28, height: 28 }}
                      onClick={() => handleRemoveVideo(idx)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div
            style={{
              background: 'var(--bg-subtle)',
              borderRadius: 12,
              padding: 14,
              border: '1px solid var(--border)',
              marginTop: 12,
            }}
          >
            <div className="label" style={{ marginBottom: 8 }}>
              Add another video manually (optional)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 0.55fr auto', gap: 8 }}>
              <input
                className="input"
                style={{ padding: '7px 10px', fontSize: '0.8rem' }}
                placeholder="YouTube video URL"
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
              />
              <input
                className="input"
                style={{ padding: '7px 10px', fontSize: '0.8rem' }}
                placeholder="Title (optional)"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
              />
              <input
                className="input"
                style={{ padding: '7px 10px', fontSize: '0.8rem' }}
                placeholder="30m"
                value={manualDur}
                onChange={(e) => setManualDur(e.target.value)}
              />
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddManualVideo}>
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          {planPreview.length > 0 && (
            <div className="mt-4">
              <div className="label">
                Auto-Generated Schedule Preview ({dailyMinutes} min/day)
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
                  gap: 8,
                  maxHeight: 150,
                  overflowY: 'auto',
                }}
              >
                {planPreview.slice(0, 12).map((d) => (
                  <div
                    key={d.id}
                    style={{
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      padding: '8px 10px',
                      fontSize: '0.76rem',
                    }}
                  >
                    <div className="row-between" style={{ marginBottom: 3 }}>
                      <strong>Day {d.dayNumber}</strong>
                      <span className="muted row" style={{ gap: 3 }}>
                        <Clock size={11} /> {formatDurationHuman(d.totalSeconds)}
                      </span>
                    </div>
                    <div
                      className="muted"
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {d.title}
                    </div>
                  </div>
                ))}
              </div>
              {planPreview.length > 12 && (
                <div className="helper-text">…and {planPreview.length - 12} more daily sessions.</div>
              )}
            </div>
          )}
        </form>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!videos.length}
            onClick={handleSubmit}
          >
            Create {planPreview.length ? `${planPreview.length}-Day Course` : 'Course'}
          </button>
        </div>
      </div>
    </div>
  );
}

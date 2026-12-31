import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, Play, SkipForward } from 'lucide-react';
import { formatTime } from '../utils/youtube';

let ytApiPromise = null;
function loadYouTubeIframeApi() {
  if (typeof window === 'undefined') return Promise.reject();
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (!ytApiPromise) {
    ytApiPromise = new Promise((resolve) => {
      const existing = document.getElementById('yt-iframe-api');
      if (!existing) {
        const tag = document.createElement('script');
        tag.id = 'yt-iframe-api';
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (prev) prev();
        resolve(window.YT);
      };
    });
  }
  return ytApiPromise;
}

export default function YouTubePlayer({
  segment,
  onSegmentEnded,
  onDurationDiscovered,
  onProgressTick,
}) {
  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const intervalRef = useRef(null);
  const endedFiredRef = useRef(false);
  const [elapsed, setElapsed] = useState(0);
  const [isReady, setIsReady] = useState(false);

  const segmentLength = Math.max(1, (segment.endSeconds || 0) - (segment.startSeconds || 0));

  useEffect(() => {
    endedFiredRef.current = false;
    setElapsed(0);
    let destroyed = false;

    const cleanupTimer = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    loadYouTubeIframeApi().then((YT) => {
      if (destroyed || !containerRef.current) return;

      if (playerRef.current && playerRef.current.destroy) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
      }

      const mountEl = document.createElement('div');
      containerRef.current.innerHTML = '';
      containerRef.current.appendChild(mountEl);

      playerRef.current = new YT.Player(mountEl, {
        videoId: segment.videoId,
        width: '100%',
        height: '100%',
        playerVars: {
          start: Math.floor(segment.startSeconds || 0),
          end: segment.endSeconds ? Math.floor(segment.endSeconds) : undefined,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: (e) => {
            if (destroyed) return;
            setIsReady(true);
            const dur = e.target.getDuration?.() || 0;
            if (dur > 0 && onDurationDiscovered) {
              onDurationDiscovered(segment.videoId, Math.round(dur));
            }
          },
          onStateChange: (e) => {
            if (destroyed) return;
            if (e.data === YT.PlayerState.PLAYING) {
              cleanupTimer();
              intervalRef.current = setInterval(() => {
                const p = playerRef.current;
                if (!p || !p.getCurrentTime) return;
                const current = p.getCurrentTime();
                const segElapsed = Math.max(0, Math.min(segmentLength, current - (segment.startSeconds || 0)));
                setElapsed(segElapsed);
                if (onProgressTick) onProgressTick(segElapsed / segmentLength);

                if (segment.endSeconds && current >= segment.endSeconds - 0.5 && !endedFiredRef.current) {
                  endedFiredRef.current = true;
                  p.pauseVideo?.();
                  if (onSegmentEnded) onSegmentEnded();
                }
              }, 700);
            } else if (e.data === YT.PlayerState.ENDED) {
              cleanupTimer();
              if (!endedFiredRef.current) {
                endedFiredRef.current = true;
                setElapsed(segmentLength);
                if (onSegmentEnded) onSegmentEnded();
              }
            } else {
              cleanupTimer();
            }
          },
        },
      });
    });

    return () => {
      destroyed = true;
      cleanupTimer();
      if (playerRef.current && playerRef.current.destroy) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
  }, [segment.segmentId, segment.videoId, segment.startSeconds, segment.endSeconds]);

  const pct = Math.min(100, Math.round((elapsed / segmentLength) * 100));
  const youtubeLink = `https://www.youtube.com/watch?v=${segment.videoId}&t=${Math.floor(
    segment.startSeconds || 0
  )}s`;

  return (
    <div>
      <div className="player-wrapper">
        <div ref={containerRef} />
      </div>
      <div className="segment-banner">
        <div style={{ flex: '1 1 260px' }}>
          <div className="row" style={{ gap: 8, marginBottom: 6 }}>
            <span className="pill pill-accent">
              <Clock size={12} />
              {formatTime(segment.startSeconds)} – {formatTime(segment.endSeconds)}
            </span>
            <span className="text-xs muted">
              {isReady ? 'Player ready' : 'Loading YouTube player…'} · Segment progress: {pct}%
            </span>
          </div>
          <div className="progress-bar" style={{ height: 5 }}>
            <div className={`progress-fill ${pct >= 98 ? 'success' : ''}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <a
            href={youtubeLink}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
            title="Open at exact timestamp on YouTube"
          >
            <ExternalLink size={14} /> Open on YT
          </a>
          <button
            type="button"
            className="btn btn-success btn-sm"
            onClick={() => onSegmentEnded && onSegmentEnded()}
          >
            {pct >= 95 ? <CheckCircle2 size={14} /> : <SkipForward size={14} />}
            Finish Lecture
          </button>
        </div>
      </div>
    </div>
  );
}

export function parseYouTubeUrl(input) {
  if (!input || typeof input !== 'string') return { videoId: null, playlistId: null };
  const trimmed = input.trim();

  // Direct 11-char video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return { videoId: trimmed, playlistId: null };
  }

  let url;
  try {
    url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return { videoId: null, playlistId: null };
  }

  const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '');
  let videoId = null;
  let playlistId = url.searchParams.get('list');

  if (host === 'youtu.be') {
    const id = url.pathname.slice(1).split('/')[0];
    if (/^[a-zA-Z0-9_-]{11}$/.test(id)) videoId = id;
  } else if (host.endsWith('youtube.com')) {
    if (url.pathname === '/watch') {
      videoId = url.searchParams.get('v');
    } else if (url.pathname.startsWith('/embed/') || url.pathname.startsWith('/live/') || url.pathname.startsWith('/shorts/')) {
      const parts = url.pathname.split('/');
      if (parts[2] && /^[a-zA-Z0-9_-]{11}$/.test(parts[2])) {
        videoId = parts[2];
      }
    }
  }

  return { videoId, playlistId };
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return `${m}:${pad(s)}`;
}

export function formatDurationHuman(seconds) {
  const total = Math.max(0, Math.round(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.round((total % 3600) / 60);
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${Math.max(1, m)} min`;
}

export function parseDurationInput(str) {
  if (typeof str === 'number') return Math.max(0, Math.round(str));
  if (!str || typeof str !== 'string') return 0;
  const trimmed = str.trim();
  if (/^\d+$/.test(trimmed)) {
    // Plain number interpreted as minutes
    return parseInt(trimmed, 10) * 60;
  }
  const hmMatch = trimmed.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?\s*(?:(\d+)\s*s)?$/i);
  if (hmMatch && (hmMatch[1] || hmMatch[2] || hmMatch[3])) {
    return (
      parseInt(hmMatch[1] || 0, 10) * 3600 +
      parseInt(hmMatch[2] || 0, 10) * 60 +
      parseInt(hmMatch[3] || 0, 10)
    );
  }
  const parts = trimmed.split(':').map((n) => parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

export function getThumbnail(videoId) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

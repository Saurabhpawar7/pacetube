const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
};

function extractJsonAfterMarker(html, marker) {
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const start = html.indexOf('{', idx + marker.length);
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
    } else {
      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(html.slice(start, i + 1));
          } catch {
            return null;
          }
        }
      }
    }
  }
  return null;
}

function parseLengthText(text) {
  if (!text || typeof text !== 'string') return 0;
  const parts = text.trim().split(':').map((n) => parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1) return parts[0];
  return 0;
}

async function fetchYouTubeText(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
  if (!res.ok) throw new Error(`YouTube responded with ${res.status}`);
  return res.text();
}

export async function handler(event) {
  try {
    const params = event.queryStringParameters || {};
    const videoId = params.videoId;
    const playlistId = params.playlistId;

    if (playlistId) {
      const html = await fetchYouTubeText(
        `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`
      );
      const initialData =
        extractJsonAfterMarker(html, 'var ytInitialData =') ||
        extractJsonAfterMarker(html, 'ytInitialData =');

      let title = 'YouTube Playlist';
      let author = '';
      const videos = [];

      if (initialData) {
        title =
          initialData?.metadata?.playlistMetadataRenderer?.title ||
          initialData?.header?.playlistHeaderRenderer?.title?.simpleText ||
          title;
        author =
          initialData?.header?.playlistHeaderRenderer?.ownerText?.runs?.[0]?.text ||
          initialData?.metadata?.playlistMetadataRenderer?.ownerDisplayName ||
          '';

        const tabs = initialData?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
        const contents = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
        for (const section of contents) {
          const items =
            section?.itemSectionRenderer?.contents?.[0]?.playlistVideoListRenderer?.contents || [];
          for (const item of items) {
            const v = item?.playlistVideoRenderer;
            if (!v?.videoId) continue;
            const vTitle =
              v.title?.runs?.map((r) => r.text).join('') ||
              v.title?.simpleText ||
              `Video ${videos.length + 1}`;
            const lenSec =
              parseInt(v.lengthSeconds, 10) || parseLengthText(v.lengthText?.simpleText) || 0;
            videos.push({
              id: v.videoId,
              title: vTitle,
              durationSeconds: lenSec,
              thumbnail: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
            });
          }
        }
      }

      return {
        statusCode: 200,
        headers: JSON_HEADERS,
        body: JSON.stringify({ type: 'playlist', playlistId, title, author, videos }),
      };
    }

    if (videoId) {
      const html = await fetchYouTubeText(
        `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
      );
      const playerResp =
        extractJsonAfterMarker(html, 'var ytInitialPlayerResponse =') ||
        extractJsonAfterMarker(html, 'ytInitialPlayerResponse =');

      const details = playerResp?.videoDetails;
      const title = details?.title || 'YouTube Video';
      const author = details?.author || '';
      const durationSeconds = parseInt(details?.lengthSeconds, 10) || 0;
      const shortDescription = details?.shortDescription || '';

      return {
        statusCode: 200,
        headers: JSON_HEADERS,
        body: JSON.stringify({
          type: 'video',
          title,
          author,
          videos: [
            {
              id: videoId,
              title,
              durationSeconds,
              description: shortDescription.slice(0, 1200),
              thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            },
          ],
        }),
      };
    }

    return {
      statusCode: 400,
      headers: JSON_HEADERS,
      body: JSON.stringify({ error: 'Provide videoId or playlistId' }),
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers: JSON_HEADERS,
      body: JSON.stringify({ error: err.message || 'Failed to fetch from YouTube' }),
    };
  }
}

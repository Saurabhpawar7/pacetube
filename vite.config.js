import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function extractJsonAfterMarker(html, marker) {
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  let start = html.indexOf('{', idx + marker.length);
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

function decodeHtmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 2 * 1024 * 1024) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function youtubeProxyPlugin() {
  return {
    name: 'youtube-proxy-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url) return next();

        if (req.url === '/api/nvidia/models' && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const authHeader = req.headers.authorization || '';
            const apiKey = authHeader.replace(/^Bearer\s+/i, '').trim();
            if (!apiKey) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: 'Missing NVIDIA API key' }));
              return;
            }
            const upstream = await fetch('https://integrate.api.nvidia.com/v1/models', {
              headers: { Authorization: `Bearer ${apiKey}` },
            });
            const text = await upstream.text();
            res.statusCode = upstream.status;
            res.end(text);
          } catch (err) {
            res.statusCode = 502;
            res.end(JSON.stringify({ error: err.message || 'Failed to load NVIDIA models' }));
          }
          return;
        }

        if (req.url === '/api/nvidia/chat' && req.method === 'POST') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const raw = await readRequestBody(req);
            const payload = JSON.parse(raw || '{}');
            const authHeader = req.headers.authorization || '';
            const apiKey =
              authHeader.replace(/^Bearer\s+/i, '').trim() || (payload.apiKey || '').trim();

            if (!apiKey) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: 'Missing NVIDIA API key' }));
              return;
            }

            const upstream = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`,
              },
              body: JSON.stringify({
                model: payload.model || 'meta/llama-3.3-70b-instruct',
                messages: payload.messages || [],
                temperature: payload.temperature ?? 0.3,
                max_tokens: payload.max_tokens ?? 2048,
              }),
            });

            const text = await upstream.text();
            res.statusCode = upstream.status;
            res.end(text);
          } catch (err) {
            res.statusCode = 502;
            res.end(JSON.stringify({ error: err.message || 'NVIDIA API proxy error' }));
          }
          return;
        }

        if (!req.url.startsWith('/api/yt/')) return next();

        res.setHeader('Content-Type', 'application/json');
        const urlObj = new URL(req.url, 'http://localhost');

        try {
          if (urlObj.pathname === '/api/yt/resolve') {
            const videoId = urlObj.searchParams.get('videoId');
            const playlistId = urlObj.searchParams.get('playlistId');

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
                const contents =
                  tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
                for (const section of contents) {
                  const items =
                    section?.itemSectionRenderer?.contents?.[0]?.playlistVideoListRenderer
                      ?.contents || [];
                  for (const item of items) {
                    const v = item?.playlistVideoRenderer;
                    if (!v?.videoId) continue;
                    const vTitle =
                      v.title?.runs?.map((r) => r.text).join('') ||
                      v.title?.simpleText ||
                      `Video ${videos.length + 1}`;
                    const lenSec =
                      parseInt(v.lengthSeconds, 10) ||
                      parseLengthText(v.lengthText?.simpleText) ||
                      0;
                    videos.push({
                      id: v.videoId,
                      title: vTitle,
                      durationSeconds: lenSec,
                      thumbnail: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
                    });
                  }
                }
              }

              res.statusCode = 200;
              res.end(JSON.stringify({ type: 'playlist', playlistId, title, author, videos }));
              return;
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

              res.statusCode = 200;
              res.end(
                JSON.stringify({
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
                })
              );
              return;
            }

            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Provide videoId or playlistId' }));
            return;
          }

          if (urlObj.pathname === '/api/yt/transcript') {
            const videoId = urlObj.searchParams.get('videoId');
            if (!videoId) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: 'Missing videoId' }));
              return;
            }
            const html = await fetchYouTubeText(
              `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
            );
            const playerResp =
              extractJsonAfterMarker(html, 'var ytInitialPlayerResponse =') ||
              extractJsonAfterMarker(html, 'ytInitialPlayerResponse =');
            const tracks =
              playerResp?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
            if (!tracks.length) {
              res.statusCode = 200;
              res.end(JSON.stringify({ segments: [], message: 'No captions available' }));
              return;
            }
            const preferred =
              tracks.find((t) => t.languageCode === 'en') ||
              tracks.find((t) => t.languageCode?.startsWith('en')) ||
              tracks[0];
            const xml = await fetchYouTubeText(preferred.baseUrl);
            const segments = [];
            const regex = /<text start="([^"]+)" dur="([^"]+)"[^>]*>([\s\S]*?)<\/text>/g;
            let match;
            while ((match = regex.exec(xml)) !== null) {
              segments.push({
                start: parseFloat(match[1]),
                duration: parseFloat(match[2]),
                text: decodeHtmlEntities(match[3]).replace(/\s+/g, ' ').trim(),
              });
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ language: preferred.languageCode, segments }));
            return;
          }

          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'Unknown API endpoint' }));
        } catch (err) {
          res.statusCode = 502;
          res.end(JSON.stringify({ error: err.message || 'Failed to fetch from YouTube' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), youtubeProxyPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
});

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'Method not allowed. Use POST.' }),
    };
  }

  try {
    const payload = JSON.parse(event.body || '{}');
    const authHeader = event.headers?.authorization || event.headers?.Authorization || '';
    const apiKey =
      authHeader.replace(/^Bearer\s+/i, '').trim() || (payload.apiKey || '').trim();

    if (!apiKey) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: 'Missing NVIDIA API key' }),
      };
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
    return {
      statusCode: upstream.status,
      headers: CORS_HEADERS,
      body: text,
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: err.message || 'NVIDIA API proxy error' }),
    };
  }
}

// Vercel serverless proxy to the Anthropic API.
// The API key AND the Amo ES MCP url stay on the server — never in the browser.
//
// Required Environment Variables (Vercel → Settings → Environment Variables):
//   ANTHROPIC_API_KEY  — your Anthropic key
//   AMO_ES_MCP_URL     — https://amo-es-mcp-prod.amomama.xyz/<secret>/mcp
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: { message: 'Method not allowed' } });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({
      error: { message: 'ANTHROPIC_API_KEY is not set in this project\'s Environment Variables.' }
    });
  }
  try {
    const { use_amo_es, use_web_fetch, ...payload } = req.body || {};
    const headers = {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    };
    const betas = [];
    // The photo finder reads Getty Images pages with Anthropic's web fetch tool,
    // which is still a beta feature and needs its own header.
    if (use_web_fetch) betas.push('web-fetch-2025-09-10');
    // Attach the Elasticsearch MCP server only for the archive lookup call.
    if (use_amo_es) {
      if (!process.env.AMO_ES_MCP_URL) {
        return res.status(500).json({
          error: { message: 'AMO_ES_MCP_URL is not set in this project\'s Environment Variables.' }
        });
      }
      payload.mcp_servers = [
        { type: 'url', url: process.env.AMO_ES_MCP_URL, name: 'amo-es' }
      ];
      betas.push('mcp-client-2025-04-04');
    }
    if (betas.length) headers['anthropic-beta'] = betas.join(',');
    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    const data = await upstream.json();
    return res.status(upstream.status).json(data);
  } catch (err) {
    return res.status(500).json({ error: { message: err.message } });
  }
}

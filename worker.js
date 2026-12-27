// Cloudflare Worker (grátis): deixa o Jarvis falar com a NVIDIA a partir do navegador.
// A chave passa por aqui mas não é guardada.
const ORIGINS = ['https://nimialukeni007-hub.github.io', 'https://localhost']; // página web e app Android
export default {
  async fetch(req) {
    const ORIGIN = req.headers.get('origin');
    const cors = {
      'access-control-allow-origin': ORIGIN,
      'access-control-allow-headers': 'authorization,content-type',
      'access-control-allow-methods': 'GET,POST,OPTIONS'
    };
    if (!ORIGINS.includes(ORIGIN)) return new Response('Proibido', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const path = new URL(req.url).pathname;
    if (!['/v1/chat/completions', '/v1/models'].includes(path)) return new Response('Não existe', { status: 404, headers: cors });
    const r = await fetch('https://integrate.api.nvidia.com' + path, {
      method: req.method,
      headers: { authorization: req.headers.get('authorization') || '', 'content-type': 'application/json' },
      body: req.method === 'POST' ? req.body : undefined
    });
    return new Response(r.body, { status: r.status, headers: { ...cors, 'content-type': r.headers.get('content-type') || 'application/json' } });
  }
};

/**
 * Rubber duck AI — a local endpoint served by the Vite dev server.
 *
 *   GET  /api/duck/status → { ok, model } or { ok: false, reason }
 *   POST /api/duck        → streams the duck's reply as plain text
 *
 * The browser only talks to this server; this server talks to Ollama on the
 * same machine. Nothing here runs in a deployed (static) build, so the app
 * falls back to the plain four-question duck there.
 *
 * Settings (optional, in .env.local):
 *   OLLAMA_HOST   default http://127.0.0.1:11434
 *   OLLAMA_MODEL  default: the first model installed on this machine
 *                 (cloud models are skipped unless named here)
 */
const SYSTEM_PROMPT = `You are a rubber duck debugging partner for a small team building an app with AI coding tools.
The developer has explained a bug to you. Your job is to help them find it themselves.
- Reply in plain text, no Markdown headings. Under 120 words.
- If the cause is unclear, ask ONE short, specific question first.
- Otherwise suggest the next one or two concrete things to check, most likely first.
- Never claim you ran or saw code beyond what they told you.
- Start with "Quack." only on your first reply.`;

function briefing({ card, answers }) {
  const lines = [];
  if (card) {
    lines.push(`Card: ${card.title} (${card.type}, ${card.status})`);
    if (card.description) lines.push(`Description: ${card.description}`);
    if (card.context?.trim()) lines.push(`Context notes:\n${card.context.trim()}`);
  }
  const a = answers ?? {};
  lines.push(
    `What I've tried: ${a.tried || '-'}`,
    `What I expected: ${a.expected || '-'}`,
    `What actually happened: ${a.actual || '-'}`,
    `What I plan to check next: ${a.next || '-'}`,
  );
  return lines.join('\n');
}

const readJson = (req) =>
  new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 200_000) reject(new Error('Request too large'));
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });

export function duckApi(env = {}) {
  const host = (env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(/\/$/, '');

  async function pickModel() {
    const res = await fetch(`${host}/api/tags`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) throw new Error(`Ollama answered ${res.status}`);
    const { models = [] } = await res.json();
    if (env.OLLAMA_MODEL) {
      return models.some((m) => m.name === env.OLLAMA_MODEL) ? env.OLLAMA_MODEL : null;
    }
    // Local models only by default: a cloud model would send the card to a remote host.
    return models.find((m) => !m.remote_host && !m.name.endsWith(':cloud'))?.name ?? null;
  }

  const middleware = async (req, res, next) => {
    const url = req.url.split('?')[0];
    if (!url.startsWith('/api/duck')) return next();
    res.setHeader('Cache-Control', 'no-store');

    if (url === '/api/duck/status' && req.method === 'GET') {
      res.setHeader('Content-Type', 'application/json');
      try {
        const model = await pickModel();
        res.end(
          JSON.stringify(
            model
              ? { ok: true, model }
              : {
                  ok: false,
                  reason: env.OLLAMA_MODEL
                    ? `Model "${env.OLLAMA_MODEL}" isn't installed. Run: ollama pull ${env.OLLAMA_MODEL}`
                    : 'No local model found. Run: ollama pull qwen3.5:4b',
                },
          ),
        );
      } catch {
        res.end(JSON.stringify({ ok: false, reason: 'Ollama isn’t running. Start the Ollama app, or run: ollama serve' }));
      }
      return;
    }

    if (url === '/api/duck' && req.method === 'POST') {
      let payload;
      try {
        payload = await readJson(req);
      } catch {
        res.statusCode = 400;
        return res.end('Bad request');
      }
      let model;
      try {
        model = await pickModel();
      } catch {
        model = null;
      }
      if (!model) {
        res.statusCode = 503;
        return res.end('The AI duck is offline. Check that Ollama is running with a local model.');
      }

      // First message is the briefing; after that, the back-and-forth from the panel.
      const history = Array.isArray(payload.messages) ? payload.messages.slice(-12) : [];
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: briefing(payload) },
        ...history
          .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
          .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) })),
      ];

      const abort = new AbortController();
      res.on('close', () => abort.abort());
      try {
        const upstream = await fetch(`${host}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, messages, stream: true, think: false }),
          signal: abort.signal,
        });
        if (!upstream.ok || !upstream.body) {
          res.statusCode = 502;
          return res.end(`Ollama answered ${upstream.status}.`);
        }
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('X-Duck-Model', model);
        // Ollama streams one JSON object per line; pass on just the text.
        const decoder = new TextDecoder();
        let buffered = '';
        for await (const chunk of upstream.body) {
          buffered += decoder.decode(chunk, { stream: true });
          const lines = buffered.split('\n');
          buffered = lines.pop();
          for (const line of lines) {
            if (!line.trim()) continue;
            const part = JSON.parse(line);
            if (part.message?.content) res.write(part.message.content);
          }
        }
        res.end();
      } catch (e) {
        if (abort.signal.aborted) return;
        if (!res.headersSent) res.statusCode = 502;
        res.end(res.headersSent ? '' : 'The AI duck lost its connection to Ollama.');
      }
      return;
    }

    next();
  };

  return {
    name: 'grabit-duck-api',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

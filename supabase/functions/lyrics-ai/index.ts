// Spotiroh — paroles automatiques : transcrit la voix d'un son (Whisper) et renvoie des segments horodatés.
// Réservé aux admins. La clé du service se met dans les secrets Supabase :
//   TRANSCRIBE_API_KEY   (clé Groq « gsk_… » ou OpenAI « sk-… »)
//   TRANSCRIBE_PROVIDER  (facultatif : "groq" ou "openai" ; deviné d'après la clé sinon)
// Rien n'est écrit en base ici : l'app enregistre le résultat dans la table lyrics (droits admin habituels).
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const MAX_BYTES = 24 * 1024 * 1024;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const auth = req.headers.get('Authorization') || '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await sb.auth.getUser();
    if (!u?.user) return json({ error: 'auth' }, 401);
    const { data: admin } = await sb.rpc('is_admin');
    if (admin !== true) return json({ error: 'admin' }, 403);

    const key = Deno.env.get('TRANSCRIBE_API_KEY');
    if (!key) return json({ error: 'nokey' }, 503);
    const provider = (Deno.env.get('TRANSCRIBE_PROVIDER') || (key.startsWith('gsk_') ? 'groq' : 'openai')).toLowerCase();

    const body = await req.json().catch(() => ({}));
    const trackId = String(body.track_id || '');
    if (!/^[0-9a-f-]{36}$/i.test(trackId)) return json({ error: 'track' }, 400);
    const { data: t } = await sb.from('tracks').select('id,title,audio_url').eq('id', trackId).maybeSingle();
    if (!t?.audio_url) return json({ error: 'track' }, 404);

    // le fichier doit venir du stockage Supabase du projet ou du site lui-même (pas d'URL arbitraire)
    const site = Deno.env.get('SITE_URL') || 'https://spotiroh.netlify.app/';
    const src = new URL(t.audio_url, site);
    const allowed = [new URL(Deno.env.get('SUPABASE_URL')!).host, new URL(site).host];
    if (src.protocol !== 'https:' || !allowed.includes(src.host)) return json({ error: 'source' }, 400);
    const audio = await fetch(src.href);
    if (!audio.ok) return json({ error: 'audio', status: audio.status }, 502);
    const blob = await audio.blob();
    if (blob.size > MAX_BYTES) return json({ error: 'size' }, 413);

    const fd = new FormData();
    const ext = (src.pathname.split('.').pop() || 'm4a').slice(0, 5);
    fd.append('file', blob, 'son.' + ext);
    fd.append('model', provider === 'groq' ? 'whisper-large-v3' : 'whisper-1');
    fd.append('response_format', 'verbose_json');
    fd.append('timestamp_granularities[]', 'segment');
    fd.append('language', String(body.language || 'fr').slice(0, 5));
    fd.append('temperature', '0');
    fd.append('prompt', `Paroles d'un morceau de rap français. Titre : ${String(t.title).slice(0, 80)}.`);
    const endpoint = provider === 'groq' ? 'https://api.groq.com/openai/v1/audio/transcriptions' : 'https://api.openai.com/v1/audio/transcriptions';
    const r = await fetch(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: fd });
    if (!r.ok) return json({ error: 'provider', status: r.status, detail: (await r.text()).slice(0, 300) }, 502);
    const out = await r.json();
    const segments = (out.segments || []).map((s: any) => ({ start: s.start, end: s.end, text: s.text, nsp: s.no_speech_prob, lp: s.avg_logprob }));
    return json({ provider, duration: out.duration ?? null, segments });
  } catch (e) {
    return json({ error: 'server', detail: String(e).slice(0, 200) }, 500);
  }
});

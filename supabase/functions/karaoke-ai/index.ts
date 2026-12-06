// Spotiroh — karaoké : crée la version sans voix d'un son (séparation IA Demucs, via Replicate).
// Réservé aux admins. La clé du service se met dans les secrets Supabase :
//   REPLICATE_API_TOKEN   (jeton Replicate « r8_… »)
// Deux appels : { action: 'start', track_id } lance la séparation et renvoie son id ;
//               { action: 'check', id, track_id } renvoie l'avancement ; une fois prête, la version sans voix
//               est copiée dans le stockage (music/karaoke/<id>.mp3) et notée dans site_settings (clé « karaoke »).
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
// ryan5453/demucs (Demucs v4, « htdemucs ») — version publiée sur Replicate
const VERSION = 'ff5ad47d2685b27c0f820ee134c4394140804f08fa755cb20c846459faa4b337';
const MAX_BYTES = 80 * 1024 * 1024;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const auth = req.headers.get('Authorization') || '';
    const url = Deno.env.get('SUPABASE_URL')!;
    const sb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await sb.auth.getUser();
    if (!u?.user) return json({ error: 'auth' }, 401);
    const { data: admin } = await sb.rpc('is_admin');
    if (admin !== true) return json({ error: 'admin' }, 403);

    const key = Deno.env.get('REPLICATE_API_TOKEN');
    if (!key) return json({ error: 'nokey' }, 503);

    const body = await req.json().catch(() => ({}));
    const trackId = String(body.track_id || '');
    if (!/^[0-9a-f-]{36}$/i.test(trackId)) return json({ error: 'track' }, 400);
    const { data: t } = await sb.from('tracks').select('id,title,audio_url').eq('id', trackId).maybeSingle();
    if (!t?.audio_url) return json({ error: 'track' }, 404);
    const H = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

    if (body.action === 'start') {
      // le fichier doit venir du stockage Supabase du projet ou du site lui-même (pas d'URL arbitraire)
      const site = Deno.env.get('SITE_URL') || 'https://spotiroh.netlify.app/';
      const src = new URL(t.audio_url, site);
      const allowed = [new URL(url).host, new URL(site).host];
      if (src.protocol !== 'https:' || !allowed.includes(src.host)) return json({ error: 'source' }, 400);
      const r = await fetch('https://api.replicate.com/v1/predictions', {
        method: 'POST', headers: H,
        body: JSON.stringify({ version: VERSION, input: { audio: src.href, isolate_stem: 'vocals', format: 'mp3' } }),
      });
      if (!r.ok) {
        const detail = (await r.text()).slice(0, 300);
        console.error('replicate start', r.status, detail); // visible dans les journaux de la fonction (jamais la clé)
        return json({ error: 'provider', status: r.status, detail }, 502);
      }
      const p = await r.json();
      return json({ id: p.id, status: p.status });
    }

    if (body.action === 'check') {
      const id = String(body.id || '');
      if (!/^[a-z0-9]{8,64}$/i.test(id)) return json({ error: 'id' }, 400);
      const r = await fetch(`https://api.replicate.com/v1/predictions/${id}`, { headers: H });
      if (!r.ok) { console.error('replicate check', r.status); return json({ error: 'provider', status: r.status }, 502); }
      const p = await r.json();
      if (p.status === 'failed' || p.status === 'canceled') return json({ status: 'failed', detail: String(p.error || '').slice(0, 300) });
      if (p.status !== 'succeeded') return json({ status: 'running', step: p.status });
      const out = p.output && p.output.no_vocals;
      if (!out) return json({ status: 'failed', detail: 'no_vocals absent' });
      const o = new URL(out);
      if (o.protocol !== 'https:' || !(o.host === 'replicate.delivery' || o.host.endsWith('.replicate.delivery'))) return json({ error: 'source' }, 400);
      const f = await fetch(o.href);
      if (!f.ok) return json({ error: 'audio', status: f.status }, 502);
      const bytes = new Uint8Array(await f.arrayBuffer());
      if (bytes.byteLength > MAX_BYTES) return json({ error: 'size' }, 413);
      // écriture avec la clé serveur (jamais exposée au navigateur)
      const svc = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const path = `karaoke/${trackId}.mp3`;
      const up = await svc.storage.from('music').upload(path, bytes, { contentType: 'audio/mpeg', upsert: true, cacheControl: '31536000' });
      if (up.error) return json({ error: 'storage', detail: up.error.message }, 500);
      const pub = svc.storage.from('music').getPublicUrl(path).data.publicUrl + '?v=' + Date.now();
      const { data: cur } = await svc.from('site_settings').select('value').eq('key', 'karaoke').maybeSingle();
      const value = { ...(cur?.value || {}), ids: { ...((cur?.value || {}).ids || {}), [trackId]: { url: pub, at: new Date().toISOString() } } };
      const w = await svc.from('site_settings').upsert({ key: 'karaoke', value, updated_at: new Date().toISOString() });
      if (w.error) return json({ error: 'settings', detail: w.error.message }, 500);
      return json({ status: 'done', url: pub });
    }
    return json({ error: 'action' }, 400);
  } catch (e) {
    return json({ error: 'server', detail: String(e).slice(0, 200) }, 500);
  }
});

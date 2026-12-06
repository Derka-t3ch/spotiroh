// Spotiroh — envoi des notifications push (déjà déployée sur Supabase sous le nom « push »).
// Appelée par la base à chaque nouvelle notification ({ id }). Elle relit la notif elle-même
// et ne l'envoie qu'une fois (pushed_at), donc pas besoin de secret partagé.
// { init: true } renvoie la clé publique (et crée les clés VAPID au tout premier appel).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import webpush from 'npm:web-push@3.6.7';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

let KEYS: { public_key: string; private_key: string } | null = null;
async function keys() {
  if (KEYS) return KEYS;
  const { data } = await sb.from('push_keys').select('public_key,private_key').eq('id', 1).maybeSingle();
  if (data) return (KEYS = data);
  const k = webpush.generateVAPIDKeys();
  const ins = await sb.from('push_keys').insert({ id: 1, public_key: k.publicKey, private_key: k.privateKey });
  if (ins.error) { const { data: again } = await sb.from('push_keys').select('public_key,private_key').eq('id', 1).single(); return (KEYS = again!); }
  await sb.from('site_settings').upsert({ key: 'push', value: { publicKey: k.publicKey }, updated_at: new Date().toISOString() });
  return (KEYS = { public_key: k.publicKey, private_key: k.privateKey });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    const k = await keys();
    if (body.init) return json({ publicKey: k.public_key });
    const id = Number(body.id);
    if (!id) return json({ error: 'id manquant' }, 400);
    webpush.setVapidDetails('https://spotiroh.netlify.app', k.public_key, k.private_key);
    const { data: n } = await sb.from('notifications').update({ pushed_at: new Date().toISOString() }).eq('id', id).is('pushed_at', null).select('*').maybeSingle();
    if (!n) return json({ skipped: true });
    const { data: subs } = await sb.from('push_subscriptions').select('*').eq('user_id', n.user_id);
    if (!subs || !subs.length) return json({ sent: 0 });
    const { count } = await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', n.user_id).eq('read', false);
    const payload = JSON.stringify({ title: n.title, body: n.body || '', url: n.link || '#/', tag: n.kind + '-' + n.id, kind: n.kind, badge: count || 0 });
    let sent = 0;
    await Promise.all(subs.map(async (s: any) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: 'normal' });
        sent++;
      } catch (e: any) {
        if (e && (e.statusCode === 404 || e.statusCode === 410)) await sb.from('push_subscriptions').delete().eq('id', s.id);
        else console.error('push', e && e.statusCode, e && e.body);
      }
    }));
    return json({ sent });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});

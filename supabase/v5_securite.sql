-- ════════════════════════════════════════════════════════════════════════════
-- Spotiroh V5 — renforcement de la sécurité (appliqué le 6 décembre 2026)
--
-- 1. Écoutes : plus aucune écriture directe dans « plays ». Seule la fonction
--    validate_listen() compte une écoute, après un vrai temps d'écoute mesuré
--    par le serveur. (Reprend v4_lockdown.sql : plus aucun client V3 depuis le
--    4 décembre, dernière écoute « legacy » à 21:02.)
-- 2. Fonctions de déclencheur : jamais appelables depuis l'API (elles restent
--    déclenchées normalement par la base).
-- 3. Fonctions réservées aux comptes connectés (admin, stats d'artiste, Rewind,
--    compte créateur) : retirées aux visiteurs anonymes. Elles vérifiaient déjà
--    les droits à l'intérieur ; ceci ferme la porte en amont.
-- 4. tier_ok : chemin de recherche figé (alerte « search_path mutable »).
-- ════════════════════════════════════════════════════════════════════════════

begin;

-- 1. écoutes
drop policy if exists "compter une écoute" on public.plays;
revoke insert on public.plays from anon, authenticated;

-- 2. fonctions de déclencheur
revoke execute on function
  public.trg_awards_likes(), public.trg_awards_tracks(), public.trg_notify_badge(),
  public.trg_notify_follow(), public.trg_notify_friends(), public.trg_notify_pl_member(),
  public.trg_notify_tracks(), public.trg_notify_tracks_insert(), public.trg_push_notification()
  from public, anon, authenticated;

-- 3. réservé aux comptes connectés
revoke execute on function
  public.admin_broadcast(text, text, text), public.admin_send(text, uuid, text, text, text),
  public.push_stats(), public.recompute_awards(), public.claim_creator(),
  public.artist_stats(uuid, integer), public.my_rewind(integer)
  from public, anon;
grant execute on function
  public.admin_broadcast(text, text, text), public.admin_send(text, uuid, text, text, text),
  public.push_stats(), public.recompute_awards(), public.claim_creator(),
  public.artist_stats(uuid, integer), public.my_rewind(integer)
  to authenticated;

-- 4. chemin de recherche
alter function public.tier_ok(public.award_tiers, bigint, bigint) set search_path = public;

commit;

-- ─── Retour arrière (si besoin) ──────────────────────────────────────────────
-- grant insert on public.plays to anon, authenticated;
-- create policy "compter une écoute" on public.plays for insert with check (
--   (user_id is null or user_id = auth.uid()) and exists (
--     select 1 from public.tracks t where t.id = plays.track_id and t.status = 'approved'
--       and (t.release_at is null or t.release_at <= now())));
-- grant execute on function public.admin_broadcast(text, text, text), public.admin_send(text, uuid, text, text, text),
--   public.push_stats(), public.recompute_awards(), public.claim_creator(), public.artist_stats(uuid, integer),
--   public.my_rewind(integer) to anon;

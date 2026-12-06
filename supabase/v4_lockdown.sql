-- ════════════════════════════════════════════════════════════════════════════
-- Spotiroh V4 — phase 2 (optionnelle) : verrouillage complet du comptage
--
-- À lancer quand plus aucun client V3 ne tourne (le service worker V4 remplace
-- la V3 au prochain chargement ; attendre 1 à 2 semaines est prudent).
-- Effet : une écoute ne peut plus être comptée QUE par validate_listen(),
-- c'est-à-dire après un vrai temps d'écoute mesuré par le serveur.
-- ════════════════════════════════════════════════════════════════════════════

begin;

drop policy if exists "compter une écoute" on public.plays;
revoke insert on public.plays from anon, authenticated;

commit;

-- ─── Retour arrière (si besoin) ──────────────────────────────────────────────
-- grant insert on public.plays to anon, authenticated;
-- create policy "compter une écoute" on public.plays for insert with check (
--   (user_id is null or user_id = auth.uid()) and exists (
--     select 1 from public.tracks t where t.id = plays.track_id and t.status = 'approved'
--       and (t.release_at is null or t.release_at <= now())));

-- ─── Aperçu (lecture seule) des écoutes historiques suspectes ────────────────
-- Écoutes d'un même compte sur un même son à moins de 60 s d'intervalle :
-- select count(*) from (
--   select p.id, p.created_at - lag(p.created_at) over (partition by p.user_id, p.track_id order by p.created_at) gap
--   from public.plays p where p.user_id is not null
-- ) x where gap < interval '60 seconds';

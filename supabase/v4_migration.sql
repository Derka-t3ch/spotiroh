-- ════════════════════════════════════════════════════════════════════════════
-- Spotiroh V4 — migration serveur
--   1. Écoutes validées côté serveur (sessions d'écoute + horloge serveur)
--   2. Garde rétrocompatible sur l'ancien INSERT direct (les clients V3 restent
--      fonctionnels, mais ne peuvent plus gonfler les compteurs)
--   3. Classements par période (24 h / 7 j / 30 j) avec tendance
--   4. Colonnes d'analyse audio (features) et genre pour l'IA et le Blind Test
--
-- Idempotente : peut être rejouée sans risque. Ne supprime aucune donnée.
-- À exécuter dans Supabase → SQL Editor (ou via la CLI). Voir LISEZMOI-V4.md.
-- ════════════════════════════════════════════════════════════════════════════

begin;

-- ─── 1. Colonnes ─────────────────────────────────────────────────────────────
alter table public.plays  add column if not exists source     text not null default 'legacy'; -- 'legacy' (insert direct) | 'v4' (RPC validée)
alter table public.plays  add column if not exists session_id uuid;
alter table public.plays  add column if not exists fp         text;                           -- empreinte auditeur (u:<uid> ou ip:<hash>)
create index if not exists plays_track_created on public.plays (track_id, created_at desc);
create index if not exists plays_fp_created    on public.plays (fp, created_at desc) where fp is not null;
create index if not exists plays_created       on public.plays (created_at desc);

alter table public.tracks add column if not exists features jsonb; -- {v, lufs, lra, peak, onset, zcr, bpm, chorus, dur}
alter table public.tracks add column if not exists genre    text;

-- L'API n'a jamais besoin de modifier ou d'effacer une écoute.
revoke update, delete, truncate on public.plays from anon, authenticated;

-- ─── 2. Empreinte d'auditeur ─────────────────────────────────────────────────
-- Compte connecté : son id. Sinon : hash salé de l'IP (jamais stockée en clair).
create or replace function public.listener_fp() returns text
language plpgsql stable security definer set search_path = public as $$
declare h json; ip text;
begin
  if auth.uid() is not null then return 'u:' || auth.uid()::text; end if;
  begin h := nullif(current_setting('request.headers', true), '')::json; exception when others then h := null; end;
  ip := trim(coalesce(h->>'cf-connecting-ip', h->>'x-real-ip', split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1), ''));
  if ip = '' then return 'anon'; end if;
  return 'ip:' || md5('spotiroh-v4/' || ip);
end $$;
revoke execute on function public.listener_fp() from public, anon, authenticated;

-- ─── 3. Seuil d'écoute (identique au client : js/v4/listen-guard.js) ───────────
-- 30 s max ; sons courts : 50 % à 75 % de la durée, sans palier.
create or replace function public.listen_threshold(d numeric) returns numeric
language sql immutable set search_path = pg_catalog, public as $$
  select least(30, greatest(0.5 * coalesce(nullif(d, 0), 180), least(0.75 * coalesce(nullif(d, 0), 180), 20)));
$$;

-- ─── 4. Sessions d'écoute ────────────────────────────────────────────────────
create table if not exists public.listen_sessions (
  id           uuid primary key default gen_random_uuid(),
  track_id     uuid not null references public.tracks(id) on delete cascade,
  user_id      uuid,
  fp           text not null,
  source       text,
  started_at   timestamptz not null default now(),
  validated_at timestamptz,
  result       text            -- null = en cours ; 'counted' ; ou raison du filtrage
);
create index if not exists listen_sessions_fp      on public.listen_sessions (fp, started_at desc);
create index if not exists listen_sessions_started on public.listen_sessions (started_at desc);
alter table public.listen_sessions enable row level security;  -- aucune policy : accès uniquement via les fonctions ci-dessous
revoke all on public.listen_sessions from anon, authenticated;

-- Compteur des tentatives filtrées (visibilité admin, sans données personnelles)
create table if not exists public.listen_drops (
  day    date not null default current_date,
  reason text not null,
  n      int  not null default 0,
  primary key (day, reason)
);
alter table public.listen_drops enable row level security;
revoke all on public.listen_drops from anon, authenticated;

create or replace function public.log_drop(r text) returns void
language sql security definer set search_path = public as $$
  insert into public.listen_drops (day, reason, n) values (current_date, r, 1)
  on conflict (day, reason) do update set n = listen_drops.n + 1;
$$;
revoke execute on function public.log_drop(text) from public, anon, authenticated;

-- Règles communes (mêmes valeurs que listen-guard.js) → null si OK, sinon la raison
create or replace function public.listen_rule_violation(p_fp text, p_track uuid) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  if p_fp is null or p_fp = 'anon' then
    -- pas d'empreinte exploitable : seule la limite globale s'applique
    null;
  else
    if exists (select 1 from public.plays where fp = p_fp and created_at > now() - interval '10 seconds') then return 'burst'; end if;
    if (select count(*) from public.plays where fp = p_fp and track_id = p_track and created_at > now() - interval '1 hour') >= 3 then return 'loop-hour'; end if;
    if (select count(*) from public.plays where fp = p_fp and track_id = p_track and created_at > now() - interval '24 hours') >= 8 then return 'loop-day'; end if;
    if (select count(*) from public.plays where fp = p_fp and created_at > now() - interval '24 hours') >= 300 then return 'daily-cap'; end if;
  end if;
  -- garde-fou global pour les écoutes anonymes (rotation d'IP) : 40 / son / heure
  if (p_fp is null or p_fp not like 'u:%')
     and (select count(*) from public.plays where track_id = p_track and user_id is null and created_at > now() - interval '1 hour') >= 40 then
    return 'rate';
  end if;
  return null;
end $$;
revoke execute on function public.listen_rule_violation(text, uuid) from public, anon, authenticated;

-- Ouvre une session au début de la lecture. Renvoie son id (ou null si refusé).
create or replace function public.start_listen(p_track uuid, p_source text default null) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare v_fp text := public.listener_fp(); v_id uuid;
begin
  if not exists (select 1 from public.tracks t where t.id = p_track and t.status = 'approved'
                 and (t.release_at is null or t.release_at <= now())) then
    return null;
  end if;
  -- anti-script : 20 ouvertures de session par minute et par auditeur
  if v_fp <> 'anon' and (select count(*) from public.listen_sessions
                         where fp = v_fp and started_at > now() - interval '1 minute') >= 20 then
    perform public.log_drop('session-rate');
    return null;
  end if;
  insert into public.listen_sessions (track_id, user_id, fp, source)
  values (p_track, auth.uid(), v_fp, left(p_source, 24))
  returning id into v_id;
  -- ménage opportuniste (sessions de plus de 3 jours)
  if random() < 0.02 then delete from public.listen_sessions where started_at < now() - interval '3 days'; end if;
  return v_id;
end $$;

-- Valide une session quand le client a réellement écouté le seuil.
-- L'horloge du serveur fait foi : impossible de valider plus vite que le seuil.
create or replace function public.validate_listen(p_session uuid, p_listened_ms int default 0) returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  v_fp   text := public.listener_fp();
  s      public.listen_sessions;
  v_dur  numeric;
  v_thr  numeric;
  v_why  text;
  v_conc int;
begin
  select * into s from public.listen_sessions where id = p_session for update;
  if not found or s.fp <> v_fp then return json_build_object('counted', false, 'reason', 'session'); end if;
  if s.result is not null then return json_build_object('counted', s.result = 'counted', 'reason', 'already'); end if;

  select coalesce(t.duration, 180) into v_dur from public.tracks t where t.id = s.track_id;
  v_thr := public.listen_threshold(v_dur);

  -- trop tôt : on ne ferme pas la session, le client pourra réessayer
  if coalesce(p_listened_ms, 0) < v_thr * 1000 then return json_build_object('counted', false, 'reason', 'too-short', 'retry', true); end if;
  if extract(epoch from now() - s.started_at) < v_thr * 0.9 then return json_build_object('counted', false, 'reason', 'too-fast', 'retry', true); end if;

  -- écoutes parallèles : plus de 2 autres sessions validées pendant celle-ci = script
  select count(*) into v_conc from public.listen_sessions o
   where o.fp = s.fp and o.id <> s.id and o.result = 'counted' and v_fp <> 'anon'
     and o.validated_at > s.started_at + interval '5 seconds';
  v_why := case when v_conc >= 2 then 'overlap' else public.listen_rule_violation(s.fp, s.track_id) end;

  if v_why is not null then
    update public.listen_sessions set result = v_why, validated_at = now() where id = s.id;
    perform public.log_drop(v_why);
    return json_build_object('counted', false, 'reason', v_why);
  end if;

  perform set_config('spotiroh.via_rpc', 'on', true);
  insert into public.plays (track_id, user_id, source, session_id, fp)
  values (s.track_id, s.user_id, 'v4', s.id, s.fp);
  perform set_config('spotiroh.via_rpc', 'off', true);
  update public.listen_sessions set result = 'counted', validated_at = now() where id = s.id;
  return json_build_object('counted', true);
end $$;

-- ─── 5. Garde sur l'INSERT direct (clients V3 encore en cache) ───────────────
-- Les écoutes qui violent les règles sont ignorées sans erreur (return null) :
-- l'ancien client ne plante pas, mais ne peut plus gonfler les compteurs.
create or replace function public.guard_play() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_claims json; v_role text; v_why text;
begin
  if current_setting('spotiroh.via_rpc', true) = 'on' then return new; end if;
  begin v_claims := nullif(current_setting('request.jwt.claims', true), '')::json; exception when others then v_claims := null; end;
  v_role := v_claims->>'role';
  -- hors API (SQL Editor, migrations) ou service_role : pas de filtrage
  if v_claims is null or v_role = 'service_role' then return new; end if;

  new.source := 'legacy';
  new.session_id := null;
  new.fp := public.listener_fp();
  v_why := public.listen_rule_violation(new.fp, new.track_id);
  if v_why is not null then
    perform public.log_drop('legacy-' || v_why);
    return null;
  end if;
  return new;
end $$;
revoke execute on function public.guard_play() from public, anon, authenticated;

drop trigger if exists plays_guard on public.plays;
create trigger plays_guard before insert on public.plays for each row execute function public.guard_play();

-- ─── 6. Classements par période ──────────────────────────────────────────────
-- plays : écoutes sur la période ; prev_plays : période précédente de même durée ;
-- spark : 12 tranches égales sur la période (pour la mini-courbe du Top).
create or replace function public.charts(p_days int default 7)
returns table (track_id uuid, plays int, prev_plays int, spark int[])
language sql stable security definer set search_path = public as $$
  with b as (select greatest(1, least(coalesce(p_days, 7), 365)) as d),
  w as (
    select p.track_id, p.created_at
    from public.plays p, b
    where p.created_at > now() - make_interval(days => 2 * b.d)
  ),
  cur as (select w.track_id, count(*)::int n from w, b where w.created_at > now() - make_interval(days => b.d) group by 1),
  prv as (select w.track_id, count(*)::int n from w, b where w.created_at <= now() - make_interval(days => b.d) group by 1),
  sp as (
    select w.track_id,
           least(12, width_bucket(extract(epoch from w.created_at),
                                  extract(epoch from now() - make_interval(days => b.d)),
                                  extract(epoch from now()) + 1, 12)) k,
           count(*)::int n
    from w, b where w.created_at > now() - make_interval(days => b.d) group by 1, 2
  )
  select t.id,
         coalesce(c.n, 0),
         coalesce(pv.n, 0),
         array(select coalesce((select sp.n from sp where sp.track_id = t.id and sp.k = g), 0) from generate_series(1, 12) g order by g)
  from public.tracks t
  left join cur c  on c.track_id  = t.id
  left join prv pv on pv.track_id = t.id
  where t.status = 'approved' and (t.release_at is null or t.release_at <= now())
    and (c.n is not null or pv.n is not null);
$$;

-- ─── 7. Rapport admin (qualité des écoutes) ──────────────────────────────────
create or replace function public.listen_report(p_days int default 7) returns json
language plpgsql stable security definer set search_path = public as $$
declare d int := greatest(1, least(coalesce(p_days, 7), 90));
begin
  if not public.is_admin() then raise exception 'réservé aux admins'; end if;
  return json_build_object(
    'sessions',  (select count(*) from public.listen_sessions where started_at > now() - make_interval(days => d)),
    'counted',   (select count(*) from public.listen_sessions where started_at > now() - make_interval(days => d) and result = 'counted'),
    'open',      (select count(*) from public.listen_sessions where started_at > now() - make_interval(days => d) and result is null),
    'listeners', (select count(distinct fp) from public.listen_sessions where started_at > now() - make_interval(days => d)),
    'v4',        (select count(*) from public.plays where source = 'v4'     and created_at > now() - make_interval(days => d)),
    'legacy',    (select count(*) from public.plays where source = 'legacy' and created_at > now() - make_interval(days => d)),
    'drops',     (select coalesce(json_object_agg(reason, n), '{}'::json)
                  from (select reason, sum(n)::int n from public.listen_drops where day > current_date - d group by 1) x)
  );
end $$;

-- ─── 8. Droits ───────────────────────────────────────────────────────────────
revoke execute on function public.start_listen(uuid, text)   from public;
revoke execute on function public.validate_listen(uuid, int) from public;
revoke execute on function public.charts(int)                from public;
revoke execute on function public.listen_report(int)         from public, anon; -- Supabase accorde EXECUTE à anon directement
grant  execute on function public.start_listen(uuid, text)   to anon, authenticated;
grant  execute on function public.validate_listen(uuid, int) to anon, authenticated;
grant  execute on function public.charts(int)                to anon, authenticated;
grant  execute on function public.listen_report(int)         to authenticated;
grant  execute on function public.listen_threshold(numeric)  to anon, authenticated;

commit;

-- Recharge le cache de schéma de l'API pour que les nouvelles fonctions soient visibles tout de suite
notify pgrst, 'reload schema';

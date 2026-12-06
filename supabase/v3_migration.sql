-- =====================================================================
--  SPOTIROH V3 — migration (ajouts uniquement, rien n'est supprimé)
--  Déjà appliquée sur le projet Supabase « Spotiroh ». Gardée ici pour mémoire.
-- =====================================================================

-- ---------- 1. Le créateur : un admin intouchable ----------
alter table public.profiles add column if not exists is_creator boolean not null default false;
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists theme_color text;
alter table public.profiles add column if not exists pinned_track uuid references public.tracks(id) on delete set null;
alter table public.profiles add column if not exists showcase text[] not null default '{}';

create or replace function public.is_creator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_creator);
$$;

-- le créateur est toujours admin
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and (role = 'admin' or is_creator));
$$;

create or replace function public.protect_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_creator() then return new; end if;
  -- personne d'autre que le créateur ne touche au statut créateur ni aux rôles
  new.is_creator := old.is_creator;
  new.role := old.role;
  -- le profil du créateur ne peut être modifié que par lui-même
  if old.is_creator and auth.uid() <> old.id then
    raise exception 'Le profil du créateur est protégé';
  end if;
  -- un simple membre ne peut pas se certifier
  if not public.is_admin() then new.verified := old.verified; end if;
  return new;
end $$;

-- ---------- 2. Notifications ----------
create table if not exists public.notifications (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'info',
  title text not null,
  body text,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "mes notifs" on public.notifications;
create policy "mes notifs" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "lire mes notifs" on public.notifications;
create policy "lire mes notifs" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "effacer mes notifs" on public.notifications;
create policy "effacer mes notifs" on public.notifications for delete using (user_id = auth.uid());

create or replace function public.notify(uid uuid, k text, t text, b text, l text) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications(user_id, kind, title, body, link) select uid, k, t, b, l where uid is not null;
$$;
revoke execute on function public.notify(uuid, text, text, text, text) from public, anon, authenticated;

-- message de l'admin à tout le monde
create or replace function public.admin_broadcast(t text, b text, l text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Réservé aux admins'; end if;
  insert into public.notifications(user_id, kind, title, body, link) select id, 'admin', t, b, l from public.profiles;
  get diagnostics n = row_count; return n;
end $$;

-- ---------- 3. Distinctions (badges attribués par l'admin) ----------
create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  description text check (description is null or char_length(description) <= 160),
  icon text not null default 'star',
  color text not null default '#f5b400',
  position int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.profile_badges (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  badge_id uuid not null references public.badges(id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (profile_id, badge_id)
);
alter table public.badges enable row level security;
alter table public.profile_badges enable row level security;
drop policy if exists "badges visibles" on public.badges;
create policy "badges visibles" on public.badges for select using (true);
drop policy if exists "admin gère badges" on public.badges;
create policy "admin gère badges" on public.badges for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "badges profils visibles" on public.profile_badges;
create policy "badges profils visibles" on public.profile_badges for select using (true);
-- l'admin attribue, mais seul le créateur touche aux badges du créateur
drop policy if exists "admin attribue badge" on public.profile_badges;
create policy "admin attribue badge" on public.profile_badges for all
  using (public.is_admin() and (public.is_creator() or not exists (select 1 from public.profiles p where p.id = profile_id and p.is_creator)))
  with check (public.is_admin() and (public.is_creator() or not exists (select 1 from public.profiles p where p.id = profile_id and p.is_creator)));

-- ---------- 4. Disques (récompenses automatiques par son) ----------
create table if not exists public.award_tiers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  color text not null default '#f5b400',
  min_plays int,
  min_likes int,
  mode text not null default 'or' check (mode in ('and', 'or')),
  position int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.track_awards (
  track_id uuid not null references public.tracks(id) on delete cascade,
  tier_id uuid not null references public.award_tiers(id) on delete cascade,
  awarded_at timestamptz not null default now(),
  primary key (track_id, tier_id)
);
alter table public.award_tiers enable row level security;
alter table public.track_awards enable row level security;
drop policy if exists "paliers visibles" on public.award_tiers;
create policy "paliers visibles" on public.award_tiers for select using (true);
drop policy if exists "admin gère paliers" on public.award_tiers;
create policy "admin gère paliers" on public.award_tiers for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "disques visibles" on public.track_awards;
create policy "disques visibles" on public.track_awards for select using (true);

create or replace function public.tier_ok(t public.award_tiers, p bigint, l bigint) returns boolean
language sql immutable as $$
  select t.active and (t.min_plays is not null or t.min_likes is not null) and case when t.mode = 'and'
    then (t.min_plays is null or p >= t.min_plays) and (t.min_likes is null or l >= t.min_likes)
    else (t.min_plays is not null and p >= t.min_plays) or (t.min_likes is not null and l >= t.min_likes) end;
$$;

create or replace function public.check_track_awards(tid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare tr public.tracks; lk bigint; t public.award_tiers; a uuid;
begin
  select * into tr from public.tracks where id = tid and status = 'approved';
  if not found then return; end if;
  select count(*) into lk from public.likes where track_id = tid;
  for t in select * from public.award_tiers order by position loop
    if public.tier_ok(t, coalesce(tr.plays, 0), lk) and not exists (select 1 from public.track_awards where track_id = tid and tier_id = t.id) then
      insert into public.track_awards(track_id, tier_id) values (tid, t.id);
      for a in select distinct x from (select profile_id x from public.track_artists where track_id = tid union select tr.submitted_by) s where x is not null loop
        perform public.notify(a, 'award', t.name || ' !', '« ' || tr.title || ' » vient de décrocher le ' || lower(t.name) || '.', '#/track/' || tid);
      end loop;
    end if;
  end loop;
end $$;
revoke execute on function public.check_track_awards(uuid) from public, anon, authenticated;

-- l'admin recalcule tout après avoir changé les paliers (retire aussi ceux qui ne sont plus mérités)
create or replace function public.recompute_awards() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int;
begin
  if not public.is_admin() then raise exception 'Réservé aux admins'; end if;
  delete from public.track_awards ta using public.award_tiers t, public.tracks tr
   where ta.tier_id = t.id and ta.track_id = tr.id
     and not public.tier_ok(t, coalesce(tr.plays, 0), (select count(*) from public.likes l where l.track_id = tr.id));
  for r in select id from public.tracks where status = 'approved' loop perform public.check_track_awards(r.id); end loop;
  select count(*) into n from public.track_awards; return n;
end $$;

create or replace function public.trg_awards_tracks() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.check_track_awards(new.id); return new; end $$;
create or replace function public.trg_awards_likes() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.check_track_awards(new.track_id); return new; end $$;
drop trigger if exists tracks_awards on public.tracks;
create trigger tracks_awards after update of plays, status on public.tracks for each row execute function public.trg_awards_tracks();
drop trigger if exists likes_awards on public.likes;
create trigger likes_awards after insert on public.likes for each row execute function public.trg_awards_likes();

-- ---------- 5. Notifications automatiques ----------
create or replace function public.trg_notify_tracks() returns trigger
language plpgsql security definer set search_path = public as $$
declare f uuid;
begin
  if new.status is distinct from old.status and new.submitted_by is not null then
    if new.status = 'approved' then
      perform public.notify(new.submitted_by, 'approved', 'Ton son est en ligne', '« ' || new.title || ' » est publié sur Spotiroh.', '#/track/' || new.id);
      for f in select case when requester = new.submitted_by then addressee else requester end from public.friendships
               where status = 'accepted' and (requester = new.submitted_by or addressee = new.submitted_by) loop
        perform public.notify(f, 'new', 'Nouveau son de ton ami', '« ' || new.title || ' » vient de sortir.', '#/track/' || new.id);
      end loop;
    elsif new.status = 'rejected' then
      perform public.notify(new.submitted_by, 'rejected', 'Son refusé', '« ' || new.title || ' »' || coalesce(' : ' || new.review_note, ''), '#/submit');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists tracks_notify on public.tracks;
create trigger tracks_notify after update of status on public.tracks for each row execute function public.trg_notify_tracks();

create or replace function public.trg_notify_friends() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text;
begin
  if tg_op = 'INSERT' then
    select username into u from public.profiles where id = new.requester;
    perform public.notify(new.addressee, 'friend', 'Demande d''ami', coalesce(u, 'Quelqu''un') || ' veut être ton ami.', '#/friends');
  elsif new.status = 'accepted' and old.status <> 'accepted' then
    select username into u from public.profiles where id = new.addressee;
    perform public.notify(new.requester, 'friend', 'Nouvel ami', coalesce(u, 'Ton pote') || ' a accepté ta demande.', '#/u/' || new.addressee);
  end if;
  return new;
end $$;
drop trigger if exists friendships_notify on public.friendships;
create trigger friendships_notify after insert or update on public.friendships for each row execute function public.trg_notify_friends();

create or replace function public.trg_notify_badge() returns trigger
language plpgsql security definer set search_path = public as $$
declare b public.badges;
begin
  select * into b from public.badges where id = new.badge_id;
  perform public.notify(new.profile_id, 'badge', 'Nouvelle distinction : ' || b.name, coalesce(b.description, 'Tu peux la mettre en avant sur ton profil.'), '#/profile');
  return new;
end $$;
drop trigger if exists profile_badges_notify on public.profile_badges;
create trigger profile_badges_notify after insert on public.profile_badges for each row execute function public.trg_notify_badge();

-- ---------- 6. Stats créateur, likes, Rewind ----------
create or replace function public.like_counts() returns table(track_id uuid, likes int)
language sql stable security definer set search_path = public as $$
  select track_id, count(*)::int from public.likes group by track_id;
$$;

create or replace function public.artist_stats(pid uuid, days int default 30) returns json
language plpgsql stable security definer set search_path = public as $$
declare res json;
begin
  if auth.uid() is null or (auth.uid() <> pid and not public.is_admin()) then raise exception 'Accès refusé'; end if;
  days := least(greatest(days, 7), 365);
  with mine as (select track_id from public.track_artists where profile_id = pid
                union select id from public.tracks where submitted_by = pid and status = 'approved'),
       pl as (select p.* from public.plays p join mine m on m.track_id = p.track_id where p.created_at > now() - make_interval(days => days))
  select json_build_object(
    'daily', (select json_agg(json_build_object('d', d::date, 'n', (select count(*) from pl where pl.created_at::date = d::date)) order by d)
              from generate_series(current_date - (days - 1), current_date, interval '1 day') d),
    'plays', (select count(*) from pl),
    'listeners', (select count(distinct user_id) from pl where user_id is not null),
    'per_track', (select json_object_agg(track_id, n) from (select track_id, count(*) n from pl group by track_id) x)
  ) into res;
  return res;
end $$;

create or replace function public.my_rewind(yr int) returns json
language sql stable security definer set search_path = public as $$
  with pl as (select p.track_id, p.created_at, coalesce(t.duration, 180) dur from public.plays p join public.tracks t on t.id = p.track_id
              where p.user_id = auth.uid() and extract(year from p.created_at) = yr)
  select json_build_object(
    'plays', (select count(*) from pl),
    'minutes', (select coalesce(round(sum(dur) / 60.0), 0) from pl),
    'days', (select count(distinct created_at::date) from pl),
    'distinct', (select count(distinct track_id) from pl),
    'tracks', (select json_agg(x) from (select track_id id, count(*) n from pl group by track_id order by n desc limit 5) x),
    'artists', (select json_agg(x) from (select ta.profile_id id, count(*) n from pl join public.track_artists ta on ta.track_id = pl.track_id group by ta.profile_id order by n desc limit 3) x),
    'month', (select to_char(date_trunc('month', created_at), 'YYYY-MM') from pl group by 1 order by count(*) desc limit 1),
    'first', (select track_id from pl order by created_at limit 1)
  );
$$;

-- ---------- 7. Temps réel ----------
do $$ begin
  begin alter publication supabase_realtime add table public.notifications; exception when others then null; end;
  begin alter publication supabase_realtime add table public.award_tiers; exception when others then null; end;
  begin alter publication supabase_realtime add table public.badges; exception when others then null; end;
end $$;

-- ---------- 8. Revendiquer le statut créateur (une seule fois) + valeurs de départ ----------
-- voir migration « spotiroh_v3_claim_and_defaults » : claim_creator(), creator_exists(),
-- paliers Disque d'or (15 écoutes) / platine (40) / diamant (100) / Coup de cœur (5 likes),
-- distinctions Pionnier / Beatmaker / Plume d'or.

-- ---------- 9. Notifications push (migration « spotiroh_v3_push ») ----------
-- table push_subscriptions (un abonnement par téléphone/navigateur), table push_keys (clés VAPID, serveur seulement),
-- notifications.pushed_at, déclencheur notifications_push → fonction Edge « push » (supabase/functions/push).
-- Un son validé ou publié : son auteur reçoit « Ton son a été validé ✅ », tout le monde reçoit « Nouveau son sur Spotiroh ».

-- ---------- 10. Correctif « Revendiquer » + nouvelles certifs (migration « spotiroh_v3_fix_claim_and_certs ») ----------
-- protect_role laisse passer le changement fait par claim_creator() ;
-- verified accepte : blue, gold, chrome, diamond, ruby, emerald, amethyst, rose, onyx, holo.

-- ---------- 11. Notifs push envoyées par l'admin (migration « spotiroh_v3_admin_push ») ----------
-- admin_send(target, uid, titre, message, lien) : all / artists / admins / push / user ; push_stats() ; historique admin_pushes.

-- ---------- 12. Sorties programmées, abonnements, playlists à plusieurs (migration « spotiroh_v3_release_follow_collab ») ----------
-- tracks.release_at / release_notified_at (son caché jusqu'à l'heure, fichier compris), upcoming_releases() pour le compte à rebours,
-- tâche pg_cron « spotiroh-releases » chaque minute → release_due() : sort le son et envoie la notif à tout le monde.
-- follows (suivre un artiste, notif « X te suit », notif prioritaire à la sortie), playlist_members + playlists.collaborative.

-- ---------- 13. EP (migration « spotiroh_v3_ep ») ----------
-- albums.kind : 'album' ou 'ep'.

-- ---------- 14. 3 certifs + semaine précédente (migration « spotiroh_v3_3certs_top_prev ») ----------
-- verified : 'blue', 'gold' ou 'holo' uniquement ; prev_week_plays() pour les flèches du Top.

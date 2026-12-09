-- Rôles : les admins (Jerem, Kylian) voient tout ; un appelant ne voit que ses recherches,
-- les prospects qu'elles ont trouvés, et les appels sur ces prospects.

alter table public.equipe
  add column if not exists role text not null default 'admin' check (role in ('admin', 'appelant')),
  add column if not exists zone text,
  add column if not exists actif boolean not null default true;

-- Membre actif (admin ou appelant).
create or replace function public.est_membre() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.equipe
    where email = lower(coalesce(auth.jwt() ->> 'email', '')) and actif
  );
$$;

create or replace function public.est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.equipe
    where email = lower(coalesce(auth.jwt() ->> 'email', '')) and actif and role = 'admin'
  );
$$;

-- Avant connexion : cette adresse a-t-elle accès ? (Ne dit rien d'autre.)
create or replace function public.peut_se_connecter(email_ text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.equipe where email = lower(trim(email_)) and actif);
$$;
grant execute on function public.peut_se_connecter(text) to anon, authenticated;

-- Prospects trouvés par les recherches de l'utilisateur connecté.
create or replace function public.mes_prospects() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select rp.prospect_id
  from public.recherches_prospects rp
  join public.recherches r on r.id = rp.recherche_id
  where lower(r.auteur_email) = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

create or replace function public.mes_recherches() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.recherches where lower(auteur_email) = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

-- equipe : chacun voit sa ligne, les admins voient et gèrent tout.
drop policy if exists "equipe : lecture" on public.equipe;
create policy "equipe : lecture" on public.equipe for select to authenticated
  using ((select public.est_admin()) or email = lower(coalesce((select auth.jwt()) ->> 'email', '')));
create policy "equipe : admins" on public.equipe for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

-- recherches
drop policy if exists "recherches : membres" on public.recherches;
create policy "recherches : admins" on public.recherches for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "recherches : les siennes" on public.recherches for all to authenticated
  using ((select public.est_membre()) and lower(auteur_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')))
  with check ((select public.est_membre()) and lower(auteur_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));

-- liens recherche ↔ prospect
drop policy if exists "liens : membres" on public.recherches_prospects;
create policy "liens : admins" on public.recherches_prospects for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "liens : les siens" on public.recherches_prospects for select to authenticated
  using ((select public.est_membre()) and recherche_id in (select public.mes_recherches()));

-- prospects
drop policy if exists "prospects : membres" on public.prospects;
create policy "prospects : admins" on public.prospects for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "prospects : les siens" on public.prospects for select to authenticated
  using ((select public.est_membre()) and id in (select public.mes_prospects()));
create policy "prospects : les siens (modifier)" on public.prospects for update to authenticated
  using ((select public.est_membre()) and id in (select public.mes_prospects()))
  with check ((select public.est_membre()) and id in (select public.mes_prospects()));

-- appels : sur ses prospects ; on n'écrit qu'en son nom.
drop policy if exists "appels : membres" on public.appels;
create policy "appels : admins" on public.appels for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "appels : les siens (lire)" on public.appels for select to authenticated
  using ((select public.est_membre()) and prospect_id in (select public.mes_prospects()));
create policy "appels : les siens (noter)" on public.appels for insert to authenticated
  with check (
    (select public.est_membre())
    and prospect_id in (select public.mes_prospects())
    and auteur_id = (select auth.uid())
  );

-- opposition, tâches, programme de fond : lecture pour tous les membres (la liste du jour
-- en a besoin) ; seule l'opposition s'écrit, via « Ne plus contacter ».
-- (Politiques existantes conservées.)

update public.equipe set nom = 'Kylian' where email = 'kikou1312@gmail.com' and nom = 'Associé';

-- Rôle stagiaire (demande de Jérémy, 29/12/2026) : il cherche des entreprises, appelle et transmet comme un appelant,
-- mais il ne gagne rien quand un client signe et ne lit rien sur l'argent, même en parlant directement à la base.
-- Il reçoit aussi des missions, données par les responsables.
-- À appliquer AVANT la mise en ligne du code.

alter table public.equipe drop constraint equipe_role_check;
alter table public.equipe add constraint equipe_role_check check (role in ('admin', 'appelant', 'stagiaire'));

-- 1. L'argent : ni lecture, ni écriture ------------------------------------------------------------

create function public.voit_l_argent() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.mon_role() in ('admin', 'appelant'), false);
$$;
revoke execute on function public.voit_l_argent() from public, anon;
grant execute on function public.voit_l_argent() to authenticated;

alter policy "plans : lecture" on public.plans using ((select public.voit_l_argent()));
alter policy "paliers : lecture" on public.paliers using ((select public.voit_l_argent()));
alter policy "contrats : les siens" on public.contrats
  using ((select public.voit_l_argent()) and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));
alter policy "versements : les siens" on public.versements
  using ((select public.voit_l_argent()) and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));
alter policy "bonus : les siens" on public.bonus
  using ((select public.voit_l_argent()) and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));
alter policy "demandes : les siennes (lire)" on public.demandes_versement
  using ((select public.voit_l_argent()) and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));
alter policy "facturation : la sienne" on public.facturation
  using ((select public.voit_l_argent()) and email = lower(coalesce((select auth.jwt()) ->> 'email', '')))
  with check ((select public.voit_l_argent()) and email = lower(coalesce((select auth.jwt()) ->> 'email', '')));

create function public.est_stagiaire(email_ text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.equipe where email = lower(trim(email_)) and role = 'stagiaire');
$$;
revoke execute on function public.est_stagiaire(text) from public, anon, authenticated;

-- Les demandes de versement passent par une fonction de la base : on refuse aussi à cet endroit.
create function public.refuser_versement_stagiaire() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.est_stagiaire(new.appelant_email) then
    raise exception 'Un stagiaire n''a pas de cagnotte' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.refuser_versement_stagiaire() from public, anon, authenticated;
create trigger refuser_versement_stagiaire before insert on public.demandes_versement
  for each row execute function public.refuser_versement_stagiaire();

-- Un client trouvé par un stagiaire garde son nom, sans commission. C'est noté sur le contrat : s'il devient
-- appelant plus tard, ce client-là ne lui rapporte toujours rien et ne compte pas pour les bonus.
alter table public.contrats add column par_stagiaire boolean not null default false;

create function public.contrat_sans_commission() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and lower(new.appelant_email) = lower(old.appelant_email) then
    new.par_stagiaire := old.par_stagiaire;
  else
    new.par_stagiaire := public.est_stagiaire(new.appelant_email);
  end if;
  if new.par_stagiaire then
    new.commission_premier_mois := 0;
    new.commission_mensuelle := 0;
  end if;
  return new;
end;
$$;
revoke execute on function public.contrat_sans_commission() from public, anon, authenticated;
create trigger contrat_sans_commission before insert or update on public.contrats
  for each row execute function public.contrat_sans_commission();

-- Inchangée, sauf les clients trouvés pendant un stage, qui ne comptent pas, et le stagiaire, qui n'a pas de bonus.
create or replace function public.crediter_bonus(appelant_ text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  qui text := lower(trim(appelant_));
  n integer;
begin
  if not (public.est_admin() or (public.voit_l_argent() and qui = lower(coalesce(auth.jwt() ->> 'email', '')))) then
    return;
  end if;
  if public.est_stagiaire(qui) then
    return;
  end if;
  select count(*) into n from public.contrats c
   where lower(c.appelant_email) = qui
     and not c.par_stagiaire
     and c.signe_le + 14 <= current_date
     and (c.resilie_le is null or c.resilie_le >= c.signe_le + 14);
  insert into public.bonus (appelant_email, clients, montant)
  select qui, p.clients, p.bonus from public.paliers p where p.clients <= n
  on conflict (appelant_email, clients) do nothing;
end;
$$;

-- Un appelant qui a déjà des clients ou de l'argent dans sa cagnotte ne peut pas devenir stagiaire : il perdrait tout de vue.
create function public.garder_cagnotte() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.contrats where lower(appelant_email) = old.email and not par_stagiaire)
     or exists (select 1 from public.bonus where lower(appelant_email) = old.email)
     or exists (select 1 from public.demandes_versement where lower(appelant_email) = old.email and statut <> 'annulee') then
    raise exception 'Cette personne a déjà une cagnotte : elle ne peut pas devenir stagiaire' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function public.garder_cagnotte() from public, anon, authenticated;
create trigger garder_cagnotte before update of role on public.equipe
  for each row when (new.role = 'stagiaire' and old.role <> 'stagiaire') execute function public.garder_cagnotte();

-- 2. La prospection : comme un appelant -------------------------------------------------------------

-- Fin de stage : comme une fin de contrat, il n'appelle plus et ne cherche plus.
create or replace function public.contrat_fini() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.equipe
    where email = lower(coalesce(auth.jwt() ->> 'email', '')) and role in ('appelant', 'stagiaire')
      and fin_contrat < (now() at time zone 'Europe/Paris')::date);
$$;

-- Ce que trouve la recherche d'un stagiaire lui est réservé aussi. Le reste est inchangé.
create or replace function public.reserver_trouvaille() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  qui text;
begin
  select lower(r.auteur_email) into qui from public.recherches r
    join public.equipe e on e.email = lower(r.auteur_email) and e.actif and e.role in ('appelant', 'stagiaire')
   where r.id = new.recherche_id;
  if qui is null then
    return new;
  end if;
  update public.prospects p
     set reserve_a = qui, reserve_jusqu_au = now() + interval '15 days'
   where p.id = new.prospect_id
     and p.selection_rang is null
     and lower(p.reserve_a) is distinct from qui
     and p.partage_le is null and p.retire_le is null
     and p.statut not in ('a_conclure', 'conclu', 'client', 'ne_plus_contacter')
     and public.tenu_par(p.id) is null;
  return new;
end;
$$;

-- 3. Les missions -----------------------------------------------------------------------------------

-- Réservées aux stagiaires : un appelant est indépendant, on ne lui donne pas de tâches.
create table public.missions (
  id uuid primary key default gen_random_uuid(),
  pour_email text not null references public.equipe (email) on update cascade on delete cascade,
  titre text not null check (length(trim(titre)) between 1 and 120),
  consigne text check (length(consigne) <= 4000),
  pour_le date,
  retour text check (length(retour) <= 2000),
  faite_le timestamptz,
  cree_le timestamptz not null default now(),
  cree_par text default lower(auth.jwt() ->> 'email')
);
create index missions_pour on public.missions (pour_email, faite_le);

alter table public.missions enable row level security;
revoke all on public.missions from anon, authenticated;
grant select, insert, update, delete on public.missions to authenticated;
grant all on public.missions to service_role;

create policy "missions : admins" on public.missions for all to authenticated
  using ((select public.est_admin()))
  with check ((select public.est_admin())
              and exists (select 1 from public.equipe e where e.email = pour_email and e.role = 'stagiaire'));
create policy "missions : les siennes (lire)" on public.missions for select to authenticated
  using ((select public.est_membre()) and pour_email = lower(coalesce((select auth.jwt()) ->> 'email', '')));

-- Le stagiaire coche sa mission et laisse un mot ou un lien. Il ne change rien d'autre.
create function public.rendre_mission(mission_ uuid, faite_ boolean, retour_ text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.est_membre() or public.contrat_fini() then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  update public.missions
     set faite_le = case when faite_ then coalesce(faite_le, now()) end,
         retour = case when faite_ then nullif(trim(coalesce(retour_, '')), '') else retour end
   where id = mission_ and pour_email = lower(coalesce(auth.jwt() ->> 'email', ''));
  if not found then
    raise exception 'Mission introuvable' using errcode = 'P0002';
  end if;
end;
$$;
revoke execute on function public.rendre_mission(uuid, boolean, text) from public, anon;
grant execute on function public.rendre_mission(uuid, boolean, text) to authenticated;

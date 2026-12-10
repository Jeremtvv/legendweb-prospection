-- Liste du jour : les admins peuvent retirer une entreprise.
-- Liste partagée : les admins y mettent des entreprises, les appelants se les attribuent.
alter table public.prospects
  add column if not exists retire_le timestamptz,
  add column if not exists partage_le timestamptz,
  add column if not exists attribue_a text,
  add column if not exists attribue_le timestamptz;

create index if not exists prospects_partage on public.prospects (partage_le) where partage_le is not null;
create index if not exists prospects_attribue on public.prospects (lower(attribue_a)) where attribue_a is not null;

-- Ces colonnes ne changent que par un admin, ou par la fonction prendre().
create or replace function public.garde_liste_partagee() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.est_admin() or coalesce(current_setting('app.prendre', true), '') = '1' then
    return new;
  end if;
  if (new.retire_le, new.partage_le, new.attribue_a, new.attribue_le)
     is distinct from (old.retire_le, old.partage_le, old.attribue_a, old.attribue_le) then
    raise exception 'Réservé aux admins';
  end if;
  return new;
end $$;
drop trigger if exists garde_liste_partagee on public.prospects;
create trigger garde_liste_partagee before update on public.prospects
  for each row execute function public.garde_liste_partagee();

-- Un prospect attribué fait partie des siens.
create or replace function public.mes_prospects() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select rp.prospect_id
  from public.recherches_prospects rp
  join public.recherches r on r.id = rp.recherche_id
  where lower(r.auteur_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  union
  select a.prospect_id from public.appels a
  where lower(a.auteur_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  union
  select x.prospect_id from public.relais x
  where lower(x.appelant_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  union
  select p.id from public.prospects p
  where lower(p.attribue_a) = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

-- Les entreprises de la liste partagée encore libres (lisibles par tout le monde de l'équipe).
create or replace function public.liste_partagee()
returns table (id uuid, nom text, metier text, ville text, code_postal text, donnees jsonb, partage_le timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nom, p.metier, p.ville, p.code_postal, p.donnees, p.partage_le
  from public.prospects p
  where public.est_membre() and p.partage_le is not null and p.attribue_a is null
  order by p.partage_le desc;
$$;
revoke all on function public.liste_partagee() from public, anon;
grant execute on function public.liste_partagee() to authenticated;

-- Un appelant prend une entreprise libre de la liste partagée.
create or replace function public.prendre(prospect_ uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  moi text := lower(coalesce(auth.jwt() ->> 'email', ''));
  n integer;
begin
  if not public.est_membre() or moi = '' then
    raise exception 'Réservé à l''équipe';
  end if;
  perform set_config('app.prendre', '1', true);
  update public.prospects set attribue_a = moi, attribue_le = now()
  where id = prospect_ and partage_le is not null and attribue_a is null;
  get diagnostics n = row_count;
  perform set_config('app.prendre', '', true);
  return n > 0;
end $$;
revoke all on function public.prendre(uuid) from public, anon;
grant execute on function public.prendre(uuid) to authenticated;

-- Liste du jour : sans les entreprises retirées, celles encore libres dans la liste partagée,
-- ni celles attribuées à quelqu'un d'autre.
create or replace view public.liste_du_jour with (security_invoker = true) as
select id, nom, metier, ville, code_postal, telephone, statut, prochain_appel, essais_sans_reponse, cree_le,
  case statut when 'a_rappeler' then 1 when 'pas_de_reponse' then 2 else 3 end as rang
from public.prospects p
where telephone is not null
  and canal = 'telephone'
  and (statut = 'a_appeler'
    or (statut = any (array['a_rappeler', 'pas_de_reponse'])
      and prochain_appel < (((now() at time zone 'Europe/Paris')::date + 1)::timestamp at time zone 'Europe/Paris')))
  and not exists (select 1 from public.opposition o
    where o.siren = p.siren or o.telephone = p.telephone or o.domaine = p.domaine)
  and retire_le is null
  and not (partage_le is not null and attribue_a is null)
  and (attribue_a is null or lower(attribue_a) = lower(coalesce((select auth.jwt()) ->> 'email', '')));

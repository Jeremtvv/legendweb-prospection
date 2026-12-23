-- La sélection : des entreprises étudiées une par une, réservées aux responsables.
-- selection_rang non nul = dans la sélection (1 = la première à appeler).
alter table public.prospects add column if not exists selection_rang integer;
create index if not exists prospects_selection on public.prospects (selection_rang) where selection_rang is not null;

-- Un appelant dont la recherche retombe sur une entreprise de la sélection ne la voit pas.
-- Il ne la voit que si un responsable la lui attribue ou la met dans la liste partagée.
create or replace function public.mes_prospects() returns setof uuid
language sql stable security definer set search_path = '' as $$
  with moi as (select lower(coalesce(auth.jwt() ->> 'email', '')) as email),
  liens as (
    select rp.prospect_id as id from public.recherches_prospects rp
      join public.recherches r on r.id = rp.recherche_id
      join public.prospects s on s.id = rp.prospect_id and s.selection_rang is null, moi
     where lower(r.auteur_email) = moi.email
    union
    select a.prospect_id from public.appels a, moi where lower(a.auteur_email) = moi.email
    union
    select x.prospect_id from public.relais x, moi where lower(x.appelant_email) = moi.email
    union
    select p.id from public.prospects p, moi
     where lower(p.reserve_a) = moi.email or lower(p.attribue_a) = moi.email
  )
  select l.id from liens l, moi where coalesce(public.tenu_par(l.id), moi.email) = moi.email and not public.contrat_fini()
  union
  select c.prospect_id from public.contrats c, moi where lower(c.appelant_email) = moi.email;
$$;

-- Et la recherche d'un appelant ne réserve pas une entreprise de la sélection.
create or replace function public.reserver_trouvaille() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  qui text;
begin
  select lower(r.auteur_email) into qui from public.recherches r
    join public.equipe e on e.email = lower(r.auteur_email) and e.actif and e.role = 'appelant'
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

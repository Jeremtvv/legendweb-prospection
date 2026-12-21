-- Fin de contrat d'un appelant (vide : pas de date de fin).
-- La commission mensuelle est due 12 mois par client, même si le contrat de l'appelant s'arrête. Au-delà,
-- elle continue seulement tant qu'il travaille avec Legend Web. Elle s'arrête si le client résilie.
-- Contrat terminé : il garde sa cagnotte, ses clients signés et ses messages, mais ne cherche plus et n'appelle plus.
alter table public.equipe add column if not exists fin_contrat date;

create or replace function public.contrat_fini() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.equipe
    where email = lower(coalesce(auth.jwt() ->> 'email', '')) and role = 'appelant'
      and fin_contrat < (now() at time zone 'Europe/Paris')::date);
$$;
revoke execute on function public.contrat_fini() from public, anon;
grant execute on function public.contrat_fini() to authenticated;

-- Mêmes règles que src/lib/commissions.ts.
create or replace function public.solde_cagnotte(qui text) returns numeric
language sql stable security definer set search_path = '' as $$
  with jour as (select (now() at time zone 'utc')::date as d),
  fin as (select (select fin_contrat from public.equipe where email = lower(qui)) as le),
  acquis as (
    select coalesce(sum(
      case when c.signe_le + 14 <= jour.d then c.commission_premier_mois else 0 end
      + c.commission_mensuelle * (
          select count(*) from generate_series(1, 599) k
           where (c.signe_le + make_interval(months => k))::date <= jour.d
             and (c.resilie_le is null or (c.signe_le + make_interval(months => k))::date < c.resilie_le)
             and (k < 12 or fin.le is null or (c.signe_le + make_interval(months => k))::date <= fin.le))
    ), 0) as total
    from public.contrats c, jour, fin
    where lower(c.appelant_email) = lower(qui)
      and not (c.resilie_le is not null and c.resilie_le < c.signe_le + 14)
  )
  select greatest(0, round(
    (select total from acquis)
    + (select coalesce(sum(montant), 0) from public.bonus where lower(appelant_email) = lower(qui))
    - (select coalesce(sum(montant), 0) from public.versements where lower(appelant_email) = lower(qui))
    - (select coalesce(sum(montant), 0) from public.demandes_versement
        where lower(appelant_email) = lower(qui) and statut = 'en_attente'), 2));
$$;

create or replace function public.detail_commissions(qui text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('client', l.nom, 'plan', l.plan_nom, 'acquis', l.acquis) order by l.signe_le), '[]'::jsonb)
  from (
    select p.nom, c.plan_nom, c.signe_le,
      case when c.resilie_le is not null and c.resilie_le < c.signe_le + 14 then 0 else
        case when c.signe_le + 14 <= jour.d then c.commission_premier_mois else 0 end
        + c.commission_mensuelle * (
            select count(*) from generate_series(1, 599) k
             where (c.signe_le + make_interval(months => k))::date <= jour.d
               and (c.resilie_le is null or (c.signe_le + make_interval(months => k))::date < c.resilie_le)
               and (k < 12 or fin.le is null or (c.signe_le + make_interval(months => k))::date <= fin.le))
      end as acquis
    from public.contrats c
    join public.prospects p on p.id = c.prospect_id
    cross join (select (now() at time zone 'utc')::date as d) jour
    cross join (select (select fin_contrat from public.equipe where email = lower(qui)) as le) fin
    where lower(c.appelant_email) = lower(qui)
  ) l where l.acquis > 0;
$$;

-- Ses réservations se libèrent, il ne voit plus que ses clients signés, et ne lance plus de recherche.
create or replace function public.tenu_par(prospect_ uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select lower(x.appelant_email) from public.relais x where x.prospect_id = prospect_ and x.etape <> 'perdu'),
    (select lower(p.reserve_a) from public.prospects p
      join public.equipe e on e.email = lower(p.reserve_a) and e.actif
       and (e.fin_contrat is null or e.fin_contrat >= (now() at time zone 'Europe/Paris')::date)
     where p.id = prospect_ and p.reserve_jusqu_au > now()));
$$;

create or replace function public.mes_prospects() returns setof uuid
language sql stable security definer set search_path = '' as $$
  with moi as (select lower(coalesce(auth.jwt() ->> 'email', '')) as email),
  liens as (
    select rp.prospect_id as id from public.recherches_prospects rp
      join public.recherches r on r.id = rp.recherche_id, moi where lower(r.auteur_email) = moi.email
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

create or replace function public.liste_partagee()
returns table (id uuid, nom text, metier text, ville text, code_postal text, donnees jsonb, partage_le timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nom, p.metier, p.ville, p.code_postal, p.donnees, p.partage_le
  from public.prospects p
  where public.est_membre() and not public.contrat_fini() and p.partage_le is not null and p.retire_le is null
    and p.statut in ('a_appeler', 'pas_de_reponse', 'a_rappeler', 'interesse', 'audit_envoye', 'rendez_vous')
    and public.tenu_par(p.id) is null
  order by p.partage_le desc;
$$;

create or replace function public.garde_recherche() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  zone_ text;
  dep text;
begin
  -- Le programme de recherche (clé de service) et les admins ne sont pas concernés.
  if coalesce(auth.role(), '') <> 'authenticated' or public.est_admin() then
    return new;
  end if;
  if public.contrat_fini() then
    raise exception 'Ton contrat est terminé : écris à un responsable pour reprendre';
  end if;
  dep := case when left(new.code_insee, 2) = '97' then left(new.code_insee, 3) else left(new.code_insee, 2) end;
  if dep is null then
    raise exception 'Choisis une ville dans la liste proposée';
  end if;
  select zone into zone_ from public.equipe where email = lower(coalesce(auth.jwt() ->> 'email', ''));
  if trim(coalesce(zone_, '')) <> '' and not exists (
    select 1 from regexp_split_to_table(zone_, '[,;]') z
     where public.texte_simple(z) <> ''
       and public.texte_simple(z) in (public.texte_simple(new.ville), lower(dep), public.departement_nom(dep))
  ) then
    raise exception 'Ta zone est « % » : choisis une ville de cette zone', zone_;
  end if;
  new.departement := dep;
  new.auteur_id := auth.uid();
  new.statut := 'en_attente';
  new.nb_trouves := 0; new.nb_nouveaux := 0; new.nb_connus := 0; new.cout := 0;
  new.erreur := null; new.terminee_le := null;
  return new;
end;
$$;

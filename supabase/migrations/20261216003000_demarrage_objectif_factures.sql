-- 1. Bien démarrer et objectif : l'appelant coche ses premières étapes et se fixe son propre objectif.
-- 2. Factures complètes : l'identité de Legend Web et le détail par client.
-- 3. Appels du jour : les entreprises à qui on a le plus à dire passent d'abord.

alter table public.equipe add column if not exists objectif_semaine integer;
alter table public.equipe add column if not exists demarrage jsonb not null default '{}'::jsonb;

create or replace function public.fixer_objectif(appels_ integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
  update public.equipe set objectif_semaine = case when appels_ between 1 and 1000 then appels_ end
   where email = lower(coalesce(auth.jwt() ->> 'email', ''));
end;
$$;

create or replace function public.cocher_demarrage(cle_ text, fait_ boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.est_membre() or cle_ not in ('mot_de_passe', 'guide', 'contrat') then
    raise exception 'Accès refusé';
  end if;
  update public.equipe set demarrage = demarrage || jsonb_build_object(cle_, coalesce(fait_, false))
   where email = lower(coalesce(auth.jwt() ->> 'email', ''));
end;
$$;
revoke execute on function public.fixer_objectif(integer) from public, anon;
revoke execute on function public.cocher_demarrage(text, boolean) from public, anon;
grant execute on function public.fixer_objectif(integer) to authenticated;
grant execute on function public.cocher_demarrage(text, boolean) to authenticated;

-- Ce que chaque client a rapporté à ce jour (mêmes règles que solde_cagnotte), pour l'écrire sur la facture.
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
               and (c.resilie_le is null or (c.signe_le + make_interval(months => k))::date < c.resilie_le))
      end as acquis
    from public.contrats c
    join public.prospects p on p.id = c.prospect_id
    cross join (select (now() at time zone 'utc')::date as d) jour
    where lower(c.appelant_email) = lower(qui)
  ) l where l.acquis > 0;
$$;
revoke execute on function public.detail_commissions(text) from public, anon, authenticated;

create or replace function public.demander_versement(montant_ numeric) returns text
language plpgsql security definer set search_path = '' as $$
declare
  moi text := lower(coalesce(auth.jwt() ->> 'email', ''));
  m numeric := round(montant_, 2);
  f public.facturation;
  dispo numeric;
  jour date := (now() at time zone 'Europe/Paris')::date;
  numero_ text;
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
  if m is null or m <= 0 then
    raise exception 'Indique un montant';
  end if;
  -- Deux demandes en même temps ne peuvent pas retirer deux fois le même argent.
  perform pg_advisory_xact_lock(hashtext('cagnotte:' || moi));
  select * into f from public.facturation where email = moi;
  if coalesce(f.nom_legal, '') = '' or coalesce(f.siret, '') = '' or coalesce(f.adresse, '') = '' or coalesce(f.iban, '') = '' then
    raise exception 'Remplis d''abord tes coordonnées de facturation (nom, SIRET, adresse, IBAN)';
  end if;
  if f.siret !~ '^[0-9]{14}$' then
    raise exception 'Ton SIRET doit faire 14 chiffres';
  end if;
  perform public.crediter_bonus(moi);
  dispo := public.solde_cagnotte(moi);
  if m > dispo then
    raise exception 'Tu peux demander au plus % €', replace(dispo::text, '.', ',');
  end if;
  select right(f.siret, 4) || '-' || extract(year from jour)::int || '-' || lpad((count(*) + 1)::text, 3, '0')
    into numero_ from public.demandes_versement where lower(appelant_email) = moi;
  insert into public.demandes_versement (appelant_email, montant, numero, facture)
  values (moi, m, numero_, jsonb_build_object(
    'numero', numero_, 'date', jour,
    'emetteur', jsonb_build_object('nom', f.nom_legal, 'siret', f.siret, 'adresse', f.adresse, 'email', moi, 'iban', f.iban),
    'client', 'Kylian Guillermier EI (Legend Web)',
    'client_adresse', '80 avenue Charles de Gaulle, 92350 Le Plessis-Robinson',
    'client_siren', '108 858 622',
    'libelle', 'Commissions d''apport d''affaires et bonus (clients rapportés à Legend Web)',
    'detail', public.detail_commissions(moi),
    'bonus', (select coalesce(sum(montant), 0) from public.bonus where lower(appelant_email) = moi),
    'montant', m));
  return numero_;
end;
$$;

-- Appels du jour : à rang égal, d'abord celles dont l'analyse du site montre un vrai sujet à aborder,
-- puis les entreprises installées. Sans information, la note est 0 et l'ordre d'arrivée décide.
create or replace view public.liste_du_jour with (security_invoker = true) as
select id, nom, metier, ville, code_postal, telephone, statut, prochain_appel, essais_sans_reponse, cree_le,
       case when statut in ('a_rappeler', 'interesse', 'audit_envoye', 'rendez_vous') then 1
            when statut = 'pas_de_reponse' then 2
            else 3 end as rang,
       (case when domaine is not null then 2 else 0 end)
       + (case when donnees -> 'site' ->> 'mobile' = 'false' then 2 else 0 end)
       + (case when donnees -> 'site' ->> 'https' = 'false' then 2 else 0 end)
       + (case when donnees -> 'site' -> 'vitesse' ->> 'score_mobile' ~ '^[0-4]?[0-9](\.[0-9]+)?$' then 1 else 0 end)
       + (case when coalesce(donnees -> 'registre' ->> 'tranche_effectif_salarie', 'NN') in ('NN', '00') then 0 else 1 end)
       + (case when left(donnees -> 'registre' ->> 'date_creation', 10) < to_char(now() - interval '2 years', 'YYYY-MM-DD') then 1 else 0 end)
       as priorite
  from public.prospects p
 where telephone is not null and canal = 'telephone'
   and (statut = 'a_appeler'
        or (statut in ('a_rappeler', 'pas_de_reponse', 'interesse', 'audit_envoye', 'rendez_vous')
            and prochain_appel < (((now() at time zone 'Europe/Paris')::date + 1)::timestamp at time zone 'Europe/Paris')))
   and not exists (select 1 from public.opposition o
                    where o.siren = p.siren or o.telephone = p.telephone or o.domaine = p.domaine)
   and retire_le is null
   and not (partage_le is not null and (reserve_jusqu_au is null or reserve_jusqu_au <= now()))
   and not public.pris_par_un_autre(id);

-- « Responsable » au lieu de « admin » dans les messages que l'équipe peut lire.
do $$
declare
  f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prokind = 'f'
              and (p.prosrc like '%ce sont les admins qui concluent%' or p.prosrc like '%Réservé aux admins%')
  loop
    execute replace(replace(pg_get_functiondef(f),
      'ce sont les admins qui concluent', 'ce sont les responsables qui concluent'),
      'Réservé aux admins', 'Réservé aux responsables');
  end loop;
end $$;

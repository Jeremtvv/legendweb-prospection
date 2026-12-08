-- Étape 5 : mémoire des zones.
-- 1. Téléphones et domaines rangés sous une seule forme, pour reconnaître une entreprise déjà connue.
-- 2. enregistrer_entreprises() reconnaît une entreprise par SIREN, identifiant Google, domaine ou
--    téléphone, et écarte la liste d'opposition sur ces mêmes critères.
-- 3. Vue bilan_recherches : pour chaque recherche, combien d'entreprises sont appelées, à rappeler,
--    terminées (zone épuisée quand toutes ont un statut final).

-- Formes uniques ------------------------------------------------------------------------------

-- « +33 (0)1 23 45 67 89 », « 0033 1 23… », « 01.23.45.67.89 » → « 0123456789 ».
create function public.normaliser_telephone(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when d = '' then null
    when d ~ '^330[1-9][0-9]{8}$' then '0' || substr(d, 4)
    when d ~ '^33[1-9][0-9]{8}$' then '0' || substr(d, 3)
    when d ~ '^0033[1-9][0-9]{8}$' then '0' || substr(d, 5)
    else d
  end
  from (select regexp_replace(coalesce(t, ''), '[^0-9]', '', 'g') as d) x;
$$;

-- « https://www.Plombier-Dupont.fr/contact » → « plombier-dupont.fr ».
create function public.normaliser_domaine(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(
    regexp_replace(
      regexp_replace(
        regexp_replace(lower(trim(coalesce(t, ''))), '^[a-z][a-z0-9+.-]*://', ''),
        '[/:?#].*$', ''),
      '^www\.', ''),
    '');
$$;

create function public.normaliser_contacts()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.telephone := public.normaliser_telephone(new.telephone);
  new.domaine := public.normaliser_domaine(new.domaine);
  return new;
end;
$$;

create trigger prospects_normaliser before insert or update of telephone, domaine on public.prospects
for each row execute function public.normaliser_contacts();
create trigger opposition_normaliser before insert or update of telephone, domaine on public.opposition
for each row execute function public.normaliser_contacts();

update public.prospects set telephone = telephone, domaine = domaine where telephone is not null or domaine is not null;
update public.opposition set telephone = telephone, domaine = domaine where telephone is not null or domaine is not null;

-- Rangement des entreprises trouvées --------------------------------------------------------

-- Une entreprise déjà connue est retrouvée par, dans l'ordre : SIREN, identifiant Google, domaine,
-- téléphone. Domaine et téléphone ne rapprochent jamais deux SIREN différents (deux sociétés
-- distinctes peuvent partager un standard ou un site de franchise). Une entreprise retrouvée n'est
-- pas recréée : ses informations manquantes sont complétées, son bloc registre rafraîchi.
create or replace function public.enregistrer_entreprises(recherche_ uuid, entreprises jsonb)
returns table (trouves integer, nouveaux integer, connus integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.recherches;
  e jsonb;
  p_id uuid;
  est_nouveau boolean;
  siren_ text;
  place_ text;
  tel text;
  dom text;
begin
  trouves := 0; nouveaux := 0; connus := 0;
  select * into r from public.recherches where id = recherche_;
  if r.id is null then
    raise exception 'Recherche introuvable';
  end if;

  for e in select * from jsonb_array_elements(entreprises) loop
    siren_ := nullif(e ->> 'siren', '');
    place_ := nullif(e ->> 'place_id', '');
    tel := public.normaliser_telephone(e ->> 'telephone');
    dom := public.normaliser_domaine(e ->> 'domaine');

    -- Liste « ne plus contacter » : jamais enregistrée, quel que soit le critère.
    continue when exists (
      select 1 from public.opposition o
       where (siren_ is not null and o.siren = siren_)
          or (tel is not null and o.telephone = tel)
          or (dom is not null and o.domaine = dom));

    p_id := null;
    if siren_ is not null then
      select id into p_id from public.prospects where siren = siren_;
    end if;
    if p_id is null and place_ is not null then
      select id into p_id from public.prospects
       where place_id = place_ and (siren is null or siren_ is null) limit 1;
    end if;
    if p_id is null and dom is not null then
      select id into p_id from public.prospects
       where domaine = dom and (siren is null or siren_ is null) order by cree_le limit 1;
    end if;
    if p_id is null and tel is not null then
      select id into p_id from public.prospects
       where telephone = tel and (siren is null or siren_ is null) order by cree_le limit 1;
    end if;

    if p_id is null then
      insert into public.prospects as p (nom, siren, siret, place_id, domaine, telephone, adresse, code_postal, ville,
                                         code_insee, code_naf, metier, donnees, cree_par)
      values (
        e ->> 'nom', siren_, e ->> 'siret', place_, dom, tel, e ->> 'adresse', e ->> 'code_postal', e ->> 'ville',
        e ->> 'code_insee', e ->> 'code_naf', r.metier,
        jsonb_build_object('registre', coalesce(e -> 'registre', '{}'::jsonb)), r.auteur_id
      )
      on conflict (siren) where siren is not null do update
        set donnees = p.donnees || jsonb_build_object('registre', coalesce(excluded.donnees -> 'registre', '{}'::jsonb)),
            maj_le = now()
      returning id, (xmax = 0) into p_id, est_nouveau;
    else
      update public.prospects p
         set siren = coalesce(p.siren, siren_),
             siret = coalesce(p.siret, e ->> 'siret'),
             place_id = coalesce(p.place_id,
               case when place_ is not null and not exists (select 1 from public.prospects x where x.place_id = place_)
                    then place_ end),
             domaine = coalesce(p.domaine, dom),
             telephone = coalesce(p.telephone, tel),
             donnees = case when e ? 'registre'
                            then p.donnees || jsonb_build_object('registre', e -> 'registre')
                            else p.donnees end,
             maj_le = now()
       where p.id = p_id;
      est_nouveau := false;
    end if;

    insert into public.recherches_prospects as rp (recherche_id, prospect_id, nouveau)
    values (recherche_, p_id, est_nouveau)
    on conflict (recherche_id, prospect_id) do update set nouveau = rp.nouveau
    returning rp.nouveau into est_nouveau;

    trouves := trouves + 1;
    if est_nouveau then nouveaux := nouveaux + 1; else connus := connus + 1; end if;
  end loop;

  update public.recherches
     set nb_trouves = nb_trouves + trouves, nb_nouveaux = nb_nouveaux + nouveaux, nb_connus = nb_connus + connus
   where id = recherche_;
  return next;
end;
$$;

revoke execute on function public.enregistrer_entreprises(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.enregistrer_entreprises(uuid, jsonb) to service_role;
revoke execute on function public.normaliser_contacts() from public, anon, authenticated;

-- Bilan de chaque recherche -----------------------------------------------------------------

-- Statuts finaux : l'entreprise ne sera plus appelée pour cette prospection.
create view public.bilan_recherches with (security_invoker = true) as
select rp.recherche_id,
       count(*)::integer as total,
       count(*) filter (where p.statut <> 'a_appeler')::integer as appelees,
       count(*) filter (where p.statut in ('a_rappeler', 'pas_de_reponse'))::integer as a_rappeler,
       count(*) filter (where p.statut in ('client', 'refus', 'hors_cible', 'ne_plus_contacter'))::integer as terminees
  from public.recherches_prospects rp
  join public.prospects p on p.id = rp.prospect_id
 group by rp.recherche_id;

grant select on public.bilan_recherches to authenticated, service_role;

create index prospects_zone_metier_idx on public.prospects (code_insee, metier);

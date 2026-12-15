-- 1. Réservation : une entreprise n'est suivie que par une personne à la fois, pour 15 jours.
-- 2. Règles vérifiées par la base : un appelant ne modifie plus rien directement, il passe par des
--    fonctions qui contrôlent ce qu'il a le droit de faire.
-- 3. Prospects chauds : toujours une prochaine date, et ils reviennent dans les appels du jour.

-- Réservation ---------------------------------------------------------------------------------

alter table public.prospects add column if not exists reserve_a text;
alter table public.prospects add column if not exists reserve_jusqu_au timestamptz;
create index if not exists prospects_reserve on public.prospects (lower(reserve_a)) where reserve_a is not null;

-- Qui suit cette entreprise en ce moment ? Celui qui l'a transmise (sa commission), sinon celui qui
-- l'a réservée, tant que la date n'est pas passée et qu'il fait toujours partie de l'équipe.
create or replace function public.tenu_par(prospect_ uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select lower(x.appelant_email) from public.relais x where x.prospect_id = prospect_ and x.etape <> 'perdu'),
    (select lower(p.reserve_a) from public.prospects p
      join public.equipe e on e.email = lower(p.reserve_a) and e.actif
     where p.id = prospect_ and p.reserve_jusqu_au > now()));
$$;
revoke execute on function public.tenu_par(uuid) from public, anon, authenticated;

-- Version pour le site : seulement oui ou non, sans dire qui.
create or replace function public.pris_par_un_autre(prospect_ uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.tenu_par(prospect_) <> lower(coalesce(auth.jwt() ->> 'email', '')), false);
$$;
revoke execute on function public.pris_par_un_autre(uuid) from public, anon;
grant execute on function public.pris_par_un_autre(uuid) to authenticated;

-- Les entreprises d'un appelant : celles de ses recherches, de ses appels, de ses transmis et celles
-- qu'il a prises, sauf celles qu'un autre suit en ce moment.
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
  select l.id from liens l, moi where coalesce(public.tenu_par(l.id), moi.email) = moi.email
  union
  select c.prospect_id from public.contrats c, moi where lower(c.appelant_email) = moi.email;
$$;

-- Une recherche d'appelant réserve ce qu'elle trouve. Relancer la même recherche ne prolonge rien :
-- seul un appel noté prolonge la réservation.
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
     and lower(p.reserve_a) is distinct from qui
     and p.partage_le is null and p.retire_le is null
     and p.statut not in ('a_conclure', 'conclu', 'client', 'ne_plus_contacter')
     and public.tenu_par(p.id) is null;
  return new;
end;
$$;
revoke execute on function public.reserver_trouvaille() from public, anon, authenticated;
drop trigger if exists reserver_trouvaille on public.recherches_prospects;
create trigger reserver_trouvaille after insert on public.recherches_prospects
for each row execute function public.reserver_trouvaille();

-- Attribuer (admins) ou prendre dans la liste partagée réserve aussi pour 15 jours ; retirer
-- l'attribution libère.
create or replace function public.attribution_reserve() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.attribue_a is distinct from old.attribue_a or new.attribue_le is distinct from old.attribue_le then
    new.reserve_a := lower(new.attribue_a);
    new.reserve_jusqu_au := case when new.attribue_a is not null then now() + interval '15 days' end;
  end if;
  return new;
end;
$$;
revoke execute on function public.attribution_reserve() from public, anon, authenticated;
drop trigger if exists attribution_reserve on public.prospects;
create trigger attribution_reserve before update on public.prospects
for each row execute function public.attribution_reserve();

update public.prospects set reserve_a = lower(attribue_a), reserve_jusqu_au = now() + interval '15 days'
 where attribue_a is not null and reserve_a is null;

-- Libre dans la liste partagée : jamais prise, ou prise sans que rien ne soit fait pendant 15 jours.
create or replace function public.liste_partagee()
returns table (id uuid, nom text, metier text, ville text, code_postal text, donnees jsonb, partage_le timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nom, p.metier, p.ville, p.code_postal, p.donnees, p.partage_le
  from public.prospects p
  where public.est_membre() and p.partage_le is not null and p.retire_le is null
    and p.statut in ('a_appeler', 'pas_de_reponse', 'a_rappeler', 'interesse', 'audit_envoye', 'rendez_vous')
    and public.tenu_par(p.id) is null
  order by p.partage_le desc;
$$;

create or replace function public.prendre(prospect_ uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  moi text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.est_membre() or moi = '' then
    raise exception 'Réservé à l''équipe';
  end if;
  perform 1 from public.prospects where id = prospect_ for update;
  if not exists (select 1 from public.liste_partagee() l where l.id = prospect_) then
    return false;
  end if;
  update public.prospects set attribue_a = moi, attribue_le = now() where id = prospect_;
  return true;
end $$;

-- Noter un appel --------------------------------------------------------------------------------

-- L'état de la fiche juste avant l'appel, pour pouvoir annuler une erreur de clic.
alter table public.appels add column if not exists avant jsonb;

create or replace function public.noter_appel(
  prospect_ uuid, resultat_ text, note_ text default null, rappel_le_ timestamptz default null)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  moi text := lower(coalesce(auth.jwt() ->> 'email', ''));
  admin boolean := public.est_admin();
  p public.prospects;
  id_ bigint;
  essais integer;
  suite timestamptz;
  a_dater boolean := resultat_ in ('pas_de_reponse', 'a_rappeler', 'interesse', 'audit_envoye', 'rendez_vous');
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
  if resultat_ in ('a_conclure', 'conclu', 'client', 'perdu') and not admin then
    raise exception 'Transmets le prospect : ce sont les admins qui concluent';
  end if;
  select * into p from public.prospects where id = prospect_ for update;
  if p.id is null then
    raise exception 'Prospect introuvable';
  end if;
  if not admin then
    if public.pris_par_un_autre(prospect_) then
      raise exception 'Cette entreprise est déjà suivie par un autre appelant';
    end if;
    if prospect_ not in (select public.mes_prospects()) then
      raise exception 'Ce prospect ne fait pas partie des tiens';
    end if;
    if p.statut in ('a_conclure', 'conclu', 'client') then
      raise exception 'L''équipe a pris la suite sur ce prospect : écris-lui dans la conversation';
    end if;
  end if;
  if p.statut = 'ne_plus_contacter' then
    raise exception 'Cette entreprise a demandé à ne plus être contactée : blocage définitif';
  end if;
  if a_dater and rappel_le_ is not null then
    if rappel_le_ < now() - interval '1 hour' then
      raise exception 'Cette date est déjà passée';
    end if;
    if rappel_le_ > now() + interval '6 months' then
      raise exception 'Choisis une date dans les six prochains mois';
    end if;
  end if;

  insert into public.appels (prospect_id, resultat, note, rappel_le, auteur_id, auteur_email, avant)
  values (prospect_, resultat_, nullif(trim(coalesce(note_, '')), ''),
          case when a_dater then rappel_le_ end, auth.uid(), auth.jwt() ->> 'email',
          jsonb_build_object('statut', p.statut, 'essais', p.essais_sans_reponse, 'canal', p.canal,
                             'prochain_appel', p.prochain_appel, 'reserve_a', p.reserve_a,
                             'reserve_jusqu_au', p.reserve_jusqu_au))
  returning id into id_;

  essais := case when resultat_ = 'pas_de_reponse' then p.essais_sans_reponse + 1 else 0 end;
  suite := case
    when resultat_ = 'pas_de_reponse' and essais < 3 then coalesce(rappel_le_, public.jours_ouvres_plus(now(), 2))
    -- Trois appels sans réponse : on la laisse tranquille, puis un dernier essai deux mois après.
    when resultat_ = 'pas_de_reponse' and essais = 3 then coalesce(rappel_le_, now() + interval '2 months')
    when resultat_ = 'pas_de_reponse' then rappel_le_
    when resultat_ = 'a_rappeler' then coalesce(rappel_le_, public.jours_ouvres_plus(now(), 1))
    -- Un prospect chaud a toujours une prochaine date, même si on a oublié de la donner.
    when resultat_ in ('interesse', 'audit_envoye', 'rendez_vous')
      then coalesce(rappel_le_, public.jours_ouvres_plus(now(), 2))
  end;

  update public.prospects
     set statut = resultat_,
         essais_sans_reponse = essais,
         canal = case when resultat_ = 'pas_de_reponse' and essais >= 4 and rappel_le_ is null
                      then 'email' else 'telephone' end,
         prochain_appel = suite,
         maj_le = now()
   where id = prospect_;

  -- L'appel réserve l'entreprise, ou prolonge la réservation. Un admin ne prend jamais celle d'un autre.
  if a_dater and not public.pris_par_un_autre(prospect_) then
    update public.prospects
       set reserve_a = moi,
           reserve_jusqu_au = greatest(now() + interval '15 days',
             case when essais < 3 or rappel_le_ is not null then suite + interval '7 days' end)
     where id = prospect_;
  end if;

  if resultat_ = 'ne_plus_contacter' and coalesce(p.siren, p.telephone, p.domaine) is not null then
    insert into public.opposition (siren, telephone, domaine, raison, auteur_id)
    values (p.siren, p.telephone, p.domaine,
            coalesce('Demandé lors d''un appel : ' || nullif(trim(coalesce(note_, '')), ''), 'Demandé lors d''un appel'),
            auth.uid());
  end if;
  return id_;
end;
$$;

-- Erreur de clic : la personne qui vient de noter l'appel peut l'annuler pendant 10 minutes, tant que
-- rien d'autre n'a été noté. « Ne plus contacter » et un prospect transmis ne s'annulent pas ainsi.
create or replace function public.annuler_appel(prospect_ uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.appels;
begin
  perform public.verifier_acces(prospect_);
  perform 1 from public.prospects where id = prospect_ for update;
  select * into a from public.appels where prospect_id = prospect_ order by id desc limit 1;
  if a.id is null or a.auteur_id is distinct from auth.uid() or a.avant is null
     or a.cree_le < now() - interval '10 minutes'
     or a.resultat not in ('pas_de_reponse', 'a_rappeler', 'interesse', 'audit_envoye', 'rendez_vous', 'refus', 'hors_cible')
     or (select statut from public.prospects where id = prospect_) <> a.resultat then
    raise exception 'Cet appel ne peut plus être annulé';
  end if;
  update public.prospects
     set statut = a.avant ->> 'statut',
         essais_sans_reponse = (a.avant ->> 'essais')::integer,
         canal = a.avant ->> 'canal',
         prochain_appel = (a.avant ->> 'prochain_appel')::timestamptz,
         reserve_a = a.avant ->> 'reserve_a',
         reserve_jusqu_au = (a.avant ->> 'reserve_jusqu_au')::timestamptz,
         maj_le = now()
   where id = prospect_;
  delete from public.appels where id = a.id;
end;
$$;

-- Changer la date du prochain appel sans noter de nouvel appel.
create or replace function public.changer_date(prospect_ uuid, le_ timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.verifier_acces(prospect_);
  if le_ is null or le_ < now() - interval '1 hour' then
    raise exception 'Cette date est déjà passée';
  end if;
  if le_ > now() + interval '6 months' then
    raise exception 'Choisis une date dans les six prochains mois';
  end if;
  update public.prospects
     set prochain_appel = le_, canal = 'telephone', maj_le = now(),
         reserve_jusqu_au = case when lower(reserve_a) = lower(auth.jwt() ->> 'email')
                                 then greatest(reserve_jusqu_au, le_ + interval '7 days') else reserve_jusqu_au end
   where id = prospect_
     and statut in ('pas_de_reponse', 'a_rappeler', 'interesse', 'audit_envoye', 'rendez_vous');
  if not found then
    raise exception 'Note d''abord un appel sur cette entreprise';
  end if;
end;
$$;
revoke execute on function public.annuler_appel(uuid) from public, anon;
revoke execute on function public.changer_date(uuid, timestamptz) from public, anon;
grant execute on function public.annuler_appel(uuid) to authenticated;
grant execute on function public.changer_date(uuid, timestamptz) to authenticated;

-- Téléphone, site et pitch : mêmes fonctions, qui vérifient maintenant elles-mêmes à qui est la fiche.
create or replace function public.verifier_acces(prospect_ uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
  if not public.est_admin() and prospect_ not in (select public.mes_prospects()) then
    raise exception 'Ce prospect ne fait pas partie des tiens';
  end if;
end;
$$;
revoke execute on function public.verifier_acces(uuid) from public, anon, authenticated;

create or replace function public.saisir_contact(prospect_ uuid, telephone_ text, site_ text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  qui text := auth.jwt() ->> 'email';
  tel text := public.normaliser_telephone(telephone_);
  site text := nullif(trim(coalesce(site_, '')), '');
begin
  perform public.verifier_acces(prospect_);
  update public.prospects p
     set telephone = tel,
         domaine = site,
         donnees = p.donnees || jsonb_build_object('saisie', jsonb_strip_nulls(
           coalesce(p.donnees -> 'saisie', '{}'::jsonb) || jsonb_build_object(
             'telephone', case
               when tel is null then null
               when tel is not distinct from p.telephone then p.donnees -> 'saisie' -> 'telephone'
               else jsonb_build_object('valeur', tel, 'source', 'Saisie à la main', 'par', qui, 'date', now())
             end,
             'site', case
               when site is null then null
               when public.normaliser_domaine(site) is not distinct from p.domaine
                    and p.donnees -> 'saisie' -> 'site' ->> 'valeur' = site then p.donnees -> 'saisie' -> 'site'
               else jsonb_build_object('valeur', site, 'source', 'Saisie à la main', 'par', qui, 'date', now())
             end))),
         maj_le = now()
   where p.id = prospect_;
end;
$$;

create or replace function public.enregistrer_pitch(prospect_ uuid, pitch_ jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.verifier_acces(prospect_);
  update public.prospects p
     set donnees = p.donnees || jsonb_build_object('pitch', pitch_ || jsonb_build_object('par', auth.jwt() ->> 'email')),
         maj_le = now()
   where p.id = prospect_;
end;
$$;

revoke execute on function public.noter_appel(uuid, text, text, timestamptz) from public, anon;
revoke execute on function public.saisir_contact(uuid, text, text) from public, anon;
revoke execute on function public.enregistrer_pitch(uuid, jsonb) from public, anon;
grant execute on function public.noter_appel(uuid, text, text, timestamptz) to authenticated;
grant execute on function public.saisir_contact(uuid, text, text) to authenticated;
grant execute on function public.enregistrer_pitch(uuid, jsonb) to authenticated;

-- Appels du jour : les prospects chauds dont la date est arrivée y reviennent ; celles qu'un autre
-- suit n'y sont pas.
create or replace view public.liste_du_jour with (security_invoker = true) as
select id, nom, metier, ville, code_postal, telephone, statut, prochain_appel, essais_sans_reponse, cree_le,
       case when statut in ('a_rappeler', 'interesse', 'audit_envoye', 'rendez_vous') then 1
            when statut = 'pas_de_reponse' then 2
            else 3 end as rang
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

-- Droits : lire, oui ; modifier, seulement par les fonctions ------------------------------------

drop policy if exists "prospects : les siens (modifier)" on public.prospects;
drop trigger if exists garde_liste_partagee on public.prospects;
drop function if exists public.garde_liste_partagee();

drop policy if exists "appels : les siens (noter)" on public.appels;
drop policy if exists "appels : les siens (lire)" on public.appels;
create policy "appels : les siens (lire)" on public.appels for select to authenticated
  using ((select public.est_membre())
         and (lower(auteur_email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
              or prospect_id in (select public.mes_prospects())));

-- « Ne plus contacter » : toute l'équipe la lit, seuls les admins y touchent.
drop policy if exists "opposition : membres" on public.opposition;
create policy "opposition : lecture" on public.opposition for select to authenticated
  using ((select public.est_membre()));
create policy "opposition : admins" on public.opposition for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

-- Recherches : un appelant les lance et les lit, sans pouvoir les modifier, et dans sa zone.
drop policy if exists "recherches : les siennes" on public.recherches;
create policy "recherches : les siennes (lire)" on public.recherches for select to authenticated
  using ((select public.est_membre())
         and lower(auteur_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));
create policy "recherches : les siennes (lancer)" on public.recherches for insert to authenticated
  with check ((select public.est_membre())
              and lower(auteur_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));

-- « Saint-Étienne » → « saint etienne ».
create or replace function public.texte_simple(t text) returns text
language sql immutable set search_path = '' as $$
  select trim(regexp_replace(
    translate(replace(lower(coalesce(t, '')), 'œ', 'oe'), 'àâäáãéèêëíîïóôöõúùûüçñÿ', 'aaaaaeeeeiiioooouuuucny'),
    '[^a-z0-9]+', ' ', 'g'));
$$;

create or replace function public.departement_nom(code text) returns text
language sql immutable set search_path = '' as $$
  select '{"01":"ain","02":"aisne","03":"allier","04":"alpes de haute provence","05":"hautes alpes","06":"alpes maritimes","07":"ardeche","08":"ardennes","09":"ariege","10":"aube","11":"aude","12":"aveyron","13":"bouches du rhone","14":"calvados","15":"cantal","16":"charente","17":"charente maritime","18":"cher","19":"correze","2A":"corse du sud","2B":"haute corse","21":"cote d or","22":"cotes d armor","23":"creuse","24":"dordogne","25":"doubs","26":"drome","27":"eure","28":"eure et loir","29":"finistere","30":"gard","31":"haute garonne","32":"gers","33":"gironde","34":"herault","35":"ille et vilaine","36":"indre","37":"indre et loire","38":"isere","39":"jura","40":"landes","41":"loir et cher","42":"loire","43":"haute loire","44":"loire atlantique","45":"loiret","46":"lot","47":"lot et garonne","48":"lozere","49":"maine et loire","50":"manche","51":"marne","52":"haute marne","53":"mayenne","54":"meurthe et moselle","55":"meuse","56":"morbihan","57":"moselle","58":"nievre","59":"nord","60":"oise","61":"orne","62":"pas de calais","63":"puy de dome","64":"pyrenees atlantiques","65":"hautes pyrenees","66":"pyrenees orientales","67":"bas rhin","68":"haut rhin","69":"rhone","70":"haute saone","71":"saone et loire","72":"sarthe","73":"savoie","74":"haute savoie","75":"paris","76":"seine maritime","77":"seine et marne","78":"yvelines","79":"deux sevres","80":"somme","81":"tarn","82":"tarn et garonne","83":"var","84":"vaucluse","85":"vendee","86":"vienne","87":"haute vienne","88":"vosges","89":"yonne","90":"territoire de belfort","91":"essonne","92":"hauts de seine","93":"seine saint denis","94":"val de marne","95":"val d oise","971":"guadeloupe","972":"martinique","973":"guyane","974":"la reunion","976":"mayotte"}'::jsonb ->> code;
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
drop trigger if exists garde_recherche on public.recherches;
create trigger garde_recherche before insert on public.recherches
for each row execute function public.garde_recherche();
revoke execute on function public.garde_recherche() from public, anon, authenticated;
revoke execute on function public.texte_simple(text) from public, anon, authenticated;
revoke execute on function public.departement_nom(text) from public, anon, authenticated;

-- Cagnotte : la base calcule elle-même le solde, la facture et refuse un montant trop haut ------

-- Mêmes règles que src/lib/commissions.ts : 1er mois acquis 14 jours après la signature, puis une
-- commission à chaque date anniversaire tant que le client est abonné.
create or replace function public.solde_cagnotte(qui text) returns numeric
language sql stable security definer set search_path = '' as $$
  with jour as (select (now() at time zone 'utc')::date as d),
  acquis as (
    select coalesce(sum(
      case when c.signe_le + 14 <= jour.d then c.commission_premier_mois else 0 end
      + c.commission_mensuelle * (
          select count(*) from generate_series(1, 599) k
           where (c.signe_le + make_interval(months => k))::date <= jour.d
             and (c.resilie_le is null or (c.signe_le + make_interval(months => k))::date < c.resilie_le))
    ), 0) as total
    from public.contrats c, jour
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
revoke execute on function public.solde_cagnotte(text) from public, anon, authenticated;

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
    'client', 'Legend Web',
    'libelle', 'Commissions d''apport d''affaires et bonus (clients rapportés à Legend Web)',
    'montant', m));
  return numero_;
end;
$$;

create or replace function public.annuler_demande(demande_ uuid) returns void
language sql security definer set search_path = '' as $$
  update public.demandes_versement set statut = 'annulee', traitee_le = now()
   where id = demande_ and statut = 'en_attente' and public.est_membre()
     and lower(appelant_email) = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;
revoke execute on function public.demander_versement(numeric) from public, anon;
revoke execute on function public.annuler_demande(uuid) from public, anon;
grant execute on function public.demander_versement(numeric) to authenticated;
grant execute on function public.annuler_demande(uuid) to authenticated;

drop policy if exists "demandes : les siennes (demander)" on public.demandes_versement;
drop policy if exists "demandes : les siennes (annuler)" on public.demandes_versement;

-- Contrats : un seul en cours par client, et un client signé ne peut pas être effacé.
create unique index if not exists contrats_un_seul_en_cours on public.contrats (prospect_id) where resilie_le is null;
alter table public.contrats drop constraint if exists contrats_prospect_id_fkey;
alter table public.contrats add constraint contrats_prospect_id_fkey
  foreign key (prospect_id) references public.prospects (id) on delete restrict;

-- Droits inutiles au site (vider une table, poser des déclencheurs) : retirés à tout le monde.
revoke truncate, references, trigger on all tables in schema public from authenticated, anon;

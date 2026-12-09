-- Étape 11 : liste du jour, mode appel et relances automatiques.
-- prochain_appel : quand rappeler (rappel promis, ou nouvel essai après « pas de réponse »).
-- Après 3 « pas de réponse », le prospect passe au canal email (brouillons à l'étape 12).

alter table public.prospects add column prochain_appel timestamptz;
alter table public.prospects add column essais_sans_reponse integer not null default 0;
alter table public.prospects add column canal text not null default 'telephone' check (canal in ('telephone', 'email'));
create index prospects_prochain_appel_idx on public.prospects (prochain_appel) where prochain_appel is not null;

-- n jours ouvrés plus tard (samedi et dimanche sautés), à 10 h, heure de Paris.
create function public.jours_ouvres_plus(depuis timestamptz, n integer)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  j date := (depuis at time zone 'Europe/Paris')::date;
  restants integer := n;
begin
  while restants > 0 loop
    j := j + 1;
    if extract(isodow from j) < 6 then
      restants := restants - 1;
    end if;
  end loop;
  return (j + time '10:00') at time zone 'Europe/Paris';
end;
$$;

create or replace function public.noter_appel(prospect_ uuid, resultat_ text, note_ text default null,
                                              rappel_le_ timestamptz default null)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  p public.prospects;
  id_ bigint;
  essais integer;
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
  select * into p from public.prospects where id = prospect_;
  if p.id is null then
    raise exception 'Prospect introuvable';
  end if;
  if p.statut = 'ne_plus_contacter' then
    raise exception 'Cette entreprise a demandé à ne plus être contactée : blocage définitif';
  end if;

  insert into public.appels (prospect_id, resultat, note, rappel_le, auteur_id, auteur_email)
  values (prospect_, resultat_, nullif(trim(coalesce(note_, '')), ''),
          case when resultat_ = 'a_rappeler' then rappel_le_ end, auth.uid(), auth.jwt() ->> 'email')
  returning id into id_;

  essais := case when resultat_ = 'pas_de_reponse' then p.essais_sans_reponse + 1 else 0 end;
  update public.prospects
     set statut = resultat_,
         essais_sans_reponse = essais,
         -- 3 essais sans réponse : on passe à l'email. Tout autre résultat veut dire qu'on a eu
         -- la personne au téléphone : on revient au téléphone.
         canal = case when resultat_ = 'pas_de_reponse' and essais >= 3 then 'email' else 'telephone' end,
         prochain_appel = case
           when resultat_ = 'pas_de_reponse' and essais < 3 then public.jours_ouvres_plus(now(), 2)
           when resultat_ = 'a_rappeler' then coalesce(rappel_le_, public.jours_ouvres_plus(now(), 1))
           else null end,
         maj_le = now()
   where id = prospect_;

  if resultat_ = 'ne_plus_contacter' and coalesce(p.siren, p.telephone, p.domaine) is not null then
    insert into public.opposition (siren, telephone, domaine, raison, auteur_id)
    values (p.siren, p.telephone, p.domaine,
            coalesce('Demandé lors d''un appel : ' || nullif(trim(coalesce(note_, '')), ''), 'Demandé lors d''un appel'),
            auth.uid());
  end if;
  return id_;
end;
$$;

-- Liste du jour : rappels promis d'abord, puis nouveaux essais, puis nouveaux prospects. Seulement
-- les prospects qui ont un téléphone et ne sont pas passés à l'email.
create view public.liste_du_jour with (security_invoker = true) as
select p.id, p.nom, p.metier, p.ville, p.code_postal, p.telephone, p.statut, p.prochain_appel,
       p.essais_sans_reponse, p.cree_le,
       case p.statut when 'a_rappeler' then 1 when 'pas_de_reponse' then 2 else 3 end as rang
  from public.prospects p
 where p.telephone is not null
   and p.canal = 'telephone'
   and (
     p.statut = 'a_appeler'
     or (p.statut in ('a_rappeler', 'pas_de_reponse')
         and p.prochain_appel < ((now() at time zone 'Europe/Paris')::date + 1)::timestamp at time zone 'Europe/Paris')
   )
   and not exists (select 1 from public.opposition o
                    where o.siren = p.siren or o.telephone = p.telephone or o.domaine = p.domaine);

grant select on public.liste_du_jour to authenticated, service_role;

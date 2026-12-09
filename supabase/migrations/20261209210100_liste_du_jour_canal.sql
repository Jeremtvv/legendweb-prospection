-- Étape 11 (correctif) : un appel décroché fait revenir le prospect au téléphone.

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

-- Étape 10 : suivi des appels. Un clic note le résultat d'un appel : il entre dans le journal (table
-- appels, avec son auteur) et devient le statut du prospect. « Ne plus contacter » inscrit aussi
-- l'entreprise dans la liste d'opposition, qui l'écarte de toutes les recherches suivantes, pour toujours.
create function public.noter_appel(prospect_ uuid, resultat_ text, note_ text default null,
                                   rappel_le_ timestamptz default null)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  p public.prospects;
  id_ bigint;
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

  update public.prospects set statut = resultat_, maj_le = now() where id = prospect_;

  if resultat_ = 'ne_plus_contacter' and coalesce(p.siren, p.telephone, p.domaine) is not null then
    insert into public.opposition (siren, telephone, domaine, raison, auteur_id)
    values (p.siren, p.telephone, p.domaine,
            coalesce('Demandé lors d''un appel : ' || nullif(trim(coalesce(note_, '')), ''), 'Demandé lors d''un appel'),
            auth.uid());
  end if;
  return id_;
end;
$$;

revoke execute on function public.noter_appel(uuid, text, text, timestamptz) from public, anon;
grant execute on function public.noter_appel(uuid, text, text, timestamptz) to authenticated;

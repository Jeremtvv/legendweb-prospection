-- Le CV (PDF) d'une candidature, dans un espace de fichiers privé.
-- Un visiteur ne peut déposer qu'un seul fichier : celui de la candidature qu'il vient d'envoyer,
-- à un emplacement au nom impossible à deviner. Il ne peut ni le relire ni le remplacer.
-- Seuls les admins lisent et suppriment.

alter table public.candidatures add column cv_chemin text unique;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cv', 'cv', false, 4194304, array['application/pdf']);

-- Mêmes contrôles et mêmes réponses que postuler(), avec en plus l'emplacement où déposer le CV.
create function public.postuler_avec_cv(
  prenom_ text, nom_ text, email_ text, telephone_ text, ville_ text,
  situation_ text, disponibilite_ text, experience_ text, motivation_ text, source_ text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  reponse text;
  chemin text := gen_random_uuid() || '.pdf';
begin
  reponse := public.postuler(
    prenom_, nom_, email_, telephone_, ville_, situation_, disponibilite_, experience_, motivation_, source_
  );
  if reponse <> 'ok' then
    return jsonb_build_object('reponse', reponse);
  end if;
  -- now() est l'heure de la transaction : c'est la ligne que postuler() vient d'ajouter.
  update public.candidatures set cv_chemin = chemin
  where email = lower(trim(email_)) and cree_le = now();
  return jsonb_build_object('reponse', reponse, 'chemin', chemin);
end;
$$;

-- Vrai si une candidature des 10 dernières minutes attend un CV à cet emplacement.
create function public.cv_attendu(chemin_ text) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.candidatures where cv_chemin = chemin_ and cree_le > now() - interval '10 minutes'
  );
$$;

-- Le dépôt du CV a échoué : la candidature est retirée, pour que la personne puisse la renvoyer.
create function public.annuler_candidature_sans_cv(chemin_ text) returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.candidatures
  where cv_chemin = chemin_
    and statut = 'nouvelle'
    and cree_le > now() - interval '10 minutes'
    and not exists (select 1 from storage.objects where bucket_id = 'cv' and name = chemin_);
$$;

revoke all on function public.postuler_avec_cv(text, text, text, text, text, text, text, text, text, text) from public;
revoke all on function public.cv_attendu(text) from public;
revoke all on function public.annuler_candidature_sans_cv(text) from public;
grant execute on function public.postuler_avec_cv(text, text, text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.cv_attendu(text) to anon, authenticated;
grant execute on function public.annuler_candidature_sans_cv(text) to anon, authenticated;

create policy "cv : dépôt avec sa candidature" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'cv' and (select public.cv_attendu(name)));
create policy "cv : admins lisent" on storage.objects
  for select to authenticated using (bucket_id = 'cv' and (select public.est_admin()));
create policy "cv : admins suppriment" on storage.objects
  for delete to authenticated using (bucket_id = 'cv' and (select public.est_admin()));

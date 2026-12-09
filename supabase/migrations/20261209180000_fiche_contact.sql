-- Étape 7 : téléphone et site saisis à la main sur la fiche, en attendant Google (étape 14).
-- Chaque valeur garde sa source, son auteur et sa date dans donnees.saisie ; une valeur inchangée
-- garde sa date d'origine. Le trigger normaliser_contacts range téléphone et domaine.
create function public.saisir_contact(prospect_ uuid, telephone_ text, site_ text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  qui text := auth.jwt() ->> 'email';
  tel text := public.normaliser_telephone(telephone_);
  site text := nullif(trim(coalesce(site_, '')), '');
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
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

revoke execute on function public.saisir_contact(uuid, text, text) from public, anon;
grant execute on function public.saisir_contact(uuid, text, text) to authenticated;

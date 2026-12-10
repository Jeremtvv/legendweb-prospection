-- Refus d'une candidature : le motif, la date à partir de laquelle on peut repostuler,
-- et l'heure d'envoi de l'email de refus. postuler() refuse une candidature avant cette date.

alter table public.candidatures
  add column motif_refus text check (char_length(motif_refus) <= 1000),
  add column retenter_apres date,
  add column email_refus_le timestamptz;

-- Renvoie 'ok', 'deja' (même email dans les dernières 24 h), 'trop' (plus de 30 en une heure)
-- ou 'attendre AAAA-MM-JJ' (refusée, avec une date avant laquelle on ne repostule pas).
create or replace function public.postuler(
  prenom_ text, nom_ text, email_ text, telephone_ text, ville_ text,
  situation_ text, disponibilite_ text, experience_ text, motivation_ text, source_ text
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  e text := lower(trim(email_));
  d date;
begin
  if (select count(*) from public.candidatures where cree_le > now() - interval '1 hour') >= 30 then
    return 'trop';
  end if;
  select max(retenter_apres) into d from public.candidatures where email = e and statut = 'refusee';
  if d is not null and d > current_date then
    return 'attendre ' || to_char(d, 'YYYY-MM-DD');
  end if;
  if exists (select 1 from public.candidatures where email = e and cree_le > now() - interval '1 day') then
    return 'deja';
  end if;
  insert into public.candidatures (prenom, nom, email, telephone, ville, situation, disponibilite, experience, motivation, source)
  values (
    trim(prenom_), trim(nom_), e, trim(telephone_), trim(ville_), situation_, disponibilite_,
    nullif(trim(experience_), ''), trim(motivation_), nullif(trim(source_), '')
  );
  return 'ok';
end;
$$;

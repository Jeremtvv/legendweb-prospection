-- Candidatures d'appelants, envoyées depuis la page publique /postuler.
-- Les visiteurs n'écrivent pas dans la table : ils passent par postuler() (contrôles et limites).
-- Seuls les admins lisent, modifient et suppriment.

create table public.candidatures (
  id uuid primary key default gen_random_uuid(),
  cree_le timestamptz not null default now(),
  prenom text not null check (char_length(prenom) between 1 and 80),
  nom text not null check (char_length(nom) between 1 and 80),
  email text not null check (char_length(email) between 3 and 200 and email like '%_@_%'),
  telephone text not null check (char_length(telephone) between 6 and 30),
  ville text not null check (char_length(ville) between 1 and 120),
  situation text not null check (situation in ('etudiant', 'salarie', 'independant', 'recherche', 'autre')),
  disponibilite text not null check (disponibilite in ('moins_5', '5_10', '10_20', 'plus_20')),
  experience text check (char_length(experience) <= 2000),
  motivation text not null check (char_length(motivation) between 1 and 3000),
  source text check (char_length(source) <= 200),
  statut text not null default 'nouvelle' check (statut in ('nouvelle', 'contactee', 'retenue', 'refusee')),
  traite_par text,
  traite_le timestamptz
);

create index candidatures_cree_le on public.candidatures (cree_le desc);
create index candidatures_email on public.candidatures (email);

alter table public.candidatures enable row level security;

create policy "candidatures : admins lisent" on public.candidatures
  for select to authenticated using ((select public.est_admin()));
create policy "candidatures : admins modifient" on public.candidatures
  for update to authenticated using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "candidatures : admins suppriment" on public.candidatures
  for delete to authenticated using ((select public.est_admin()));

-- Envoi d'une candidature. Renvoie 'ok', 'deja' (même email dans les dernières 24 h)
-- ou 'trop' (plus de 30 candidatures en une heure : sans doute un robot).
create function public.postuler(
  prenom_ text, nom_ text, email_ text, telephone_ text, ville_ text,
  situation_ text, disponibilite_ text, experience_ text, motivation_ text, source_ text
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  e text := lower(trim(email_));
begin
  if (select count(*) from public.candidatures where cree_le > now() - interval '1 hour') >= 30 then
    return 'trop';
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

revoke all on function public.postuler(text, text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.postuler(text, text, text, text, text, text, text, text, text, text) to anon, authenticated;

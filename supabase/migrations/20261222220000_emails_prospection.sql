-- Emails de prospection envoyés depuis la boîte Legend Web (page /emails, responsables seulement).
-- Un responsable relit un brouillon puis l'envoie. La base garantit qu'on n'écrit jamais deux fois à la même
-- adresse : une seule ligne par adresse, et un email parti ne se modifie plus et ne se supprime plus.

create table public.emails_prospection (
  id uuid primary key default gen_random_uuid(),
  cree_le timestamptz not null default now(),
  destinataire text not null check (char_length(destinataire) between 1 and 160),
  email text not null check (email = lower(btrim(email)) and char_length(email) <= 200 and email ~ '^[^[:space:]@,;<>"]+@[^[:space:]@,;<>"]+\.[^[:space:]@,;<>"]+$'),
  contexte text check (char_length(contexte) <= 1000),
  sujet text not null check (char_length(btrim(sujet)) between 1 and 200 and sujet !~ '[\r\n]'),
  texte text not null check (char_length(btrim(texte)) between 1 and 10000),
  -- brouillon → envoi (réservé, en train de partir) → envoye. Un envoi coupé en route reste en « envoi »
  -- jusqu'à ce qu'un responsable vérifie : on ne le renvoie jamais tout seul.
  statut text not null default 'brouillon' check (statut in ('brouillon', 'envoi', 'envoye')),
  envoye_le timestamptz,
  envoye_par text,
  erreur text
);

create unique index emails_prospection_email on public.emails_prospection (email);
create index emails_prospection_envoye_le on public.emails_prospection (envoye_le desc);
alter table public.emails_prospection enable row level security;

create policy "emails : admins lisent" on public.emails_prospection
  for select to authenticated using ((select public.est_admin()));
create policy "emails : admins écrivent des brouillons" on public.emails_prospection
  for insert to authenticated with check ((select public.est_admin()) and statut = 'brouillon');
create policy "emails : admins modifient les brouillons" on public.emails_prospection
  for update to authenticated using ((select public.est_admin()) and statut = 'brouillon')
  with check ((select public.est_admin()) and statut = 'brouillon');
create policy "emails : admins suppriment les brouillons" on public.emails_prospection
  for delete to authenticated using ((select public.est_admin()) and statut = 'brouillon');

-- Le statut et la trace d'envoi ne s'écrivent que par les fonctions ci-dessous.
revoke all on public.emails_prospection from anon, authenticated;
grant select, delete on public.emails_prospection to authenticated;
grant insert (destinataire, email, contexte, sujet, texte), update (destinataire, email, contexte, sujet, texte)
  on public.emails_prospection to authenticated;

-- Réserve l'envoi d'un brouillon, juste avant de le confier au serveur d'emails. Deux clics en même temps : un seul gagne.
-- Renvoie 'ok', 'absent' (déjà parti ou supprimé), 'a_completer' (il reste un [champ] à remplir),
-- 'oppose' (« Ne plus contacter ») ou 'limite' (20 emails par jour, pour ne pas faire bloquer la boîte).
create function public.reserver_email(id_ uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  m public.emails_prospection;
begin
  if not public.est_admin() then
    raise exception 'Réservé aux responsables';
  end if;
  perform pg_advisory_xact_lock(hashtext('emails_prospection'));
  select * into m from public.emails_prospection where id = id_ and statut = 'brouillon' for update;
  if not found then return 'absent'; end if;
  if (m.sujet || m.texte) ~ '\[[^]]*\]' then return 'a_completer'; end if;
  if exists (
    select 1 from public.opposition o
    where lower(o.email) = m.email or lower(o.domaine) = split_part(m.email, '@', 2)
  ) then return 'oppose'; end if;
  if (
    select count(*) from public.emails_prospection
    where statut <> 'brouillon'
      and (envoye_le at time zone 'Europe/Paris')::date = (now() at time zone 'Europe/Paris')::date
  ) >= 20 then return 'limite'; end if;
  update public.emails_prospection
  set statut = 'envoi', envoye_le = now(), envoye_par = lower(auth.jwt() ->> 'email'), erreur = null
  where id = id_;
  return 'ok';
end;
$$;

-- Note la suite d'un envoi réservé : parti pour de bon, ou pas parti (il redevient un brouillon).
create function public.terminer_email(id_ uuid, parti_ boolean, erreur_ text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.est_admin() then
    raise exception 'Réservé aux responsables';
  end if;
  update public.emails_prospection
  set statut = case when parti_ then 'envoye' else 'brouillon' end,
      envoye_le = case when parti_ then envoye_le end,
      envoye_par = case when parti_ then envoye_par end,
      erreur = case when parti_ then null else left(erreur_, 500) end
  where id = id_ and statut = 'envoi';
end;
$$;

revoke all on function public.reserver_email(uuid), public.terminer_email(uuid, boolean, text) from public, anon;
grant execute on function public.reserver_email(uuid), public.terminer_email(uuid, boolean, text) to authenticated;

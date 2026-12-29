-- Questions posées à Claude depuis une fiche (responsables seulement), avec un plafond de dépense par mois.
-- Le coût le plus haut possible est réservé avant chaque appel, puis remplacé par le coût réel : le plafond
-- tient même si deux personnes demandent en même temps, ou si une réponse se perd en route.

create table public.questions_fiche (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.prospects (id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 1 and 500),
  reponse text check (char_length(reponse) <= 8000),
  -- En millionièmes de dollar.
  cout integer not null check (cout >= 0),
  auteur_email text not null,
  cree_le timestamptz not null default now()
);

create index questions_fiche_prospect on public.questions_fiche (prospect_id, cree_le);
create index questions_fiche_cree_le on public.questions_fiche (cree_le);
alter table public.questions_fiche enable row level security;

create policy "questions : responsables lisent" on public.questions_fiche
  for select to authenticated using ((select public.est_admin()));

-- Personne n'écrit directement : seulement par les deux fonctions ci-dessous.
revoke all on public.questions_fiche from anon, authenticated;
grant select on public.questions_fiche to authenticated;

-- Réserve une question. Renvoie son numéro, ou null si le plafond du mois (2 $) serait dépassé.
create function public.reserver_question(prospect_ uuid, question_ text, cout_max_ integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  plafond constant integer := 2000000;
  nouveau uuid;
begin
  if not public.est_admin() then
    raise exception 'Réservé aux responsables' using errcode = '42501';
  end if;
  if cout_max_ is null or cout_max_ < 1000 then
    raise exception 'Coût invalide';
  end if;
  perform pg_advisory_xact_lock(hashtext('questions_fiche'));
  if cout_max_ + (
    select coalesce(sum(q.cout), 0) from public.questions_fiche q
     where q.cree_le >= (date_trunc('month', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris')
  ) > plafond then
    return null;
  end if;
  insert into public.questions_fiche (prospect_id, question, cout, auteur_email)
  values (prospect_, btrim(question_), cout_max_, lower(auth.jwt() ->> 'email'))
  returning id into nouveau;
  return nouveau;
end;
$$;

-- Range la réponse et le coût réel, une seule fois, par la personne qui a posé la question.
create function public.terminer_question(id_ uuid, reponse_ text, cout_ integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.est_admin() then
    raise exception 'Réservé aux responsables' using errcode = '42501';
  end if;
  update public.questions_fiche q
     set reponse = left(reponse_, 8000), cout = cout_
   where q.id = id_ and q.reponse is null and q.auteur_email = lower(auth.jwt() ->> 'email');
end;
$$;

revoke execute on function public.reserver_question(uuid, text, integer) from public, anon;
revoke execute on function public.terminer_question(uuid, text, integer) from public, anon;
grant execute on function public.reserver_question(uuid, text, integer) to authenticated;
grant execute on function public.terminer_question(uuid, text, integer) to authenticated;

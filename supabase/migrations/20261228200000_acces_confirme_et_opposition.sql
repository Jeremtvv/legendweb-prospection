-- Sécurité (points 2, 4 et 5 de l'audit du 28/12/2026) :
-- 1. Un compte n'entre dans l'équipe qu'après avoir prouvé qu'il lit bien la boîte email du membre.
-- 2. Un visiteur ne peut plus demander à la base si une adresse fait partie de l'équipe ; essais limités.
-- 3. La liste « ne plus contacter » et ses raisons ne sont lues que par les responsables.
-- À appliquer AVANT la mise en ligne du code, après 20261228170000_connexions_et_journal.sql.
-- Avant de l'appliquer, vérifier les comptes déjà créés (voir docs/avancement.md) : ceux de l'équipe sont conservés.

-- Ces fonctions ferment des sessions : mieux vaut échouer ici qu'à la première connexion.
do $$ begin
  if not (has_table_privilege('auth.sessions', 'SELECT') and has_table_privilege('auth.sessions', 'DELETE')
          and has_table_privilege('auth.users', 'SELECT') and has_table_privilege('auth.users', 'UPDATE')) then
    raise exception 'Ce rôle ne peut pas gérer les sessions : applique la migration avec le rôle « postgres »';
  end if;
end $$;

-- 1. Un membre = une ligne de l'équipe + le compte qui a prouvé son adresse -----------------------

alter table public.equipe add column compte_id uuid unique references auth.users (id) on delete set null;

-- Les membres qui se servent déjà de l'outil n'ont rien à refaire.
update public.equipe e set compte_id = u.id
  from auth.users u where lower(u.email) = e.email and u.email_confirmed_at is not null;

-- La ligne de la personne connectée. La session doit encore exister : une session fermée perd l'accès tout de suite.
create function public.mon_role() returns text
language sql stable security definer set search_path = '' as $$
  select e.role from public.equipe e
   where e.compte_id = auth.uid() and e.actif
     and e.email = lower(coalesce(auth.jwt() ->> 'email', ''))
     and exists (select 1 from auth.sessions s
                  where s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid and s.user_id = e.compte_id);
$$;
revoke execute on function public.mon_role() from public, anon, authenticated;

create or replace function public.est_membre() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.mon_role() is not null;
$$;

create or replace function public.est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.mon_role() = 'admin', false);
$$;

drop policy "equipe : lecture" on public.equipe;
create policy "equipe : lecture" on public.equipe for select to authenticated
  using ((select public.est_admin())
         or ((select public.est_membre()) and email = lower(coalesce((select auth.jwt()) ->> 'email', ''))));

-- Appelée au retour du lien reçu par email. Seule une session ouverte par ce lien compte : un compte créé avec
-- un simple mot de passe n'a rien prouvé. Si quelqu'un avait créé ce compte avant le vrai membre, son mot de
-- passe et ses sessions sont supprimés ici.
create function public.rattacher_compte() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  jeton jsonb := auth.jwt();
  moi uuid := auth.uid();
  session_ uuid := nullif(jeton ->> 'session_id', '')::uuid;
  adresse text := lower(coalesce(jeton ->> 'email', ''));
begin
  if public.est_membre() then
    return true;
  end if;
  if not exists (select 1 from auth.sessions s join auth.users u on u.id = s.user_id
                  where s.id = session_ and u.id = moi and lower(u.email) = adresse)
     or not jsonb_path_exists(jeton, '$.amr[*].method ? (@ == "otp" || @ == "magiclink" || @ == "email/signup" || @ == "recovery" || @ == "invite")')
     or exists (select 1 from public.equipe where compte_id = moi) then
    return false;
  end if;
  update public.equipe set compte_id = moi where email = adresse and actif and compte_id is null;
  if not found then
    return false;
  end if;
  delete from auth.sessions where user_id = moi and id <> session_;
  update auth.users set encrypted_password = null where id = moi;
  return true;
end;
$$;
revoke execute on function public.rattacher_compte() from public, anon;
grant execute on function public.rattacher_compte() to authenticated;

-- Même chose pour mot-de-passe.bat (clé secrète) : un responsable choisit le mot de passe d'un membre.
create function public.lier_compte(email_ text, compte_ uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.equipe set compte_id = compte_ where email = lower(trim(email_));
  if not found then
    raise exception 'Cette adresse ne fait pas partie de l''équipe';
  end if;
  delete from auth.sessions where user_id = compte_;
end;
$$;
revoke execute on function public.lier_compte(text, uuid) from public, anon, authenticated;
grant execute on function public.lier_compte(text, uuid) to service_role;

-- Un compte qui change d'adresse doit se reconnecter : le lien reçu à l'ancienne adresse ne prouve pas la nouvelle.
create function public.fermer_sessions_si_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.sessions where user_id = new.id;
  return null;
end;
$$;
revoke execute on function public.fermer_sessions_si_email_change() from public, anon, authenticated;
create trigger fermer_sessions_si_email_change after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function public.fermer_sessions_si_email_change();

-- À brancher dans Supabase (Authentication > Hooks > Before User Created) : seules les adresses de l'équipe
-- peuvent créer un compte. La première connexion d'un membre continue donc de marcher.
create function public.hook_creation_compte(event jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.equipe where email = lower(event -> 'user' ->> 'email') and actif) then '{}'::jsonb
    else '{"error": {"http_code": 403, "message": "Inscription fermée"}}'::jsonb
  end;
$$;
revoke execute on function public.hook_creation_compte(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_creation_compte(jsonb) to supabase_auth_admin;

-- 2. Connexion -------------------------------------------------------------------------------------

-- L'ancien site en ligne l'appelle encore : elle répond la même chose à tout le monde, et ne dit donc plus rien.
-- À supprimer une fois le nouveau code en ligne.
create or replace function public.peut_se_connecter(email_ text) returns boolean
language sql immutable set search_path = '' as $$ select true $$;

-- Essais du dernier quart d'heure. Le site n'envoie que des empreintes (IP, et IP + adresse email).
create table public.essais_connexion (
  ip text not null,
  adresse text not null,
  le timestamptz not null default now()
);
create index essais_connexion_ip on public.essais_connexion (ip);
create index essais_connexion_le on public.essais_connexion (le);
alter table public.essais_connexion enable row level security;
revoke all on public.essais_connexion from anon, authenticated;

-- Vrai si l'essai est permis : 10 par adresse email et 40 en tout, par quart d'heure et par connexion internet.
create function public.noter_essai(ip_ text, adresse_ text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if ip_ is null or adresse_ is null or length(ip_) <> 64 or length(adresse_) <> 64 then
    return false;
  end if;
  perform pg_advisory_xact_lock(hashtext('essais:' || ip_));
  delete from public.essais_connexion where le < now() - interval '15 minutes';
  if (select count(*) >= 40 or count(*) filter (where adresse = adresse_) >= 10
        from public.essais_connexion where ip = ip_) then
    return false;
  end if;
  insert into public.essais_connexion (ip, adresse) values (ip_, adresse_);
  return true;
end;
$$;
revoke execute on function public.noter_essai(text, text) from public;
grant execute on function public.noter_essai(text, text) to anon, authenticated;

-- Appelée chaque jour par le site pour que la base gratuite reste active. Fait un peu de ménage au passage.
create function public.reveil() returns void
language sql security definer set search_path = '' as $$
  delete from public.essais_connexion where le < now() - interval '15 minutes';
$$;
revoke execute on function public.reveil() from public;
grant execute on function public.reveil() to anon, authenticated;

-- 3. « Ne plus contacter » : la liste pour les responsables, un simple oui ou non pour les autres ---

drop policy "opposition : lecture" on public.opposition;

create function public.est_opposee(siren_ text, telephone_ text, domaine_ text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.opposition o
                  where o.siren = siren_ or o.telephone = telephone_ or o.domaine = domaine_)
         and public.est_membre();
$$;
revoke execute on function public.est_opposee(text, text, text) from public, anon;
grant execute on function public.est_opposee(text, text, text) to authenticated;

-- Appels du jour : inchangée, sauf la vérification « ne plus contacter » qui passe par la fonction.
-- « domaine » et « site » existent déjà dans la base en ligne (audit avant appel, 21/12/2026) : une vue ne peut pas perdre de colonnes.
create or replace view public.liste_du_jour with (security_invoker = true) as
select id, nom, metier, ville, code_postal, telephone, statut, prochain_appel, essais_sans_reponse, cree_le,
       case when statut in ('a_rappeler', 'interesse', 'audit_envoye', 'rendez_vous') then 1
            when statut = 'pas_de_reponse' then 2
            else 3 end as rang,
       (case when domaine is not null then 2 else 0 end)
       + (case when donnees -> 'site' ->> 'mobile' = 'false' then 2 else 0 end)
       + (case when donnees -> 'site' ->> 'https' = 'false' then 2 else 0 end)
       + (case when donnees -> 'site' -> 'vitesse' ->> 'score_mobile' ~ '^[0-4]?[0-9](\.[0-9]+)?$' then 1 else 0 end)
       + (case when coalesce(donnees -> 'registre' ->> 'tranche_effectif_salarie', 'NN') in ('NN', '00') then 0 else 1 end)
       + (case when left(donnees -> 'registre' ->> 'date_creation', 10) < to_char(now() - interval '2 years', 'YYYY-MM-DD') then 1 else 0 end)
       as priorite,
       domaine, donnees -> 'site' as site
  from public.prospects p
 where telephone is not null and canal = 'telephone'
   and (statut = 'a_appeler'
        or (statut in ('a_rappeler', 'pas_de_reponse', 'interesse', 'audit_envoye', 'rendez_vous')
            and prochain_appel < (((now() at time zone 'Europe/Paris')::date + 1)::timestamp at time zone 'Europe/Paris')))
   and not public.est_opposee(p.siren, p.telephone, p.domaine)
   and retire_le is null
   and not (partage_le is not null and (reserve_jusqu_au is null or reserve_jusqu_au <= now()))
   and not public.pris_par_un_autre(id);

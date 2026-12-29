// Une vraie base Postgres en mémoire, avec toutes les migrations du dépôt, pour tester les droits
// sans toucher à la base en ligne.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

const DOSSIER = new URL("../supabase/migrations/", import.meta.url);

// `membresConnectes` : chaque compte a une session ouverte (même numéro que lui), et une personne ajoutée à
// l'équipe est reliée à son compte, comme après sa première connexion. Un responsable y a l'accès complet.
export async function creerBase({ membresConnectes = true } = {}) {
  const db = new PGlite();
  // Ce que Supabase fournit d'habitude : les rôles et les schémas « auth » et « storage ».
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls; create role supabase_auth_admin;
    create schema auth;
    create table auth.users (id uuid primary key, email text, encrypted_password text, email_confirmed_at timestamptz default now());
    create table auth.sessions (id uuid primary key, user_id uuid not null references auth.users (id) on delete cascade);
    create function auth.jwt() returns jsonb language sql stable as
      $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, unique (bucket_id, name));
    alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated;
    grant usage on schema public, auth, storage to anon, authenticated, service_role;
    grant execute on all functions in schema auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to service_role;
  `);
  for (const f of readdirSync(DOSSIER).filter((f) => f.endsWith(".sql")).sort()) {
    try {
      await db.exec(readFileSync(new URL(f, DOSSIER), "utf8"));
    } catch (e) {
      throw new Error(`Migration ${f} : ${e.message}`);
    }
  }
  if (membresConnectes) {
    await db.exec(`
      create function auth.ouvrir_session() returns trigger language plpgsql as
        $$ begin insert into auth.sessions values (new.id, new.id); return null; end $$;
      create trigger ouvrir_session after insert on auth.users for each row execute function auth.ouvrir_session();
      create function auth.relier() returns trigger language plpgsql as
        $$ begin new.compte_id := (select id from auth.users where email = new.email); new.acces_complet := new.role = 'admin'; return new; end $$;
      create trigger relier before insert on public.equipe for each row execute function auth.relier();
    `);
  }
  return db;
}

// Exécute une requête comme le ferait le site pour une personne connectée.
export async function commeMembre(db, { id, email, session = id, amr = [] }, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: id, email, role: "authenticated", session_id: session, amr }),
    ]);
    await tx.exec("set local role authenticated");
    return (await tx.query(sql, params)).rows;
  });
}

// Exécute une requête comme le ferait un visiteur non connecté.
export async function commeVisiteur(db, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role anon");
    return (await tx.query(sql, params)).rows;
  });
}

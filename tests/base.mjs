// Une vraie base Postgres en mémoire, avec toutes les migrations du dépôt, pour tester les droits
// sans toucher à la base en ligne.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

const DOSSIER = new URL("../supabase/migrations/", import.meta.url);

export async function creerBase() {
  const db = new PGlite();
  // Ce que Supabase fournit d'habitude : les rôles et le schéma « auth ».
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.jwt() returns jsonb language sql stable as
      $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
    grant usage on schema public, auth to anon, authenticated, service_role;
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
  return db;
}

// Exécute une requête comme le ferait le site pour une personne connectée.
export async function commeMembre(db, { id, email }, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: id, email, role: "authenticated" }),
    ]);
    await tx.exec("set local role authenticated");
    return (await tx.query(sql, params)).rows;
  });
}

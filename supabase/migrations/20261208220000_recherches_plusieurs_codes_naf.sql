-- Étape 3. Un métier peut couvrir plusieurs codes NAF (ex. plombier-chauffagiste : 43.22A et 43.22B).
alter table public.recherches alter column code_naf type text[] using case when code_naf is null then null else array[code_naf] end;
alter table public.recherches rename column code_naf to codes_naf;
alter table public.recherches alter column codes_naf set default '{}';
alter table public.recherches add column niche text;
alter table public.recherches add column departement text;
-- Auteur rempli d'office avec la personne connectée.
alter table public.recherches alter column auteur_id set default auth.uid();
alter table public.recherches alter column auteur_email set default (auth.jwt() ->> 'email');
create index recherches_recentes_idx on public.recherches (cree_le desc);

-- Taille d'entreprise visée : toutes, tpe (0 à 9 salariés), pme (10 à 249), grande (250 et plus).
alter table public.recherches add column taille text not null default 'toutes' check (taille in ('toutes', 'tpe', 'pme', 'grande'));

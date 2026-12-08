# Avancement — Outil de prospection Legend Web

Plan complet : https://claude.ai/artifact/HkveSeD1u1uFCYhoycZ4JY

Une étape = un petit morceau visible. On ne passe à la suivante que quand Jerem a dit « validé ».

| # | Étape | État |
|---|-------|------|
| 0 | Préparer le terrain | Validée le 08/12/2026 |
| 1 | Squelette et connexion | Validée le 08/12/2026 |
| 2 | Base et file de tâches | Validée le 08/12/2026 |
| 3 | Page « Nouvelle recherche » | Codée, en attente de validation |
| 4 | Première recherche, gratuite | À faire |
| 5 | Mémoire des zones | À faire |
| 6 | Liste des prospects | À faire |
| 7 | Fiche : entreprise | À faire |
| 8 | Fiche : le site | À faire |
| 9 | Pitch d'appel | À faire |
| 10 | Suivi des appels | À faire |
| 11 | Liste du jour et mode appel | À faire |
| 12 | Brouillons d'email | À faire |
| 13 | Export client | À faire |
| 14 | Branchement DataForSEO | À faire |
| 15 | Visibilité ChatGPT | À faire |

## Étape 0 — Préparer le terrain

Livré :
- Dépôt privé `Jeremtvv/legendweb-prospection`.
- Site Next.js (App Router) + TypeScript + Tailwind, avec une seule page « en construction » qui indique si la base Supabase est joignable.
- Projet Supabase dédié (`rahaxeoskzkfvqakfbdl`, région Francfort), vide pour l'instant.
- `.env.example` : la liste des variables à remplir (aucune clé dans le dépôt).
- Hébergement Vercel : projet `legendweb-prospection` (compte de Jerem), relié au dépôt GitHub. Chaque PR a son aperçu, `main` part en production. Variables `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` à définir dans Vercel.

À tester :
1. Le site s'ouvre sur son adresse Vercel.
2. La pastille est verte : « Base de données Supabase : connectée ».

## Étape 1 — Squelette et connexion

Livré :
- Page `/login` : connexion par lien magique (Supabase Auth), sans mot de passe ni inscription ouverte.
- Seules les adresses de la variable `EMAILS_AUTORISES` peuvent demander un lien et entrer. Le contrôle est fait à l'envoi du lien, au retour du lien (`/auth/callback`) et à chaque page (`src/proxy.ts`).
- Page d'accueil protégée : adresse de la personne connectée, bouton « Se déconnecter », pastille Supabase.

Réglages hors du code :
- Vercel : variable `EMAILS_AUTORISES` (les 2 adresses, séparées par une virgule), pour tous les environnements.
- Supabase > Authentication > URL Configuration : Site URL = adresse de production ; Redirect URLs = `https://legendweb-prospection*.vercel.app/**` et `http://localhost:3000/**`.
- Tant qu'il n'y a pas de service d'envoi d'emails à nous (SMTP), Supabase n'envoie les liens qu'aux membres de l'équipe Supabase : l'associé doit y être invité. Limite : quelques emails par heure.

À tester :
1. Jerem et l'associé reçoivent le lien et arrivent sur l'accueil.
2. Une autre adresse est refusée.
3. « Se déconnecter » ramène à la page de connexion, et l'accueil n'est plus accessible.

## Étape 2 — Base et file de tâches

Livré :
- Migration `supabase/migrations/20261208210000_base_et_taches.sql` (appliquée au projet Supabase) : tables `equipe`, `recherches`, `prospects`, `recherches_prospects`, `appels`, `opposition`, `taches`, `workers`.
- Accès (RLS) réservé aux membres de la table `equipe` (les 2 adresses autorisées, saisies directement dans la base, pas dans le code).
- File de tâches copiée de Legend Web : `prendre_tache`, `avancer_tache`, `terminer_tache` (réservées au worker), plus `signaler_worker` (signal « en vie ») et `lancer_tache_test` (bouton de la page État).
- Worker Python dans `worker/` (copie allégée de `workers/` de Legend Web), avec une seule tâche pour l'instant : `test`.
- Page `/etat` : worker en vie ou non, 10 dernières tâches, bouton « Lancer une tâche test ».

Décision : le worker tourne sur le PC de Jerem pour commencer (Windows : double-clic sur `worker/lancer.bat`). Un petit serveur en Europe viendra quand la prospection sera réelle.

À tester :
1. Lancer le worker : la page État le montre « En vie ».
2. « Lancer une tâche test » : la tâche passe à « Terminée » en quelques secondes.
3. Fermer la fenêtre du worker : au bout d'environ 1 min 30, la page le montre « Arrêté ».

Correctif : les nouveaux projets Supabase ne donnent plus de droits automatiques sur les tables (migration `20261208215500_droits_tables.sql`).

## Étape 3 — Page « Nouvelle recherche »

Décision (Jerem) : pas de métier prioritaire, on veut pouvoir tout prospecter, de la retoucheuse au gros cabinet ou à la banque, et plusieurs métiers d'un coup sur une même zone.

Livré :
- Page `/recherches` : choix d'un ou plusieurs métiers, ville ou code postal (autocomplétion API Géo, gratuite), rayon, taille d'entreprise (TPE, PME, grandes).
- Métiers : un catalogue par familles (`src/lib/metiers.ts`, à compléter librement), la recherche dans toute la nomenclature NAF de l'INSEE (732 activités, `src/lib/naf.ts`), et tout métier tapé à la main (« métier libre », sans code NAF, cherché par mots-clés).
- Une recherche enregistrée par métier choisi, avec son auteur ; historique partagé (métier, zone, date, auteur, trouvés, nouveaux, déjà connus, coût, statut).
- Migration `20261208220000_recherches_plusieurs_codes_naf.sql` : plusieurs codes NAF par recherche, famille, département, taille, auteur rempli d'office.

À tester :
1. Choisir 2 métiers et une ville : 2 lignes apparaissent dans l'historique, avec ton nom.
2. Chercher un métier hors catalogue (ex. « vêtements », « banque ») dans la nomenclature.
3. L'associé voit les mêmes recherches (quand il aura accès).

Les compteurs restent à 0 : la recherche réelle des entreprises arrive à l'étape 4.

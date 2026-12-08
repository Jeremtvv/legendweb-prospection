# Avancement — Outil de prospection Legend Web

Plan complet : https://claude.ai/artifact/HkveSeD1u1uFCYhoycZ4JY

Une étape = un petit morceau visible. On ne passe à la suivante que quand Jerem a dit « validé ».

| # | Étape | État |
|---|-------|------|
| 0 | Préparer le terrain | Codée, en attente de validation |
| 1 | Squelette et connexion | À faire |
| 2 | Base et file de tâches | À faire |
| 3 | Page « Nouvelle recherche » | À faire |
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

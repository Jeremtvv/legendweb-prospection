# legendweb-prospection

Outil interne de prospection de Legend Web (Jerem et son associé). Site séparé de Legend Web.

- Stack : Next.js (App Router), TypeScript, Tailwind, Supabase, hébergé sur Vercel.
- Avancement étape par étape : [docs/avancement.md](docs/avancement.md).

## Lancer en local

```bash
cp .env.example .env.local   # puis remplir les valeurs
npm install
npm run dev                  # http://localhost:3000
```

Les clés vont dans `.env.local` (ignoré par git) et dans les variables d'environnement Vercel, jamais dans le dépôt.

## Worker (tâches en arrière-plan)

Le dossier `worker/` contient le programme Python qui fait les tâches longues (file `taches` dans Supabase).

1. Installer Python 3.12 ou plus (https://www.python.org/downloads/, cocher « Add python.exe to PATH »).
2. Copier `worker/.env.example` en `worker/.env` et y coller la clé secrète Supabase (`sb_secret_…`).
3. Windows : double-clic sur `worker/lancer.bat`. Mac/Linux : `./worker/lancer.sh`.

La page « État » du site montre si le worker est en vie.

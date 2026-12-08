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

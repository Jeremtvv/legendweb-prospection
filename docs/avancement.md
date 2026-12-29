# Avancement — Outil de prospection Legend Web

Plan complet : https://claude.ai/artifact/HkveSeD1u1uFCYhoycZ4JY

Une étape = un petit morceau visible. Depuis le 09/12/2026 (après l'étape 7), Claude teste lui-même chaque étape, la merge et enchaîne sur la suivante ; Jerem remonte les bugs quand il en voit.

| # | Étape | État |
|---|-------|------|
| 0 | Préparer le terrain | Validée le 08/12/2026 |
| 1 | Squelette et connexion | Validée le 08/12/2026 |
| 2 | Base et file de tâches | Validée le 08/12/2026 |
| 3 | Page « Nouvelle recherche » | Validée le 08/12/2026 |
| 4 | Première recherche, gratuite | Validée le 08/12/2026 |
| 5 | Mémoire des zones | Validée le 08/12/2026 |
| 6 | Liste des prospects | Validée le 09/12/2026 |
| 7 | Fiche : entreprise | Validée le 09/12/2026 |
| 8 | Fiche : le site | Faite le 09/12/2026 |
| 9 | Pitch d'appel | Faite le 09/12/2026 (à essayer en ligne par Jerem) |
| 10 | Suivi des appels | Faite le 09/12/2026 |
| 11 | Liste du jour et mode appel | Faite le 09/12/2026 |
| 12 | Brouillons d'email | À faire |
| 13 | Export client | Faite le 09/12/2026 |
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

## Étape 4 — Première recherche, gratuite

Source provisoire : l'API Recherche d'entreprises de l'État (gratuite, sans clé, registre INSEE et RNE). DataForSEO prendra le relais à l'étape 14 (fiches Google, téléphones, avis).

Livré :
- Chaque recherche enregistrée crée toute seule une tâche « recherche » (déclencheur en base).
- Worker (`worker/prospection_worker/entreprises.py`) :
  - commune seule : les entreprises actives dont un établissement ouvert est dans la commune (Paris, Lyon, Marseille : tous les arrondissements) ;
  - avec un rayon : les établissements ouverts à moins de X km du centre de la ville (recherche autour d'un point pour les métiers à code NAF, par département pour les métiers libres) ;
  - taille : filtre sur la tranche d'effectif salarié de l'INSEE ;
  - entreprises fermées, établissements fermés et entreprises opposées à la prospection commerciale (registre INSEE) laissés de côté ;
  - 2 500 entreprises au plus par recherche, 5 appels par seconde (limite de l'API : 7).
- En base, `enregistrer_entreprises()` : une entreprise déjà connue (même SIREN) n'est pas recréée, ses données du registre sont rafraîchies ; celles de la liste d'opposition ne sont jamais enregistrées. Compteurs trouvées / nouvelles / déjà connues.
- Données gardées pour chaque entreprise : nom (enseigne d'abord), adresse de l'établissement, code NAF, SIREN, SIRET, et dans `donnees.registre` : raison sociale, effectif, date de création, dirigeants, chiffre d'affaires s'il est publié, etc.
- Page `/recherches/[id]` : résumé, avancement en direct, erreur éventuelle, liste des entreprises (100 par page) avec lien vers l'Annuaire des entreprises. L'historique mène à cette page et se met à jour tout seul.
- Migrations `20261208210621_recherche_entreprises.sql` et `20261208210937_enregistrer_entreprises_rejeu_opposition.sql`.
- Windows : `lancer.bat` demande la clé secrète au premier lancement et crée le fichier `.env` tout seul.

Limites connues :
- Pas de téléphone ni de site web : le registre ne les donne pas (étapes 7, 8 et 14).
- Métier libre avec un rayon : la recherche se limite au département de la ville.
- Le nom affiché est celui du registre ; il peut différer du nom connu des clients.

À tester (après avoir mis à jour le worker) :
1. Les 3 recherches de Clamart déjà enregistrées passent à « Terminée » et montrent leurs entreprises.
2. Une nouvelle recherche sur une petite ville que tu connais : on y retrouve des entreprises attendues.
3. Relancer la même recherche : les entreprises apparaissent en « Déjà connues ».

## Étape 5 — Mémoire des zones

Livré :
- Alerte « déjà cherché » : au lancement, si un métier a déjà été cherché dans la même ville, le site s'arrête et montre, pour chaque métier, la dernière recherche (date, auteur, rayon), le nombre d'entreprises, combien sont appelées et à rappeler, avec un lien « Voir les X ». L'alerte apparaît aussi quand le métier n'a jamais été cherché dans cette ville mais que des entreprises y sont déjà connues (trouvées par une recherche voisine avec un rayon).
- Trois choix dans l'alerte : « Chercher dans une autre ville », « Lancer seulement les autres métiers » (si plusieurs métiers sont choisis) ou « Relancer quand même ».
- Pas de doublons : une entreprise est reconnue par son SIREN, puis son identifiant Google, son domaine, son téléphone. Téléphones et domaines sont rangés sous une seule forme (« +33 1 23… » = « 01 23… », « https://www.site.fr/contact » = « site.fr »). Domaine et téléphone ne rapprochent jamais deux SIREN différents. La liste « ne plus contacter » est respectée sur ces mêmes critères. (Le registre de l'État ne donne ni téléphone ni site : ces critères serviront aux étapes 7, 8 et 14.)
- Zone épuisée : vue `bilan_recherches` (appelées, à rappeler, terminées par recherche). Colonne « Appelées » dans l'historique, compteurs sur la page d'une recherche, pastille « Zone épuisée » quand toutes les entreprises ont un statut final (client, refus, hors cible, ne plus contacter). Les statuts se règlent à l'étape 10 : d'ici là, tout est à 0 appelée.
- Migration `20261208230000_memoire_des_zones.sql` (appliquée au projet Supabase). Le worker ne change pas.

À tester :
1. Relancer « Plombier, chauffagiste » à Clamart : l'alerte s'affiche avec la recherche du 08/12, 53 entreprises, 0 appelée.
2. « Relancer quand même » : la recherche part, et ses entreprises sont toutes « Déjà connues ».
3. Chercher le même métier dans une ville voisine (ex. Meudon, 5 km autour) : les entreprises de Clamart déjà trouvées sont « Déjà connues », pas recréées.
4. Choisir 2 métiers dont un déjà cherché à Clamart : le bouton « Lancer seulement l'autre métier » ne lance que le nouveau.

## Étape 6 — Liste des prospects

Livré :
- Page `/prospects` (lien « Prospects » dans le menu et sur l'accueil) : toutes les entreprises trouvées, sans doublon, 50 par page.
- Recherche par nom (enseigne ou raison sociale) ou par début de SIREN.
- Filtres métier, ville (avec le nombre de prospects de chacun) et statut ; « Tout effacer » remet la liste entière.
- Tri par nom, métier, ville, statut ou date de découverte, depuis le menu « Trier par » ou en cliquant sur les titres des colonnes.
- Colonnes : entreprise (et SIREN, lien vers l'Annuaire des entreprises), métier, ville et adresse, effectif, dirigeant, statut, date de découverte.
- Les filtres sont dans l'adresse de la page : on peut la garder en favori ou l'envoyer à l'associé.
- Migration `20261208233000_liste_prospects.sql` (appliquée) : vue `prospects_filtres` et index.

À tester :
1. Chercher une entreprise de Clamart par son nom, puis par son SIREN : elle apparaît.
2. Filtrer la ville « Clamart », puis un métier : le nombre de prospects suit.
3. Cliquer sur le titre « Ville » ou « Trouvé le » : la liste se trie.

La fiche détaillée d'un prospect arrive à l'étape 7.

## Étape 7 — Fiche : entreprise

Livré :
- Page `/prospects/[id]` : on y arrive en cliquant sur le nom d'une entreprise (liste des prospects ou page d'une recherche).
- Bloc « Entreprise » (registre de l'État) : SIREN (lien vers l'Annuaire des entreprises), SIRET, adresse (lien vers la carte), activité, forme juridique, date de création, effectif et son année, catégorie, établissements ouverts, chiffre d'affaires et résultat s'ils sont publiés, label RGE, tous les dirigeants. Source et date de mise à jour en bas.
- Bloc « Contact » : téléphone et site saisis à la main en attendant Google (étape 14). Chaque saisie garde son auteur et sa date. Le numéro est cliquable pour appeler depuis un téléphone.
- Garde-fous : alerte si le même téléphone ou le même site existe sur une autre fiche ; alerte rouge si l'entreprise est dans la liste « ne plus contacter ».
- Bloc « Trouvée par » : les recherches qui ont trouvé l'entreprise.
- Migration `20261209180000_fiche_contact.sql` (appliquée) : fonction `saisir_contact`.

À tester :
1. Ouvrir 5 fiches et les comparer à l'Annuaire des entreprises (lien sur le SIREN) : SIREN, effectif, dirigeants.
2. Saisir un téléphone et un site sur une fiche, enregistrer, recharger : ils restent, avec ton nom et la date.
3. Mettre le même téléphone sur une 2e fiche : l'alerte « même téléphone » apparaît.

## Étape 8 — Fiche : le site

Livré :
- Dès qu'une fiche a un site (saisi à la main, puis Google à l'étape 14), une tâche « site » part toute seule dans la file ; bouton « Analyser à nouveau » sur la fiche.
- Worker (`worker/prospection_worker/site.py`, repris de `crawler.py` de Legend Web, sans navigateur) : lit l'accueil, les mentions légales et la page contact, robots.txt et le plan du site. Garde : CMS, HTTPS et redirection, adapté au mobile, titre, description, données structurées, robots des IA bloqués, date du dernier contenu, emails, téléphones, agence « réalisé par » du pied de page, réseaux sociaux.
- Vitesse mobile par Google PageSpeed Insights. Sans clé, Google refuse souvent la mesure : la fiche l'indique. Une clé gratuite (variable `PAGESPEED_KEY` dans le `.env` du worker) lève la limite.
- Un téléphone trouvé sur le site remplit la fiche s'il n'y en a pas, avec sa source.
- Bloc « Site » sur la fiche ; migration `20261209190000_analyse_site.sql` (appliquée).

Testé par Claude : 8 sites réels (WordPress, Shopify, Wix, Jimdo, site sur mesure…), puis de bout en bout en local avec le compte de test (saisie du site sur une fiche, tâche traitée par le worker du PC, bloc affiché). Données de test effacées ensuite.

## Étape 10 — Suivi des appels

(L'étape 9 attend la clé API Claude : elle est faite dès que la clé est dans Vercel.)

Livré :
- Bloc « Appels » en haut de la fiche : un clic sur un résultat (pas de réponse, à rappeler, intéressé, audit envoyé, rendez-vous, client, refus, hors cible, ne plus contacter), avec une note et une date de rappel facultatives. L'appel entre dans le journal (date, auteur) et devient le statut du prospect.
- Bouton « Appeler » (lien téléphone) seulement dans les créneaux légaux : lundi au vendredi, 10 h-13 h et 14 h-20 h, heure de Paris, hors jours fériés (Pâques, Ascension et Pentecôte calculés). Hors créneau, la fiche donne le prochain créneau (`src/lib/creneaux.ts`).
- « Ne plus contacter » (avec confirmation) : l'entreprise entre dans la liste d'opposition (SIREN, téléphone, site). Blocage définitif : plus aucun résultat ne peut être noté, et les recherches suivantes l'écartent.
- Migration `20261209200000_suivi_appels.sql` (appliquée) : fonction `noter_appel`.

Testé par Claude : créneaux (10 cas, dont fériés et pause de midi) ; 3 appels notés sur une fiche avec note et rappel ; « ne plus contacter » sur une entreprise fictive, puis une recherche simulée l'écarte. Données de test effacées.

Reste ouvert (plan) : durée de conservation des prospects sans réponse (12 mois proposé), à brancher avec les relances de l'étape 11.

## Étape 11 — Liste du jour et mode appel

- Page `/appels` (« Appels du jour » dans le menu) : les rappels promis d'abord, puis les nouveaux essais après un « pas de réponse », puis les prospects jamais appelés. Seulement ceux qui ont un téléphone et qui ne sont pas dans la liste « ne plus contacter ». Elle compte aussi les prospects sans téléphone et ceux passés à l'email.
- Mode appel (`/appels/mode`) : un prospect à la fois avec l'essentiel (dirigeant, entreprise, état du site), le bouton « Appeler » (créneaux légaux), la place du pitch de l'étape 9 et les derniers appels. Un clic sur le résultat le note et ouvre le prospect suivant. « Passer ce prospect » le garde pour plus tard.
- Relances automatiques (migrations `20261209210000_liste_du_jour.sql` et `20261209210100_liste_du_jour_canal.sql`) : « pas de réponse » revient 2 jours ouvrés plus tard à 10 h ; après 3 « pas de réponse », le prospect sort de la liste et passe à l'email (étape 12). « À rappeler » revient à la date promise, ou le jour ouvré suivant sans date. Un appel décroché le remet au téléphone.
- La fiche affiche le prochain appel prévu et le nombre d'essais.

Testé par Claude : calcul des jours ouvrés (week-end sauté), 3 « pas de réponse » puis passage à l'email, retour au téléphone après un rappel ; liste du jour et mode appel dans le navigateur avec deux entreprises fictives (résultat noté, prospect suivant, fin de liste). Données de test effacées.

Reste ouvert (plan) : durée de conservation des prospects sans réponse (12 mois proposé).

## Étape 9 — Pitch d'appel

- Claude écrit le pitch à partir des faits de la fiche (`src/lib/pitch.ts`) : accroche avec le prénom du dirigeant, jusqu'à 3 constats avec leur source, question d'ouverture, proposition d'audit gratuit, objections et réponses, message de répondeur.
- Modèle : Claude Haiku (`claude-haiku-5-5`), le moins cher. La variable `PITCH_MODELE` permet d'en changer sans toucher au code (elle n'est pas définie : Haiku est utilisé).
- Seuls les faits de la fiche sont envoyés (registre, analyse du site, PageSpeed). Un constat dont la source ne correspond à aucun fait est écarté.
- Fiche : bloc « Pitch » avec « Préparer le pitch » / « Refaire le pitch ». Mode appel : le pitch se prépare tout seul quand il manque.
- Rangé dans `prospects.donnees.pitch` (migration `20261209220000_pitch.sql`), avec le modèle, la date et qui l'a demandé.
- La clé `ANTHROPIC_API_KEY` est dans Vercel (production seulement), jamais dans le dépôt.

Testé par Claude : affichage et message d'erreur sans clé, en local. L'appel réel à Claude ne peut se tester qu'en ligne (la clé n'existe qu'en production) : à essayer par Jerem sur 2 ou 3 fiches.

## Étape 13 — Export client

- Un prospect passé en « Client » montre sur sa fiche un bloc « Saisir dans Legend Web » : nom de l'organisation, adresse du site, marque, ville, activité, langue, outil du site, dirigeant, téléphone, email trouvé sur le site, adresse, SIREN, forme juridique, et sa source (recherche d'origine, appel qui l'a fait client, note). Boutons « Copier la fiche » et « Télécharger (CSV) ».
- Page « Clients » (menu) : tous les clients, avec un CSV de l'ensemble (`/clients/export`, point-virgule et accents lisibles par Excel).
- Les champs suivent ce que Legend Web demande à la création d'une organisation et d'un site (nom, type, adresse du site, marque, ville, langue).

Testé par Claude : entreprise fictive passée en « Client » avec une note, bloc d'export, page Clients et CSV (en-tête, accents, nom de fichier). Données de test effacées.

## Connexion par mot de passe (09/12/2026, demande de Jerem)

- La connexion se fait avec l'email et un mot de passe (`/login`) ; la session reste ouverte des semaines sur le navigateur. La liste `EMAILS_AUTORISES` s'applique toujours.
- Première connexion ou mot de passe oublié : un seul email, dont le lien mène à `/mot-de-passe` pour choisir son mot de passe. Déjà connecté : un clic sur son email, en haut à droite, mène à la même page.
- Aucun mot de passe dans le dépôt : chacun choisit le sien.

Testé par Claude : messages d'erreur (mauvais mot de passe, mots de passe différents), passage au formulaire « Première connexion ». La connexion par mot de passe elle-même est celle qu'utilise déjà le compte de test.
- Sans email (09/12/2026) : la limite d'envoi de Supabase bloquait Kylian. `worker/mot-de-passe.bat` (dans le dossier du worker sur le PC) demande un email de l'équipe et un mot de passe tapé au clavier, puis le règle directement avec la clé secrète du `.env`. Il crée le compte s'il n'existe pas encore. Le mot de passe n'est écrit nulle part.

Testé par Claude : adresse hors équipe refusée ; mot de passe changé sur le compte de test puis connexion réussie avec le nouveau.
- Refonte (09/12/2026) : thème sombre, icône du site, menu à gauche rangé en deux groupes (Appeler / Trouver) et tableau de bord à l'accueil (chiffres du jour, dernières recherches, derniers appels). Sur téléphone, le menu passe en haut.
- Espace des appelants (09/12/2026) :
  - Rôles : admins (Jerem, Kylian) voient tout ; un appelant ne voit que ses recherches, leurs prospects et ses appels.
  - Page Équipe (admins) : ajouter un appelant (prénom, email, zone), changer sa zone, le désactiver. Il choisit son mot de passe avec « Première connexion ».
  - Zone : un appelant ne lance des recherches que dans sa zone (villes ou départements).
  - Suivi par appelant (`/equipe/<email>`) : activité jour par jour (recherches, appels, décrochés, pitchs, clients), derniers appels.
  - Commissions : plans réglables (1er mois + mensuel), clients validés par un admin, versements notés ; l'appelant voit « Mes gains » sur son accueil. Le 1er mois est dû 14 jours après la signature.
  - Cagnotte : solde sur l'accueil et la page « Ma cagnotte », demande de versement (montant libre jusqu'au solde) qui prépare la facture d'auto-entrepreneur à imprimer en PDF ; côté admins, « Versements à faire » sur la page Équipe et bouton « Virement fait ». Aucun argent n'est détenu par le site.
  - Passage de relais : l'appelant transmet un prospect chaud avec une note en trois parties (pourquoi, résumé, convenu) ; page « À conclure » pour les admins (conclu, signé avec choix du plan, perdu) qui crée le contrat au nom de l'appelant ; l'appelant suit ses transmis et garde l'accès à tous les prospects qu'il a appelés. Seuls les admins peuvent marquer un client.
  - Messagerie : une conversation par appelant (page Messages), question possible sur un prospect précis (lien depuis la fiche), pastille « non lus » dans le menu des deux côtés, marqué « lu » à l'ouverture. Pas d'email de notification pour l'instant.
  - Conversations par prospect (bloc « Conversation » sur la fiche, bulles avec non lus dans À conclure, page Messages = liste des conversations par prospect + fil hors prospect) ; alertes personnelles « me rappeler le … » ; page « À rappeler » (rappels promis et pas de réponse à retenter, compteur dans le menu) ; conseils bienveillants après « à rappeler » et « pas de réponse ».
  - Bonus par paliers (10→50 €, 25→150 €, 50→400 €, réglables dans Équipe) crédités une seule fois dans la cagnotte ; barre « Plus que X clients avant ton bonus ».
- Guide complet des appelants (15/12/2026) : « Réussir un appel » devient un guide en 15 parties avec sommaire et exemples de dialogue (`src/lib/guide-appel.ts`) : ce qui attend l'appelant, règles, déroulé, objections, refus et moral, suivi, outil.

## Points gratuits de la revue (15 et 16/12/2026)

Livré en deux PR :
- Réservation de 15 jours par appelant, prolongée par chaque appel noté ; règles vérifiées par la base (plus aucune modification directe par un appelant).
- Fiche et mode appel dans l'ordre d'un appel, résultat en deux temps, annulation pendant 10 minutes, transmission juste après « Intéressé », prospects chauds toujours datés.
- Accueil de l'appelant : « Commencer mes appels », premiers pas, prospects chauds, sa semaine et son objectif, sa cagnotte.
- Mentions légales et confidentialité (mêmes informations que legendweb.fr), facture complète avec détail par client.
- Emails prêts (prospect transmis, message, client signé) : ils partent dès que `BREVO_API_KEY` et `EMAIL_EXPEDITEUR` sont dans Vercel.
- Prix lus dans la table `plans` (page Équipe) : guides, objections et pitch suivent.
- Tests : `npm test` (droits, réservation, horaires, commissions), sur une base en mémoire qui rejoue toutes les migrations.

Attend le lancement : DataForSEO, serveur pour le programme de recherche, nom de domaine, Supabase Pro.

## CV des candidats (21/12/2026, demande de Jerem)

- `/postuler` demande un CV en PDF (obligatoire, 4 Mo au plus). Pas de lettre de motivation : le texte « Pourquoi ça t'intéresse ? » suffit.
- Gérer → Candidatures : bouton « Voir le CV ». Supprimer une candidature supprime aussi son CV.
- Les fichiers sont dans l'espace privé `cv` de Supabase : seuls les responsables les lisent, par un lien valable une minute. Un visiteur ne peut déposer que le CV de la candidature qu'il vient d'envoyer.

## Quatre corrections (28/12/2026, demande de Kylian)

- « Virement fait » passe par la fonction `noter_virement` (migration `20261228140000_virement_une_seule_fois.sql`, **à appliquer avant la mise en ligne du code**) : versement et demande sont notés en une seule opération, une demande ne donne jamais deux versements.
- « Conclu », « Signé » et « Perdu » demandent confirmation. Aucun plan n'est choisi d'avance, et la confirmation de « Signé » rappelle le client, le plan et la commission (page « À conclure » et fiche).
- Mode appel : la note et les quatre résultats restent collés en bas de l'écran.
- Accueil public : plus de promesse de coordonnées. Liste d'appels vide : « Prendre des entreprises » ou « Lancer une recherche ».

Testé par Claude : base Supabase locale avec des données inventées, deux responsables qui confirment en même temps.

## Équipe → Connexions (28/12/2026, demande de Kylian)

- Nouvel onglet réservé aux responsables : une ligne par personne (en ligne ou dernière connexion, temps du jour, temps de la semaine), qui s'ouvre sur ses connexions des sept derniers jours et ses 30 dernières actions importantes.
- Migration `20261228170000_connexions_et_journal.sql`, **à appliquer avant la mise en ligne du code**, après `20261228140000_virement_une_seule_fois.sql`.
- Temps : le site donne signe chaque minute (`src/components/presence.tsx`), sauf si l'onglet est caché ou si personne n'a touché la page depuis dix minutes. Dix minutes sans signe ferment la connexion. Un appel passé sans toucher à l'outil compte donc dix minutes au plus.
- Actions notées par la base elle-même (déclencheurs) : recherche lancée, prospect transmis, contrat signé ou résilié, virement confirmé, versement demandé, IBAN changé, personne ajoutée, accès coupé ou rendu, rôle, fin de contrat, plans et bonus, email envoyé, fichier clients téléchargé.
- Personne ne peut écrire ni effacer ces lignes depuis le site. Elles s'effacent au bout de six mois.
- La page Confidentialité mentionne ce suivi. **Prévenir l'équipe avant la mise en ligne** : la page affirme que c'est fait.

Testé par Claude : base Supabase locale avec des données inventées, sur ordinateur, tablette et téléphone.

## Sécurité, points 2 à 5 de l'audit (28/12/2026, demande de Kylian)

- **Accès (point 2)** : un compte n'entre dans l'équipe qu'après avoir ouvert le lien reçu par email (`rattacher_compte`), ou si un responsable a choisi son mot de passe avec `mot-de-passe.bat` (`lier_compte`). Le compte est noté dans `equipe.compte_id`. Un compte créé avec un simple mot de passe n'ouvre rien, et perd ce mot de passe quand le vrai membre arrive. Une session fermée perd l'accès tout de suite.
- `EMAILS_AUTORISES` ne donne plus aucun accès : elle sert seulement à prévenir les responsables par email. C'est la table `equipe` qui décide.
- **Robot (point 3)** : `worker/prospection_worker/reseau.py` refuse les adresses internes avant la visite, à chaque redirection et au moment de la connexion. 3 Mo et 40 secondes au plus par page, ports web seulement.
- **Connexion (point 4)** : mêmes phrases et mêmes délais pour toutes les adresses. 10 essais par adresse email et 40 en tout, par quart d'heure et par connexion internet. `peut_se_connecter` répond « oui » à tout le monde, pour l'ancien site : à supprimer une fois le nouveau code en ligne.
- **« Ne plus contacter » (point 5)** : seuls les responsables lisent la liste et les raisons. Les appelants ont un simple oui ou non (`est_opposee`) ; le blocage vaut toujours pour tous.

### Mise en ligne, dans cet ordre (Jérémy)

1. Dans Supabase, SQL Editor, regarder les comptes déjà créés. Chaque compte doit être celui d'une personne connue, à des dates plausibles. Un compte douteux se supprime dans Authentication > Users **avant** l'étape 2, qui relie les comptes existants à l'équipe. Jérémy et Kylian doivent y être, avec le rôle `admin` et un compte.

   ```sql
   select e.email, e.role, e.actif, u.created_at, u.last_sign_in_at, u.email_confirmed_at
   from public.equipe e left join auth.users u on lower(u.email) = e.email order by e.email;
   ```

2. Appliquer les migrations, une par une : `20261228140000_virement_une_seule_fois.sql`, `20261228170000_connexions_et_journal.sql`, puis `20261228200000_acces_confirme_et_opposition.sql`.
3. Authentication > Sign In / Providers > Email : activer « Confirm email ».
4. Authentication > Hooks : ajouter « Before User Created », type Postgres, fonction `public.hook_creation_compte`. Seules les adresses de l'équipe peuvent alors créer un compte. **Laisser « Allow new users to sign up » activé** : le couper bloquerait la première connexion des nouveaux membres.
5. Authentication > Rate Limits : garder des limites basses. Elles protègent les appels faits directement à Supabase, sans passer par le site.
6. Mettre le code en ligne.
7. Sur le PC du robot : fermer la fenêtre, récupérer le dossier `worker` à jour en gardant son fichier `.env`, relancer `lancer.bat`. À faire aussi pour `mot-de-passe.bat` : l'ancienne version ne relie pas le compte, et la personne ne pourrait pas entrer.

Reste vrai : en interrogeant Supabase directement avec la clé publique, on peut encore deviner si une adresse a un compte. C'est le fonctionnement de Supabase ; les limites de l'étape 5 le freinent, et cela ne donne aucun accès.

Testé par Claude : les migrations et les droits sur une base Postgres en mémoire, le parcours de connexion dans un navigateur avec un faux service de connexion, le robot contre un serveur piégé. **Pas testé avec le vrai Supabase** : après la mise en ligne, essayer une connexion habituelle et une première connexion.

## Équipe : gérer les appelants (28/12/2026, demande de Kylian)

- Pour chaque appelant : corriger son nom, le passer responsable (en retapant son email), lui donner son message de connexion (première fois ou mot de passe oublié). Recherche par nom ou email, filtre par rôle.
- État du compte : « Jamais connecté », contrat terminé, accès coupé, sinon son activité. « Jamais connecté » s'affiche seulement une fois la migration `20261228200000_acces_confirme_et_opposition.sql` appliquée. Pas de nouvelle migration.
- Le message de connexion part par email si Brevo est branché (`BREVO_API_KEY`, `EMAIL_EXPEDITEUR`) ; sinon le bouton le copie.
- Seuls les propriétaires, Jérémy et Kylian (`equipe.proprietaire`), nomment un responsable, coupent ou rendent son accès, ou le repassent appelant (demande de Jérémy, 29/12/2026). La base le bloque aussi (`20261229160000_proprietaires.sql`, à appliquer avant le code). Personne ne change son propre accès ; un propriétaire ne s'ajoute ou ne se retire que dans Supabase.
- Un autre responsable a seulement les accès d'un appelant, sur le site comme dans la base (`20261229170000_acces_complet.sql`). Pour lui ouvrir tout le reste sauf la gestion des responsables : `update public.equipe set acces_complet = true where email = '…';` dans Supabase. Penser aussi à `EMAILS_AUTORISES` dans Vercel, qui décide qui reçoit les alertes par email.
- Un appelant devenu responsable garde ses clients, sa cagnotte et ses messages.

Testé par Claude : dans un navigateur, sur ordinateur et téléphone, avec une fausse base et des données inventées, y compris sans la dernière migration. L'envoi réel de l'email n'a pas été testé.

## Lien reçu par email : seulement la page du mot de passe (28/12/2026, demande de Jérémy)

- Avant, le lien « première connexion ou mot de passe oublié » ouvrait tout l'outil : on pouvait passer à une autre page sans choisir son mot de passe.
- Maintenant, une session ouverte par ce lien n'ouvre que `/mot-de-passe`, sans menu. Le blocage est fait par le serveur (`src/lib/supabase/proxy.ts`) : une adresse tapée à la main y ramène aussi. Supabase note dans le jeton de session comment elle a été ouverte (`src/lib/session-par-lien.ts`).
- Une fois le mot de passe choisi, le site ouvre une vraie session avec lui et le menu apparaît. Retaper son mot de passe actuel marche aussi.
- Les liens des emails ne changent pas. Pas de migration.

Testé par Claude : première connexion et mot de passe oublié, dans un navigateur, avec un faux service de connexion. Pas testé avec un vrai email.

## Barre du haut fausse alors qu'on est connecté (29/12/2026, demande de Jérémy)

- Après une pause, renouveler la session prend plus de 1,5 s. Passé ce délai, l'accueil prenait un membre connecté pour un visiteur, et la barre « Se connecter / Postuler » restait ensuite sur les pages de l'outil, sans menu.
- Maintenant : si une session est ouverte dans le navigateur, on attend la réponse jusqu'à 8 s (`src/lib/delai.ts`). Une barre qui ne correspond pas à la page est relue toute seule (`src/components/barre-a-jour.tsx`). Un membre connecté qui ouvre `/login` va droit au tableau de bord.
- Aucune donnée n'était visible sans connexion : pages et tables vérifiées sur le vrai site sans session. Le verrou du lien reçu par email est inchangé. Pas de migration.

Testé par Claude : ancienne et nouvelle version dans un navigateur, avec un faux service de connexion.

## Rôle stagiaire et missions (29/12/2026, demande de Jérémy)

- Troisième rôle, à côté d'appelant et de responsable : Équipe > « Ajouter quelqu'un » > Rôle « Stagiaire », avec sa fin de stage.
- Il cherche des entreprises, appelle, rappelle et transmet comme un appelant. Il ne note pas de signature : un responsable conclut.
- Rien sur l'argent : pas de cagnotte, de commission, de bonus, de factures, ni de guides de l'auto-entrepreneur. La base le bloque aussi (`voit_l_argent()` dans les règles de lecture).
- Un client qu'il a trouvé garde son nom, avec une commission à 0 (`contrats.par_stagiaire`). S'il devient appelant ensuite, ce client ne lui rapporte toujours rien et ne compte pas pour les bonus.
- Missions (`/missions`) : un responsable les donne, les modifie ou les supprime (menu de la lettre en haut à droite > « Missions des stagiaires ») ; le stagiaire les coche avec un mot ou un lien, et peut les rouvrir. Emails d'alerte si Brevo est branché. Réservées aux stagiaires : un appelant est indépendant, on ne lui donne pas de tâches.
- « Passer appelant » et « Passer stagiaire » dans Équipe. Quelqu'un qui a déjà une cagnotte ne peut pas devenir stagiaire.
- Migration : `20261229180000_role_stagiaire.sql`, à appliquer avant le code.

Testé par Claude : droits sur une base en mémoire (`tests/stagiaire.test.mjs`), et parcours stagiaire, responsable et appelant dans un navigateur, sur ordinateur et téléphone, avec une fausse base et des données inventées. L'envoi réel des emails n'a pas été testé.

## Comprendre un constat et poser une question sur une fiche (29/12/2026, demande de Jérémy)

- Sous chaque constat du dossier, « Où le voir ? » dit où regarder et pourquoi ça compte (`src/lib/ou-voir.ts`). De simples règles sur la phrase du constat : pas d'IA, pas de coût. Sans règle sûre, rien ne s'affiche.
- Zone « Une question sur cette entreprise ? », pour les responsables seulement : Claude relit le site (accueil et pages citées, 4 au plus, plan du site, robots.txt), reçoit la fiche, et répond. Les réponses restent sur la fiche.
- Le texte des sites est envoyé comme une donnée, jamais comme une consigne. Le site n'est lu que sur internet, jamais une machine interne (`src/lib/lire-site.ts`). Ni notes d'appel, ni emails, ni téléphones de la fiche ne sont envoyés ; ceux écrits sur les pages du site peuvent l'être.
- Dépense : 2 $ par mois au plus, bloqués par la base (`reserver_question`) avant chaque appel. Le coût le plus haut possible est réservé, puis remplacé par le vrai. Après une erreur, la réserve est gardée.
- Modèle : `claude-haiku-5-5`, réglable par `QUESTIONS_MODELE` (son prix doit être dans `src/lib/questions.ts`). Clé : la même que le pitch.
- Migration : `20261229200000_questions_fiche.sql`. Tant qu'elle n'est pas appliquée, la zone ne s'affiche pas.

Testé par Claude : droits et plafond sur une base en mémoire (`tests/questions.test.mjs`), parcours dans un navigateur avec une fausse base et un faux Claude. **Aucune vraie réponse de Claude n'a été testée** : elle coûte, et attend l'accord de Jérémy.

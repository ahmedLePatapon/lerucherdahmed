# 🐝 Le Rucher d'Ahmed

Site du **Rucher d'Ahmed** : miels récoltés en Charente, commandés en ligne et retirés sur les marchés.

## Ce que fait le site

- **Catalogue** : les miels, leur fiche détaillée et leur stock.
- **Commande avec retrait** : le client choisit ses pots, un marché, une date et un créneau, puis confirme par un lien reçu par e-mail. Il paie au retrait.
- **Annulation et rétractation en ligne** : `/commander/annuler` (lien de l'e-mail) et `/retractation`.
- **Contact** : le formulaire envoie un e-mail au Rucher.
- **Administration** (`/admin`) : commandes, préparation, clients, rétractations, produits, stock, marchés et carte de visite.
- **Tâche quotidienne** : rappels de la veille, récapitulatif de préparation et purge des données personnelles.

## Technologies

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase (base, photos, connexion à l'administration), Resend (e-mails), Vercel (hébergement, mesure d'audience, tâche quotidienne).

## Démarrer

Il faut Node.js 22 (voir `.nvmrc`) et npm.

```bash
npm install
npm run dev
```

Le site s'ouvre sur http://localhost:3000. Sans aucun réglage, les commandes restent en mémoire et les e-mails ne partent pas : la console indique seulement leur destinataire et leur objet.

### Avec la base de données

Il faut aussi Docker.

```bash
npm run db:start   # démarre Supabase en local et applique les migrations
npm run db:demo    # ajoute des données de démonstration (facultatif)
```

Copier ensuite `.env.example` en `.env.local` et y mettre l'adresse et les clés affichées par `npx supabase status`. L'administration a besoin de ces réglages et d'un compte : voir [`supabase/README.md`](supabase/README.md).

Après avoir récupéré une nouvelle migration : `npx supabase migration up`. Après un changement de `supabase/config.jsonc` : `npm run db:stop`, puis `npm run db:start`.

## Vérifier

```bash
npm run lint
npm run typecheck
npm run deadcode      # code inutilisé
npm test              # tests unitaires
npm run test:db       # tests de la base (Supabase local démarré)
npm run build
npm run test:e2e      # tests dans un navigateur, après le build
npm run test:e2e:db   # les mêmes avec la base, administration comprise
```

La première fois, installer le navigateur des tests : `npx playwright install chromium`. GitHub lance toutes ces vérifications sur chaque pull request.

## Mettre en ligne

1. Créer le projet Supabase et envoyer les migrations : voir [`supabase/README.md`](supabase/README.md).
2. Vérifier le domaine d'envoi dans Resend.
3. Renseigner sur Vercel les variables décrites dans [`.env.example`](.env.example).
4. Remplacer les « [à compléter] » de `lib/data/sales.ts`, dont le médiateur de la consommation.

## Organisation

```
app/(public)/   pages du site
app/admin/      administration
app/api/cron/   tâche quotidienne
components/     composants React
lib/            règles métier, e-mails, accès à la base (lib/orderStore)
lib/data/       textes et données de départ (miels, marchés, coordonnées, conditions de vente)
supabase/       migrations et réglages de la base
tests/          tests unitaires, de la base et de navigateur
design/         maquettes HTML d'origine
```

## Licence

Projet privé, propriété du Rucher d'Ahmed.

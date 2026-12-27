# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Le Rucher d'Ahmed : mise en place

### Base de données

1. Créer le projet Supabase (région Europe).
2. Envoyer les migrations : `npx supabase link`, puis `npx supabase db push`.
3. Sur Vercel, renseigner `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY` et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (voir `.env.example`).

Supabase ne donne plus aucun droit automatique sur les nouvelles tables. Une migration qui crée une table doit donc finir par :

```sql
alter table public.ma_table enable row level security;
revoke all on table public.ma_table from anon, authenticated;
grant select, insert, update, delete on table public.ma_table to service_role;
```

### Connexion à l'administration (`/admin`)

1. **Authentication → Users → Add user** : créer le compte avec l'adresse de l'apiculteur. Les inscriptions publiques restent fermées.
2. Sur Vercel, `ADMIN_EMAILS` : cette même adresse. Un compte Supabase absent de cette liste n'a pas accès.
3. **Authentication → URL Configuration** :
   - Site URL : `https://lerucherdahmed.fr` ;
   - Redirect URLs : `https://lerucherdahmed.fr/admin/connexion/lien`.
4. **Authentication → Emails → Magic Link** : remplacer le lien du modèle par

   ```html
   <a href="{{ .SiteURL }}/admin/connexion/lien?token_hash={{ .TokenHash }}&type=email">Se connecter</a>
   ```

   Le lien fonctionne alors depuis n'importe quel appareil, et l'antivirus de la messagerie ne peut pas le consommer : la connexion n'a lieu qu'au clic sur le bouton de la page. Avec le modèle d'origine, le lien ne marche que dans le navigateur qui l'a demandé.

En local (`npm run db:start`), les e-mails de connexion arrivent dans Mailpit : http://127.0.0.1:54324.

#### Double vérification (Google Authenticator)

Après le lien reçu par e-mail, l'administration demande le code à 6 chiffres de Google Authenticator (ou d'une application équivalente). Sans ce code, aucune page ni action de l'administration n'est accessible : le serveur exige une session de niveau « aal2 ».

- **Activer en production** : **Authentication → Multi-Factor** (ou **Sign In / Providers → Multi-Factor**), « Authenticator app (TOTP) » activé. C'est le réglage par défaut des projets Supabase. En local, il est activé dans `config.jsonc` (`auth.mfa.totp`).
- **Première connexion** : la page affiche un QR code à scanner. Sur le téléphone lui-même, le lien « ouvrir dans l'application » ou la clé affichée font la même chose. On valide avec un premier code.
- **Téléphone perdu ou changé** : **Authentication → Users**, ouvrir le compte, supprimer l'application (« MFA factors »). À la connexion suivante, la page propose de configurer à nouveau Google Authenticator.
- Valider le code ferme les autres sessions du compte restées à la première étape. Les sessions déjà validées ne sont pas touchées.

### Données de démonstration (base locale seulement)

`npm run db:demo` ajoute à la base locale des miels, des marchés et environ 70 commandes de clients variés : à préparer, retirées, pas venus, annulées, non confirmées. De quoi voir l'admin comme en vrai. `npm run db:demo -- --supprimer` les retire. Les données de démo se reconnaissent (miels et marchés « demo-… », clients en `@demo.exemple.fr`) et le reste de la base n'est pas touché. Le script refuse toute base qui n'est pas locale.

### Catalogue et photos (`/admin/produits`)

La migration « catalogue » recopie dans la base les miels de `lib/data/products.ts`. Ensuite, le catalogue se modifie depuis l'administration : ce fichier ne sert plus que sans base de données (développement, tests).

Les photos envoyées vont dans le dossier (bucket) public `produits` de Supabase Storage, créé par la même migration : 4 Mo au plus, en JPEG, PNG ou WebP. Seul le serveur peut y écrire, avec la clé secrète. Le navigateur réduit chaque photo avant l'envoi et retire ses métadonnées (dont la position GPS d'une photo prise au téléphone).

Un miel déjà commandé ne peut pas être supprimé : décocher « Afficher sur le site » le masque.

### Marchés (`/admin/marches`)

La migration « marchés » recopie dans la base les marchés de `lib/data/pickup.ts`. Ensuite, ils se gèrent depuis l'administration : ajout, horaires, masquage. Un marché masqué n'est plus proposé à la commande ; ses commandes déjà passées restent. Un marché qui a déjà eu des commandes ne peut pas être supprimé.

### Tâche quotidienne (rappels, récapitulatif, purge)

`vercel.json` programme chaque jour l'appel de `/api/cron/quotidien` vers 17 h UTC, soit vers 18 h à Paris en hiver et 19 h en été. Avec l'offre gratuite de Vercel, l'heure exacte varie dans l'heure. Sur Vercel, renseigner `CRON_SECRET` (par exemple `openssl rand -hex 32`) : Vercel l'envoie à chaque appel, et la route refuse tout appel sans ce secret.

Chaque jour, la tâche :
- envoie le rappel aux clients qui retirent leur commande le lendemain ;
- envoie au Rucher le récapitulatif de préparation, avec le lien vers la fiche à imprimer ;
- purge les données : demandes jamais confirmées après 48 h, adresse IP brouillée après 24 h, coordonnées 3 ans après le retrait, rétractations 3 ans après la déclaration.

Cet appel quotidien à la base empêche aussi le projet Supabase gratuit d'être mis en pause.

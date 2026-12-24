# SamaBoutik — Front

Caisse rapide, suivi des dettes / avoirs clients et gestion de stock (Angular 21 + Tailwind 4).
Interface responsive : barre latérale sur ordinateur, navigation en bas sur mobile.
Les données viennent de l'API Laravel du projet voisin `samaboutik-api`.

Pages :
- `/` : page d'accueil publique (présentation, tarifs, demande de démo par WhatsApp)
- `/connexion` : connexion (boutique ou Super Admin)
- `/app` : l'application de caisse (accessible après connexion)
- `/admin` : backoffice Super Admin (boutiques, demandes, offres, paiements, paramètres)

## Connexion

La connexion passe par l'API : téléphone et code secret pour les boutiques, e-mail et mot de passe pour le Super Admin.
Les comptes de test sont listés dans le README de `samaboutik-api`.

- Adresse de l'API en développement : `src/environments/environment.development.ts`
- Numéro WhatsApp de l'équipe (démos, activations) : `src/app/contact.ts`
- Maquettes de référence : `design/` (web + mobile)

## Lancer en local

1. Démarrer l'API : dans `samaboutik-api`, `php artisan serve --port=8001`
2. `npm install` (le fichier `.npmrc` active `legacy-peer-deps`, nécessaire avec npm 10)
3. `npm start -- --port 4300` puis ouvrir http://localhost:4300

## Build

`npm run build` puis `npm run serve:ssr:app`

## Hors-ligne et installation (PWA)

L'app de caisse fonctionne sans réseau : produits, clients et Fil du jour restent sur l'appareil,
les ventes et nouveaux clients faits sans réseau sont envoyés automatiquement au retour de la connexion
(jamais en double, grâce à leurs identifiants). Le badge indique « Synchronisé », « N en attente » ou « Hors ligne ».

L'installation et l'ouverture sans réseau passent par le service worker, actif uniquement dans la version construite :
1. `npm run build` puis `npm run serve:ssr:app` (http://localhost:4000)
2. Ajouter `http://localhost:4000` à `FRONTEND_URLS` dans le `.env` de l'API
3. Ouvrir http://localhost:4000/app, puis l'installer (icône dans la barre d'adresse ou « Ajouter à l'écran d'accueil »)

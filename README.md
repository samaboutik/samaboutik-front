# SamaBoutik — Awa Beauté

Caisse rapide, suivi des dettes / avoirs clients et gestion de stock (Angular 21 + Tailwind 4).
Interface responsive : barre latérale sur ordinateur, navigation en bas sur mobile.
Les données sont enregistrées dans le navigateur (localStorage).

Pages :
- `/` : page d'accueil publique (présentation, tarifs, demande de démo par WhatsApp)
- `/connexion` : connexion à l'espace boutique
- `/app` : l'application de caisse (accessible après connexion)
- `/admin` : backoffice Super Admin (boutiques, demandes, abonnements, paramètres)

## Connexion (démo)

La connexion est vérifiée dans le navigateur (pas encore de serveur) :
- numéro : celui de la boutique dans Menu & Réglages (démo : `77 450 12 88`)
- code secret de départ : `1234` (à changer dans Menu & Réglages > Sécurité)
- Super Admin (onglet « Super Admin ») : `admin@samaboutik.sn` / `admin1234` (défini dans `src/app/auth.ts`)

Numéro WhatsApp de l'équipe (démos, activations) : `src/app/contact.ts`.

Maquettes de référence : `design/` (web + mobile).

## Lancer en local

1. `npm install` (le fichier `.npmrc` active `legacy-peer-deps`, nécessaire avec npm 10)
2. `npm start` puis ouvrir http://localhost:4200

## Build

`npm run build` puis `npm run serve:ssr:app`

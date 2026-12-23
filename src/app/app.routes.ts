import {Routes} from '@angular/router';
import {redirectIfLoggedIn, requireAdmin, requireLogin} from './auth';
import {LandingPage} from './landing/landing-page';

export const routes: Routes = [
  {path: '', component: LandingPage, title: 'SamaBoutik — Votre commerce, mieux organisé'},
  {
    path: 'connexion',
    loadComponent: () => import('./login/login-page').then((m) => m.LoginPage),
    canActivate: [redirectIfLoggedIn],
    title: 'SamaBoutik — Connexion',
  },
  {
    path: 'app',
    loadComponent: () => import('./boutique-shell').then((m) => m.BoutiqueShell),
    canActivate: [requireLogin],
    title: 'SamaBoutik — Ma boutique',
  },
  {
    path: 'admin',
    loadComponent: () => import('./admin/admin-page').then((m) => m.AdminPage),
    canActivate: [requireAdmin],
    title: 'SamaBoutik — Super Admin',
  },
  {path: '**', redirectTo: ''},
];

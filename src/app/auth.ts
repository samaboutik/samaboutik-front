import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ApiService } from './core/api';
import { ApiConnexion, ApiUtilisateur, RolePlateforme } from './core/api-types';
import { messageErreur } from './core/erreurs';

const CLE_SESSION = 'samaboutik_session_v2';
/** Anciennes données locales (connexion et boutique d'avant l'API), effacées au démarrage. */
const ANCIENNES_CLES = ['samaboutik_session_v1', 'samaboutik_pin_v1', 'samaboutik_admin_session_v1', 'samaboutik_awa_beaute_v1'];

interface Session {
  jeton: string;
  utilisateur: ApiUtilisateur;
}

export type ResultatConnexion = { ok: true; role: RolePlateforme; doitChangerCode: boolean } | { ok: false; message: string };

/**
 * Connexion à l'API : téléphone et code secret pour les boutiques, e-mail et mot de passe pour le Super Admin.
 * Le jeton est gardé sur l'appareil (« Rester connecté ») ou seulement pour la durée de l'onglet.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** Où la session est gardée : sur l'appareil (« Rester connecté ») ou le temps de l'onglet. */
  private stockage: 'local' | 'onglet' | null = null;

  readonly session = signal<Session | null>(this.lireSession());
  readonly utilisateur = computed(() => this.session()?.utilisateur ?? null);
  readonly loggedIn = computed(() => this.utilisateur()?.role_plateforme === 'commercant');
  readonly adminLoggedIn = computed(() => this.utilisateur()?.role_plateforme === 'super_admin');
  /** Boutique ouverte dans l'app (la première du compte). */
  readonly boutique = computed(() => this.utilisateur()?.boutiques?.[0] ?? null);
  readonly boutiqueId = computed(() => this.boutique()?.id ?? null);
  readonly estGerant = computed(() => this.boutique()?.role === 'gerant');
  readonly doitChangerCode = computed(() => this.utilisateur()?.doit_changer_code === true);

  /** Vrai si la session est gardée sur l'appareil (« Rester connecté »), faux si seulement pour l'onglet. */
  surAppareil(): boolean {
    return this.stockage === 'local';
  }

  jeton(): string | null {
    return this.session()?.jeton ?? null;
  }

  /** Les boutiques entrent par /connexion, le Super Admin par /admin/connexion : l'API refuse un compte qui se trompe d'entrée. */
  async connecter(identifiant: string, code: string, resterConnecte: boolean, espace: 'boutique' | 'admin' = 'boutique'): Promise<ResultatConnexion> {
    try {
      const reponse = await this.api.post<ApiConnexion>(espace === 'admin' ? 'admin/connexion' : 'connexion', {
        identifiant,
        code,
        nom_appareil: 'Navigateur',
      });
      this.enregistrerSession({ jeton: reponse.jeton, utilisateur: reponse.utilisateur }, resterConnecte);
      return { ok: true, role: reponse.utilisateur.role_plateforme, doitChangerCode: reponse.utilisateur.doit_changer_code === true };
    } catch (erreur) {
      return { ok: false, message: messageErreur(erreur) };
    }
  }

  async deconnecter(): Promise<void> {
    try {
      if (this.jeton() !== null) {
        await this.api.post('deconnexion');
      }
    } catch {
      // La session locale est fermée même si le serveur ne répond pas.
    } finally {
      this.oublierSession();
    }
  }

  /** Change le code secret. Renvoie null si c'est fait, sinon le message d'erreur. */
  async changerCode(codeActuel: string, nouveauCode: string): Promise<string | null> {
    try {
      await this.api.put('moi/code', { code_actuel: codeActuel, nouveau_code: nouveauCode });
      this.marquerCodeChange();
      return null;
    } catch (erreur) {
      return messageErreur(erreur);
    }
  }

  private marquerCodeChange(): void {
    const session = this.session();
    if (session === null || !session.utilisateur.doit_changer_code) return;
    const misAJour = { ...session, utilisateur: { ...session.utilisateur, doit_changer_code: false } };
    this.session.set(misAJour);
    try {
      if (this.stockage !== null) {
        (this.stockage === 'local' ? localStorage : sessionStorage).setItem(CLE_SESSION, JSON.stringify(misAJour));
      }
    } catch {
      // La session à jour reste en mémoire pour cet onglet.
    }
  }

  oublierSession(): void {
    if (this.isBrowser) {
      try {
        localStorage.removeItem(CLE_SESSION);
        sessionStorage.removeItem(CLE_SESSION);
      } catch {
        // Stockage indisponible : rien à effacer.
      }
    }
    this.stockage = null;
    this.session.set(null);
  }

  private enregistrerSession(session: Session, resterConnecte: boolean): void {
    this.oublierSession();
    try {
      (resterConnecte ? localStorage : sessionStorage).setItem(CLE_SESSION, JSON.stringify(session));
      this.stockage = resterConnecte ? 'local' : 'onglet';
    } catch {
      // La session reste valable tant que l'onglet est ouvert.
    }
    this.session.set(session);
  }

  private lireSession(): Session | null {
    if (!this.isBrowser) return null;
    try {
      ANCIENNES_CLES.forEach((cle) => {
        localStorage.removeItem(cle);
        sessionStorage.removeItem(cle);
      });
      const surAppareil = localStorage.getItem(CLE_SESSION);
      const brut = surAppareil ?? sessionStorage.getItem(CLE_SESSION);
      const session = brut ? (JSON.parse(brut) as Session) : null;
      if (!session || typeof session.jeton !== 'string') return null;
      this.stockage = surAppareil !== null ? 'local' : 'onglet';
      return session;
    } catch {
      return null;
    }
  }
}

/** Réserve l'application aux comptes de boutique connectés. */
export const requireLogin: CanActivateFn = () => {
  const auth = inject(AuthService);
  return (auth.loggedIn() && !auth.doitChangerCode()) || inject(Router).createUrlTree(['/connexion']);
};

/** Réserve le backoffice au Super Admin. */
export const requireAdmin: CanActivateFn = () => {
  const auth = inject(AuthService);
  return (auth.adminLoggedIn() && !auth.doitChangerCode()) || inject(Router).createUrlTree(['/admin/connexion']);
};

/** Envoie directement dans l'application si la session est déjà ouverte. */
export const redirectIfLoggedIn: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.doitChangerCode()) return true;
  if (auth.loggedIn()) return inject(Router).createUrlTree(['/app']);
  if (auth.adminLoggedIn()) return inject(Router).createUrlTree(['/admin']);
  return true;
};

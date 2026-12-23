import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { phoneDigits } from './models';
import { BoutikStore } from './store';

const SESSION_KEY = 'samaboutik_session_v1';
const PIN_KEY = 'samaboutik_pin_v1';
const ADMIN_SESSION_KEY = 'samaboutik_admin_session_v1';
/** Compte Super Admin de démonstration */
export const DEFAULT_ADMIN_EMAIL = 'admin@samaboutik.sn';
export const DEFAULT_ADMIN_PASSWORD = 'admin1234';
/** Code secret de départ, à changer dans Menu & Réglages */
export const DEFAULT_PIN = '1234';

export type LoginResult = 'ok' | 'bad-phone' | 'bad-pin';

async function sha256(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Connexion locale à l'appareil : le numéro de la boutique et un code secret
 * (stocké haché) sont vérifiés dans ce navigateur. Il n'y a pas encore de serveur.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly store = inject(BoutikStore);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly loggedIn = signal(this.readSession(SESSION_KEY));
  readonly adminLoggedIn = signal(this.readSession(ADMIN_SESSION_KEY));

  private readSession(key: string): boolean {
    if (!this.isBrowser) return false;
    try {
      return localStorage.getItem(key) === '1' || sessionStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  }

  private openSession(key: string, remember: boolean): void {
    try {
      (remember ? localStorage : sessionStorage).setItem(key, '1');
    } catch {
      // La session reste valable jusqu'à la fermeture de l'onglet
    }
  }

  private closeSession(key: string): void {
    try {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    } catch {
      // Rien à nettoyer
    }
  }

  private async pinHash(): Promise<string> {
    try {
      const saved = localStorage.getItem(PIN_KEY);
      if (saved) return saved;
    } catch {
      // Stockage indisponible : on retombe sur le code de départ
    }
    return sha256(DEFAULT_PIN);
  }

  async login(phone: string, pin: string, remember: boolean): Promise<LoginResult> {
    if (phoneDigits(phone) !== phoneDigits(this.store.shop().phone)) return 'bad-phone';
    if ((await sha256(pin.trim())) !== (await this.pinHash())) return 'bad-pin';
    this.openSession(SESSION_KEY, remember);
    this.loggedIn.set(true);
    return 'ok';
  }

  logout(): void {
    this.closeSession(SESSION_KEY);
    this.loggedIn.set(false);
  }

  loginAdmin(email: string, password: string, remember: boolean): boolean {
    if (email.trim().toLowerCase() !== DEFAULT_ADMIN_EMAIL || password !== DEFAULT_ADMIN_PASSWORD) return false;
    this.openSession(ADMIN_SESSION_KEY, remember);
    this.adminLoggedIn.set(true);
    return true;
  }

  logoutAdmin(): void {
    this.closeSession(ADMIN_SESSION_KEY);
    this.adminLoggedIn.set(false);
  }

  async changePin(currentPin: string, newPin: string): Promise<boolean> {
    if ((await sha256(currentPin.trim())) !== (await this.pinHash())) return false;
    try {
      localStorage.setItem(PIN_KEY, await sha256(newPin.trim()));
    } catch {
      return false;
    }
    return true;
  }
}

/** Réserve l'application aux personnes connectées. */
export const requireLogin: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.loggedIn() || inject(Router).createUrlTree(['/connexion']);
};

/** Réserve le backoffice au Super Admin. */
export const requireAdmin: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.adminLoggedIn() || inject(Router).createUrlTree(['/connexion']);
};

/** Envoie directement dans l'application si la session est déjà ouverte. */
export const redirectIfLoggedIn: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.loggedIn()) return inject(Router).createUrlTree(['/app']);
  if (auth.adminLoggedIn()) return inject(Router).createUrlTree(['/admin']);
  return true;
};

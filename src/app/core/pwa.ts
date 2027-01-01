import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { SwUpdate } from '@angular/service-worker';

/** Cherche une nouvelle version toutes les 30 minutes (l'app reste souvent ouverte toute la journée). */
const INTERVALLE_VERIFICATION = 30 * 60 * 1000;
const CLE_INSTALLATION_MASQUEE = 'samaboutik_installation_masquee';

/** Événement envoyé par Chrome, Edge et Android quand l'app peut être installée. */
interface InvitationInstallation extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * L'app installée sur le téléphone : nouvelle version à installer, et invitation à installer l'app.
 * Sur iPhone, il n'y a pas d'invitation automatique : on explique le geste à faire dans Safari.
 */
@Injectable({ providedIn: 'root' })
export class PwaService {
  private readonly sw = inject(SwUpdate);
  private readonly navigateur = isPlatformBrowser(inject(PLATFORM_ID));
  private invitation: InvitationInstallation | null = null;

  /** Une nouvelle version est téléchargée et attend d'être installée. */
  readonly nouvelleVersion = signal(false);
  /** Android, Chrome ou Edge proposent d'installer l'app. */
  readonly installable = signal(false);
  /** iPhone ou iPad dans Safari, app pas encore installée. */
  readonly iosAInstaller = signal(false);
  readonly installationMasquee = signal(false);

  constructor() {
    if (!this.navigateur) return;
    const destroyRef = inject(DestroyRef);

    this.installationMasquee.set(this.lire(CLE_INSTALLATION_MASQUEE) === '1');
    const installee = window.matchMedia?.('(display-mode: standalone)').matches === true || (navigator as { standalone?: boolean }).standalone === true;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    this.iosAInstaller.set(ios && !installee);

    const surInvitation = (e: Event): void => {
      e.preventDefault();
      this.invitation = e as InvitationInstallation;
      this.installable.set(true);
    };
    const surInstallee = (): void => {
      this.invitation = null;
      this.installable.set(false);
    };
    window.addEventListener('beforeinstallprompt', surInvitation);
    window.addEventListener('appinstalled', surInstallee);
    destroyRef.onDestroy(() => {
      window.removeEventListener('beforeinstallprompt', surInvitation);
      window.removeEventListener('appinstalled', surInstallee);
    });

    if (!this.sw.isEnabled) return;
    const abonnement = this.sw.versionUpdates.subscribe((evenement) => {
      if (evenement.type === 'VERSION_READY') this.nouvelleVersion.set(true);
    });
    // Version devenue inutilisable (fichiers effacés du cache) : seul un rechargement répare
    const irrecuperable = this.sw.unrecoverable.subscribe(() => this.nouvelleVersion.set(true));
    const verifier = (): void => void this.sw.checkForUpdate().catch(() => undefined);
    const minuteur = setInterval(verifier, INTERVALLE_VERIFICATION);
    const auRetour = (): void => {
      if (document.visibilityState === 'visible') verifier();
    };
    document.addEventListener('visibilitychange', auRetour);
    destroyRef.onDestroy(() => {
      abonnement.unsubscribe();
      irrecuperable.unsubscribe();
      clearInterval(minuteur);
      document.removeEventListener('visibilitychange', auRetour);
    });
  }

  /** Installe la nouvelle version et recharge la page. Les ventes faites sans réseau restent enregistrées sur le téléphone. */
  async mettreAJour(): Promise<void> {
    try {
      if (this.sw.isEnabled) await this.sw.activateUpdate();
    } finally {
      document.location.reload();
    }
  }

  async installer(): Promise<void> {
    const invitation = this.invitation;
    if (!invitation) return;
    await invitation.prompt();
    const { outcome } = await invitation.userChoice;
    this.invitation = null;
    this.installable.set(false);
    if (outcome === 'dismissed') this.masquerInstallation();
  }

  masquerInstallation(): void {
    this.installationMasquee.set(true);
    try {
      localStorage.setItem(CLE_INSTALLATION_MASQUEE, '1');
    } catch {
      // Stockage indisponible : l'invitation reviendra à la prochaine ouverture.
    }
  }

  private lire(cle: string): string | null {
    try {
      return localStorage.getItem(cle);
    } catch {
      return null;
    }
  }
}

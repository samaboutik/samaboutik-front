import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth';
import { ApiService } from '../core/api';
import { RolePlateforme } from '../core/api-types';
import { BrandLogo } from '../components/brand-logo';
import { whatsAppUrl } from '../contact';
import { BoutikStore } from '../store';

type Role = 'boutique' | 'admin';
type HelpMode = 'reset' | 'create';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, BrandLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'min-h-screen flex flex-col font-display bg-[var(--bg)] text-[var(--ink)]',
    '(document:keydown.escape)': 'closeHelp()',
  },
  template: `
    <!-- Barre supérieure -->
    <header class="h-16 shrink-0 bg-[var(--surface)] border-b border-[var(--border)] px-4 sm:px-6 flex items-center justify-between gap-4">
      <a routerLink="/" class="flex items-center gap-3" title="Retour à l’accueil du site">
        <app-brand-logo [size]="36" />
        <span class="leading-tight">
          <span class="block font-extrabold text-base">SamaBoutik</span>
          <span class="block text-xs text-[var(--ink-muted)] font-medium">Votre commerce, mieux organisé</span>
        </span>
      </a>
      <a routerLink="/" class="hidden sm:inline text-sm font-bold text-[var(--ink-muted)] hover:text-[var(--ink)]">← Retour au site</a>
    </header>

    <main class="flex-1 flex items-center justify-center px-4 py-8 sm:p-6">
      <div class="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <!-- Visuel boutique (ordinateur) -->
        <div class="hidden lg:block lg:col-span-6">
          <div class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-4 flex flex-col gap-4">
            <div class="overflow-hidden rounded-[16px] border border-[var(--border)] aspect-[4/3] bg-[#F3EFE6]">
              <img src="/images/landing/commercante-comptoir.jpg" alt="Commerçante utilisant SamaBoutik" width="1200" height="896" class="w-full h-full object-cover" />
            </div>
            <div class="flex flex-col gap-1 px-1">
              <div class="text-base font-extrabold">Retrouvez votre caisse et vos clients en 1 clic.</div>
              <p class="text-xs text-[var(--ink-muted)] leading-relaxed m-0">
                Vos ventes, dettes clients, avoirs et alertes stock restent enregistrés sur cet appareil, même après une coupure réseau.
              </p>
            </div>
          </div>
        </div>

        <!-- Formulaire -->
        <div class="lg:col-span-6">
          <div class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-6 sm:p-8 flex flex-col gap-6">
            <div class="flex flex-col gap-1.5">
              <h1 class="text-2xl font-extrabold tracking-tight m-0">{{ role() === 'admin' ? 'Administration SamaBoutik' : 'Connexion à SamaBoutik' }}</h1>
              <p class="text-sm text-[var(--ink-muted)] m-0">
                {{ role() === 'admin' ? 'Accès réservé à l’administration de la plateforme.' : 'Connectez-vous à votre espace boutique.' }}
              </p>
            </div>

            @if (!choixCode()) {

            <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-4" novalidate>
              <div>
                <label for="loginId" class="block text-xs font-bold mb-1.5">
                  {{ role() === 'admin' ? 'E-mail administrateur' : 'Numéro de téléphone' }}
                </label>
                <input
                  id="loginId"
                  formControlName="id"
                  [type]="role() === 'admin' ? 'email' : 'tel'"
                  [attr.inputmode]="role() === 'admin' ? 'email' : 'tel'"
                  autocomplete="username"
                  [placeholder]="role() === 'admin' ? 'Ex : prenom@exemple.sn' : 'Ex : 77 450 12 88'"
                  class="w-full px-3.5 py-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-sm font-medium tabular focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label for="loginPwd" class="block text-xs font-bold">
                    {{ role() === 'admin' ? 'Mot de passe' : 'Code secret' }}
                  </label>
                  <button type="button" class="text-xs font-bold text-[var(--primary)] hover:underline" (click)="showPwd.set(!showPwd())">
                    {{ showPwd() ? 'Masquer' : 'Afficher' }}
                  </button>
                </div>
                <input
                  id="loginPwd"
                  formControlName="pwd"
                  [type]="showPwd() ? 'text' : 'password'"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  class="w-full px-3.5 py-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-sm font-medium focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label class="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-muted)] cursor-pointer">
                  <input type="checkbox" formControlName="remember" class="w-4 h-4 accent-[var(--primary)]" />
                  Rester connecté sur cet appareil
                </label>
                @if (role() === 'boutique') {
                  <button type="button" class="text-xs font-bold text-[var(--primary)] hover:underline" (click)="openHelp('reset')">
                    Code oublié ?
                  </button>
                }
              </div>

              @if (error()) {
                <div class="bg-[var(--red-bg)] border border-[#FECACA] text-[#991B1B] rounded-[12px] px-3.5 py-2.5 text-xs font-semibold" role="alert">
                  {{ error() }}
                </div>
              }

              <button
                type="submit"
                class="w-full py-3.5 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white font-bold text-sm transition-colors disabled:opacity-60"
                [disabled]="busy()"
              >
                {{ busy() ? 'Connexion…' : 'Se connecter' }}
              </button>
            </form>
            } @else {
              <form [formGroup]="codeForm" (ngSubmit)="choisirCode()" class="flex flex-col gap-4" novalidate>
                <div class="bg-[var(--secondary-soft)] text-[var(--primary)] rounded-[12px] px-3.5 py-3 text-sm font-semibold">
                  Bienvenue ! Choisissez votre code secret (4 à 6 chiffres) pour remplacer le code provisoire.
                </div>
                <div>
                  <label for="nouveauCode" class="block text-xs font-bold mb-1.5">Nouveau code secret</label>
                  <input id="nouveauCode" type="password" inputmode="numeric" autocomplete="new-password" formControlName="nouveau" placeholder="••••" class="w-full px-3.5 py-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-sm font-medium tabular focus:outline-none focus:border-[var(--primary)]" />
                </div>
                <div>
                  <label for="confirmationCode" class="block text-xs font-bold mb-1.5">Confirmer le code</label>
                  <input id="confirmationCode" type="password" inputmode="numeric" autocomplete="new-password" formControlName="confirmation" placeholder="••••" class="w-full px-3.5 py-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-sm font-medium tabular focus:outline-none focus:border-[var(--primary)]" />
                </div>
                @if (error()) {
                  <div class="bg-[var(--red-bg)] border border-[#FECACA] text-[#991B1B] rounded-[12px] px-3.5 py-2.5 text-xs font-semibold" role="alert">
                    {{ error() }}
                  </div>
                }
                <button type="submit" class="w-full py-3.5 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white font-bold text-sm transition-colors disabled:opacity-60" [disabled]="busy()">
                  {{ busy() ? 'Enregistrement…' : 'Enregistrer mon code et continuer' }}
                </button>
              </form>
            }

            @if (role() === 'boutique') {
              <div class="pt-4 border-t border-[var(--border)] text-center text-xs text-[var(--ink-muted)] flex flex-col gap-2">
                <span>
                  Pas encore de compte SamaBoutik ?
                  <button type="button" class="font-bold text-[var(--primary)] hover:underline" (click)="openHelp('create')">
                    Demander une activation WhatsApp
                  </button>
                </span>
                <span>
                  En vous connectant, vous acceptez les <a routerLink="/cgu" class="font-bold underline">conditions d’utilisation</a>
                  et la <a routerLink="/confidentialite" class="font-bold underline">politique de confidentialité</a>.
                </span>
              </div>
            }
          </div>
        </div>
      </div>
    </main>

    <!-- Récupération / activation par WhatsApp -->
    @if (help(); as mode) {
      <div
        class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="helpTitle"
        tabindex="-1"
        (click)="onBackdrop($event)"
        (keydown.escape)="closeHelp()"
      >
        <div class="sb-enter bg-[var(--surface)] border border-[var(--border)] rounded-t-[20px] sm:rounded-[20px] w-full max-w-md p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 flex flex-col gap-5">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h2 id="helpTitle" class="text-lg font-extrabold m-0">
                {{ mode === 'create' ? 'Activer votre boutique' : 'Réinitialiser votre accès' }}
              </h2>
              <p class="text-xs text-[var(--ink-muted)] mt-1 mb-0">
                {{ mode === 'create'
                  ? 'Entrez votre numéro WhatsApp pour recevoir vos identifiants d’essai.'
                  : 'Écrivez-nous sur WhatsApp : nous vous aidons à retrouver votre code secret.' }}
              </p>
            </div>
            <button type="button" class="w-8 h-8 rounded-[6px] border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)] hover:bg-[#F3EFE6] font-bold shrink-0" aria-label="Fermer" (click)="closeHelp()">✕</button>
          </div>

          @if (!helpSent()) {
            <form [formGroup]="helpForm" (ngSubmit)="submitHelp(mode)" class="flex flex-col gap-4">
              <div>
                <label for="helpPhone" class="block text-xs font-bold mb-1.5">Numéro WhatsApp</label>
                <input id="helpPhone" type="tel" inputmode="tel" formControlName="phone" placeholder="77 000 00 00" class="w-full px-3.5 py-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-sm tabular focus:outline-none focus:border-[var(--primary)]" />
              </div>
              <button type="submit" class="w-full py-3 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white font-bold text-sm transition-colors disabled:opacity-50" [disabled]="helpForm.invalid">
                Envoyer sur WhatsApp
              </button>
            </form>
          } @else {
            <div class="bg-[var(--green-bg)] border border-[var(--border)] rounded-[16px] p-4 text-xs text-[#14532D] flex flex-col gap-2" role="status">
              <div class="font-extrabold">✓ Votre message est prêt dans WhatsApp</div>
              <p class="m-0">Envoyez-le : notre équipe vous répond dans quelques instants.</p>
              <button type="button" class="self-start px-3.5 py-1.5 rounded-[12px] bg-[var(--green)] text-white font-bold" (click)="closeHelp()">Fermer</button>
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  // Charge les données de la boutique et applique sa couleur
  protected readonly store = inject(BoutikStore);

  /** Une page par entrée : /connexion pour les boutiques, /admin/connexion pour le Super Admin. */
  readonly role = signal<Role>(inject(ActivatedRoute).snapshot.data['espace'] === 'admin' ? 'admin' : 'boutique');
  readonly showPwd = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly help = signal<HelpMode | null>(null);
  readonly helpSent = signal(false);

  readonly form = new FormGroup({
    id: new FormControl('', { nonNullable: true }),
    pwd: new FormControl('', { nonNullable: true }),
    remember: new FormControl(true, { nonNullable: true }),
  });

  /** Code provisoire tapé à la connexion, gardé le temps de choisir le code définitif. */
  readonly choixCode = signal<{ codeProvisoire: string; role: RolePlateforme } | null>(null);

  readonly codeForm = new FormGroup({
    nouveau: new FormControl('', { nonNullable: true }),
    confirmation: new FormControl('', { nonNullable: true }),
  });

  readonly helpForm = new FormGroup({
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^[\d\s+]{8,}$/)] }),
  });

  async submit(): Promise<void> {
    const { id, pwd, remember } = this.form.getRawValue();
    if (!id.trim() || !pwd.trim()) {
      this.error.set('Remplissez les deux champs pour vous connecter.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const resultat = await this.auth.connecter(id, pwd, remember, this.role());
    this.busy.set(false);

    if (!resultat.ok) {
      this.error.set(resultat.message);
      return;
    }

    if (resultat.doitChangerCode) {
      this.choixCode.set({ codeProvisoire: pwd, role: resultat.role });
      this.form.patchValue({ pwd: '' });
      return;
    }

    this.allerVersSonEspace(resultat.role);
  }

  async choisirCode(): Promise<void> {
    const choix = this.choixCode();
    const { nouveau, confirmation } = this.codeForm.getRawValue();
    if (choix === null) return;
    if (nouveau !== confirmation) {
      this.error.set('Les deux codes ne sont pas identiques.');
      return;
    }

    this.busy.set(true);
    this.error.set(null);
    const erreur = await this.auth.changerCode(choix.codeProvisoire, nouveau);
    this.busy.set(false);

    if (erreur !== null) {
      this.error.set(erreur);
      return;
    }

    this.choixCode.set(null);
    this.allerVersSonEspace(choix.role);
  }

  /** Chaque compte va vers son espace, quel que soit l'onglet choisi. */
  private allerVersSonEspace(role: RolePlateforme): void {
    void this.router.navigateByUrl(role === 'super_admin' ? '/admin' : '/app');
  }

  openHelp(mode: HelpMode): void {
    this.helpSent.set(false);
    this.helpForm.reset();
    this.help.set(mode);
  }

  closeHelp(): void {
    this.help.set(null);
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeHelp();
  }

  submitHelp(mode: HelpMode): void {
    if (this.helpForm.invalid || !this.isBrowser) return;
    const phone = this.helpForm.getRawValue().phone.trim();
    const lines =
      mode === 'create'
        ? ['Bonjour, je souhaite activer une boutique SamaBoutik.', `Mon WhatsApp : ${phone}`]
        : ['Bonjour, j’ai oublié mon code secret SamaBoutik.', `Mon WhatsApp : ${phone}`];
    // La demande est aussi enregistrée pour le Super Admin ; WhatsApp s'ouvre même si l'envoi échoue
    const fenetre = window.open('', '_blank');
    void this.api
      .post('demandes-acces', { type: mode === 'create' ? 'activation' : 'code_oublie', telephone: phone })
      .catch(() => undefined)
      .finally(() => {
        if (fenetre) fenetre.location.href = whatsAppUrl(lines);
        else window.open(whatsAppUrl(lines), '_blank', 'noopener');
      });
    this.helpSent.set(true);
  }
}

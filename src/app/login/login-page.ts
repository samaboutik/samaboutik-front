import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth';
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
              <h1 class="text-2xl font-extrabold tracking-tight m-0">Connexion à SamaBoutik</h1>
              <p class="text-sm text-[var(--ink-muted)] m-0">
                {{ role() === 'admin' ? 'Accès réservé à l’administration de la plateforme.' : 'Connectez-vous à votre espace boutique.' }}
              </p>
            </div>

            <div class="grid grid-cols-2 gap-1.5 bg-[#F3EFE6] border border-[var(--border)] rounded-[16px] p-1" role="group" aria-label="Type de compte">
              @for (r of roles; track r.id) {
                <button
                  type="button"
                  class="py-2 rounded-[12px] text-xs font-bold transition-colors"
                  [class]="role() === r.id ? 'bg-[var(--primary)] text-white' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'"
                  [attr.aria-pressed]="role() === r.id"
                  (click)="setRole(r.id)"
                >
                  {{ r.label }}
                </button>
              }
            </div>

            <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-4" novalidate>
              <div>
                <label for="loginId" class="block text-xs font-bold mb-1.5">
                  {{ role() === 'admin' ? 'Identifiant ou email Super Admin' : 'Numéro de téléphone' }}
                </label>
                <input
                  id="loginId"
                  formControlName="id"
                  [type]="role() === 'admin' ? 'email' : 'tel'"
                  [attr.inputmode]="role() === 'admin' ? 'email' : 'tel'"
                  autocomplete="username"
                  [placeholder]="role() === 'admin' ? 'Ex : admin@samaboutik.sn' : 'Ex : 77 450 12 88'"
                  class="w-full px-3.5 py-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-sm font-medium tabular focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label for="loginPwd" class="block text-xs font-bold">
                    {{ role() === 'admin' ? 'Mot de passe administrateur' : 'Code secret ou mot de passe' }}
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
                <button type="button" class="text-xs font-bold text-[var(--primary)] hover:underline" (click)="openHelp('reset')">
                  Mot de passe oublié ?
                </button>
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

            <div class="pt-4 border-t border-[var(--border)] text-center text-xs text-[var(--ink-muted)]">
              Pas encore de compte SamaBoutik ?
              <button type="button" class="font-bold text-[var(--primary)] hover:underline" (click)="openHelp('create')">
                Demander une activation WhatsApp
              </button>
            </div>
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
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  // Charge les données de la boutique et applique sa couleur
  protected readonly store = inject(BoutikStore);

  readonly roles: readonly { id: Role; label: string }[] = [
    { id: 'boutique', label: 'Boutique / Gérant' },
    { id: 'admin', label: 'Super Admin' },
  ];

  readonly role = signal<Role>('boutique');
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

  readonly helpForm = new FormGroup({
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^[\d\s+]{8,}$/)] }),
  });

  setRole(role: Role): void {
    this.role.set(role);
    this.error.set(null);
    this.form.patchValue({ id: '', pwd: '' });
  }

  async submit(): Promise<void> {
    const { id, pwd, remember } = this.form.getRawValue();
    if (!id.trim() || !pwd.trim()) {
      this.error.set('Remplissez les deux champs pour vous connecter.');
      return;
    }
    if (this.role() === 'admin') {
      if (this.auth.loginAdmin(id, pwd, remember)) {
        this.router.navigateByUrl('/admin');
      } else {
        this.error.set('Identifiant ou mot de passe administrateur incorrect.');
      }
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const result = await this.auth.login(id, pwd, remember);
    this.busy.set(false);
    if (result === 'ok') {
      this.router.navigateByUrl('/app');
    } else if (result === 'bad-phone') {
      this.error.set('Ce numéro ne correspond à aucune boutique sur cet appareil.');
    } else {
      this.error.set('Code secret incorrect. Vérifiez-le ou utilisez « Mot de passe oublié ? ».');
    }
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
    window.open(whatsAppUrl(lines), '_blank', 'noopener');
    this.helpSent.set(true);
  }
}

import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AssistantService } from '../assistant';
import { AuthService } from '../auth';
import { THEME_OPTIONS } from '../models';
import { BoutikStore } from '../store';
import { ExportExcel } from './export-excel';
import { MonAbonnement } from './mon-abonnement';
import { ShopAvatar } from './shop-avatar';

const LOGO_SIZE = 256;
const PHONE_PATTERN = /^[\d\s+]{8,}$/;
const PIN_PATTERN = /^\d{4,6}$/;

/** Recadre l'image au carré et la réduit à 256 px pour la garder sur l'appareil. */
function resizeLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = LOGO_SIZE;
      canvas.height = LOGO_SIZE;
      const ctx = canvas.getContext('2d');
      URL.revokeObjectURL(url);
      if (!ctx) {
        reject(new Error('canvas'));
        return;
      }
      ctx.drawImage(
        img,
        (img.naturalWidth - side) / 2,
        (img.naturalHeight - side) / 2,
        side,
        side,
        0,
        0,
        LOGO_SIZE,
        LOGO_SIZE,
      );
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image'));
    };
    img.src = url;
  });
}

@Component({
  selector: 'app-menu-view',
  imports: [MatIconModule, ReactiveFormsModule, ShopAvatar, MonAbonnement, ExportExcel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sb-enter">
      <!-- Mobile Hero Header matching Stitch mobile_828c3e3d.html -->
      <header class="lg:hidden bg-[var(--primary)] text-white px-4 py-3.5 border-b-[3px] border-[var(--primary-dark)]">
        <div class="flex items-center gap-2.5">
          <app-shop-avatar [size]="38" />
          <div class="min-w-0">
            <div class="font-display font-extrabold text-[17px] leading-tight truncate">
              {{ store.shop().name }}
            </div>
            <div class="text-xs text-white/80 truncate">
              {{ store.shop().city }} • Patron : {{ store.shop().owner }}
            </div>
          </div>
        </div>
      </header>

      <div class="px-4 pt-3.5 lg:p-0 flex flex-col gap-3 lg:gap-4">
        <div class="text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)]">
          Ma boutique
        </div>

        <section
          class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px] lg:rounded-xl p-4 lg:p-5 grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)] gap-5"
          aria-labelledby="shopProfileTitle"
        >
          <!-- Logo -->
          <div class="flex lg:flex-col items-center gap-4 lg:gap-3">
            <app-shop-avatar [size]="96" />
            <div class="flex flex-col gap-2 min-w-0 lg:items-center">
              @if (!store.logoInclus()) {
                <p class="m-0 flex items-center gap-1.5 text-[13px] font-bold text-[var(--ink-muted)]">
                  <mat-icon class="mat-icon-sm" aria-hidden="true">lock</mat-icon>
                  Le logo est inclus dans l’offre Boutique.
                </p>
              } @else {
              <label
                for="shopLogoInput"
                class="h-10 px-3.5 rounded-[10px] border-2 border-[var(--secondary-dark)] bg-[var(--secondary)] text-white font-display font-bold text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110 transition-all whitespace-nowrap"
              >
                <mat-icon class="mat-icon-sm" aria-hidden="true">add_photo_alternate</mat-icon>
                <span>{{ store.shop().logo ? 'Changer le logo' : 'Ajouter un logo' }}</span>
              </label>
              <input id="shopLogoInput" type="file" accept="image/*" class="sr-only" (change)="onLogoSelected($event)" />
              @if (store.shop().logo) {
                <button type="button" class="text-xs font-bold text-[var(--red)] hover:underline self-start lg:self-center" (click)="removeLogo()">
                  Retirer le logo
                </button>
              }
              }
              @if (logoError()) {
                <p class="text-xs font-semibold text-[var(--red)] m-0" role="alert">{{ logoError() }}</p>
              } @else {
                <p class="text-[11px] text-[var(--ink-muted)] m-0 lg:text-center">Il apparaît sur vos reçus et dans le menu.</p>
              }
            </div>
          </div>

          <!-- Informations -->
          <form [formGroup]="shopForm" (ngSubmit)="saveShop()" class="flex flex-col gap-3.5 min-w-0">
            <h2 id="shopProfileTitle" class="font-display font-extrabold text-base text-[var(--ink)] m-0">
              Informations de la boutique
            </h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="flex flex-col gap-1">
                <label for="shopName" class="text-xs font-extrabold uppercase text-[var(--ink-muted)]">Nom de la boutique</label>
                <input id="shopName" type="text" formControlName="name" class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold focus:border-[var(--secondary)] focus:outline-none" />
              </div>
              <div class="flex flex-col gap-1">
                <label for="shopOwner" class="text-xs font-extrabold uppercase text-[var(--ink-muted)]">Patron / Gérant</label>
                <input id="shopOwner" type="text" formControlName="owner" class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold focus:border-[var(--secondary)] focus:outline-none" />
              </div>
              <div class="flex flex-col gap-1">
                <label for="shopCity" class="text-xs font-extrabold uppercase text-[var(--ink-muted)]">Ville / Quartier</label>
                <input id="shopCity" type="text" formControlName="city" class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold focus:border-[var(--secondary)] focus:outline-none" />
              </div>
              <div class="flex flex-col gap-1">
                <label for="shopPhone" class="text-xs font-extrabold uppercase text-[var(--ink-muted)]">Téléphone</label>
                <input id="shopPhone" type="tel" inputmode="tel" formControlName="phone" class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold tabular focus:border-[var(--secondary)] focus:outline-none" />
                <span class="text-[11px] text-[var(--ink-muted)]">Sert aussi à vous connecter.</span>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                class="h-11 sm:h-10 px-4 rounded-[10px] border-0 bg-[var(--green)] text-white font-display font-extrabold text-[13px] inline-flex items-center gap-1.5 hover:brightness-95 transition-all disabled:opacity-50"
                [disabled]="shopForm.invalid || shopForm.pristine"
              >
                <mat-icon class="mat-icon-sm" aria-hidden="true">check_circle</mat-icon>
                <span>Enregistrer</span>
              </button>
              @if (shopSaved()) {
                <span class="text-[13px] font-bold text-[var(--green)]" role="status">Informations enregistrées</span>
              } @else if (shopForm.invalid && shopForm.dirty) {
                <span class="text-[13px] font-semibold text-[var(--red)]">Remplissez le nom, le patron, la ville et un numéro valide.</span>
              }
            </div>
          </form>
        </section>

        @if (estGerant()) {
          <app-mon-abonnement />
          <app-export-excel />
        }

        <div class="lg:hidden text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)] mt-1">
          Raccourcis
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5 lg:gap-3">
          @if (estGerant()) {
            <button
              type="button"
              class="bg-[var(--surface)] border-2 border-[var(--secondary)] rounded-[10px] lg:rounded-xl px-3.5 py-3 lg:p-4 flex items-center gap-3 text-left hover:bg-[var(--secondary-soft)] active:scale-[0.99] transition-all"
              (click)="assistant.ouvrir()"
            >
              <span class="w-[38px] h-[38px] lg:w-[42px] lg:h-[42px] rounded-lg lg:rounded-[10px] bg-[var(--primary)] text-white flex items-center justify-center shrink-0">
                <mat-icon class="mat-icon-md" aria-hidden="true">auto_awesome</mat-icon>
              </span>
              <span class="flex-1 min-w-0">
                <span class="block font-display font-bold text-[15px] text-[var(--ink)]">Assistant</span>
                <span class="block text-xs text-[var(--ink-muted)] mt-0.5">Ventes, dettes, ce qui va manquer : posez la question</span>
              </span>
              <mat-icon class="mat-icon-sm text-[var(--ink-muted)]" aria-hidden="true">chevron_right</mat-icon>
            </button>
          }
          <button
            type="button"
            class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px] lg:rounded-xl px-3.5 py-3 lg:p-4 flex items-center gap-3 text-left hover:border-[var(--secondary)] active:scale-[0.99] transition-all"
            (click)="store.switchView('stock')"
          >
            <span class="w-[38px] h-[38px] lg:w-[42px] lg:h-[42px] rounded-lg lg:rounded-[10px] bg-[var(--secondary-soft)] text-[var(--secondary-dark)] flex items-center justify-center shrink-0">
              <mat-icon class="mat-icon-md" aria-hidden="true">inventory_2</mat-icon>
            </span>
            <span class="flex-1 min-w-0">
              <span class="block font-display font-bold text-[15px] text-[var(--ink)]">Mon Stock</span>
              <span class="block text-xs text-[var(--ink-muted)] mt-0.5">Voir et modifier les produits</span>
            </span>
            <span class="px-2.5 py-1 rounded-md text-xs font-extrabold bg-[var(--amber-bg)] text-[var(--amber)] whitespace-nowrap tabular">
              {{ store.lowStockCount() }} {{ store.lowStockCount() > 1 ? 'presque finis' : 'presque fini' }}
            </span>
          </button>

          <button
            type="button"
            class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px] lg:rounded-xl px-3.5 py-3 lg:p-4 flex items-center gap-3 text-left hover:border-[var(--secondary)] active:scale-[0.99] transition-all"
            (click)="store.switchView('dettes')"
          >
            <span class="w-[38px] h-[38px] lg:w-[42px] lg:h-[42px] rounded-lg lg:rounded-[10px] bg-[var(--secondary-soft)] text-[var(--secondary-dark)] flex items-center justify-center shrink-0">
              <mat-icon class="mat-icon-md" aria-hidden="true">group</mat-icon>
            </span>
            <span class="flex-1 min-w-0">
              <span class="block font-display font-bold text-[15px] text-[var(--ink)]">Qui me doit ?</span>
              <span class="block text-xs text-[var(--ink-muted)] mt-0.5">Liste des clients à crédit</span>
            </span>
            <span class="lg:hidden text-[var(--ink-muted)] font-bold">→</span>
            <span class="hidden lg:inline-block px-2.5 py-1 rounded-md text-xs font-extrabold bg-[var(--green-bg)] text-[var(--green)] whitespace-nowrap tabular">
              {{ store.clients().length }} clients
            </span>
          </button>
        </div>

        <div class="lg:hidden text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)] mt-1">
          Réglages
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5 lg:gap-3">
          <div class="lg:col-span-2 bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px] lg:rounded-xl px-3.5 py-3 lg:p-4 flex flex-col gap-3">
            <div class="flex items-center gap-3 flex-1 min-w-0">
              <span class="w-[38px] h-[38px] lg:w-[42px] lg:h-[42px] rounded-lg lg:rounded-[10px] bg-[var(--secondary-soft)] text-[var(--secondary-dark)] flex items-center justify-center shrink-0">
                <mat-icon class="mat-icon-md" aria-hidden="true">palette</mat-icon>
              </span>
              <div class="min-w-0">
                <div class="font-display font-bold text-[15px] text-[var(--ink)]">Couleur de l’application</div>
                <div class="text-xs text-[var(--ink-muted)] mt-0.5">Choisissez la couleur de votre boutique</div>
              </div>
            </div>
            <div class="grid grid-cols-2 min-[400px]:grid-cols-4 sm:flex sm:flex-wrap gap-2" role="radiogroup" aria-label="Couleur de l’application">
              @for (opt of themeOptions; track opt.id) {
                <button
                  type="button"
                  role="radio"
                  class="h-11 sm:h-10 px-3 rounded-[10px] border-2 font-display font-bold text-[13px] inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                  [class.bg-[var(--primary)]]="store.theme() === opt.id"
                  [class.border-[var(--primary-dark)]]="store.theme() === opt.id"
                  [class.text-white]="store.theme() === opt.id"
                  [class.bg-[var(--bg)]]="store.theme() !== opt.id"
                  [class.border-[var(--border)]]="store.theme() !== opt.id"
                  [class.text-[var(--ink)]]="store.theme() !== opt.id"
                  [attr.aria-checked]="store.theme() === opt.id"
                  (click)="store.setTheme(opt.id)"
                >
                  <span
                    class="w-3.5 h-3.5 rounded-full inline-block border-2 border-white/60 shrink-0"
                    [style.backgroundColor]="opt.dotColor"
                    aria-hidden="true"
                  ></span>
                  <span>{{ opt.label }}</span>
                </button>
              }
            </div>
          </div>

          <div class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px] lg:rounded-xl px-3.5 py-3 lg:p-4 flex items-center gap-3">
            <span class="w-[38px] h-[38px] lg:w-[42px] lg:h-[42px] rounded-lg lg:rounded-[10px] bg-[var(--secondary-soft)] text-[var(--secondary-dark)] flex items-center justify-center shrink-0">
              <mat-icon class="mat-icon-md" aria-hidden="true">language</mat-icon>
            </span>
            <div class="flex-1 min-w-0">
              <div class="font-display font-bold text-[15px] text-[var(--ink)]">Langue</div>
              <div class="text-xs text-[var(--ink-muted)] mt-0.5">Français (Wolof bientôt)</div>
            </div>
          </div>

          <div class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px] lg:rounded-xl px-3.5 py-3 lg:p-4 flex items-center gap-3">
            <span class="w-[38px] h-[38px] lg:w-[42px] lg:h-[42px] rounded-lg lg:rounded-[10px] bg-[var(--secondary-soft)] text-[var(--secondary-dark)] flex items-center justify-center shrink-0">
              <mat-icon class="mat-icon-md" aria-hidden="true">cloud_done</mat-icon>
            </span>
            <div class="flex-1 min-w-0">
              <div class="font-display font-bold text-[15px] text-[var(--ink)]">Sauvegarde</div>
              <div class="text-xs text-[var(--ink-muted)] mt-0.5">Vos données sont enregistrées sur le serveur SamaBoutik</div>
            </div>
            <span class="px-2.5 py-1 rounded-md text-xs font-extrabold bg-[var(--green-bg)] text-[var(--green)] whitespace-nowrap">
              À jour
            </span>
          </div>
        </div>


        <div class="text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)] mt-1">
          Sécurité
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5 lg:gap-3 pb-2">
          <form
            [formGroup]="pinForm"
            (ngSubmit)="savePin()"
            class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px] lg:rounded-xl px-3.5 py-3 lg:p-4 flex flex-col gap-3"
          >
            <div>
              <div class="font-display font-bold text-[15px] text-[var(--ink)]">Code secret</div>
              <div class="text-xs text-[var(--ink-muted)] mt-0.5">4 à 6 chiffres, demandé à chaque connexion.</div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input aria-label="Code actuel" type="password" inputmode="numeric" autocomplete="current-password" formControlName="current" placeholder="Code actuel" class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-sm font-semibold focus:border-[var(--secondary)] focus:outline-none" />
              <input aria-label="Nouveau code" type="password" inputmode="numeric" autocomplete="new-password" formControlName="next" placeholder="Nouveau code" class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-sm font-semibold focus:border-[var(--secondary)] focus:outline-none" />
              <input aria-label="Confirmer le nouveau code" type="password" inputmode="numeric" autocomplete="new-password" formControlName="confirm" placeholder="Confirmer" class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-sm font-semibold focus:border-[var(--secondary)] focus:outline-none" />
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                class="h-10 px-4 rounded-[10px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] font-display font-bold text-[13px] inline-flex items-center gap-1.5 hover:border-[var(--secondary)] transition-colors disabled:opacity-50"
                [disabled]="pinForm.invalid"
              >
                <mat-icon class="mat-icon-sm" aria-hidden="true">lock</mat-icon>
                <span>Changer le code</span>
              </button>
              @if (pinMessage(); as msg) {
                <span class="text-[13px] font-bold" [class]="msg.ok ? 'text-[var(--green)]' : 'text-[var(--red)]'" role="status">{{ msg.text }}</span>
              }
            </div>
          </form>

          <div class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px] lg:rounded-xl px-3.5 py-3 lg:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div class="font-display font-bold text-[15px] text-[var(--ink)]">Se déconnecter</div>
              <div class="text-xs text-[var(--ink-muted)] mt-0.5">Vos données restent enregistrées sur le serveur.</div>
              @if (logoutMessage()) {
                <div class="text-xs font-semibold text-[var(--red)] mt-1" role="alert">{{ logoutMessage() }}</div>
              }
            </div>
            <button
              type="button"
              class="h-11 sm:h-10 px-4 rounded-[10px] border-2 border-[var(--red)] bg-[var(--red-bg)] text-[var(--red)] font-display font-bold text-[13px] inline-flex items-center justify-center gap-1.5 hover:brightness-95 transition-all whitespace-nowrap"
              (click)="logout()"
            >
              <mat-icon class="mat-icon-sm" aria-hidden="true">logout</mat-icon>
              <span>Se déconnecter</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class MenuView {
  readonly store = inject(BoutikStore);
  private readonly auth = inject(AuthService);
  readonly estGerant = this.auth.estGerant;
  readonly assistant = inject(AssistantService);
  private readonly router = inject(Router);
  readonly themeOptions = THEME_OPTIONS;

  readonly logoError = signal<string | null>(null);
  readonly shopSaved = signal(false);
  readonly pinMessage = signal<{ ok: boolean; text: string } | null>(null);
  readonly logoutMessage = signal<string | null>(null);

  readonly shopForm = new FormGroup({
    name: new FormControl(this.store.shop().name, { nonNullable: true, validators: [Validators.required] }),
    owner: new FormControl(this.store.shop().owner, { nonNullable: true, validators: [Validators.required] }),
    city: new FormControl(this.store.shop().city, { nonNullable: true, validators: [Validators.required] }),
    phone: new FormControl(this.store.shop().phone, {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PHONE_PATTERN)],
    }),
  });

  readonly pinForm = new FormGroup({
    current: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    next: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PIN_PATTERN)] }),
    confirm: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  constructor() {
    this.shopForm.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.shopSaved.set(false));

    // Le formulaire reprend les informations reçues du serveur tant qu'il n'est pas en cours de modification.
    effect(() => {
      const { name, owner, city, phone } = this.store.shop();
      if (untracked(() => this.shopForm.pristine)) {
        this.shopForm.reset({ name, owner, city, phone }, { emitEvent: false });
      }
    });
  }

  async saveShop(): Promise<void> {
    if (this.shopForm.invalid) return;
    const { name, owner, city, phone } = this.shopForm.getRawValue();
    const ok = await this.store.updateShop({ name: name.trim(), owner: owner.trim(), city: city.trim(), phone: phone.trim() });
    if (ok) {
      this.shopForm.markAsPristine();
      this.shopSaved.set(true);
    }
  }

  async onLogoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.logoError.set('Choisissez une image (photo, PNG ou JPG).');
      return;
    }
    try {
      const logo = await resizeLogo(file);
      this.logoError.set(null);
      await this.store.changerLogo(logo);
    } catch {
      this.logoError.set('Cette image n’a pas pu être lue. Essayez-en une autre.');
    }
  }

  removeLogo(): void {
    void this.store.retirerLogo();
  }

  async savePin(): Promise<void> {
    const { current, next, confirm } = this.pinForm.getRawValue();
    if (next !== confirm) {
      this.pinMessage.set({ ok: false, text: 'Les deux nouveaux codes ne sont pas identiques.' });
      return;
    }
    const erreur = await this.auth.changerCode(current, next);
    this.pinMessage.set(erreur === null ? { ok: true, text: 'Code secret changé' } : { ok: false, text: erreur });
    if (erreur === null) this.pinForm.reset();
  }

  async logout(): Promise<void> {
    const attente = this.store.enAttente();
    if (attente > 0) {
      this.logoutMessage.set(`${attente} opération(s) faite(s) sans réseau ne sont pas encore envoyées. Reconnectez-vous à internet avant de vous déconnecter.`);
      return;
    }
    this.logoutMessage.set(null);
    await this.auth.deconnecter();
    this.store.oublierCopieLocale();
    this.store.reinitialiser();
    void this.router.navigateByUrl('/connexion');
  }
}

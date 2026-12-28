import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { BoutikStore } from '../store';

const TELEPHONE = /^[\d\s+]*$/;

/** Modifier le nom, le téléphone et la note d'un client. La dette et l'avoir ne changent que par la caisse. */
@Component({
  selector: 'app-edit-client-modal',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (client(); as c) {
      <div
        class="fixed inset-0 bg-[#1C1917]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-5 z-50"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modalModifClientTitre"
        tabindex="-1"
        (click)="surLeFond($event)"
        (keydown.escape)="fermer()"
      >
        <div class="sb-sheet-enter w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-[var(--surface)] border-t-2 border-x-2 sm:border-2 border-[var(--border)] rounded-t-3xl sm:rounded-2xl px-5 pt-3 sm:pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5 flex flex-col gap-3.5 shadow-xl">
          <div class="w-10 h-1.5 rounded-full bg-[var(--border)] mx-auto sm:hidden shrink-0" aria-hidden="true"></div>
          <div class="flex items-center justify-between gap-2">
            <h3 id="modalModifClientTitre" class="font-display font-extrabold text-lg text-[var(--ink)] m-0">Modifier le client</h3>
            <button
              type="button"
              class="w-10 h-10 sm:w-[34px] sm:h-[34px] rounded-lg border-[1.5px] border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] flex items-center justify-center hover:border-[var(--secondary)]"
              aria-label="Fermer"
              (click)="fermer()"
            >
              <mat-icon class="mat-icon-sm" aria-hidden="true">close</mat-icon>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="enregistrer(c.id)" class="flex flex-col gap-3.5">
            <div class="flex flex-col gap-1">
              <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="modifClientNom">Nom complet</label>
              <input
                id="modifClientNom"
                type="text"
                formControlName="nom"
                maxlength="120"
                class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold focus:border-[var(--secondary)] focus:outline-none"
              />
            </div>
            <div class="flex flex-col gap-1">
              <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="modifClientTel">Numéro de téléphone</label>
              <input
                id="modifClientTel"
                type="tel"
                inputmode="tel"
                formControlName="telephone"
                maxlength="20"
                class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold tabular focus:border-[var(--secondary)] focus:outline-none"
                placeholder="Ex. 77 412 30 10"
              />
            </div>
            <div class="flex flex-col gap-1">
              <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="modifClientNote">Note (optionnel)</label>
              <input
                id="modifClientNote"
                type="text"
                formControlName="note"
                maxlength="255"
                class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold focus:border-[var(--secondary)] focus:outline-none"
              />
            </div>

            <p class="m-0 text-[12px] text-[var(--ink-muted)]">La dette et l’avoir ne se changent pas ici : ils suivent les ventes et les paiements de la caisse.</p>
            @if (erreur()) {
              <p class="m-0 text-[13px] font-semibold text-[var(--red)]" role="alert">{{ erreur() }}</p>
            } @else if (form.invalid && form.dirty) {
              <p class="m-0 text-[13px] font-semibold text-[var(--red)]">Écrivez le nom, et un numéro fait seulement de chiffres.</p>
            }

            <button
              type="submit"
              class="h-[46px] rounded-[10px] border-2 border-[var(--secondary-dark)] bg-[var(--secondary)] text-white font-display font-extrabold text-sm hover:brightness-110 transition-all disabled:opacity-50"
              [disabled]="form.invalid || enCours()"
            >
              {{ enCours() ? 'Enregistrement…' : 'Enregistrer' }}
            </button>
          </form>
        </div>
      </div>
    }
  `,
})
export class EditClientModal {
  readonly store = inject(BoutikStore);

  readonly client = computed(() => {
    const id = this.store.clientEnModification();
    return id === null ? null : (this.store.clients().find((c) => c.id === id) ?? null);
  });
  readonly enCours = signal(false);
  readonly erreur = signal<string | null>(null);

  readonly form = new FormGroup({
    nom: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120)] }),
    telephone: new FormControl('', { nonNullable: true, validators: [Validators.pattern(TELEPHONE), Validators.maxLength(20)] }),
    note: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
  });

  constructor() {
    // Le formulaire reprend les informations du client ouvert
    effect(() => {
      const c = this.client();
      untracked(() => {
        this.erreur.set(null);
        if (c) this.form.reset({ nom: c.name, telephone: c.phone, note: c.note });
      });
    });
  }

  surLeFond(evenement: MouseEvent): void {
    if (evenement.target === evenement.currentTarget) this.fermer();
  }

  fermer(): void {
    this.store.fermerModifClient();
  }

  async enregistrer(id: string): Promise<void> {
    if (this.form.invalid) return;
    this.enCours.set(true);
    const v = this.form.getRawValue();
    const erreur = await this.store.modifierClient(id, { name: v.nom, phone: v.telephone, note: v.note });
    this.enCours.set(false);
    this.erreur.set(erreur);
  }
}

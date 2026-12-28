import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { formatFcfa } from '../models';
import { BoutikStore } from '../store';
import { DebtCard } from './debt-card';

/** Minuscules, sans accents : « Aminata » se trouve en tapant « amin », « Fatou Sarr » en tapant « sarr ». */
function simplifier(texte: string): string {
  return texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

@Component({
  selector: 'app-dettes-view',
  imports: [MatIconModule, DebtCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sb-enter">
      <!-- Mobile Hero Header -->
      <header class="lg:hidden bg-[var(--primary)] text-white px-4 py-3.5 border-b-[3px] border-[var(--primary-dark)] flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="font-display font-extrabold text-[17px] leading-tight">Qui me doit ?</div>
          <div class="text-xs text-white/80 truncate tabular">{{ mobileSub() }}</div>
        </div>
        <div class="inline-flex items-center bg-white/15 border border-white/30 rounded-lg px-2.5 py-1.5 text-[11px] font-bold tabular shrink-0 whitespace-nowrap">
          {{ debtTotalFormatted() }}
        </div>
      </header>

      <div class="px-4 pt-3.5 lg:p-0">
        <!-- Mobile full-width add button -->
        <button
          type="button"
          class="lg:hidden mb-3 h-11 w-full rounded-[10px] border-2 border-[var(--secondary-dark)] bg-[var(--secondary)] text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-1.5 active:scale-[0.99] transition-transform"
          (click)="store.openAddClientModal()"
        >
          <mat-icon class="mat-icon-sm" aria-hidden="true">person_add</mat-icon>
          <span>Nouveau client</span>
        </button>

        <!-- Desktop toolbar -->
        <div class="hidden lg:flex items-center justify-between gap-3 mb-4">
          <div class="text-[13px] text-[var(--ink-muted)] font-medium tabular">
            {{ toolbarSummary() }}
          </div>
          <button
            type="button"
            class="h-10 px-4 rounded-[10px] border-2 border-[var(--secondary-dark)] bg-[var(--secondary)] text-white font-display font-extrabold text-[13px] inline-flex items-center gap-1.5 whitespace-nowrap hover:brightness-110 transition-all"
            (click)="store.openAddClientModal()"
          >
            <mat-icon class="mat-icon-sm" aria-hidden="true">person_add</mat-icon>
            <span>Nouveau client</span>
          </button>
        </div>

        @if (store.clients().length) {
          <div class="relative mb-3">
            <mat-icon class="mat-icon-sm absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none" aria-hidden="true">search</mat-icon>
            <label for="rechercheClient" class="sr-only">Rechercher un client par nom ou numéro</label>
            <input
              id="rechercheClient"
              type="search"
              autocomplete="off"
              placeholder="Rechercher par nom ou numéro…"
              class="w-full h-11 pl-10 pr-3 rounded-[10px] border-2 border-[var(--border)] bg-[var(--surface)] text-[15px] text-[var(--ink)] focus:border-[var(--secondary)] focus:outline-none"
              [value]="recherche()"
              (input)="recherche.set($any($event.target).value)"
            />
          </div>
        }

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5 lg:gap-3">
          @for (client of clientsAffiches(); track client.id) {
            <app-debt-card
              [client]="client"
              (action)="store.prepareClientAction($event.clientId, $event.mode)"
              (modifier)="store.ouvrirModifClient($event)"
              [relance]="!store.relanceIncluse() ? 'verrou' : store.lienRelance(client)"
            />
          } @empty {
            <div class="lg:col-span-2 bg-[var(--surface)] border-2 border-[var(--border)] rounded-xl py-10 text-center text-sm text-[var(--ink-muted)]">
              @if (recherche().trim()) {
                Aucun client ne correspond à « {{ recherche().trim() }} ».
              } @else {
                Aucun client enregistré. Ajoutez votre premier client pour suivre ses dettes ou avoirs.
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class DettesView {
  readonly store = inject(BoutikStore);
  readonly recherche = signal('');

  /** Recherche par nom, ou par numéro tapé avec ou sans espaces (« 77412 » trouve « 77 412 30 10 »). */
  readonly clientsAffiches = computed(() => {
    const texte = simplifier(this.recherche());
    if (!texte) return this.store.clients();
    const chiffres = texte.replace(/\D/g, '');
    return this.store.clients().filter(
      (c) => simplifier(c.name).includes(texte) || (chiffres.length >= 2 && c.phone.replace(/\D/g, '').includes(chiffres)),
    );
  });

  readonly debtTotalFormatted = computed(() => formatFcfa(this.store.totalDebt()));
  readonly mobileSub = computed(
    () => `${this.store.owedClientsCount()} doivent • Avoir : ${formatFcfa(this.store.totalAvoir())}`,
  );
  readonly toolbarSummary = computed(
    () => `${this.store.clients().length} clients • Avoir total : ${formatFcfa(this.store.totalAvoir())}`,
  );
}

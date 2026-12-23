import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { formatFcfa } from '../models';
import { BoutikStore } from '../store';
import { DebtCard } from './debt-card';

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

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5 lg:gap-3">
          @for (client of store.clients(); track client.id) {
            <app-debt-card
              [client]="client"
              (action)="store.prepareClientAction($event.clientName, $event.mode)"
            />
          } @empty {
            <div class="lg:col-span-2 bg-[var(--surface)] border-2 border-[var(--border)] rounded-xl py-10 text-center text-sm text-[var(--ink-muted)]">
              Aucun client enregistré. Ajoutez votre premier client pour suivre ses dettes ou avoirs.
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class DettesView {
  readonly store = inject(BoutikStore);

  readonly debtTotalFormatted = computed(() => formatFcfa(this.store.totalDebt()));
  readonly mobileSub = computed(
    () => `${this.store.owedClientsCount()} doivent • Avoir : ${formatFcfa(this.store.totalAvoir())}`,
  );
  readonly toolbarSummary = computed(
    () => `${this.store.clients().length} clients • Avoir total : ${formatFcfa(this.store.totalAvoir())}`,
  );
}

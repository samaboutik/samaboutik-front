import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FilFilter, formatFcfa } from '../models';
import { BoutikStore } from '../store';
import { OpRow } from './op-row';

const FIL_TABS: readonly { id: FilFilter; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'sale', label: 'Ventes' },
  { id: 'credit', label: 'Crédits' },
  { id: 'pay', label: 'Paiements' },
];

@Component({
  selector: 'app-fil-view',
  imports: [OpRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sb-enter">
      <!-- Mobile Hero Header -->
      <header class="lg:hidden bg-[var(--primary)] text-white px-4 py-3.5 border-b-[3px] border-[var(--primary-dark)] flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="font-display font-extrabold text-[17px] leading-tight">Fil du jour</div>
          <div class="text-xs text-white/80 truncate">Toutes les opérations en direct</div>
        </div>
        <div class="inline-flex items-center bg-white/15 border border-white/30 rounded-lg px-2.5 py-1.5 text-[11px] font-bold tabular shrink-0 whitespace-nowrap">
          {{ cashFormatted() }}
        </div>
      </header>

      <!-- Filter bar -->
      <div
        class="flex flex-nowrap overflow-x-auto no-scrollbar gap-2 px-4 py-2.5 lg:p-0 bg-[var(--surface)] lg:bg-transparent border-b-2 lg:border-b-0 border-[var(--border)] lg:mb-4"
        role="tablist"
        aria-label="Filtrer les opérations"
      >
        @for (tab of tabs; track tab.id) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="store.filFilter() === tab.id"
            class="h-9 lg:h-[38px] px-3.5 rounded-lg border-2 font-bold text-[13px] transition-colors whitespace-nowrap shrink-0"
            [class.bg-[var(--secondary)]]="store.filFilter() === tab.id"
            [class.border-[var(--secondary-dark)]]="store.filFilter() === tab.id"
            [class.text-white]="store.filFilter() === tab.id"
            [class.bg-[var(--surface)]]="store.filFilter() !== tab.id"
            [class.border-[var(--border)]]="store.filFilter() !== tab.id"
            [class.text-[var(--ink-muted)]]="store.filFilter() !== tab.id"
            (click)="store.setFilFilter(tab.id)"
          >
            {{ tab.label }}
          </button>
        }
      </div>

      <!-- Operations list -->
      <div class="px-4 pt-3.5 lg:p-[18px] lg:bg-[var(--surface)] lg:border-2 lg:border-[var(--border)] lg:rounded-[14px]">
        <div class="flex flex-col gap-2.5">
          @for (op of store.filteredOperations(); track op.id) {
            <app-op-row [op]="op" (selected)="store.openReceipt($event)" />
          } @empty {
            <div class="text-center py-8 text-sm text-[var(--ink-muted)] bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px] lg:border-0">
              Aucune opération ne correspond à ce filtre.
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class FilView {
  readonly store = inject(BoutikStore);
  readonly tabs = FIL_TABS;
  readonly cashFormatted = computed(() => formatFcfa(this.store.cashTotal()));
}

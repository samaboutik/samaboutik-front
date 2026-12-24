import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Operation, formatFcfa } from '../models';

@Component({
  selector: 'app-op-row',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="w-full text-left flex items-center gap-2.5 sm:gap-3 px-3 sm:px-3.5 py-2.5 rounded-[10px] border-2 lg:border-[1.5px] border-[var(--border)] bg-[var(--surface)] lg:bg-[var(--bg)] hover:border-[var(--secondary)] active:scale-[0.99] transition-all duration-150 cursor-pointer"
      (click)="selected.emit(op())"
    >
      <span class="tabular text-[11px] sm:text-xs font-bold text-[var(--ink-muted)] w-10 sm:w-11 shrink-0">
        {{ op().time }}
      </span>
      <span
        class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
        [class.bg-[var(--green-bg)]]="op().type === 'sale'"
        [class.text-[var(--green)]]="op().type === 'sale'"
        [class.bg-[var(--red-bg)]]="op().type === 'credit'"
        [class.text-[var(--red)]]="op().type === 'credit'"
        [class.bg-[var(--secondary-soft)]]="op().type === 'pay'"
        [class.text-[var(--secondary-dark)]]="op().type === 'pay'"
        [class.bg-[var(--bg)]]="op().type === 'cancel'"
        [class.text-[var(--ink-muted)]]="op().type === 'cancel'"
        aria-hidden="true"
      >
        @switch (op().type) {
          @case ('sale') {
            <mat-icon class="mat-icon-sm">arrow_upward</mat-icon>
          }
          @case ('credit') {
            <mat-icon class="mat-icon-sm">add</mat-icon>
          }
          @default {
            <mat-icon class="mat-icon-sm">check</mat-icon>
          }
        }
      </span>
      <span class="flex-1 min-w-0">
        <span class="block font-display font-bold text-sm text-[var(--ink)] truncate">
          {{ op().title }}
        </span>
        <span class="block text-xs text-[var(--ink-muted)] mt-0.5 truncate">
          {{ op().sub }}
        </span>
      </span>
      <span class="hidden sm:inline-block text-[11px] font-extrabold text-[var(--secondary-dark)] bg-[var(--secondary-soft)] px-2 py-1 rounded-md shrink-0 whitespace-nowrap">
        {{ op().enAttente ? 'En attente' : 'Reçu' }}
      </span>
      <span
        class="font-display font-extrabold text-[15px] shrink-0 whitespace-nowrap tabular"
        [class.text-[var(--green)]]="op().type === 'sale'"
        [class.text-[var(--red)]]="op().type === 'credit'"
        [class.text-[var(--secondary-dark)]]="op().type === 'pay'"
      >
        {{ formattedAmount() }}
      </span>
    </button>
  `,
})
export class OpRow {
  readonly op = input.required<Operation>();
  readonly selected = output<Operation>();

  readonly formattedAmount = computed(() => {
    const o = this.op();
    const sign = o.type === 'credit' ? '− ' : o.type === 'cancel' ? '↺ ' : '+ ';
    return `${sign}${formatFcfa(o.amount)}`;
  });
}

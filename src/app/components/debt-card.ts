import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Client, formatFcfa } from '../models';

@Component({
  selector: 'app-debt-card',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-[var(--surface)] border-2 border-[var(--border)]">
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="font-display font-bold text-[15px] text-[var(--ink)] truncate">{{ client().name }}</span>
          <button
            type="button"
            class="w-8 h-8 -my-1 shrink-0 rounded-lg grid place-items-center text-[var(--ink-muted)] hover:bg-[var(--secondary-soft)] hover:text-[var(--secondary-dark)]"
            [attr.aria-label]="'Modifier ' + client().name"
            (click)="modifier.emit(client().id)"
          >
            <mat-icon class="mat-icon-xs" aria-hidden="true">edit</mat-icon>
          </button>
        </div>
        <div class="flex items-center gap-1 text-xs font-semibold text-[var(--secondary-dark)] mt-0.5 tabular">
          <mat-icon class="mat-icon-xs shrink-0" aria-hidden="true">call</mat-icon>
          <span>{{ client().phone || 'Non renseigné' }}</span>
        </div>
        <div class="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
          {{ client().note }}
        </div>
        @if (client().debt > 0 && relance() !== null) {
          @if (relance() === 'verrou') {
            <span class="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-[var(--ink-muted)]" title="La relance sur WhatsApp est incluse dans l’offre Boutique">
              <mat-icon class="mat-icon-xs" aria-hidden="true">lock</mat-icon>
              Relancer (offre Boutique)
            </span>
          } @else {
            <a
              class="mt-1.5 inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#1F7A45] text-white text-xs font-bold hover:brightness-110 transition-all"
              [href]="relance()"
              target="_blank"
              rel="noopener"
              [attr.aria-label]="'Relancer ' + client().name + ' sur WhatsApp'"
            >
              <mat-icon class="mat-icon-xs" aria-hidden="true">send</mat-icon>
              Relancer sur WhatsApp
            </a>
          }
        }
      </div>

      <div class="flex items-center gap-3 shrink-0 ml-auto">
        @if (client().debt > 0) {
          <span class="font-display font-extrabold text-[16px] sm:text-[17px] text-[var(--red)] tabular whitespace-nowrap">
            {{ debtText() }}
          </span>
          <button
            type="button"
            class="h-11 sm:h-[38px] px-4 sm:px-3.5 rounded-lg border-2 border-[var(--secondary)] bg-[var(--secondary-soft)] text-[var(--secondary-dark)] font-bold text-[13px] whitespace-nowrap hover:brightness-95 active:scale-[0.98] transition-all"
            (click)="action.emit({ clientId: client().id, mode: 'pay' })"
          >
            Encaisser
          </button>
        } @else if (client().avoir > 0) {
          <span class="font-display font-extrabold text-[13px] sm:text-[14px] text-[var(--green)] bg-[var(--green-bg)] px-2 sm:px-2.5 py-1 rounded-[7px] tabular whitespace-nowrap">
            <span class="hidden lg:inline">Avoir : </span>+{{ avoirText() }}
          </span>
          <button
            type="button"
            class="h-11 sm:h-[38px] px-3.5 sm:px-3 rounded-lg border-2 border-[var(--green)] bg-[var(--green-bg)] text-[var(--green)] font-bold text-[13px] whitespace-nowrap hover:brightness-95 active:scale-[0.98] transition-all"
            (click)="action.emit({ clientId: client().id, mode: 'credit' })"
          >
            Utiliser
          </button>
        } @else {
          <span class="text-xs font-bold text-[var(--ink-muted)] whitespace-nowrap">
            Soldé
          </span>
          <button
            type="button"
            class="h-11 sm:h-[38px] px-4 sm:px-3.5 rounded-lg border-2 border-[var(--secondary)] bg-[var(--secondary-soft)] text-[var(--secondary-dark)] font-bold text-[13px] whitespace-nowrap hover:brightness-95 active:scale-[0.98] transition-all"
            (click)="action.emit({ clientId: client().id, mode: 'avoir' })"
          >
            + Avoir
          </button>
        }
      </div>
    </div>
  `,
})
export class DebtCard {
  readonly client = input.required<Client>();
  readonly action = output<{ clientId: string; mode: 'pay' | 'credit' | 'avoir' }>();
  readonly modifier = output<string>();
  /** Lien de relance WhatsApp, « verrou » si l'offre ne l'inclut pas, null s'il n'y a pas de numéro. */
  readonly relance = input<string | 'verrou' | null>(null);

  readonly debtText = computed(() => formatFcfa(this.client().debt));
  readonly avoirText = computed(() => formatFcfa(this.client().avoir));
}

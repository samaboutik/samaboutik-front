import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { BoutikStore } from '../store';
import { CaissePanel } from './caisse-panel';

@Component({
  selector: 'app-caisse-view',
  imports: [MatIconModule, CaissePanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sb-enter flex flex-col min-h-screen bg-[var(--bg)]">
      <!-- Dedicated Mobile Caisse Header matching mobile Stitch design -->
      <header class="sticky top-0 z-20 bg-[var(--surface)] border-b-2 border-[var(--border)] px-3.5 py-2.5 flex items-center gap-2.5">
        <button
          type="button"
          class="w-[42px] h-[42px] rounded-[10px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] flex items-center justify-center shrink-0 active:scale-95 transition-transform"
          aria-label="Retour"
          (click)="store.switchView('accueil')"
        >
          <mat-icon class="mat-icon-md" aria-hidden="true">arrow_back</mat-icon>
        </button>
        <h1 class="font-display font-extrabold text-lg text-[var(--ink)] m-0">
          Caisse rapide
        </h1>
      </header>

      <div class="flex-1 flex flex-col px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
        <app-caisse-panel [embedded]="true" />
      </div>
    </div>
  `,
})
export class CaisseView {
  readonly store = inject(BoutikStore);
}

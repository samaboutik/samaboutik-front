import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { formatFcfa } from '../models';
import { BoutikStore } from '../store';

@Component({
  selector: 'app-stock-view',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sb-enter">
      <!-- Mobile Hero Header -->
      <header class="lg:hidden bg-[var(--primary)] text-white px-4 py-3.5 border-b-[3px] border-[var(--primary-dark)] flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="font-display font-extrabold text-[17px] leading-tight">Mon Stock</div>
          <div class="text-xs text-white/80 truncate">Ajuster les quantités</div>
        </div>
        <div class="inline-flex items-center bg-white/15 border border-white/30 rounded-lg px-2.5 py-1.5 text-[11px] font-bold tabular shrink-0 whitespace-nowrap">
          {{ store.lowStockCount() }} {{ store.lowStockCount() > 1 ? 'presque finis' : 'presque fini' }}
        </div>
      </header>

      <div class="px-4 pt-3.5 lg:p-0">
        <!-- Mobile full-width add button -->
        <button
          type="button"
          class="lg:hidden mb-3 h-11 w-full rounded-[10px] border-2 border-[var(--secondary-dark)] bg-[var(--secondary)] text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-1.5 active:scale-[0.99] transition-transform"
          (click)="store.openAddProductModal()"
        >
          <mat-icon class="mat-icon-sm" aria-hidden="true">add</mat-icon>
          <span>Nouveau produit</span>
        </button>

        <!-- Desktop toolbar -->
        <div class="hidden lg:flex items-center justify-between gap-3 mb-4">
          <div class="text-[13px] text-[var(--ink-muted)] font-medium">
            Cliquez sur un produit pour ouvrir sa fiche détaillée
          </div>
          <button
            type="button"
            class="h-10 px-4 rounded-[10px] border-2 border-[var(--secondary-dark)] bg-[var(--secondary)] text-white font-display font-extrabold text-[13px] inline-flex items-center gap-1.5 whitespace-nowrap hover:brightness-110 transition-all"
            (click)="store.openAddProductModal()"
          >
            <mat-icon class="mat-icon-sm" aria-hidden="true">add</mat-icon>
            <span>Nouveau produit</span>
          </button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5 lg:gap-3">
          @for (p of store.products(); track p.id) {
            <div
              class="rounded-xl border-2 px-3.5 py-3 lg:px-4 lg:py-3.5 flex items-center justify-between gap-2.5 lg:gap-3"
              [class.bg-[var(--stock-low-bg)]]="p.qty <= 3"
              [class.border-[var(--amber-border)]]="p.qty <= 3"
              [class.bg-[var(--surface)]]="p.qty > 3"
              [class.border-[var(--border)]]="p.qty > 3"
            >
              <button
                type="button"
                class="flex-1 min-w-0 text-left bg-transparent border-0 p-0 flex items-center gap-2.5 lg:gap-3 group"
                (click)="store.openProductDetail(p.id)"
              >
                @if (store.afficherPhoto(p.id)) {
                  <img
                    class="w-11 h-11 lg:w-12 lg:h-12 rounded-[9px] lg:rounded-[10px] object-cover border-[1.5px] border-[var(--border)] shrink-0 bg-[var(--bg)]"
                    [src]="p.img"
                    [alt]="p.name"
                    referrerpolicy="no-referrer"
                    (error)="store.markImageFailed(p.id)"
                  />
                } @else {
                  <div class="w-11 h-11 lg:w-12 lg:h-12 rounded-[9px] lg:rounded-[10px] border-[1.5px] border-[var(--border)] bg-[var(--secondary-soft)] text-[var(--secondary-dark)] flex items-center justify-center shrink-0">
                    <mat-icon class="mat-icon-md" aria-hidden="true">inventory_2</mat-icon>
                  </div>
                }
                <span class="min-w-0">
                  <span class="block font-display font-bold text-[15px] text-[var(--ink)] group-hover:text-[var(--secondary)] group-hover:underline truncate">
                    {{ p.name }}
                  </span>
                  <span class="block text-xs text-[var(--ink-muted)] mt-0.5 tabular truncate">
                    {{ formatPrice(p.price) }} • {{ p.qty <= 3 ? 'Presque fini' : 'En rayon' }}
                  </span>
                </span>
              </button>

              <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  class="w-[38px] h-[38px] lg:w-9 lg:h-9 rounded-lg border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] font-extrabold text-lg flex items-center justify-center hover:border-[var(--secondary)] active:scale-95 transition-transform"
                  [attr.aria-label]="'Retirer 1 ' + p.name"
                  (click)="store.adjustProductQty(p.id, -1)"
                >
                  −
                </button>
                <span
                  class="min-w-7 text-center font-display font-extrabold text-base tabular"
                  [class.text-[var(--amber)]]="p.qty <= 3"
                  [class.text-[var(--ink)]]="p.qty > 3"
                >
                  {{ p.qty }}
                </span>
                <button
                  type="button"
                  class="w-[38px] h-[38px] lg:w-9 lg:h-9 rounded-lg border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] font-extrabold text-lg flex items-center justify-center hover:border-[var(--secondary)] active:scale-95 transition-transform"
                  [attr.aria-label]="'Ajouter 1 ' + p.name"
                  (click)="store.adjustProductQty(p.id, 1)"
                >
                  +
                </button>
              </div>
            </div>
          } @empty {
            <div class="lg:col-span-2 bg-[var(--surface)] border-2 border-[var(--border)] rounded-xl py-10 text-center text-sm text-[var(--ink-muted)]">
              Aucun produit en stock.
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class StockView {
  readonly store = inject(BoutikStore);

  formatPrice(price: number): string {
    return formatFcfa(price);
  }
}

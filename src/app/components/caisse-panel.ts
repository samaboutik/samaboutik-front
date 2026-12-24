import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { CaisseMode, formatFcfa } from '../models';
import { BoutikStore } from '../store';

const MODES: readonly { id: CaisseMode; label: string }[] = [
  { id: 'sale', label: 'Comptant' },
  { id: 'credit', label: 'Crédit' },
  { id: 'pay', label: 'Paiement' },
  { id: 'avoir', label: 'Avoir' },
];

const KEYPAD_KEYS: readonly string[] = [
  '1', '2', '3',
  '4', '5', '6',
  '7', '8', '9',
  '00', '0', 'del',
];

@Component({
  selector: 'app-caisse-panel',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside
      [class]="embedded() ? 'flex flex-col gap-2.5 flex-1' : 'bg-[var(--surface)] border-[2.5px] border-[var(--secondary)] rounded-[14px] p-3.5 sm:p-[18px] flex flex-col gap-2.5 sm:gap-3'"
      aria-label="Caisse rapide"
    >
      @if (!embedded()) {
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-display font-extrabold text-base text-[var(--ink)] m-0">
            Caisse rapide
          </h2>
          <span class="text-[11px] font-extrabold text-[var(--secondary-dark)] bg-[var(--secondary-soft)] px-2.5 py-1 rounded-full whitespace-nowrap">
            Saisie directe
          </span>
        </div>
      }

      <!-- Modes -->
      <div class="grid grid-cols-4 gap-1.5" role="group" aria-label="Type d'opération">
        @for (mode of modes; track mode.id) {
          <button
            type="button"
            class="h-[44px] sm:h-[42px] rounded-[9px] border-2 font-display font-bold text-[12px] sm:text-[13px] transition-colors whitespace-nowrap px-1"
            [class.bg-[var(--primary)]]="store.caisseMode() === mode.id"
            [class.border-[var(--primary-dark)]]="store.caisseMode() === mode.id"
            [class.text-white]="store.caisseMode() === mode.id"
            [class.bg-[var(--bg)]]="store.caisseMode() !== mode.id"
            [class.border-[var(--border)]]="store.caisseMode() !== mode.id"
            [class.text-[var(--ink-muted)]]="store.caisseMode() !== mode.id"
            [attr.aria-pressed]="store.caisseMode() === mode.id"
            (click)="store.setCaisseMode(mode.id)"
          >
            {{ mode.label }}
          </button>
        }
      </div>

      <!-- LCD Screen -->
      <div
        class="border-[2.5px] lg:border-2 border-[var(--secondary)] rounded-xl lg:rounded-[10px] px-4 lg:px-3.5 py-3.5 lg:py-3 text-right"
        [class.bg-[var(--surface)]]="embedded()"
        [class.bg-[var(--bg)]]="!embedded()"
      >
        <div class="text-xs font-bold text-[var(--ink-muted)] text-left mb-0.5">
          {{ store.lcdLabel() }}
        </div>
        <div class="font-display font-extrabold text-[36px] lg:text-[32px] leading-[1.1] text-[var(--ink)] tabular">
          {{ lcdFormatted() }}
        </div>
      </div>

      <!-- Sub-choices (payment method or client) -->
      <div class="flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible no-scrollbar gap-2 lg:gap-1.5 -mx-1 px-1 pb-0.5 sm:pb-0">
        @for (ch of store.subChoices(); track ch.value) {
          <button
            type="button"
            class="h-10 sm:h-9 px-3 sm:px-2.5 rounded-lg border-2 lg:border-[1.5px] font-bold text-[13px] lg:text-xs transition-colors whitespace-nowrap shrink-0"
            [class.bg-[var(--secondary-soft)]]="store.selectedSub() === ch.value"
            [class.border-[var(--secondary)]]="store.selectedSub() === ch.value"
            [class.text-[var(--secondary-dark)]]="store.selectedSub() === ch.value"
            [class.bg-[var(--surface)]]="store.selectedSub() !== ch.value"
            [class.border-[var(--border)]]="store.selectedSub() !== ch.value"
            [class.text-[var(--ink)]]="store.selectedSub() !== ch.value"
            (click)="store.setSelectedSub(ch.value)"
          >
            {{ ch.label }}
          </button>
        }
      </div>

      <!-- Quick product picker + search + cart (for Comptant & Crédit) -->
      @if (showProductPicker()) {
        <div
          class="flex flex-col gap-1.5 px-2.5 py-2 border-[1.5px] border-[var(--border)] rounded-[10px]"
          [class.bg-[var(--surface)]]="embedded()"
          [class.bg-[var(--bg)]]="!embedded()"
        >
          <div class="flex items-center justify-between text-[11px] font-extrabold text-[var(--ink-muted)] uppercase">
            <span>{{ prodPickerLabel() }}</span>
            @if (store.cartDetailedItems().length > 0) {
              <button
                type="button"
                class="bg-transparent border-0 text-[var(--red)] text-[11px] font-extrabold p-0 hover:underline"
                (click)="store.clearCart()"
              >
                Vider panier
              </button>
            }
          </div>

          <div class="relative">
            <mat-icon
              class="mat-icon-xs text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              search
            </mat-icon>
            <input
              type="search"
              class="h-10 sm:h-[34px] w-full pl-8 pr-2.5 rounded-lg border-[1.5px] border-[var(--border)] text-[var(--ink)] text-sm sm:text-xs font-semibold focus:border-[var(--secondary)] focus:outline-none"
              [class.bg-[var(--bg)]]="embedded()"
              [class.bg-[var(--surface)]]="!embedded()"
              placeholder="Rechercher un produit (ex. Karité, Coco)..."
              [value]="store.prodSearchQuery()"
              (input)="onSearchInput($event)"
            />
          </div>

          <div class="flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible no-scrollbar gap-1.5 pb-0.5 sm:pb-0">
            @if (!hasSearchQuery()) {
              <button
                type="button"
                class="h-9 sm:h-[30px] px-3 sm:px-2.5 rounded-[7px] border-[1.5px] font-bold text-xs sm:text-[11px] transition-colors whitespace-nowrap shrink-0"
                [class.bg-[var(--primary)]]="store.cartDetailedItems().length === 0"
                [class.border-[var(--primary-dark)]]="store.cartDetailedItems().length === 0"
                [class.text-white]="store.cartDetailedItems().length === 0"
                [class.bg-[var(--surface)]]="store.cartDetailedItems().length > 0 && !embedded()"
                [class.bg-[var(--bg)]]="store.cartDetailedItems().length > 0 && embedded()"
                [class.border-[var(--border)]]="store.cartDetailedItems().length > 0"
                [class.text-[var(--ink)]]="store.cartDetailedItems().length > 0"
                (click)="store.clearCart()"
              >
                Montant libre
              </button>
            }

            @for (prod of store.displayedProductsForCaisse(); track prod.id) {
              <button
                type="button"
                class="h-9 sm:h-[30px] px-3 sm:px-2.5 rounded-[7px] border-[1.5px] font-bold text-xs sm:text-[11px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
                [class.bg-[var(--primary)]]="store.isProductInCart(prod.id)"
                [class.border-[var(--primary-dark)]]="store.isProductInCart(prod.id)"
                [class.text-white]="store.isProductInCart(prod.id)"
                [class.bg-[var(--surface)]]="!store.isProductInCart(prod.id) && !embedded()"
                [class.bg-[var(--bg)]]="!store.isProductInCart(prod.id) && embedded()"
                [class.border-[var(--border)]]="!store.isProductInCart(prod.id)"
                [class.text-[var(--ink)]]="!store.isProductInCart(prod.id)"
                [disabled]="prod.qty === 0"
                (click)="store.addToCart(prod.id)"
              >
                {{ store.isProductInCart(prod.id) ? '✓ ' : '+ ' }}{{ prod.name }} ({{ prod.qty }})
              </button>
            } @empty {
              <span class="text-[11px] text-[var(--ink-muted)] py-1.5 px-1">
                Aucun produit trouvé
              </span>
            }
          </div>

          @if (store.cartDetailedItems().length > 0) {
            <div class="flex flex-col gap-1.5 mt-0.5">
              @for (item of store.cartDetailedItems(); track item.productId) {
                <div
                  class="flex items-center justify-between gap-1.5 border-[1.5px] border-[var(--border)] rounded-lg px-2 py-1.5"
                  [class.bg-[var(--bg)]]="embedded()"
                  [class.bg-[var(--surface)]]="!embedded()"
                >
                  <span class="text-xs font-bold text-[var(--ink)] flex-1 min-w-0 truncate">
                    {{ item.product.name }}
                  </span>
                  <div class="inline-flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      class="w-6 h-6 rounded-md border-[1.5px] border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] font-extrabold text-sm inline-flex items-center justify-center hover:border-[var(--secondary)]"
                      [attr.aria-label]="'Diminuer quantité de ' + item.product.name"
                      (click)="store.decCartItem(item.productId)"
                    >
                      −
                    </button>
                    <span class="tabular min-w-4 text-center text-xs font-extrabold">
                      {{ item.qty }}
                    </span>
                    <button
                      type="button"
                      class="w-6 h-6 rounded-md border-[1.5px] border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] font-extrabold text-sm inline-flex items-center justify-center hover:border-[var(--secondary)]"
                      [attr.aria-label]="'Augmenter quantité de ' + item.product.name"
                      (click)="store.incCartItem(item.productId)"
                    >
                      +
                    </button>
                  </div>
                  <span class="text-[11px] font-extrabold text-[var(--secondary-dark)] whitespace-nowrap tabular shrink-0">
                    {{ formatPrice(item.lineTotal) }}
                  </span>
                  <button
                    type="button"
                    class="w-[22px] h-[22px] rounded-md border-0 bg-[var(--red-bg)] text-[var(--red)] font-extrabold text-xs inline-flex items-center justify-center shrink-0"
                    [attr.aria-label]="'Retirer ' + item.product.name"
                    (click)="store.removeCartItem(item.productId)"
                  >
                    <mat-icon class="mat-icon-xs" aria-hidden="true">close</mat-icon>
                  </button>
                </div>
              }
            </div>
          }
        </div>
      }

      <!-- Numeric Keypad -->
      <div class="grid grid-cols-3 gap-2" [class.mt-auto]="embedded()">
        @for (key of keypadKeys; track key) {
          <button
            type="button"
            class="h-[54px] lg:h-12 rounded-[10px] lg:rounded-[9px] border-2 border-[var(--border)] font-display font-extrabold text-[22px] lg:text-xl text-[var(--ink)] hover:border-[var(--secondary)] active:scale-[0.96] transition-all flex items-center justify-center touch-manipulation"
            [class.bg-[var(--surface)]]="embedded()"
            [class.bg-[var(--bg)]]="!embedded()"
            [attr.aria-label]="key === 'del' ? 'Effacer' : key"
            (click)="store.pressKey(key)"
          >
            @if (key === 'del') {
              <mat-icon class="mat-icon-md" aria-hidden="true">backspace</mat-icon>
            } @else {
              {{ key }}
            }
          </button>
        }
      </div>

      <!-- Validate button -->
      <button
        type="button"
        class="h-14 lg:h-[50px] rounded-xl lg:rounded-[10px] border-0 bg-[var(--green)] text-white font-display font-extrabold text-[17px] lg:text-[15px] flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed touch-manipulation"
        [disabled]="store.lcdAmount() <= 0"
        (click)="store.validateOperation()"
      >
        <mat-icon class="mat-icon-sm" aria-hidden="true">check_circle</mat-icon>
        <span>Valider l’opération</span>
      </button>

      <!-- Toast -->
      @if (store.showToast()) {
        <div
          class="sb-enter bg-[var(--green-bg)] text-[var(--green)] border-[1.5px] border-[var(--green-border)] rounded-lg px-3 py-2 text-[13px] font-bold text-center"
          role="status"
          aria-live="polite"
        >
          {{ store.lastSavedMessage() }}
          @if (store.lastSavedMessage() === 'Opération enregistrée') {
            <span> • </span>
            <button
              type="button"
              class="bg-transparent border-0 text-[var(--green)] font-extrabold underline p-0"
              (click)="store.openLastReceipt()"
            >
              Voir le reçu →
            </button>
          }
        </div>
      }
    </aside>
  `,
})
export class CaissePanel {
  readonly embedded = input<boolean>(false);
  readonly store = inject(BoutikStore);
  readonly modes = MODES;
  readonly keypadKeys = KEYPAD_KEYS;

  readonly lcdFormatted = computed(() => formatFcfa(this.store.lcdAmount()));
  readonly showProductPicker = computed(() => {
    const m = this.store.caisseMode();
    return m === 'sale' || m === 'credit';
  });
  readonly hasSearchQuery = computed(() => this.store.prodSearchQuery().trim().length > 0);
  readonly prodPickerLabel = computed(() =>
    this.hasSearchQuery() ? 'Résultats de recherche' : 'Les plus vendus (max 5)',
  );

  formatPrice(value: number): string {
    return formatFcfa(value);
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.store.setProdSearchQuery(target.value);
  }
}

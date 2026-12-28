import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { lienWhatsApp, numeroWhatsApp } from '../contact';
import { PRESET_PRODUCT_PHOTOS, formatFcfa } from '../models';
import { BoutikStore } from '../store';
import { ShopAvatar } from './shop-avatar';

@Component({
  selector: 'app-add-client-modal',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.addClientModalOpen()) {
      <div
        class="fixed inset-0 bg-[#1C1917]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-5 z-50"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modalClientTitle"
        tabindex="-1"
        (click)="onBackdropClick($event)"
        (keydown.escape)="close()"
      >
        <div class="sb-sheet-enter w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-[var(--surface)] border-t-2 border-x-2 sm:border-2 border-[var(--border)] rounded-t-3xl sm:rounded-2xl px-5 pt-3 sm:pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5 flex flex-col gap-3.5 shadow-xl">
          <div class="w-10 h-1.5 rounded-full bg-[var(--border)] mx-auto sm:hidden shrink-0" aria-hidden="true"></div>
          <div class="flex items-center justify-between gap-2">
            <h3 id="modalClientTitle" class="font-display font-extrabold text-lg text-[var(--ink)] m-0">
              Ajouter un client
            </h3>
            <button
              type="button"
              class="w-10 h-10 sm:w-[34px] sm:h-[34px] rounded-lg border-[1.5px] border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] flex items-center justify-center hover:border-[var(--secondary)]"
              aria-label="Fermer"
              (click)="close()"
            >
              <mat-icon class="mat-icon-sm" aria-hidden="true">close</mat-icon>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-3.5">
            <div class="flex flex-col gap-1">
              <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="newClientName">
                Nom complet
              </label>
              <input
                id="newClientName"
                type="text"
                formControlName="name"
                class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold focus:border-[var(--secondary)] focus:outline-none"
                placeholder="Ex. Khady Ndiaye"
              />
            </div>

            <div class="flex flex-col gap-1">
              <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="newClientPhone">
                Numéro de téléphone
              </label>
              <input
                id="newClientPhone"
                type="tel"
                formControlName="phone"
                class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold tabular focus:border-[var(--secondary)] focus:outline-none"
                placeholder="Ex. 77 412 30 10"
              />
            </div>

            <div class="flex flex-col gap-1">
              <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="newClientNote">
                Note (optionnel)
              </label>
              <input
                id="newClientNote"
                type="text"
                formControlName="note"
                class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold focus:border-[var(--secondary)] focus:outline-none"
                placeholder="Ex. Crème visage, cliente fidèle"
              />
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div class="flex flex-col gap-1">
                <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="newClientBalanceType">
                  Situation
                </label>
                <select
                  id="newClientBalanceType"
                  formControlName="balanceType"
                  class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[14px] font-semibold focus:border-[var(--secondary)] focus:outline-none"
                >
                  <option value="debt">Il me doit (Dette)</option>
                  <option value="avoir">Argent laissé (Avoir)</option>
                </select>
              </div>
              <div class="flex flex-col gap-1">
                <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="newClientDebt">
                  Montant (F)
                </label>
                <input
                  id="newClientDebt"
                  type="number"
                  min="0"
                  formControlName="amount"
                  class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold tabular focus:border-[var(--secondary)] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              class="h-[46px] rounded-[10px] border-2 border-[var(--secondary-dark)] bg-[var(--secondary)] text-white font-display font-extrabold text-sm hover:brightness-110 transition-all disabled:opacity-50"
              [disabled]="form.invalid"
            >
              Enregistrer le client
            </button>
          </form>
        </div>
      </div>
    }
  `,
})
export class AddClientModal {
  readonly store = inject(BoutikStore);

  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    phone: new FormControl('', { nonNullable: true }),
    note: new FormControl('', { nonNullable: true }),
    balanceType: new FormControl<'debt' | 'avoir'>('debt', { nonNullable: true }),
    amount: new FormControl(0, { nonNullable: true, validators: [Validators.min(0)] }),
  });

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  close(): void {
    this.store.closeAddClientModal();
  }

  submit(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.store.addClient({
      name: v.name,
      phone: v.phone,
      note: v.note,
      balanceType: v.balanceType,
      amount: Number(v.amount) || 0,
    });
    this.form.reset({
      name: '',
      phone: '',
      note: '',
      balanceType: 'debt',
      amount: 0,
    });
  }
}

@Component({
  selector: 'app-add-product-modal',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.addProductModalOpen()) {
      <div
        class="fixed inset-0 bg-[#1C1917]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-5 z-50"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modalProductTitle"
        tabindex="-1"
        (click)="onBackdropClick($event)"
        (keydown.escape)="close()"
      >
        <div class="sb-sheet-enter w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-[var(--surface)] border-t-2 border-x-2 sm:border-2 border-[var(--border)] rounded-t-3xl sm:rounded-2xl px-5 pt-3 sm:pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5 flex flex-col gap-3.5 shadow-xl">
          <div class="w-10 h-1.5 rounded-full bg-[var(--border)] mx-auto sm:hidden shrink-0" aria-hidden="true"></div>
          <div class="flex items-center justify-between gap-2">
            <h3 id="modalProductTitle" class="font-display font-extrabold text-lg text-[var(--ink)] m-0">
              Ajouter un produit
            </h3>
            <button
              type="button"
              class="w-10 h-10 sm:w-[34px] sm:h-[34px] rounded-lg border-[1.5px] border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] flex items-center justify-center hover:border-[var(--secondary)]"
              aria-label="Fermer"
              (click)="close()"
            >
              <mat-icon class="mat-icon-sm" aria-hidden="true">close</mat-icon>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-3.5">
            @if (!store.photosIncluses()) {
              <p class="m-0 flex items-center gap-2 rounded-[10px] border-2 border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[13px] font-semibold text-[var(--ink-muted)]">
                <mat-icon class="mat-icon-sm shrink-0" aria-hidden="true">lock</mat-icon>
                Les photos des produits sont incluses dans l’offre Boutique.
              </p>
            } @else {
            <div class="flex flex-col gap-1.5">
              <span class="text-xs font-extrabold uppercase text-[var(--ink-muted)]">
                Photo du produit
              </span>
              <div class="flex items-center gap-2 flex-wrap">
                @for (photo of presetPhotos; track photo.url) {
                  <button
                    type="button"
                    class="w-12 h-12 rounded-[10px] p-0.5 border-2 bg-[var(--bg)] overflow-hidden transition-all"
                    [class.border-[var(--secondary)]]="selectedImg() === photo.url"
                    [class.ring-2]="selectedImg() === photo.url"
                    [class.ring-[var(--secondary-soft)]]="selectedImg() === photo.url"
                    [class.border-[var(--border)]]="selectedImg() !== photo.url"
                    [attr.aria-label]="'Choisir photo ' + photo.label"
                    (click)="selectPreset(photo.url)"
                  >
                    <img
                      class="w-full h-full object-cover rounded-[7px] block"
                      [src]="photo.url"
                      [alt]="photo.label"
                      referrerpolicy="no-referrer"
                    />
                  </button>
                }
                <label
                  for="newProdPhotoFile"
                  class="h-12 px-3 rounded-[10px] border-2 border-dashed border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:border-[var(--secondary)]"
                >
                  <mat-icon class="mat-icon-xs" aria-hidden="true">upload</mat-icon>
                  <span>Importer</span>
                </label>
                <input
                  id="newProdPhotoFile"
                  type="file"
                  accept="image/*"
                  class="hidden"
                  (change)="onFileSelected($event)"
                />
              </div>
              @if (hasCustomUpload()) {
                <div class="flex items-center gap-2 text-xs text-[var(--green)] font-bold">
                  <img
                    class="w-8 h-8 rounded-md object-cover border border-[var(--border)]"
                    [src]="selectedImg()"
                    alt="Aperçu photo importée"
                  />
                  <span>Photo importée prête</span>
                </div>
              }
            </div>
            }

            <div class="flex flex-col gap-1">
              <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="newProdName">
                Nom du produit
              </label>
              <input
                id="newProdName"
                type="text"
                formControlName="name"
                class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold focus:border-[var(--secondary)] focus:outline-none"
                placeholder="Ex. Huile de Coco 200ml"
              />
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div class="flex flex-col gap-1">
                <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="newProdPrice">
                  Prix unitaire (F)
                </label>
                <input
                  id="newProdPrice"
                  type="number"
                  min="0"
                  formControlName="price"
                  class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold tabular focus:border-[var(--secondary)] focus:outline-none"
                />
              </div>
              <div class="flex flex-col gap-1">
                <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="newProdQty">
                  Quantité en rayon
                </label>
                <input
                  id="newProdQty"
                  type="number"
                  min="0"
                  formControlName="qty"
                  class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold tabular focus:border-[var(--secondary)] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              class="h-[46px] rounded-[10px] border-2 border-[var(--secondary-dark)] bg-[var(--secondary)] text-white font-display font-extrabold text-sm hover:brightness-110 transition-all disabled:opacity-50"
              [disabled]="form.invalid"
            >
              Enregistrer le produit
            </button>
          </form>
        </div>
      </div>
    }
  `,
})
export class AddProductModal {
  readonly store = inject(BoutikStore);
  readonly presetPhotos = PRESET_PRODUCT_PHOTOS;
  readonly selectedImg = signal<string>(PRESET_PRODUCT_PHOTOS[0].url);
  readonly hasCustomUpload = signal<boolean>(false);

  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    price: new FormControl(5000, { nonNullable: true, validators: [Validators.min(0)] }),
    qty: new FormControl(10, { nonNullable: true, validators: [Validators.min(0)] }),
  });

  selectPreset(url: string): void {
    this.selectedImg.set(url);
    this.hasCustomUpload.set(false);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.selectedImg.set(reader.result);
        this.hasCustomUpload.set(true);
      }
    };
    reader.readAsDataURL(file);
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  close(): void {
    this.store.closeAddProductModal();
  }

  submit(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.store.addProduct({
      name: v.name,
      price: Number(v.price) || 0,
      qty: Number(v.qty) || 0,
      img: this.selectedImg(),
    });
    this.form.reset({ name: '', price: 5000, qty: 10 });
    this.selectedImg.set(PRESET_PRODUCT_PHOTOS[0].url);
    this.hasCustomUpload.set(false);
  }
}

@Component({
  selector: 'app-product-detail-modal',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.activeProduct(); as product) {
      <div
        class="fixed inset-0 bg-[#1C1917]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-5 z-50"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modalProductDetailTitle"
        tabindex="-1"
        (click)="onBackdropClick($event)"
        (keydown.escape)="close()"
      >
        <div class="sb-sheet-enter w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-[var(--surface)] border-t-2 border-x-2 sm:border-2 border-[var(--border)] rounded-t-3xl sm:rounded-2xl px-5 pt-3 sm:pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5 flex flex-col gap-3.5 shadow-xl">
          <div class="w-10 h-1.5 rounded-full bg-[var(--border)] mx-auto sm:hidden shrink-0" aria-hidden="true"></div>
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              @if (store.afficherPhoto(product.id)) {
                <img
                  class="w-16 h-16 rounded-xl object-cover border-2 border-[var(--border)] shrink-0 bg-[var(--bg)]"
                  [src]="product.img"
                  [alt]="product.name"
                  referrerpolicy="no-referrer"
                  (error)="store.markImageFailed(product.id)"
                />
              } @else {
                <div class="w-16 h-16 rounded-xl border-2 border-[var(--border)] bg-[var(--secondary-soft)] text-[var(--secondary-dark)] flex items-center justify-center shrink-0">
                  <mat-icon class="mat-icon-md" aria-hidden="true">inventory_2</mat-icon>
                </div>
              }
              <h3 id="modalProductDetailTitle" class="font-display font-extrabold text-lg text-[var(--ink)] m-0 truncate">
                {{ product.name }}
              </h3>
            </div>
            <button
              type="button"
              class="w-10 h-10 sm:w-[34px] sm:h-[34px] rounded-lg border-[1.5px] border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] flex items-center justify-center shrink-0 hover:border-[var(--secondary)]"
              aria-label="Fermer"
              (click)="close()"
            >
              <mat-icon class="mat-icon-sm" aria-hidden="true">close</mat-icon>
            </button>
          </div>

          <div class="bg-[var(--bg)] border-[1.5px] border-[var(--border)] rounded-xl p-3.5 flex flex-col gap-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-[var(--ink-muted)] font-medium">Statut en rayon</span>
              <span
                class="px-2.5 py-1 rounded-md text-xs font-extrabold whitespace-nowrap"
                [class.bg-[var(--amber-bg)]]="product.qty <= 3"
                [class.text-[var(--amber)]]="product.qty <= 3"
                [class.bg-[var(--green-bg)]]="product.qty > 3"
                [class.text-[var(--green)]]="product.qty > 3"
              >
                {{ product.qty <= 3 ? 'Presque fini' : 'En rayon' }}
              </span>
            </div>

            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-[var(--ink-muted)] font-medium">Quantité actuelle</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  class="w-11 h-11 sm:w-9 sm:h-9 rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] font-extrabold text-xl sm:text-lg flex items-center justify-center hover:border-[var(--secondary)]"
                  aria-label="Diminuer la quantité"
                  (click)="store.adjustProductQty(product.id, -1)"
                >
                  −
                </button>
                <span
                  class="min-w-7 text-center font-display font-extrabold text-base tabular"
                  [class.text-[var(--amber)]]="product.qty <= 3"
                  [class.text-[var(--ink)]]="product.qty > 3"
                >
                  {{ product.qty }}
                </span>
                <button
                  type="button"
                  class="w-11 h-11 sm:w-9 sm:h-9 rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] font-extrabold text-xl sm:text-lg flex items-center justify-center hover:border-[var(--secondary)]"
                  aria-label="Augmenter la quantité"
                  (click)="store.adjustProductQty(product.id, 1)"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div class="flex flex-col gap-1">
            <label class="text-xs font-extrabold uppercase text-[var(--ink-muted)]" for="detailProdPriceInput">
              Modifier le prix unitaire (F)
            </label>
            <input
              id="detailProdPriceInput"
              type="number"
              min="0"
              [formControl]="priceControl"
              class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold tabular focus:border-[var(--secondary)] focus:outline-none"
              (change)="commitPrice(product.id)"
            />
          </div>

          <button
            type="button"
            class="h-[46px] rounded-[10px] border-2 border-[var(--secondary-dark)] bg-[var(--secondary)] text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-1.5 hover:brightness-110 transition-all disabled:opacity-50"
            [disabled]="product.qty <= 0"
            (click)="store.sellProductFromDetail(product.id)"
          >
            <mat-icon class="mat-icon-sm" aria-hidden="true">point_of_sale</mat-icon>
            <span>Vendre ce produit en caisse</span>
          </button>
        </div>
      </div>
    }
  `,
})
export class ProductDetailModal {
  readonly store = inject(BoutikStore);
  readonly priceControl = new FormControl(0, { nonNullable: true, validators: [Validators.min(0)] });

  constructor() {
    effect(() => {
      const active = this.store.activeProduct();
      if (active) {
        this.priceControl.setValue(active.price, { emitEvent: false });
      }
    });
  }

  commitPrice(productId: string): void {
    const val = Math.max(0, Number(this.priceControl.value) || 0);
    this.store.updateProductPrice(productId, val);
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  close(): void {
    this.store.closeProductDetail();
  }
}

@Component({
  selector: 'app-receipt-modal',
  imports: [MatIconModule, ShopAvatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.activeReceiptOp(); as op) {
      <div
        class="fixed inset-0 bg-[#1C1917]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-5 z-50"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modalReceiptTitle"
        tabindex="-1"
        (click)="onBackdropClick($event)"
        (keydown.escape)="close()"
      >
        <div class="sb-sheet-enter w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-[var(--surface)] border-t-2 border-x-2 sm:border-2 border-[var(--border)] rounded-t-3xl sm:rounded-2xl px-5 pt-3 sm:pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5 flex flex-col gap-3.5 shadow-xl">
          <div class="w-10 h-1.5 rounded-full bg-[var(--border)] mx-auto sm:hidden shrink-0" aria-hidden="true"></div>
          <div class="flex items-center justify-between gap-2">
            <h3 id="modalReceiptTitle" class="font-display font-extrabold text-lg text-[var(--ink)] m-0">
              Reçu client
            </h3>
            <button
              type="button"
              class="w-10 h-10 sm:w-[34px] sm:h-[34px] rounded-lg border-[1.5px] border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] flex items-center justify-center hover:border-[var(--secondary)]"
              aria-label="Fermer"
              (click)="close()"
            >
              <mat-icon class="mat-icon-sm" aria-hidden="true">close</mat-icon>
            </button>
          </div>

          <div class="bg-[var(--bg)] border-[1.5px] border-[var(--border)] rounded-xl p-3.5 flex flex-col gap-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <app-shop-avatar [size]="36" />
                <div class="min-w-0">
                  <div class="font-display font-bold text-[15px] text-[var(--ink)] truncate">
                    {{ store.shop().name }} • {{ store.shop().city }}
                  </div>
                  <div class="text-xs text-[var(--ink-muted)] mt-0.5 tabular">
                    Aujourd’hui • {{ op.time }}
                  </div>
                </div>
              </div>
              <span class="px-2.5 py-1 rounded-md text-xs font-extrabold bg-[var(--green-bg)] text-[var(--green)] whitespace-nowrap inline-flex items-center gap-1">
                <mat-icon class="mat-icon-xs" aria-hidden="true">check</mat-icon>
                <span>Reçu</span>
              </span>
            </div>

            <div class="border-t-2 border-dashed border-[var(--border)]"></div>

            <div>
              <div class="font-display font-bold text-[15px] text-[var(--ink)]">
                {{ op.title }}
              </div>
              <div class="text-xs text-[var(--ink-muted)] mt-0.5">
                {{ op.sub }}
              </div>
            </div>

            <div class="bg-[var(--secondary-soft)] rounded-[9px] px-3 py-2.5 flex items-center justify-between font-display font-extrabold text-[var(--primary)]">
              <span>Montant</span>
              <span class="text-xl tabular">{{ amountFormatted() }}</span>
            </div>
          </div>

          @if (!store.recuWhatsAppInclus()) {
            <p class="m-0 flex items-center gap-2 rounded-[10px] border-2 border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[13px] font-semibold text-[var(--ink-muted)]">
              <mat-icon class="mat-icon-sm shrink-0" aria-hidden="true">lock</mat-icon>
              L’envoi du reçu sur WhatsApp est inclus dans l’offre Boutique.
            </p>
          } @else {
            @if (numeroClient(); as numero) {
              <a
                class="h-[46px] rounded-[10px] bg-[#1F7A45] text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all"
                [href]="lien(numero)"
                target="_blank"
                rel="noopener"
              >
                <mat-icon class="mat-icon-sm" aria-hidden="true">send</mat-icon>
                <span>Envoyer à {{ client()?.name }} sur WhatsApp</span>
              </a>
            } @else {
              <form class="flex flex-col gap-2" (submit)="envoyerAuNumero($event)">
                <label for="recuNumero" class="text-xs font-extrabold uppercase text-[var(--ink-muted)]">
                  {{ client() ? 'Numéro de ' + client()?.name : 'Numéro du client' }}
                </label>
                <div class="flex gap-2">
                  <input
                    id="recuNumero"
                    type="tel"
                    inputmode="tel"
                    autocomplete="off"
                    placeholder="Ex. 77 412 30 10"
                    class="flex-1 min-w-0 h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[15px] font-semibold tabular focus:border-[var(--secondary)] focus:outline-none"
                    [value]="numeroSaisi()"
                    (input)="numeroSaisi.set($any($event.target).value); erreurNumero.set(false)"
                  />
                  <button type="submit" class="h-11 px-4 rounded-[10px] bg-[#1F7A45] text-white font-display font-extrabold text-sm inline-flex items-center gap-1.5 hover:brightness-110">
                    <mat-icon class="mat-icon-sm" aria-hidden="true">send</mat-icon>
                    <span>Envoyer</span>
                  </button>
                </div>
                @if (erreurNumero()) {
                  <p class="m-0 text-xs font-semibold text-[var(--red)]" role="alert">Écrivez un numéro sénégalais à 9 chiffres, par exemple 77 412 30 10.</p>
                }
              </form>
              <a class="text-center text-[13px] font-bold text-[var(--secondary)] underline" [href]="lien(null)" target="_blank" rel="noopener">
                Ou choisir le contact dans WhatsApp
              </a>
            }
          }
        </div>
      </div>
    }
  `,
})
export class ReceiptModal {
  readonly store = inject(BoutikStore);
  readonly numeroSaisi = signal('');
  readonly erreurNumero = signal(false);

  /** Client de l'opération (crédit, paiement, avoir…), s'il est connu. */
  readonly client = computed(() => {
    const id = this.store.activeReceiptOp()?.clientId;
    return id ? (this.store.clients().find((c) => c.id === id) ?? null) : null;
  });
  readonly numeroClient = computed(() => numeroWhatsApp(this.client()?.phone));

  /** Texte du reçu, avec ce que le client doit encore ou son avoir quand il est connu. */
  readonly texte = computed(() => {
    const op = this.store.activeReceiptOp();
    if (!op) return '';
    const shop = this.store.shop();
    const client = this.client();
    const lignes = [
      `*${shop.name}* • ${shop.city}`,
      `Reçu${op.numeroRecu && op.numeroRecu !== 'En attente' ? ' n° ' + op.numeroRecu : ''} — ${op.date ? new Date(op.date + 'T12:00:00').toLocaleDateString('fr-FR') : 'aujourd’hui'} à ${op.time}`,
      '',
      op.title,
      ...(op.sub ? [op.sub] : []),
      `Montant : *${formatFcfa(op.amount)}*`,
    ];
    if (client && client.debt > 0) lignes.push(`Reste à payer : ${formatFcfa(client.debt)}`);
    else if (client && op.type !== 'sale') lignes.push('Vous ne devez plus rien. Merci !');
    if (client && client.avoir > 0) lignes.push(`Votre avoir : ${formatFcfa(client.avoir)}`);
    lignes.push('', 'Merci pour votre confiance !');
    return lignes.join('\n');
  });

  readonly amountFormatted = computed(() => {
    const op = this.store.activeReceiptOp();
    return op ? formatFcfa(op.amount) : '0 F';
  });

  constructor() {
    effect(() => {
      this.store.activeReceiptOp();
      this.numeroSaisi.set('');
      this.erreurNumero.set(false);
    });
  }

  lien(numero: string | null): string {
    return lienWhatsApp(numero, this.texte());
  }

  /** Vente sans client (ou client sans numéro) : le numéro tapé ouvre WhatsApp vers ce client. */
  envoyerAuNumero(evenement: Event): void {
    evenement.preventDefault();
    const numero = numeroWhatsApp(this.numeroSaisi());
    if (!numero) {
      this.erreurNumero.set(true);
      return;
    }
    window.open(this.lien(numero), '_blank', 'noopener');
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  close(): void {
    this.store.closeReceipt();
  }

}

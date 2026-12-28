import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { BrandLogo } from './brand-logo';
import { ShopAvatar } from './shop-avatar';
import { formatFcfa } from '../models';
import { BoutikStore } from '../store';
import { CaissePanel } from './caisse-panel';
import { DebtCard } from './debt-card';
import { OpRow } from './op-row';

@Component({
  selector: 'app-accueil-view',
  imports: [MatIconModule, RouterLink, BrandLogo, ShopAvatar, CaissePanel, DebtCard, OpRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sb-enter">
      <!-- ==================== MOBILE LAYOUT (< lg) — Stitch mobile_828c3e3d.html ==================== -->
      <div class="lg:hidden">
        <!-- Hero Header -->
        <header class="bg-[var(--primary)] text-white px-4 pt-3.5 pb-4 border-b-[3px] border-[var(--primary-dark)]">
          <div class="flex items-center justify-between gap-2 mb-3">
            <a routerLink="/" class="flex items-center gap-2.5 min-w-0" title="Retour à l’accueil du site">
              @if (store.logoInclus() && store.shop().logo) {
                <app-shop-avatar [size]="38" />
              } @else {
                <app-brand-logo [size]="38" [onBrand]="true" />
              }
              <div class="min-w-0">
                <div class="font-display font-extrabold text-[17px] leading-tight truncate">
                  {{ store.shop().name }}
                </div>
                <div class="text-xs text-white/80 truncate">
                  SamaBoutik • {{ store.shop().city }}
                </div>
              </div>
            </a>
            <div class="inline-flex items-center gap-1 bg-white/15 border border-white/30 rounded-lg px-2.5 py-1.5 text-[11px] font-bold shrink-0 whitespace-nowrap">
              <mat-icon class="mat-icon-xs" aria-hidden="true">{{ store.etatSynchro().icone }}</mat-icon>
              <span>{{ store.etatSynchro().court }}</span>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div class="bg-white/12 border-[1.5px] border-white/25 rounded-[10px] px-3 py-2.5">
              <div class="text-[11px] font-bold uppercase tracking-[0.04em] text-white/85">
                Caisse du jour
              </div>
              <div class="font-display font-extrabold text-[21px] leading-tight text-white mt-0.5 tabular">
                {{ cashFormatted() }}
              </div>
              <div class="text-[11px] text-white/80 mt-0.5">
                Entrées du jour
              </div>
            </div>
            <div class="bg-white/12 border-[1.5px] border-white/25 rounded-[10px] px-3 py-2.5">
              <div class="text-[11px] font-bold uppercase tracking-[0.04em] text-white/85">
                Total des dettes
              </div>
              <div class="font-display font-extrabold text-[21px] leading-tight text-white mt-0.5 tabular">
                {{ debtFormatted() }}
              </div>
              <div class="text-[11px] text-white/80 mt-0.5 truncate tabular">
                {{ mobileDebtSubText() }}
              </div>
            </div>
          </div>
        </header>

        <!-- Mobile Main Body -->
        <div class="px-4 pt-3.5 pb-4 flex flex-col gap-3">
          <!-- Action Grid -->
          <div class="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              class="bg-[var(--secondary)] border-2 border-[var(--secondary-dark)] text-white rounded-xl px-3 py-3.5 flex flex-col gap-1.5 text-left active:scale-[0.98] transition-transform"
              (click)="store.openMobileCaisse('sale')"
            >
              <span class="w-[38px] h-[38px] rounded-[10px] bg-white/20 text-white flex items-center justify-center">
                <mat-icon class="mat-icon-md" aria-hidden="true">add</mat-icon>
              </span>
              <span class="font-display font-extrabold text-[15px] leading-tight">Nouvelle vente</span>
              <span class="text-xs text-white/85">Ouvrir la caisse</span>
            </button>

            <button
              type="button"
              class="bg-[var(--surface)] border-2 border-[var(--border)] text-[var(--ink)] rounded-xl px-3 py-3.5 flex flex-col gap-1.5 text-left active:scale-[0.98] transition-transform"
              (click)="store.switchView('dettes')"
            >
              <span class="w-[38px] h-[38px] rounded-[10px] bg-[var(--secondary-soft)] text-[var(--secondary-dark)] flex items-center justify-center">
                <mat-icon class="mat-icon-md" aria-hidden="true">person</mat-icon>
              </span>
              <span class="font-display font-extrabold text-[15px] leading-tight">Qui me doit ?</span>
              <span class="text-xs text-[var(--ink-muted)]">Encaisser une dette</span>
            </button>
          </div>

          <!-- Stock Alert -->
          <button
            type="button"
            class="w-full bg-[var(--amber-bg)] border-2 border-[var(--amber-border)] rounded-[10px] px-3 py-2.5 flex items-center justify-between text-[var(--amber)] font-bold text-[13px] active:scale-[0.99] transition-transform"
            (click)="store.switchView('stock')"
          >
            <span class="inline-flex items-center gap-1.5 tabular">
              <mat-icon class="mat-icon-sm" aria-hidden="true">warning_amber</mat-icon>
              <span>{{ store.lowStockCount() }} {{ store.lowStockCount() > 1 ? 'produits presque finis' : 'produit presque fini' }}</span>
            </span>
            <span class="whitespace-nowrap">Voir stock →</span>
          </button>

          <!-- Recent Ops Head -->
          <div class="flex items-center justify-between gap-2 pt-0.5">
            <span class="text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)]">
              Dernières opérations
            </span>
            <button
              type="button"
              class="bg-transparent border-0 text-[var(--secondary-dark)] font-extrabold text-[13px] p-0 whitespace-nowrap"
              (click)="store.switchView('fil')"
            >
              Tout le fil →
            </button>
          </div>

          <div class="flex flex-col gap-2">
            @for (op of store.mobileRecentOperations(); track op.id) {
              <app-op-row [op]="op" (selected)="store.openReceipt($event)" />
            } @empty {
              <div class="text-center py-6 text-sm text-[var(--ink-muted)] bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px]">
                Aucune opération enregistrée.
              </div>
            }
          </div>
        </div>
      </div>

      <!-- ==================== DESKTOP LAYOUT (lg+) — Stitch Web Kola ==================== -->
      <div class="hidden lg:block">
        <!-- KPI Strip -->
        <div class="grid grid-cols-3 gap-4 mb-[22px]">
          <div class="bg-[var(--primary)] border-2 border-[var(--primary-dark)] text-white rounded-xl px-[18px] py-4 flex flex-col gap-1">
            <div class="text-[11px] font-extrabold uppercase tracking-[0.05em] text-white/85">
              Caisse du jour
            </div>
            <div class="font-display font-extrabold text-[28px] leading-[1.15] mt-0.5 tabular">
              {{ cashFormatted() }}
            </div>
            <div class="text-[13px] text-white/85 mt-0.5">
              Entrées comptant &amp; paiements
            </div>
          </div>

          <div class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-xl px-[18px] py-4 flex flex-col gap-1">
            <div class="text-[11px] font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)]">
              Total des dettes
            </div>
            <div class="font-display font-extrabold text-[28px] leading-[1.15] mt-0.5 text-[var(--red)] tabular">
              {{ debtFormatted() }}
            </div>
            <div class="text-[13px] text-[var(--ink-muted)] mt-0.5 tabular">
              {{ debtSummaryText() }}
            </div>
          </div>

          <button
            type="button"
            class="text-left bg-[var(--amber-bg)] border-2 border-[var(--amber-border)] rounded-xl px-[18px] py-4 flex flex-col gap-1 hover:brightness-[0.98] transition-all"
            (click)="store.switchView('stock')"
          >
            <span class="text-[11px] font-extrabold uppercase tracking-[0.05em] text-[var(--amber)]">
              Produits presque finis
            </span>
            <span class="font-display font-extrabold text-[28px] leading-[1.15] mt-0.5 text-[var(--amber)] tabular">
              {{ store.lowStockCount() }}
            </span>
            <span class="text-[13px] font-bold text-[var(--amber)] mt-0.5">
              Voir le stock →
            </span>
          </button>
        </div>

        <!-- Dashboard Split Grid -->
        <div class="grid grid-cols-[minmax(0,1.35fr)_400px] gap-[22px] items-start">
          <div class="flex flex-col gap-[18px] min-w-0">
            <section class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-[14px] p-[18px]">
              <div class="flex items-center justify-between gap-2 mb-3.5">
                <h2 class="font-display font-extrabold text-base text-[var(--ink)] m-0">
                  Dernières opérations
                </h2>
                <button
                  type="button"
                  class="bg-transparent border-0 text-[var(--secondary-dark)] font-extrabold text-[13px] p-0 whitespace-nowrap hover:underline"
                  (click)="store.switchView('fil')"
                >
                  Tout le fil →
                </button>
              </div>
              <div class="flex flex-col gap-2.5">
                @for (op of store.recentOperations(); track op.id) {
                  <app-op-row [op]="op" (selected)="store.openReceipt($event)" />
                } @empty {
                  <div class="text-center py-6 text-sm text-[var(--ink-muted)]">
                    Aucune opération enregistrée pour le moment.
                  </div>
                }
              </div>
            </section>

            <section class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-[14px] p-[18px]">
              <div class="flex items-center justify-between gap-2 mb-3.5">
                <h2 class="font-display font-extrabold text-base text-[var(--ink)] m-0">
                  Dettes prioritaires
                </h2>
                <button
                  type="button"
                  class="bg-transparent border-0 text-[var(--secondary-dark)] font-extrabold text-[13px] p-0 whitespace-nowrap hover:underline"
                  (click)="store.switchView('dettes')"
                >
                  Voir tous les clients →
                </button>
              </div>
              <div class="flex flex-col gap-2.5">
                @for (client of store.topDebtClients(); track client.id) {
                  <app-debt-card
                    [client]="client"
                    (action)="store.prepareClientAction($event.clientId, $event.mode)"
                  />
                } @empty {
                  <div class="text-center py-6 text-sm text-[var(--ink-muted)]">
                    Aucun client enregistré.
                  </div>
                }
              </div>
            </section>
          </div>

          <app-caisse-panel />
        </div>
      </div>
    </div>
  `,
})
export class AccueilView {
  readonly store = inject(BoutikStore);

  readonly cashFormatted = computed(() => formatFcfa(this.store.cashTotal()));
  readonly debtFormatted = computed(() => formatFcfa(this.store.totalDebt()));
  readonly mobileDebtSubText = computed(() => {
    const owed = this.store.owedClientsCount();
    const avoirCount = this.store.avoirClientsCount();
    return avoirCount > 0 ? `${owed} doivent • ${avoirCount} avoir` : `${owed} clients doivent`;
  });
  readonly debtSummaryText = computed(() => {
    const owed = this.store.owedClientsCount();
    const avoirCount = this.store.avoirClientsCount();
    const avoirSum = formatFcfa(this.store.totalAvoir());
    return avoirCount > 0
      ? `${owed} doivent • ${avoirCount} avoir (${avoirSum})`
      : `${owed} clients doivent`;
  });
}

import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth';
import { BrandLogo } from '../components/brand-logo';
import { Colonnes } from './graphiques/colonnes';
import { Courbe } from './graphiques/courbe';
import { formatFcfa, shopInitials } from '../models';
import { Offer, OfferInput, offerPriceLabel } from '../offers';
import {
  AdminStore,
  AdminTab,
  PlanId,
  STATUS_LABELS,
  ShopStatus,
  StatusFilter,
  TAB_TITLES,
} from './admin-store';

/** Icônes du menu (tracés 24 × 24, trait de 1,8). */
const ICONES = {
  overview: 'M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6v-9h-6v9Zm0-16v4h6V4h-6Z',
  boutiques: 'M4 9.5 5.5 4h13L20 9.5M4 9.5V20h16V9.5M4 9.5c0 1.4 1.1 2.5 2.7 2.5S9.3 10.9 9.3 9.5c0 1.4 1.2 2.5 2.7 2.5s2.7-1.1 2.7-2.5c0 1.4 1.1 2.5 2.6 2.5S20 10.9 20 9.5M10 20v-5h4v5',
  demandes: 'M4 6h16v12H4V6Zm0 0 8 7 8-7',
  offres: 'M3.5 12.5 11.5 4.5H19.5V12.5L11.5 20.5 3.5 12.5ZM15.5 8.5h.01',
  abonnements: 'M3 7h18v10H3V7Zm0 4h18M7 15h3',
  parametres: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.3 7.3 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.3 7.3 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.3 7.3 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.3 7.3 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z',
} satisfies Record<AdminTab, string>;

const NAV: readonly { id: AdminTab; label: string; icone: string; badge?: 'shops' | 'requests' | 'offers' }[] = [
  { id: 'overview', label: 'Vue d’ensemble', icone: ICONES.overview },
  { id: 'boutiques', label: 'Boutiques', icone: ICONES.boutiques, badge: 'shops' },
  { id: 'demandes', label: 'Demandes & Essais', icone: ICONES.demandes, badge: 'requests' },
  { id: 'offres', label: 'Offres & Packs', icone: ICONES.offres, badge: 'offers' },
  { id: 'abonnements', label: 'Abonnements', icone: ICONES.abonnements },
  { id: 'parametres', label: 'Paramètres', icone: ICONES.parametres },
];

const FILTERS: readonly { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'Toutes' },
  { id: 'actif', label: 'Actives' },
  { id: 'essai', label: 'En essai' },
  { id: 'suspendu', label: 'Suspendues' },
];

const STATUS_CLASSES: Record<ShopStatus, string> = {
  actif: 'bg-[var(--green-bg)] text-[var(--green-ink)]',
  essai: 'bg-[var(--amber-bg)] text-[var(--amber-ink)]',
  suspendu: 'bg-[var(--red-bg)] text-[var(--red-ink)]',
};

const CLE_MODE_NUIT = 'samaboutik_admin_mode';

function lireModeNuit(): boolean {
  try {
    const choix = localStorage.getItem(CLE_MODE_NUIT);
    if (choix) return choix === 'nuit';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

const INPUT =
  'w-full px-3.5 py-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-sm font-medium focus:outline-none focus:border-[var(--primary)]';

@Component({
  selector: 'app-admin-page',
  imports: [NgTemplateOutlet, ReactiveFormsModule, RouterLink, BrandLogo, Courbe, Colonnes],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'min-h-screen flex font-display bg-[var(--bg)] text-[var(--ink)]',
    '[attr.data-mode]': "nuit() ? 'nuit' : null",
    '(document:keydown.escape)': 'closeModals()',
  },
  template: `
    <!-- Barre latérale (ordinateur) -->
    <aside class="hidden lg:flex w-64 shrink-0 bg-[var(--surface)] border-r border-[var(--border)] flex-col justify-between sticky top-0 h-screen">
      <div>
        <a routerLink="/" class="h-16 px-5 border-b border-[var(--border)] flex items-center gap-3" title="Retour à l’accueil du site">
          <app-brand-logo [size]="36" />
          <span class="leading-tight min-w-0">
            <span class="block font-extrabold text-base truncate">SamaBoutik</span>
            <span class="block text-xs font-extrabold text-[var(--primary)] uppercase tracking-wide">Super Admin</span>
          </span>
        </a>
        <nav class="p-3 flex flex-col gap-1" aria-label="Navigation Super Admin">
          @for (item of nav; track item.id) {
            <button
              type="button"
              class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-[12px] text-sm text-left transition-colors"
              [class]="admin.tab() === item.id
                ? 'bg-[var(--secondary-soft)] text-[var(--primary)] font-bold'
                : 'font-semibold text-[var(--ink-muted)] hover:bg-[var(--muted-bg)]'"
              [attr.aria-current]="admin.tab() === item.id ? 'page' : null"
              (click)="admin.showTab(item.id)"
            >
              <span class="flex items-center gap-3 min-w-0">
                <svg viewBox="0 0 24 24" class="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="item.icone" /></svg>
                <span class="truncate">{{ item.label }}</span>
              </span>
              @if (item.badge === 'shops') {
                <span class="px-2 py-0.5 rounded-full bg-[var(--muted-bg)] border border-[var(--border)] text-xs font-bold tabular">{{ admin.shops().length }}</span>
              } @else if (item.badge === 'requests' && admin.requests().length) {
                <span class="px-2 py-0.5 rounded-full bg-[var(--amber-bg)] text-[var(--amber-ink)] text-xs font-bold tabular">{{ admin.requests().length }}</span>
              } @else if (item.badge === 'offers') {
                <span class="px-2 py-0.5 rounded-full bg-[var(--muted-bg)] border border-[var(--border)] text-xs font-bold tabular">{{ admin.offers.offers().length }}</span>
              }
            </button>
          }
        </nav>
      </div>
      <div class="p-4 border-t border-[var(--border)] flex flex-col gap-2">
        <div class="bg-[var(--muted-bg)] border border-[var(--border)] rounded-[16px] p-3 flex items-center gap-3">
          <span class="w-9 h-9 rounded-full bg-[var(--primary)] text-[var(--on-primary)] font-bold text-xs flex items-center justify-center shrink-0">{{ adminInitials() }}</span>
          <span class="min-w-0">
            <span class="block text-xs font-bold truncate">{{ admin.settings().adminName }}</span>
            <span class="block text-xs text-[var(--ink-muted)] truncate">Administrateur plateforme</span>
          </span>
        </div>
        <button type="button" class="text-xs font-bold text-[var(--red)] hover:underline self-start px-1" (click)="logout()">Se déconnecter</button>
      </div>
    </aside>

    <div class="flex-1 flex flex-col min-w-0">
      <!-- Barre supérieure -->
      <header class="sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--border)]">
        <div class="min-h-16 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <a routerLink="/" class="lg:hidden" title="Retour à l’accueil du site"><app-brand-logo [size]="34" /></a>
            <h1 class="text-base sm:text-lg font-extrabold truncate m-0">{{ title() }}</h1>
          </div>
          <div class="flex items-center gap-2 sm:gap-3 ml-auto">
            <button
              type="button"
              class="w-9 h-9 shrink-0 rounded-[12px] border border-[var(--border)] bg-[var(--muted-bg)] text-[var(--ink)] flex items-center justify-center hover:border-[var(--primary)] transition-colors"
              [attr.aria-label]="nuit() ? 'Passer en mode jour' : 'Passer en mode nuit'"
              [attr.aria-pressed]="nuit()"
              [title]="nuit() ? 'Mode jour' : 'Mode nuit'"
              (click)="basculerNuit()"
            >
              <svg viewBox="0 0 24 24" class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                @if (nuit()) {
                  <path d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                } @else {
                  <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
                }
              </svg>
            </button>
            <input
              type="search"
              aria-label="Chercher une boutique ou une ville"
              placeholder="Chercher une boutique ou ville…"
              class="hidden md:block w-64 px-3.5 py-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-xs font-medium focus:outline-none focus:border-[var(--primary)]"
              [value]="admin.search()"
              (input)="onSearch($event)"
            />
            <button type="button" class="px-4 py-2 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] text-xs font-bold whitespace-nowrap transition-colors" (click)="openAddShop()">
              + Nouvelle boutique
            </button>
            <button type="button" class="lg:hidden px-3 py-2 rounded-[12px] border border-[var(--border)] text-xs font-bold text-[var(--red)]" (click)="logout()">
              Quitter
            </button>
          </div>
        </div>
        <!-- Onglets (mobile et tablette) -->
        <nav class="lg:hidden flex gap-1.5 overflow-x-auto no-scrollbar px-4 sm:px-6 pb-3" aria-label="Navigation Super Admin">
          @for (item of nav; track item.id) {
            <button
              type="button"
              class="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors"
              [class]="admin.tab() === item.id
                ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--on-primary)]'
                : 'bg-[var(--muted-bg)] border-[var(--border)] text-[var(--ink-muted)]'"
              (click)="admin.showTab(item.id)"
            >
              {{ item.label }}
              @if (item.badge === 'requests' && admin.requests().length) {
                ({{ admin.requests().length }})
              }
            </button>
          }
        </nav>
        <div class="md:hidden px-4 sm:px-6 pb-3">
          <input
            type="search"
            aria-label="Chercher une boutique ou une ville"
            placeholder="Chercher une boutique ou ville…"
            class="w-full px-3.5 py-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-sm font-medium focus:outline-none focus:border-[var(--primary)]"
            [value]="admin.search()"
            (input)="onSearch($event)"
          />
        </div>
      </header>

      <main class="flex-1 p-4 sm:p-6 flex flex-col gap-6">
        @if (admin.etat() === 'chargement') {
          <div class="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--ink-muted)]" role="status">
            Chargement des données de la plateforme…
          </div>
        } @else if (admin.etat() === 'erreur') {
          <div class="rounded-[16px] border border-[var(--red-border)] bg-[var(--red-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-3" role="alert">
            <span class="text-sm font-semibold text-[var(--red-ink)]">{{ admin.erreurChargement() }}</span>
            <button type="button" class="px-3.5 py-1.5 rounded-[12px] border border-[var(--red-border)] bg-[var(--surface)] text-xs font-bold text-[var(--red-ink)]" (click)="admin.charger()">Réessayer</button>
          </div>
        }
        @switch (admin.tab()) {
          <!-- ===== Vue d'ensemble ===== -->
          @case ('overview') {
            <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5">
                <div class="text-xs font-bold text-[var(--ink-muted)]">Boutiques actives</div>
                <div class="mt-2 flex items-baseline justify-between gap-2">
                  <span class="text-3xl font-extrabold text-[var(--primary)] tabular">{{ admin.activeCount() }}</span>
                  @if (admin.requests().length) {
                    <span class="px-2 py-0.5 rounded-[6px] bg-[var(--amber-bg)] text-[var(--amber-ink)] text-xs font-bold">+{{ admin.requests().length }} à activer</span>
                  }
                </div>
                <div class="text-xs text-[var(--ink-muted)] mt-1">Sur {{ admin.shops().length }} boutiques inscrites</div>
              </div>
              <div class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5">
                <div class="text-xs font-bold text-[var(--ink-muted)]">Revenus mensuels (MRR)</div>
                <div class="mt-2 flex items-baseline justify-between gap-2">
                  <span class="text-2xl font-extrabold tabular whitespace-nowrap">{{ fcfa(admin.mrr()) }}</span>
                  <span class="px-2 py-0.5 rounded-[6px] bg-[var(--secondary-soft)] text-[var(--primary)] text-xs font-bold whitespace-nowrap">Wave / OM</span>
                </div>
                <div class="text-xs text-[var(--ink-muted)] mt-1">{{ admin.paidRatio() }} % des abonnements encaissés</div>
              </div>
              <div class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5">
                <div class="text-xs font-bold text-[var(--ink-muted)]">Volume vendu aujourd’hui</div>
                <div class="mt-2 flex items-baseline justify-between gap-2">
                  <span class="text-2xl font-extrabold tabular whitespace-nowrap">{{ fcfa(admin.volumeToday()) }}</span>
                  <span class="text-xs font-bold text-[var(--green-ink)] whitespace-nowrap tabular">{{ admin.salesToday() }} ventes</span>
                </div>
                <div class="mt-1 flex items-end justify-between gap-2">
                  <span class="text-xs text-[var(--ink-muted)]">Toutes boutiques confondues</span>
                  @if (tendance(); as t) {
                    <svg viewBox="0 0 96 28" class="w-24 h-7 shrink-0" aria-hidden="true">
                      <path [attr.d]="t.ligne" fill="none" stroke="var(--ink-muted)" stroke-opacity="0.6" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" />
                      <circle [attr.cx]="t.x" [attr.cy]="t.y" r="3" fill="var(--primary)" stroke="var(--surface)" stroke-width="1.5" />
                    </svg>
                  }
                </div>
              </div>
              <div class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5">
                <div class="text-xs font-bold text-[var(--ink-muted)]">Demandes en attente</div>
                <div class="mt-2 flex items-baseline justify-between gap-2">
                  <span class="text-3xl font-extrabold text-[var(--amber-ink)] tabular">{{ admin.requests().length }}</span>
                  <button type="button" class="text-xs font-bold text-[var(--primary)] underline" (click)="admin.showTab('demandes')">Traiter</button>
                </div>
                <div class="text-xs text-[var(--ink-muted)] mt-1">Demandes reçues depuis le site</div>
              </div>
            </div>

            <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <section class="xl:col-span-8 bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5 min-w-0">
                <div class="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                  <div>
                    <h2 class="text-base font-extrabold m-0">Argent encaissé par les boutiques</h2>
                    <p class="text-xs text-[var(--ink-muted)] m-0">30 derniers jours, toutes boutiques, annulations déduites</p>
                  </div>
                  <span class="text-xl font-extrabold whitespace-nowrap">{{ fcfa(admin.volume30Jours()) }}</span>
                </div>
                @if (admin.ventesParJour().length) {
                  <app-courbe [points]="admin.ventesParJour()" titre="Encaissé" [formater]="fcfa" />
                } @else {
                  <div class="h-40 flex items-center justify-center text-xs text-[var(--ink-muted)]">Pas encore de ventes.</div>
                }
              </section>
              <section class="xl:col-span-4 bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5 min-w-0">
                <h2 class="text-base font-extrabold m-0">Nouvelles boutiques</h2>
                <p class="text-xs text-[var(--ink-muted)] m-0 mb-3">Inscriptions par mois, 6 derniers mois</p>
                @if (admin.inscriptionsParMois().length) {
                  <app-colonnes [points]="admin.inscriptionsParMois()" titre="Nouvelles boutiques" [formater]="boutiques" />
                }
              </section>
            </div>

            <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <section class="xl:col-span-8 bg-[var(--surface)] border border-[var(--border)] rounded-[20px] overflow-hidden min-w-0">
                <div class="px-5 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 class="text-base font-extrabold m-0">Boutiques suivies</h2>
                    <p class="text-xs text-[var(--ink-muted)] m-0">Cliquez sur « Gérer » pour ouvrir la fiche complète d’une boutique.</p>
                  </div>
                  <ng-container *ngTemplateOutlet="filterPills" />
                </div>
                <div class="hidden md:block overflow-x-auto">
                  <table class="w-full min-w-[640px] text-left border-collapse">
                    <thead>
                      <tr class="bg-[var(--muted-bg)] border-b border-[var(--border)] text-xs font-bold text-[var(--ink-muted)]">
                        <th class="py-3 px-4">Boutique &amp; Ville</th>
                        <th class="py-3 px-4">Gérant</th>
                        <th class="py-3 px-4">Offre</th>
                        <th class="py-3 px-4 text-right">Caisse jour</th>
                        <th class="py-3 px-4">Statut</th>
                        <th class="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody class="text-sm">
                      @for (s of admin.filteredShops(); track s.id) {
                        <tr class="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--muted-bg)]/60">
                          <td class="py-3.5 px-4"><div class="flex items-center gap-3"><span class="w-9 h-9 rounded-[10px] bg-[var(--secondary-soft)] text-[var(--primary)] text-xs font-extrabold flex items-center justify-center shrink-0">{{ initiales(s.name) }}</span><span class="min-w-0"><span class="block font-bold truncate">{{ s.name }}</span><span class="block text-xs text-[var(--ink-muted)]">{{ s.city }}</span></span></div></td>
                          <td class="py-3.5 px-4"><div class="font-semibold">{{ s.manager }}</div><div class="text-xs text-[var(--ink-muted)] tabular">{{ s.phone }}</div></td>
                          <td class="py-3.5 px-4 text-xs font-bold text-[var(--primary)]">{{ admin.planName(s.plan) }}</td>
                          <td class="py-3.5 px-4 text-right font-bold tabular whitespace-nowrap">{{ fcfa(s.cashToday) }}</td>
                          <td class="py-3.5 px-4"><span class="px-2.5 py-1 rounded-[6px] text-xs font-bold whitespace-nowrap" [class]="statusClasses[s.status]">{{ statusLabels[s.status] }}</span></td>
                          <td class="py-3.5 px-4 text-right"><button type="button" class="px-3 py-1.5 rounded-[12px] border border-[var(--border)] bg-[var(--muted-bg)] text-xs font-bold hover:bg-[var(--border)]" (click)="admin.openShop(s.id)">Gérer</button></td>
                        </tr>
                      } @empty {
                        <tr><td colspan="6" class="py-8 px-4 text-center text-sm text-[var(--ink-muted)]">Aucune boutique ne correspond à cette recherche.</td></tr>
                      }
                    </tbody>
                  </table>
                </div>
              <ng-container *ngTemplateOutlet="shopCards" />
              </section>

              <div class="xl:col-span-4 flex flex-col gap-6">
                <section class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5 flex flex-col gap-4">
                  <div class="flex items-center justify-between">
                    <h2 class="text-base font-extrabold m-0">Demandes à activer</h2>
                    <button type="button" class="text-xs font-bold text-[var(--primary)] hover:underline" (click)="admin.showTab('demandes')">Tout voir</button>
                  </div>
                  <div class="flex flex-col gap-3">
                    @for (r of admin.requests(); track r.id) {
                      <div class="bg-[var(--muted-bg)] border border-[var(--border)] rounded-[16px] p-3 flex items-center justify-between gap-3">
                        <div class="min-w-0">
                          <div class="text-sm font-bold truncate">{{ r.name }}</div>
                          <div class="text-xs text-[var(--ink-muted)] truncate tabular">{{ r.city }} • {{ r.phone }}</div>
                        </div>
                        <button type="button" class="px-3 py-1.5 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] text-xs font-bold shrink-0" (click)="admin.approveRequest(r.id)">Activer</button>
                      </div>
                    } @empty {
                      <div class="text-xs text-[var(--ink-muted)] py-2">Toutes les demandes ont été traitées.</div>
                    }
                  </div>
                </section>

                <section class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5 flex flex-col gap-4">
                  <h2 class="text-base font-extrabold m-0">Répartition des offres</h2>
                  <div class="flex flex-col gap-3 text-xs">
                    @for (row of admin.planShare(); track row.plan) {
                      <div>
                        <div class="flex justify-between gap-2 font-bold mb-1"><span>{{ row.label }}</span><span class="tabular">{{ row.pct }} %</span></div>
                        <div class="h-2 rounded-full bg-[var(--muted-bg)] overflow-hidden" role="presentation">
                          <div class="h-full rounded-full" [style.width.%]="row.pct" [style.background]="row.color"></div>
                        </div>
                      </div>
                    }
                  </div>
                </section>
              </div>
            </div>
          }

          <!-- ===== Boutiques ===== -->
          @case ('boutiques') {
            <section class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] overflow-hidden min-w-0">
              <div class="px-5 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 class="text-base font-extrabold m-0">Toutes les boutiques enregistrées</h2>
                  <p class="text-xs text-[var(--ink-muted)] m-0">Gérez les accès, les offres et vérifiez la dernière synchronisation.</p>
                </div>
                <ng-container *ngTemplateOutlet="filterPills" />
              </div>
              <div class="hidden md:block overflow-x-auto">
                <table class="w-full min-w-[820px] text-left border-collapse">
                  <thead>
                    <tr class="bg-[var(--muted-bg)] border-b border-[var(--border)] text-xs font-bold text-[var(--ink-muted)]">
                      <th class="py-3 px-4">Boutique</th>
                      <th class="py-3 px-4">Gérant &amp; WhatsApp</th>
                      <th class="py-3 px-4">Offre</th>
                      <th class="py-3 px-4 text-right">Produits</th>
                      <th class="py-3 px-4 text-right">Caisse jour</th>
                      <th class="py-3 px-4">Synchro</th>
                      <th class="py-3 px-4">Statut</th>
                      <th class="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody class="text-sm">
                    @for (s of admin.filteredShops(); track s.id) {
                      <tr class="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--muted-bg)]/60">
                        <td class="py-3.5 px-4"><div class="flex items-center gap-3"><span class="w-9 h-9 rounded-[10px] bg-[var(--secondary-soft)] text-[var(--primary)] text-xs font-extrabold flex items-center justify-center shrink-0">{{ initiales(s.name) }}</span><span class="min-w-0"><span class="block font-bold truncate">{{ s.name }}</span><span class="block text-xs text-[var(--ink-muted)]">{{ s.city }}</span></span></div></td>
                        <td class="py-3.5 px-4"><div class="font-semibold">{{ s.manager }}</div><div class="text-xs text-[var(--ink-muted)] tabular">{{ s.phone }}</div></td>
                        <td class="py-3.5 px-4 text-xs font-bold text-[var(--primary)]">{{ admin.planName(s.plan) }}</td>
                        <td class="py-3.5 px-4 text-right tabular font-semibold">{{ s.products }}</td>
                        <td class="py-3.5 px-4 text-right font-bold tabular whitespace-nowrap">{{ fcfa(s.cashToday) }}</td>
                        <td class="py-3.5 px-4 text-xs text-[var(--ink-muted)] whitespace-nowrap">{{ s.lastSync }}</td>
                        <td class="py-3.5 px-4"><span class="px-2.5 py-1 rounded-[6px] text-xs font-bold whitespace-nowrap" [class]="statusClasses[s.status]">{{ statusLabels[s.status] }}</span></td>
                        <td class="py-3.5 px-4 text-right"><button type="button" class="px-3 py-1.5 rounded-[12px] border border-[var(--border)] bg-[var(--muted-bg)] text-xs font-bold hover:bg-[var(--border)]" (click)="admin.openShop(s.id)">Gérer</button></td>
                      </tr>
                    } @empty {
                      <tr><td colspan="8" class="py-8 px-4 text-center text-sm text-[var(--ink-muted)]">Aucune boutique ne correspond à cette recherche.</td></tr>
                    }
                  </tbody>
                </table>
              </div>
              <ng-container *ngTemplateOutlet="shopCards" />
            </section>
          }

          <!-- ===== Demandes ===== -->
          @case ('demandes') {
            <section class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5 flex flex-col gap-4">
              <div>
                <h2 class="text-base font-extrabold m-0">Demandes reçues depuis le site</h2>
                <p class="text-xs text-[var(--ink-muted)] m-0">Activer une demande crée la boutique en essai gratuit de 14 jours et le compte de son gérant.</p>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                @for (r of admin.requests(); track r.id) {
                  <div class="bg-[var(--muted-bg)] border border-[var(--border)] rounded-[20px] p-4 flex flex-col justify-between gap-4">
                    <div class="flex flex-col gap-1">
                      <div class="text-xs font-bold text-[var(--primary)]">{{ admin.planName(r.plan) }} ({{ admin.priceLabel(r.plan) }})</div>
                      <div class="text-base font-extrabold">{{ r.name }}</div>
                      <div class="text-xs text-[var(--ink-muted)]">{{ r.city }} • {{ r.manager }}</div>
                      <div class="text-xs font-semibold tabular">WhatsApp : {{ r.phone }}</div>
                    </div>
                    <div class="flex gap-2">
                      <button type="button" class="flex-1 py-2.5 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] text-xs font-bold" (click)="admin.approveRequest(r.id)">Activer la boutique</button>
                      <button type="button" class="px-3 py-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-[var(--red-ink)] text-xs font-bold" (click)="admin.declineRequest(r.id)">Refuser</button>
                    </div>
                  </div>
                } @empty {
                  <div class="text-sm text-[var(--ink-muted)]">Aucune demande en attente.</div>
                }
              </div>
            </section>
          }

          <!-- ===== Offres & Packs ===== -->
          @case ('offres') {
            <section class="flex flex-col gap-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 class="text-base font-extrabold m-0">Offres proposées aux boutiques</h2>
                  <p class="text-xs text-[var(--ink-muted)] m-0">Elles s’affichent telles quelles dans la section Tarifs du site.</p>
                </div>
                <button type="button" class="px-4 py-2 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] text-xs font-bold" (click)="openOfferForm(null)">
                  + Nouvelle offre
                </button>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
                @for (o of admin.offers.sorted(); track o.id) {
                  <article
                    class="bg-[var(--surface)] rounded-[20px] p-5 flex flex-col justify-between gap-5"
                    [class]="o.featured ? 'border-2 border-[var(--primary)]' : 'border border-[var(--border)]'"
                  >
                    <div class="flex flex-col gap-3">
                      <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                          <h3 class="text-lg font-bold m-0">{{ o.name }}</h3>
                          @if (o.hint) {
                            <p class="text-xs text-[var(--ink-muted)] mt-0.5 mb-0">{{ o.hint }}</p>
                          }
                        </div>
                        @if (o.featured) {
                          <span class="px-2.5 py-1 rounded-full bg-[var(--secondary-soft)] text-[var(--primary)] text-xs font-extrabold whitespace-nowrap">Le plus choisi</span>
                        }
                      </div>
                      <div class="text-2xl font-extrabold tabular" [class.text-[var(--primary)]]="o.featured">{{ offerPrice(o.price) }}</div>
                      <ul class="flex flex-col gap-1.5 text-sm text-[var(--ink-muted)] list-none p-0 m-0">
                        @for (perk of o.perks; track $index) {
                          <li>✓ {{ perk }}</li>
                        }
                      </ul>
                    </div>
                    <div class="flex flex-col gap-3 border-t border-[var(--border)] pt-3">
                      <div class="text-xs font-semibold text-[var(--ink-muted)] tabular">
                        {{ admin.shopsPerOffer()[o.id] ?? 0 }} boutique(s) sur cette offre
                      </div>
                      <div class="flex items-center gap-2">
                        <button type="button" class="flex-1 px-3 py-2 rounded-[12px] border border-[var(--border)] bg-[var(--muted-bg)] text-xs font-bold hover:bg-[var(--border)]" (click)="openOfferForm(o)">Modifier</button>
                        <button type="button" class="px-3 py-2 rounded-[12px] border border-[var(--border)] bg-[var(--red-bg)] text-[var(--red-ink)] text-xs font-bold" (click)="askDeleteOffer(o)">Supprimer</button>
                      </div>
                      @if (deleteCandidate()?.id === o.id) {
                        <div class="bg-[var(--red-bg)] border border-[var(--red-border)] rounded-[12px] p-3 flex flex-col gap-2 text-xs text-[var(--red-ink)]" role="alert">
                          @if (admin.shopsPerOffer()[o.id]) {
                            <span class="font-semibold">Impossible : {{ admin.shopsPerOffer()[o.id] }} boutique(s) utilisent encore cette offre. Changez d’abord leur offre.</span>
                            <button type="button" class="self-start font-bold underline" (click)="deleteCandidate.set(null)">Compris</button>
                          } @else {
                            <span class="font-semibold">Supprimer « {{ o.name }} » ? Elle disparaîtra aussi de la page Tarifs.</span>
                            <span class="flex gap-2">
                              <button type="button" class="px-3 py-1.5 rounded-[10px] bg-[var(--red)] text-[var(--on-primary)] font-bold" (click)="confirmDeleteOffer(o)">Supprimer</button>
                              <button type="button" class="px-3 py-1.5 rounded-[10px] border border-[var(--red-border)] font-bold" (click)="deleteCandidate.set(null)">Annuler</button>
                            </span>
                          }
                        </div>
                      }
                    </div>
                  </article>
                } @empty {
                  <div class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-8 text-center text-sm text-[var(--ink-muted)] md:col-span-2 xl:col-span-3">
                    Aucune offre. Créez la première avec « + Nouvelle offre ».
                  </div>
                }
              </div>
            </section>
          }

          <!-- ===== Abonnements ===== -->
          @case ('abonnements') {
            <section class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] overflow-hidden min-w-0">
              <div class="px-5 py-4 border-b border-[var(--border)]">
                <h2 class="text-base font-extrabold m-0">Paiements d’abonnements (Wave &amp; Orange Money)</h2>
                <p class="text-xs text-[var(--ink-muted)] m-0">Suivi des renouvellements mensuels et encaissements manuels.</p>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full min-w-[680px] text-left border-collapse">
                  <thead>
                    <tr class="bg-[var(--muted-bg)] border-b border-[var(--border)] text-xs font-bold text-[var(--ink-muted)]">
                      <th class="py-3 px-4">Référence</th>
                      <th class="py-3 px-4">Boutique</th>
                      <th class="py-3 px-4">Offre</th>
                      <th class="py-3 px-4">Canal</th>
                      <th class="py-3 px-4 text-right">Montant</th>
                      <th class="py-3 px-4">Statut</th>
                    </tr>
                  </thead>
                  <tbody class="text-sm">
                    @for (p of admin.payments(); track p.ref) {
                      <tr class="border-b border-[var(--border)] last:border-b-0">
                        <td class="py-3.5 px-4 font-bold tabular">{{ p.ref }}</td>
                        <td class="py-3.5 px-4 font-semibold">{{ p.shopName }}</td>
                        <td class="py-3.5 px-4">{{ p.offerName }}</td>
                        <td class="py-3.5 px-4">{{ p.channel }}</td>
                        <td class="py-3.5 px-4 text-right font-bold tabular whitespace-nowrap">{{ fcfa(p.amount) }}</td>
                        <td class="py-3.5 px-4">
                          @if (p.paid) {
                            <span class="px-2.5 py-1 rounded-[6px] bg-[var(--green-bg)] text-[var(--green-ink)] text-xs font-bold">Payé</span>
                          } @else {
                            <span class="inline-flex flex-wrap items-center gap-2">
                              <span class="px-2.5 py-1 rounded-[6px] bg-[var(--amber-bg)] text-[var(--amber-ink)] text-xs font-bold whitespace-nowrap">À renouveler</span>
                              <button type="button" class="text-xs font-bold text-[var(--primary)] hover:underline whitespace-nowrap" (click)="admin.markPaid(p.id)">Marquer payé</button>
                            </span>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </section>
          }

          <!-- ===== Paramètres ===== -->
          @case ('parametres') {
            <form [formGroup]="settingsForm" (ngSubmit)="saveSettings()" class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-6 max-w-2xl flex flex-col gap-5">
              <div>
                <h2 class="text-base font-extrabold m-0">Paramètres généraux SamaBoutik</h2>
                <p class="text-xs text-[var(--ink-muted)] mt-1 mb-0">Nom de l’administrateur et numéros de réception des abonnements.</p>
              </div>
              <div>
                <label for="setAdminName" class="block text-xs font-bold mb-1.5">Nom de l’administrateur</label>
                <input id="setAdminName" type="text" formControlName="adminName" [class]="input" />
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label for="setWave" class="block text-xs font-bold mb-1.5">Numéro Wave Marchand</label>
                  <input id="setWave" type="tel" inputmode="tel" formControlName="waveNumber" [class]="input + ' tabular'" />
                </div>
                <div>
                  <label for="setOm" class="block text-xs font-bold mb-1.5">Numéro Orange Money</label>
                  <input id="setOm" type="tel" inputmode="tel" formControlName="orangeMoneyNumber" [class]="input + ' tabular'" />
                </div>
              </div>
              <p class="text-xs text-[var(--ink-muted)] m-0">
                Les tarifs se modifient dans l’onglet
                <button type="button" class="font-bold text-[var(--primary)] underline" (click)="admin.showTab('offres')">Offres &amp; Packs</button>.
              </p>
              <div class="pt-2">
                <button type="submit" class="px-5 py-2.5 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] text-xs font-bold disabled:opacity-50" [disabled]="settingsForm.invalid">
                  Enregistrer
                </button>
              </div>
            </form>
          }
        }
      </main>
    </div>

    <!-- Filtres de statut (réutilisés par les deux tableaux) -->
    <ng-template #shopCards>
      <ul class="md:hidden list-none m-0 p-0 divide-y divide-[var(--border)]">
        @for (s of admin.filteredShops(); track s.id) {
          <li>
            <button type="button" class="w-full text-left px-4 py-3.5 flex items-center gap-3 hover:bg-[var(--muted-bg)]" (click)="admin.openShop(s.id)">
              <span class="w-10 h-10 rounded-[12px] bg-[var(--secondary-soft)] text-[var(--primary)] text-xs font-extrabold flex items-center justify-center shrink-0">{{ initiales(s.name) }}</span>
              <span class="flex-1 min-w-0">
                <span class="flex items-center justify-between gap-2">
                  <span class="font-bold text-sm truncate">{{ s.name }}</span>
                  <span class="px-2 py-0.5 rounded-[6px] text-[11px] font-bold whitespace-nowrap" [class]="statusClasses[s.status]">{{ statusLabels[s.status] }}</span>
                </span>
                <span class="flex items-center justify-between gap-2 mt-0.5 text-xs text-[var(--ink-muted)]">
                  <span class="truncate">{{ s.city }} • {{ s.manager }}</span>
                  <span class="font-bold text-[var(--ink)] tabular whitespace-nowrap">{{ fcfa(s.cashToday) }}</span>
                </span>
                <span class="block mt-0.5 text-xs font-bold text-[var(--primary)]">{{ admin.planName(s.plan) }}</span>
              </span>
            </button>
          </li>
        } @empty {
          <li class="py-8 px-4 text-center text-sm text-[var(--ink-muted)]">Aucune boutique ne correspond à cette recherche.</li>
        }
      </ul>
    </ng-template>

    <ng-template #filterPills>
      <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrer par statut">
        @for (f of filters; track f.id) {
          <button
            type="button"
            class="px-3 py-1 rounded-full text-xs font-bold border transition-colors"
            [class]="admin.statusFilter() === f.id
              ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--on-primary)]'
              : 'bg-[var(--muted-bg)] border-[var(--border)] text-[var(--ink-muted)]'"
            [attr.aria-pressed]="admin.statusFilter() === f.id"
            (click)="admin.statusFilter.set(f.id)"
          >
            {{ f.label }}
          </button>
        }
      </div>
    </ng-template>

    <!-- Fiche boutique -->
    @if (admin.detailShop(); as shop) {
      <div class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="shopDetailTitle" tabindex="-1" (click)="onBackdrop($event)" (keydown.escape)="closeModals()">
        <div class="sb-enter bg-[var(--surface)] border border-[var(--border)] rounded-t-[20px] sm:rounded-[20px] w-full max-w-lg p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 flex flex-col gap-5">
          <div class="flex items-start justify-between gap-4">
            <div class="min-w-0">
              <div class="text-xs font-extrabold text-[var(--primary)] uppercase tracking-wide">Fiche boutique</div>
              <h3 id="shopDetailTitle" class="text-xl font-extrabold mt-0.5 mb-0">{{ shop.name }}</h3>
              <p class="text-xs text-[var(--ink-muted)] mt-0.5 mb-0">{{ shop.city }} • Gérant : {{ shop.manager }} ({{ shop.phone }})</p>
            </div>
            <button type="button" class="w-8 h-8 rounded-[6px] border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--muted-bg)] font-bold shrink-0" aria-label="Fermer" (click)="closeModals()">✕</button>
          </div>
          <div class="grid grid-cols-3 gap-3">
            <div class="bg-[var(--muted-bg)] border border-[var(--border)] rounded-[16px] p-3 min-w-0">
              <div class="text-xs text-[var(--ink-muted)] font-semibold">Caisse du jour</div>
              <div class="text-base font-extrabold text-[var(--primary)] tabular mt-0.5 truncate">{{ fcfa(shop.cashToday) }}</div>
            </div>
            <div class="bg-[var(--muted-bg)] border border-[var(--border)] rounded-[16px] p-3">
              <div class="text-xs text-[var(--ink-muted)] font-semibold">Produits</div>
              <div class="text-base font-extrabold tabular mt-0.5">{{ shop.products }}</div>
            </div>
            <div class="bg-[var(--muted-bg)] border border-[var(--border)] rounded-[16px] p-3">
              <div class="text-xs text-[var(--ink-muted)] font-semibold">Synchro</div>
              <div class="text-xs font-bold text-[var(--green-ink)] mt-1.5">{{ shop.lastSync }}</div>
            </div>
          </div>
          <div class="flex flex-col gap-3 border-t border-[var(--border)] pt-4">
            <div>
              <label for="detailPlan" class="block text-xs font-bold mb-1.5">Changer l’offre de la boutique</label>
              <select id="detailPlan" #planSelect [class]="input + ' font-semibold'" [value]="shop.plan">
                @for (o of admin.offers.sorted(); track o.id) {
                  <option [value]="o.id" [selected]="o.id === shop.plan">{{ o.name }} ({{ admin.priceLabel(o.id) }})</option>
                }
              </select>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                class="px-4 py-2.5 rounded-[12px] border border-[var(--border)] text-xs font-bold"
                [class]="shop.status === 'suspendu' ? 'bg-[var(--green-bg)] text-[var(--green-ink)]' : 'bg-[var(--red-bg)] text-[var(--red-ink)]'"
                (click)="admin.toggleSuspended(shop.id)"
              >
                {{ shop.status === 'suspendu' ? 'Réactiver l’accès' : 'Suspendre l’accès' }}
              </button>
              <div class="flex items-center gap-2">
                <button type="button" class="px-4 py-2.5 rounded-[12px] border border-[var(--border)] text-xs font-bold" (click)="closeModals()">Fermer</button>
                <button type="button" class="px-4 py-2.5 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] text-xs font-bold" (click)="admin.setPlan(shop.id, planSelect.value)">Enregistrer</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Nouvelle boutique -->
    @if (admin.addShopOpen()) {
      <div class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="addShopTitle" tabindex="-1" (click)="onBackdrop($event)" (keydown.escape)="closeModals()">
        <div class="sb-enter bg-[var(--surface)] border border-[var(--border)] rounded-t-[20px] sm:rounded-[20px] w-full max-w-md p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 flex flex-col gap-5">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h3 id="addShopTitle" class="text-lg font-extrabold m-0">Créer une nouvelle boutique</h3>
              <p class="text-xs text-[var(--ink-muted)] mt-0.5 mb-0">Activez immédiatement un nouvel espace commerçant.</p>
            </div>
            <button type="button" class="w-8 h-8 rounded-[6px] border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--muted-bg)] font-bold shrink-0" aria-label="Fermer" (click)="closeModals()">✕</button>
          </div>
          <form [formGroup]="addForm" (ngSubmit)="submitAddShop()" class="flex flex-col gap-4">
            <div>
              <label for="newShopName" class="block text-xs font-bold mb-1.5">Nom de la boutique</label>
              <input id="newShopName" type="text" formControlName="name" placeholder="Ex : Boutique Ndiaye & Frères" [class]="input" />
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="newShopCity" class="block text-xs font-bold mb-1.5">Ville</label>
                <input id="newShopCity" type="text" formControlName="city" placeholder="Ex : Touba" [class]="input" />
              </div>
              <div>
                <label for="newShopManager" class="block text-xs font-bold mb-1.5">Gérant</label>
                <input id="newShopManager" type="text" formControlName="manager" placeholder="Ex : Modou Ndiaye" [class]="input" />
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="newShopPhone" class="block text-xs font-bold mb-1.5">Téléphone WhatsApp</label>
                <input id="newShopPhone" type="tel" inputmode="tel" formControlName="phone" placeholder="77 500 00 00" [class]="input + ' tabular'" />
              </div>
              <div>
                <label for="newShopPlan" class="block text-xs font-bold mb-1.5">Offre</label>
                <select id="newShopPlan" formControlName="plan" [class]="input + ' font-semibold'">
                  @for (o of admin.offers.sorted(); track o.id) {
                    <option [value]="o.id">{{ o.name }} ({{ admin.priceLabel(o.id) }})</option>
                  }
                </select>
              </div>
            </div>
            <button type="submit" class="w-full py-3 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] font-bold text-sm disabled:opacity-50" [disabled]="addForm.invalid">
              Créer et activer
            </button>
          </form>
        </div>
      </div>
    }

    @if (offerFormOpen()) {
      <div class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="offerFormTitle" tabindex="-1" (click)="onBackdrop($event)" (keydown.escape)="closeModals()">
        <div class="sb-enter bg-[var(--surface)] border border-[var(--border)] rounded-t-[20px] sm:rounded-[20px] w-full max-w-md max-h-[92vh] overflow-y-auto p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 flex flex-col gap-5">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h3 id="offerFormTitle" class="text-lg font-extrabold m-0">{{ editingOfferId() ? 'Modifier l’offre' : 'Nouvelle offre' }}</h3>
              <p class="text-xs text-[var(--ink-muted)] mt-0.5 mb-0">Visible tout de suite sur la page Tarifs du site.</p>
            </div>
            <button type="button" class="w-8 h-8 rounded-[6px] border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--muted-bg)] font-bold shrink-0" aria-label="Fermer" (click)="closeModals()">✕</button>
          </div>
          <form [formGroup]="offerForm" (ngSubmit)="saveOffer()" class="flex flex-col gap-4">
            <div class="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_140px] gap-3">
              <div>
                <label for="offerName" class="block text-xs font-bold mb-1.5">Nom du pack</label>
                <input id="offerName" type="text" formControlName="name" placeholder="Ex : Pro" [class]="input" />
              </div>
              <div>
                <label for="offerPrice" class="block text-xs font-bold mb-1.5">Prix (F / mois)</label>
                <input id="offerPrice" type="number" min="0" step="500" inputmode="numeric" formControlName="price" [class]="input + ' tabular'" />
              </div>
            </div>
            <p class="text-[11px] text-[var(--ink-muted)] -mt-2 mb-0">Mettez 0 pour une offre gratuite.</p>
            <div>
              <label for="offerHint" class="block text-xs font-bold mb-1.5">Pour qui ? (phrase courte)</label>
              <input id="offerHint" type="text" formControlName="hint" placeholder="Ex : Pour les grossistes" [class]="input" />
            </div>
            <div>
              <label for="offerPerks" class="block text-xs font-bold mb-1.5">Avantages (un par ligne)</label>
              <textarea id="offerPerks" rows="5" formControlName="perks" placeholder="Produits illimités&#10;Reçus WhatsApp" [class]="input + ' resize-y leading-relaxed'"></textarea>
            </div>
            <label class="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input type="checkbox" formControlName="featured" class="w-4 h-4 accent-[var(--primary)]" />
              Mettre en avant « Le plus choisi »
            </label>
            <button type="submit" class="w-full py-3 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] font-bold text-sm disabled:opacity-50" [disabled]="offerForm.invalid">
              {{ editingOfferId() ? 'Enregistrer l’offre' : 'Créer l’offre' }}
            </button>
          </form>
        </div>
      </div>
    }

    @if (admin.codeAAnnoncer(); as annonce) {
      <div class="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="codeTitle">
        <div class="sb-enter bg-[var(--surface)] border border-[var(--border)] rounded-t-[20px] sm:rounded-[20px] w-full max-w-md p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 flex flex-col gap-4">
          <h3 id="codeTitle" class="text-lg font-extrabold m-0">Code provisoire du gérant</h3>
          <p class="text-sm text-[var(--ink-muted)] m-0">
            Transmettez ce code au gérant de <b class="text-[var(--ink)]">{{ annonce.boutique }}</b> sur WhatsApp
            (<span class="tabular">{{ annonce.telephone }}</span>). Il est valable 7 jours et devra être changé à la première connexion.
          </p>
          <div class="text-center text-3xl font-extrabold tracking-[0.3em] tabular bg-[var(--muted-bg)] border border-[var(--border)] rounded-[16px] py-4 select-all">{{ annonce.code }}</div>
          <p class="text-xs font-semibold text-[var(--amber-ink)] m-0">Ce code ne sera plus affiché après fermeture.</p>
          <button type="button" class="w-full py-3 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] font-bold text-sm" (click)="admin.codeAAnnoncer.set(null)">J’ai transmis le code</button>
        </div>
      </div>
    }

    @if (admin.toast(); as message) {
      <div class="sb-enter fixed bottom-5 right-5 left-5 sm:left-auto z-50 bg-[var(--primary)] text-[var(--on-primary)] px-4 py-3 rounded-[16px] text-xs font-bold border border-white/20" role="status">
        {{ message }}
      </div>
    }
  `,
})
export class AdminPage {
  readonly admin = inject(AdminStore);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly nav = NAV;
  readonly initiales = shopInitials;

  /** Petite courbe des 14 derniers jours dans la carte « Volume vendu aujourd'hui ». */
  readonly tendance = computed(() => {
    const valeurs = this.admin.ventesParJour().slice(-14).map((j) => j.valeur);
    if (valeurs.length < 2) return null;
    const max = Math.max(1, ...valeurs);
    const pts = valeurs.map((v, i) => [2 + (i / (valeurs.length - 1)) * 92, 25 - (v / max) * 22] as const);
    const [x, y] = pts[pts.length - 1];
    return { ligne: pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' '), x, y };
  });
  readonly boutiques = (n: number): string => `${n} boutique${n > 1 ? 's' : ''}`;
  readonly filters = FILTERS;
  readonly statusLabels = STATUS_LABELS;
  readonly statusClasses = STATUS_CLASSES;
  readonly input = INPUT;

  readonly addForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    manager: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^[\d\s+]{8,}$/)] }),
    plan: new FormControl<PlanId>('', { nonNullable: true, validators: [Validators.required] }),
  });

  readonly settingsForm = new FormGroup({
    adminName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    waveNumber: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    orangeMoneyNumber: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  readonly offerFormOpen = signal(false);
  readonly editingOfferId = signal<string | null>(null);
  readonly deleteCandidate = signal<Offer | null>(null);

  readonly offerForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    hint: new FormControl('', { nonNullable: true }),
    price: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
    perks: new FormControl('', { nonNullable: true }),
    featured: new FormControl(false, { nonNullable: true }),
  });

  /** Mode nuit : choix gardé sur cet appareil, sinon celui du téléphone ou de l'ordinateur. */
  readonly nuit = signal(lireModeNuit());

  basculerNuit(): void {
    this.nuit.update((v) => !v);
    try {
      localStorage.setItem(CLE_MODE_NUIT, this.nuit() ? 'nuit' : 'jour');
    } catch {
      // Stockage bloqué : le choix vaut pour cette visite.
    }
  }

  constructor() {
    void this.admin.charger();
    // Le formulaire reprend les paramètres enregistrés (y compris après rechargement)
    effect(() => this.settingsForm.reset(this.admin.settings()));
  }

  title(): string {
    return TAB_TITLES[this.admin.tab()];
  }

  adminInitials(): string {
    return shopInitials(this.admin.settings().adminName);
  }

  fcfa(n: number): string {
    return formatFcfa(n);
  }

  offerPrice(price: number): string {
    return offerPriceLabel(price);
  }

  openOfferForm(offer: Offer | null): void {
    this.deleteCandidate.set(null);
    this.editingOfferId.set(offer?.id ?? null);
    this.offerForm.reset(
      offer
        ? { name: offer.name, hint: offer.hint, price: offer.price, perks: offer.perks.join('\n'), featured: offer.featured }
        : { name: '', hint: '', price: 0, perks: '', featured: false },
    );
    this.offerFormOpen.set(true);
  }

  async saveOffer(): Promise<void> {
    if (this.offerForm.invalid) return;
    const v = this.offerForm.getRawValue();
    const input: OfferInput = {
      name: v.name.trim(),
      hint: v.hint.trim(),
      price: Math.max(0, Math.round(v.price || 0)),
      perks: v.perks.split('\n').map((p) => p.trim()).filter(Boolean),
      featured: v.featured,
    };
    const id = this.editingOfferId();
    const erreur = id ? await this.admin.offers.update(id, input) : await this.admin.offers.add(input);
    if (erreur !== null) {
      this.admin.notify(erreur);
      return;
    }
    this.admin.notify(id ? `Offre « ${input.name} » mise à jour` : `Offre « ${input.name} » créée`);
    this.offerFormOpen.set(false);
  }

  askDeleteOffer(offer: Offer): void {
    this.deleteCandidate.set(offer);
  }

  async confirmDeleteOffer(offer: Offer): Promise<void> {
    const erreur = await this.admin.offers.remove(offer.id);
    this.deleteCandidate.set(null);
    this.admin.notify(erreur ?? `Offre « ${offer.name} » supprimée`);
  }

  onSearch(event: Event): void {
    this.admin.search.set((event.target as HTMLInputElement).value);
  }

  openAddShop(): void {
    const featured = this.admin.offers.sorted().find((o) => o.featured) ?? this.admin.offers.sorted()[0];
    this.addForm.reset({ plan: featured?.id ?? '' });
    this.admin.addShopOpen.set(true);
  }

  submitAddShop(): void {
    if (this.addForm.invalid) return;
    const v = this.addForm.getRawValue();
    this.admin.addShop({ name: v.name.trim(), city: v.city.trim(), manager: v.manager.trim(), phone: v.phone.trim(), plan: v.plan });
  }

  saveSettings(): void {
    if (this.settingsForm.invalid) return;
    const v = this.settingsForm.getRawValue();
    this.admin.saveSettings({ ...v, adminName: v.adminName.trim() });
  }

  closeModals(): void {
    this.admin.closeShop();
    this.admin.addShopOpen.set(false);
    this.offerFormOpen.set(false);
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeModals();
  }

  async logout(): Promise<void> {
    await this.auth.deconnecter();
    this.admin.reinitialiser();
    void this.router.navigateByUrl('/connexion');
  }
}

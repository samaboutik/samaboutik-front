import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BrandLogo } from './components/brand-logo';
import { ShopAvatar } from './components/shop-avatar';
import { AccueilView } from './components/accueil-view';
import { AssistantChat } from './components/assistant-chat';
import { BandeauAbonnement } from './components/bandeau-abonnement';
import { InstallerApp } from './components/installer-app';
import { CaisseView } from './components/caisse-view';
import { DettesView } from './components/dettes-view';
import { EditClientModal } from './components/edit-client-modal';
import { FilView } from './components/fil-view';
import { MenuView } from './components/menu-view';
import {
  AddClientModal,
  AddProductModal,
  ProductDetailModal,
  ReceiptModal,
} from './components/modals';
import { StockView } from './components/stock-view';
import { VIEW_META, ViewId, formatFcfa } from './models';
import { BoutikStore } from './store';
import { AuthService } from './auth';
import { AssistantService } from './assistant';

interface NavItem {
  id: ViewId;
  label: string;
  icon: string;
  badgeType?: 'debt' | 'stock';
}

const NAV_ITEMS: readonly NavItem[] = [
  { id: 'accueil', label: 'Accueil & Caisse', icon: 'home' },
  { id: 'fil', label: 'Fil du jour', icon: 'format_list_bulleted' },
  { id: 'dettes', label: 'Qui me doit ?', icon: 'person', badgeType: 'debt' },
  { id: 'stock', label: 'Mon Stock', icon: 'inventory_2', badgeType: 'stock' },
  { id: 'menu', label: 'Menu & Réglages', icon: 'settings' },
];

@Component({
  selector: 'app-boutique-shell',
  imports: [
    MatIconModule,
    RouterLink,
    BrandLogo,
    ShopAvatar,
    AccueilView,
    AssistantChat,
    BandeauAbonnement,
    InstallerApp,
    CaisseView,
    FilView,
    DettesView,
    StockView,
    MenuView,
    AddClientModal,
    EditClientModal,
    AddProductModal,
    ProductDetailModal,
    ReceiptModal,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './boutique-shell.html',
  host: {
    '(document:keydown.escape)': 'handleEscape()',
  },
})
export class BoutiqueShell {
  readonly store = inject(BoutikStore);
  readonly assistant = inject(AssistantService);
  readonly estGerant = inject(AuthService).estGerant;
  readonly navItems = NAV_ITEMS;

  readonly topCashText = computed(() => `Caisse : ${formatFcfa(this.store.cashTotal())}`);

  constructor() {
    void this.store.charger();

    // L'écran ouvert est gardé dans l'adresse (/app?vue=stock) : une actualisation y revient
    const router = inject(Router);
    const route = inject(ActivatedRoute);
    const demandee = route.snapshot.queryParamMap.get('vue');
    if (demandee && demandee in VIEW_META) this.store.switchView(demandee as ViewId);
    effect(() => {
      const vue = this.store.activeView();
      untracked(() =>
        void router.navigate([], {
          relativeTo: route,
          queryParams: { vue: vue === 'accueil' ? null : vue },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        }),
      );
    });
  }

  getBadgeValue(type: 'debt' | 'stock' | undefined): number | null {
    if (type === 'debt') return this.store.owedClientsCount();
    if (type === 'stock') return this.store.lowStockCount();
    return null;
  }

  isDesktopNavActive(id: ViewId): boolean {
    const active = this.store.activeView();
    if (id === 'accueil' && active === 'caisse') return true;
    return active === id;
  }

  handleEscape(): void {
    if (this.store.clientEnModification()) {
      this.store.fermerModifClient();
    } else if (this.store.activeReceiptOp()) {
      this.store.closeReceipt();
    } else if (this.store.activeProductId()) {
      this.store.closeProductDetail();
    } else if (this.store.addProductModalOpen()) {
      this.store.closeAddProductModal();
    } else if (this.store.addClientModalOpen()) {
      this.store.closeAddClientModal();
    }
  }
}

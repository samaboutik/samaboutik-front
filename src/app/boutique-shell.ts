import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { BrandLogo } from './components/brand-logo';
import { AccueilView } from './components/accueil-view';
import { AssistantView } from './components/assistant-view';
import { CaisseView } from './components/caisse-view';
import { DettesView } from './components/dettes-view';
import { FilView } from './components/fil-view';
import { MenuView } from './components/menu-view';
import {
  AddClientModal,
  AddProductModal,
  ProductDetailModal,
  ReceiptModal,
} from './components/modals';
import { StockView } from './components/stock-view';
import { ViewId, formatFcfa } from './models';
import { BoutikStore } from './store';
import { AuthService } from './auth';

interface NavItem {
  id: ViewId;
  label: string;
  icon: string;
  badgeType?: 'debt' | 'stock';
  gerantSeulement?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { id: 'accueil', label: 'Accueil & Caisse', icon: 'home' },
  { id: 'fil', label: 'Fil du jour', icon: 'format_list_bulleted' },
  { id: 'dettes', label: 'Qui me doit ?', icon: 'person', badgeType: 'debt' },
  { id: 'stock', label: 'Mon Stock', icon: 'inventory_2', badgeType: 'stock' },
  { id: 'assistant', label: 'Assistant', icon: 'auto_awesome', gerantSeulement: true },
  { id: 'menu', label: 'Menu & Réglages', icon: 'settings' },
];

@Component({
  selector: 'app-boutique-shell',
  imports: [
    MatIconModule,
    RouterLink,
    BrandLogo,
    AccueilView,
    AssistantView,
    CaisseView,
    FilView,
    DettesView,
    StockView,
    MenuView,
    AddClientModal,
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
  private readonly auth = inject(AuthService);
  readonly navItems = computed(() => NAV_ITEMS.filter((item) => !item.gerantSeulement || this.auth.estGerant()));

  readonly topCashText = computed(() => `Caisse : ${formatFcfa(this.store.cashTotal())}`);

  constructor() {
    void this.store.charger();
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
    if (this.store.activeReceiptOp()) {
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

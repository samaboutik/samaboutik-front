import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import {
  CaisseMode,
  CartItem,
  Client,
  FilFilter,
  Operation,
  PAYMENT_METHODS,
  PRESET_PRODUCT_PHOTOS,
  SEED_SHOP,
  ShopProfile,
  THEME_OPTIONS,
  Product,
  ThemeId,
  VIEW_META,
  ViewId,
  todayKey,
} from './models';

interface PersistedState {
  operations: Operation[];
  clients: Client[];
  products: Product[];
  theme: ThemeId;
  shop: ShopProfile;
}

const STORAGE_KEY = 'samaboutik_awa_beaute_v1';

const IMG_SAVON = PRESET_PRODUCT_PHOTOS[2].url;
const IMG_KARITE = PRESET_PRODUCT_PHOTOS[0].url;
const IMG_LAIT = PRESET_PRODUCT_PHOTOS[3].url;
const IMG_OUD = PRESET_PRODUCT_PHOTOS[1].url;

const SEED_OPERATIONS: Operation[] = [
  {
    id: 'op-1',
    time: '16:40',
    type: 'pay',
    title: 'Paiement • Moussa Ndiaye',
    sub: 'Reçu par Wave',
    amount: 10000,
  },
  {
    id: 'op-2',
    time: '15:12',
    type: 'sale',
    title: 'Vente comptant',
    sub: 'Espèces • 2× Savon noir',
    amount: 4500,
  },
  {
    id: 'op-3',
    time: '13:55',
    type: 'credit',
    title: 'Crédit • Aminata Diop',
    sub: '3× Pommade coco',
    amount: 18500,
  },
  {
    id: 'op-4',
    time: '11:30',
    type: 'sale',
    title: 'Vente comptant',
    sub: 'Wave • Parfum Oud',
    amount: 14000,
  },
  {
    id: 'op-5',
    time: '10:05',
    type: 'sale',
    title: 'Vente comptant',
    sub: 'Orange Money • Lait corps',
    amount: 40000,
  },
];

// Les opérations de démo sont datées du jour du chargement
function seedOperations(): Operation[] {
  const date = todayKey();
  return SEED_OPERATIONS.map((o) => ({ ...o, date }));
}

const SEED_CLIENTS: Client[] = [
  {
    id: 'cl-1',
    name: 'Moussa Ndiaye',
    phone: '77 412 30 10',
    note: 'Aujourd’hui • Wave',
    debt: 30000,
    avoir: 0,
  },
  {
    id: 'cl-2',
    name: 'Aminata Diop',
    phone: '77 845 19 02',
    note: 'Aujourd’hui • Pommade coco',
    debt: 18500,
    avoir: 0,
  },
  {
    id: 'cl-3',
    name: 'Fatou Sarr',
    phone: '78 210 44 15',
    note: 'Hier • Lot maquillage',
    debt: 14000,
    avoir: 0,
  },
  {
    id: 'cl-4',
    name: 'Ibrahima Fall',
    phone: '76 503 88 21',
    note: '11 Mars • Gel douche',
    debt: 10000,
    avoir: 0,
  },
  {
    id: 'cl-5',
    name: 'Khady Ndiaye',
    phone: '77 624 11 90',
    note: 'Monnaie laissée en caisse',
    debt: 0,
    avoir: 5000,
  },
];

const SEED_PRODUCTS: Product[] = [
  {
    id: 'pr-1',
    name: 'Savon Noir Pur',
    price: 2250,
    qty: 18,
    soldCount: 34,
    img: IMG_SAVON,
  },
  {
    id: 'pr-2',
    name: 'Crème Karité 250g',
    price: 7500,
    qty: 2,
    soldCount: 28,
    img: IMG_KARITE,
  },
  {
    id: 'pr-3',
    name: 'Lait Corps Doux',
    price: 5000,
    qty: 12,
    soldCount: 21,
    img: IMG_LAIT,
  },
  {
    id: 'pr-4',
    name: 'Parfum Oud Royal',
    price: 14000,
    qty: 1,
    soldCount: 16,
    img: IMG_OUD,
  },
  {
    id: 'pr-5',
    name: 'Huile de Coco 200ml',
    price: 4500,
    qty: 9,
    soldCount: 12,
    img: IMG_KARITE,
  },
  {
    id: 'pr-6',
    name: 'Encens Thiouraye',
    price: 3000,
    qty: 15,
    soldCount: 6,
    img: IMG_OUD,
  },
  {
    id: 'pr-7',
    name: 'Gel Douche Argan',
    price: 6500,
    qty: 7,
    soldCount: 3,
    img: IMG_LAIT,
  },
];

@Injectable({ providedIn: 'root' })
export class BoutikStore {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  // Core persisted data
  readonly operations = signal<Operation[]>(seedOperations());
  readonly clients = signal<Client[]>([...SEED_CLIENTS]);
  readonly products = signal<Product[]>([...SEED_PRODUCTS]);
  readonly theme = signal<ThemeId>('kola');
  readonly shop = signal<ShopProfile>({ ...SEED_SHOP });

  // Navigation & UI state
  readonly activeView = signal<ViewId>('accueil');
  readonly mobileMenuOpen = signal<boolean>(false);
  readonly filFilter = signal<FilFilter>('all');

  // Integrated Caisse Rapide state
  readonly caisseMode = signal<CaisseMode>('sale');
  readonly selectedSub = signal<string>(PAYMENT_METHODS[0]);
  readonly digits = signal<string>('');
  readonly cart = signal<CartItem[]>([]);
  readonly prodSearchQuery = signal<string>('');
  readonly showToast = signal<boolean>(false);
  readonly lastSavedMessage = signal<string>('Opération enregistrée');

  // Modals state
  readonly addClientModalOpen = signal<boolean>(false);
  readonly addProductModalOpen = signal<boolean>(false);
  readonly activeProductId = signal<string | null>(null);
  readonly activeReceiptOp = signal<Operation | null>(null);
  readonly failedImageIds = signal<ReadonlySet<string>>(new Set());

  // Derived metadata & KPIs
  readonly currentViewMeta = computed(() => {
    const view = this.activeView();
    const shop = this.shop();
    if (view === 'accueil') return { ...VIEW_META.accueil, sub: `${shop.name} • Activité du jour en direct` };
    if (view === 'menu') return { ...VIEW_META.menu, sub: `${shop.name} • ${shop.city} • Patron : ${shop.owner}` };
    return VIEW_META[view];
  });

  readonly cashTotal = computed(() =>
    this.operations()
      .filter((o) => o.date === todayKey())
      .filter((o) => o.type === 'sale' || o.type === 'pay')
      .reduce((sum, o) => sum + o.amount, 0),
  );

  readonly totalDebt = computed(() =>
    this.clients().reduce((sum, c) => sum + c.debt, 0),
  );

  readonly totalAvoir = computed(() =>
    this.clients().reduce((sum, c) => sum + (c.avoir || 0), 0),
  );

  readonly owedClientsCount = computed(
    () => this.clients().filter((c) => c.debt > 0).length,
  );

  readonly avoirClientsCount = computed(
    () => this.clients().filter((c) => (c.avoir || 0) > 0).length,
  );

  readonly lowStockCount = computed(
    () => this.products().filter((p) => p.qty <= 3).length,
  );

  readonly recentOperations = computed(() => this.operations().slice(0, 4));
  readonly mobileRecentOperations = computed(() => this.operations().slice(0, 3));

  readonly topDebtClients = computed(() =>
    this.clients()
      .filter((c) => c.debt > 0)
      .sort((a, b) => b.debt - a.debt)
      .slice(0, 2),
  );

  readonly filteredOperations = computed(() => {
    const filter = this.filFilter();
    const today = todayKey();
    const ops = this.operations().filter((o) => o.date === today);
    return filter === 'all' ? ops : ops.filter((o) => o.type === filter);
  });

  readonly subChoices = computed<readonly string[]>(() =>
    this.caisseMode() === 'sale'
      ? PAYMENT_METHODS
      : this.clients().map((c) => c.name),
  );

  readonly lcdLabel = computed(() => {
    switch (this.caisseMode()) {
      case 'sale':
        return 'Vente comptant';
      case 'credit':
        return 'Vente à crédit';
      case 'avoir':
        return 'Argent laissé (Avoir)';
      case 'pay':
        return 'Paiement de dette';
    }
  });

  readonly lcdAmount = computed(() => {
    const raw = this.digits();
    return raw ? parseInt(raw, 10) || 0 : 0;
  });

  readonly displayedProductsForCaisse = computed(() => {
    const q = this.prodSearchQuery().trim().toLowerCase();
    const prods = this.products();
    if (q) {
      return prods.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 6);
    }
    return [...prods]
      .sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))
      .slice(0, 5);
  });

  readonly cartDetailedItems = computed(() => {
    const prods = this.products();
    return this.cart()
      .map((item) => {
        const product = prods.find((p) => p.id === item.productId);
        return product ? { ...item, product, lineTotal: product.price * item.qty } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  });

  readonly activeProduct = computed(() => {
    const id = this.activeProductId();
    return id ? (this.products().find((p) => p.id === id) ?? null) : null;
  });

  constructor() {
    if (this.isBrowser) {
      this.hydrateFromStorage();

      effect(() => {
        const currentTheme = this.theme();
        const root = this.document.documentElement;
        if (currentTheme === 'kola') {
          root.removeAttribute('data-theme');
        } else {
          root.setAttribute('data-theme', currentTheme);
        }
      });

      effect(() => {
        const payload: PersistedState = {
          operations: this.operations(),
          clients: this.clients(),
          products: this.products(),
          theme: this.theme(),
          shop: this.shop(),
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        } catch {
          // Ignore storage quota errors in restricted environments
        }
      });
    }
  }

  private hydrateFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.operations) && parsed.operations.length > 0) {
        this.operations.set(parsed.operations);
      }
      if (Array.isArray(parsed.clients) && parsed.clients.length > 0) {
        this.clients.set(parsed.clients);
      }
      if (Array.isArray(parsed.products) && parsed.products.length > 0) {
        this.products.set(parsed.products);
      }
      const savedTheme = THEME_OPTIONS.find((t) => t.id === parsed.theme);
      if (savedTheme) {
        this.theme.set(savedTheme.id);
      }
      if (parsed.shop && typeof parsed.shop.name === 'string') {
        this.shop.set({ ...SEED_SHOP, ...parsed.shop });
      }
    } catch {
      // Corrupt data falls back cleanly to seed state
    }
  }

  resetDemoData(): void {
    if (
      this.isBrowser &&
      !confirm('Effacer toutes vos opérations, clients et produits et restaurer la démo ?')
    ) {
      return;
    }
    this.operations.set(seedOperations());
    this.clients.set([...SEED_CLIENTS]);
    this.products.set([...SEED_PRODUCTS]);
    this.theme.set('kola');
    this.clearCart();
    this.digits.set('');
    this.selectedSub.set(PAYMENT_METHODS[0]);
    this.caisseMode.set('sale');
    this.triggerToast('Données de démonstration restaurées');
  }

  updateShop(patch: Partial<ShopProfile>): void {
    this.shop.update((s) => ({ ...s, ...patch }));
  }

  markImageFailed(key: string): void {
    this.failedImageIds.update((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }

  isImageFailed(key: string): boolean {
    return this.failedImageIds().has(key);
  }

  setTheme(theme: ThemeId): void {
    this.theme.set(theme);
  }

  switchView(view: ViewId): void {
    this.activeView.set(view);
    this.mobileMenuOpen.set(false);
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((v) => !v);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  setFilFilter(filter: FilFilter): void {
    this.filFilter.set(filter);
  }

  setCaisseMode(mode: CaisseMode): void {
    this.caisseMode.set(mode);
    const choices = mode === 'sale' ? PAYMENT_METHODS : this.clients().map((c) => c.name);
    if (!choices.includes(this.selectedSub())) {
      this.selectedSub.set(choices[0] ?? '');
    }
  }

  setSelectedSub(sub: string): void {
    this.selectedSub.set(sub);
  }

  private isCompactViewport(): boolean {
    return this.isBrowser && window.innerWidth < 1024;
  }

  private scrollTop(): void {
    if (!this.isBrowser) return;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  openMobileCaisse(mode: CaisseMode = 'sale'): void {
    this.caisseMode.set(mode);
    const choices = mode === 'sale' ? PAYMENT_METHODS : this.clients().map((c) => c.name);
    if (!choices.includes(this.selectedSub())) {
      this.selectedSub.set(choices[0] ?? '');
    }
    this.digits.set('');
    this.cart.set([]);
    this.prodSearchQuery.set('');
    this.switchView('caisse');
    this.scrollTop();
  }

  startQuickNewSale(): void {
    this.caisseMode.set('sale');
    this.selectedSub.set(PAYMENT_METHODS[0]);
    this.digits.set('');
    this.cart.set([]);
    this.prodSearchQuery.set('');
    if (this.isCompactViewport()) {
      this.switchView('caisse');
    } else {
      this.switchView('accueil');
    }
    this.scrollTop();
  }

  prepareClientAction(clientName: string, mode: 'pay' | 'credit' | 'avoir'): void {
    this.caisseMode.set(mode);
    this.selectedSub.set(clientName);
    this.digits.set('');
    this.cart.set([]);
    this.prodSearchQuery.set('');
    if (this.isCompactViewport()) {
      this.switchView('caisse');
    } else {
      this.switchView('accueil');
    }
    this.scrollTop();
  }

  pressKey(key: string): void {
    const current = this.digits();
    if (key === 'del') {
      this.digits.set(current.slice(0, -1));
      return;
    }
    if (current.length >= 7) return;
    const next = current === '0' ? key : current + key;
    this.digits.set(next.replace(/^0+/, '') || '0');
  }

  private syncCartTotal(): void {
    const prods = this.products();
    const total = this.cart().reduce((sum, item) => {
      const p = prods.find((prod) => prod.id === item.productId);
      return sum + (p ? p.price * item.qty : 0);
    }, 0);
    this.digits.set(total > 0 ? String(total) : '');
  }

  setProdSearchQuery(query: string): void {
    this.prodSearchQuery.set(query);
  }

  addToCart(productId: string): void {
    const product = this.products().find((p) => p.id === productId);
    if (!product || product.qty <= 0) return;
    this.cart.update((items) => {
      const existing = items.find((i) => i.productId === productId);
      if (existing) {
        if (existing.qty >= product.qty) return items;
        return items.map((i) =>
          i.productId === productId ? { ...i, qty: i.qty + 1 } : i,
        );
      }
      return [...items, { productId, qty: 1 }];
    });
    this.syncCartTotal();
  }

  decCartItem(productId: string): void {
    this.cart.update((items) => {
      const existing = items.find((i) => i.productId === productId);
      if (!existing) return items;
      if (existing.qty <= 1) {
        return items.filter((i) => i.productId !== productId);
      }
      return items.map((i) =>
        i.productId === productId ? { ...i, qty: i.qty - 1 } : i,
      );
    });
    this.syncCartTotal();
  }

  incCartItem(productId: string): void {
    const product = this.products().find((p) => p.id === productId);
    if (!product) return;
    this.cart.update((items) =>
      items.map((i) =>
        i.productId === productId && i.qty < product.qty
          ? { ...i, qty: i.qty + 1 }
          : i,
      ),
    );
    this.syncCartTotal();
  }

  removeCartItem(productId: string): void {
    this.cart.update((items) => items.filter((i) => i.productId !== productId));
    this.syncCartTotal();
  }

  clearCart(): void {
    this.cart.set([]);
    this.digits.set('');
  }

  isProductInCart(productId: string): boolean {
    return this.cart().some((i) => i.productId === productId);
  }

  validateOperation(): void {
    const amount = this.lcdAmount();
    if (amount <= 0) return;

    const mode = this.caisseMode();
    const subChoice = this.selectedSub() || (mode === 'sale' ? PAYMENT_METHODS[0] : (this.clients()[0]?.name ?? 'Client'));
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const opType: Operation['type'] = mode === 'avoir' ? 'pay' : mode;
    const cartItems = mode === 'sale' || mode === 'credit' ? this.cartDetailedItems() : [];
    const hasCart = cartItems.length > 0;
    const prodSummary = hasCart
      ? cartItems.map((item) => `${item.qty}× ${item.product.name}`).join(', ')
      : '';
    const totalItems = hasCart
      ? cartItems.reduce((sum, item) => sum + item.qty, 0)
      : 0;

    if (hasCart) {
      this.products.update((prods) =>
        prods.map((p) => {
          const sold = cartItems.find((ci) => ci.productId === p.id);
          if (!sold) return p;
          return {
            ...p,
            qty: Math.max(0, p.qty - sold.qty),
            soldCount: (p.soldCount || 0) + sold.qty,
          };
        }),
      );
    }

    const title =
      mode === 'sale'
        ? hasCart
          ? cartItems.length === 1
            ? `Vente • ${cartItems[0].product.name}`
            : `Vente • ${totalItems} articles`
          : 'Vente comptant'
        : mode === 'credit'
          ? `Crédit • ${subChoice}`
          : mode === 'avoir'
            ? `Argent laissé • ${subChoice}`
            : `Paiement • ${subChoice}`;

    const sub =
      mode === 'sale'
        ? hasCart
          ? `${subChoice} • ${prodSummary}`
          : subChoice
        : mode === 'credit'
          ? hasCart
            ? prodSummary
            : 'Ajouté au fil'
          : mode === 'avoir'
            ? 'Avoir gardé en caisse'
            : 'Reçu en caisse';

    const newOp: Operation = {
      id: `op-${Date.now()}`,
      date: todayKey(now),
      time,
      type: opType,
      title,
      sub,
      amount,
    };

    this.operations.update((ops) => [newOp, ...ops]);

    if (mode !== 'sale') {
      this.clients.update((cls) =>
        cls.map((cl) => {
          if (cl.name !== subChoice) return cl;
          if (mode === 'credit') {
            const usedAvoir = Math.min(cl.avoir || 0, amount);
            return {
              ...cl,
              avoir: Math.max(0, (cl.avoir || 0) - usedAvoir),
              debt: cl.debt + (amount - usedAvoir),
            };
          }
          if (mode === 'pay') {
            if (amount > cl.debt) {
              return {
                ...cl,
                avoir: (cl.avoir || 0) + (amount - cl.debt),
                debt: 0,
              };
            }
            return { ...cl, debt: cl.debt - amount };
          }
          return { ...cl, avoir: (cl.avoir || 0) + amount };
        }),
      );
    }

    this.digits.set('');
    this.cart.set([]);
    this.prodSearchQuery.set('');

    if (this.activeView() === 'caisse') {
      this.switchView('fil');
      this.openReceipt(newOp);
      this.scrollTop();
    } else {
      this.triggerToast('Opération enregistrée');
    }
  }

  private triggerToast(message: string): void {
    this.lastSavedMessage.set(message);
    this.showToast.set(true);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.showToast.set(false);
    }, 3200);
  }

  // Client CRUD
  openAddClientModal(): void {
    this.addClientModalOpen.set(true);
  }

  closeAddClientModal(): void {
    this.addClientModalOpen.set(false);
  }

  addClient(input: {
    name: string;
    phone: string;
    note: string;
    balanceType: 'debt' | 'avoir';
    amount: number;
  }): void {
    const cleanName = input.name.trim();
    if (!cleanName) return;
    const safeAmount = Math.max(0, Math.round(input.amount || 0));
    const newClient: Client = {
      id: `cl-${Date.now()}`,
      name: cleanName,
      phone: input.phone.trim() || '77 000 00 00',
      note: input.note.trim() || 'Ajouté aujourd’hui',
      debt: input.balanceType === 'debt' ? safeAmount : 0,
      avoir: input.balanceType === 'avoir' ? safeAmount : 0,
    };
    this.clients.update((cls) => [newClient, ...cls]);
    if (this.caisseMode() !== 'sale') {
      this.selectedSub.set(newClient.name);
    }
    this.closeAddClientModal();
  }

  // Product CRUD
  openAddProductModal(): void {
    this.addProductModalOpen.set(true);
  }

  closeAddProductModal(): void {
    this.addProductModalOpen.set(false);
  }

  addProduct(input: { name: string; price: number; qty: number; img: string }): void {
    const cleanName = input.name.trim();
    if (!cleanName) return;
    const newProd: Product = {
      id: `pr-${Date.now()}`,
      name: cleanName,
      price: Math.max(0, Math.round(input.price || 0)),
      qty: Math.max(0, Math.round(input.qty || 0)),
      soldCount: 0,
      img: input.img || IMG_KARITE,
    };
    this.products.update((prods) => [newProd, ...prods]);
    this.closeAddProductModal();
  }

  openProductDetail(productId: string): void {
    this.activeProductId.set(productId);
  }

  closeProductDetail(): void {
    this.activeProductId.set(null);
  }

  adjustProductQty(productId: string, delta: number): void {
    this.products.update((prods) =>
      prods.map((p) =>
        p.id === productId ? { ...p, qty: Math.max(0, p.qty + delta) } : p,
      ),
    );
  }

  updateProductPrice(productId: string, price: number): void {
    const safePrice = Math.max(0, Math.round(price || 0));
    this.products.update((prods) =>
      prods.map((p) => (p.id === productId ? { ...p, price: safePrice } : p)),
    );
  }

  sellProductFromDetail(productId: string): void {
    this.caisseMode.set('sale');
    this.cart.set([]);
    this.addToCart(productId);
    this.closeProductDetail();
    if (this.isCompactViewport()) {
      this.switchView('caisse');
    } else {
      this.switchView('accueil');
    }
    this.scrollTop();
  }

  // Receipt modal
  openReceipt(op: Operation): void {
    this.activeReceiptOp.set(op);
  }

  openLastReceipt(): void {
    const first = this.operations()[0];
    if (first) this.activeReceiptOp.set(first);
  }

  closeReceipt(): void {
    this.activeReceiptOp.set(null);
  }
}

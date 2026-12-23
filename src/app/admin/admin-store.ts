import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { OffersStore } from '../offers';

/** Identifiant d'une offre du catalogue (voir OffersStore) */
export type PlanId = string;
export type ShopStatus = 'actif' | 'essai' | 'suspendu';
export type StatusFilter = 'all' | ShopStatus;
export type AdminTab = 'overview' | 'boutiques' | 'demandes' | 'offres' | 'abonnements' | 'parametres';
export type PaymentChannel = 'Wave' | 'Orange Money';

export interface AdminShop {
  id: string;
  name: string;
  city: string;
  manager: string;
  phone: string;
  plan: PlanId;
  products: number;
  cashToday: number;
  salesToday: number;
  lastSync: string;
  status: ShopStatus;
}

export interface ShopRequest {
  id: string;
  name: string;
  city: string;
  manager: string;
  phone: string;
  plan: PlanId;
}

export interface SubscriptionPayment {
  ref: string;
  shopName: string;
  plan: PlanId;
  channel: PaymentChannel;
  amount: number;
  paid: boolean;
}

export interface PlatformSettings {
  adminName: string;
  waveNumber: string;
  orangeMoneyNumber: string;
}

interface AdminPersisted {
  shops: AdminShop[];
  requests: ShopRequest[];
  payments: SubscriptionPayment[];
  settings: PlatformSettings;
}

export const STATUS_LABELS: Record<ShopStatus, string> = {
  actif: 'Actif',
  essai: 'En essai',
  suspendu: 'Suspendu',
};

export const TAB_TITLES: Record<AdminTab, string> = {
  overview: 'Vue d’ensemble de la plateforme',
  boutiques: 'Gestion des boutiques',
  demandes: 'Demandes & Essais en attente',
  offres: 'Offres & Packs',
  abonnements: 'Abonnements & Paiements',
  parametres: 'Paramètres plateforme',
};

const STORAGE_KEY = 'samaboutik_admin_v1';

const SEED_SHOPS: AdminShop[] = [
  { id: 'b1', name: 'Awa Beauté', city: 'Diourbel', manager: 'Awa Fall', phone: '77 450 12 88', plan: 'boutique', products: 42, cashToday: 68500, salesToday: 14, lastSync: 'Il y a 4 min', status: 'actif' },
  { id: 'b2', name: 'Chez Mamadou', city: 'Dakar • Médina', manager: 'Mamadou Sarr', phone: '77 812 34 90', plan: 'multi', products: 138, cashToday: 214000, salesToday: 38, lastSync: 'En ligne', status: 'actif' },
  { id: 'b3', name: 'Keur Fatou Cosmétiques', city: 'Thiès', manager: 'Fatou Ndiaye', phone: '78 205 14 33', plan: 'boutique', products: 65, cashToday: 89000, salesToday: 15, lastSync: 'Il y a 18 min', status: 'actif' },
  { id: 'b4', name: 'Alimentation Touba', city: 'Touba', manager: 'Serigne Mbaye', phone: '76 310 55 12', plan: 'boutique', products: 94, cashToday: 47000, salesToday: 7, lastSync: 'Hors-ligne (2 h)', status: 'actif' },
  { id: 'b5', name: 'Boutique Mariama', city: 'Saint-Louis', manager: 'Mariama Ba', phone: '77 640 99 01', plan: 'decouverte', products: 19, cashToday: 0, salesToday: 0, lastSync: 'Hier', status: 'essai' },
  { id: 'b6', name: 'Ets Diop & Fils', city: 'Kaolack', manager: 'Ibrahima Diop', phone: '77 198 44 20', plan: 'boutique', products: 53, cashToday: 0, salesToday: 0, lastSync: 'Il y a 6 j', status: 'suspendu' },
];

const SEED_REQUESTS: ShopRequest[] = [
  { id: 'd1', name: 'Ndeye Senteurs', city: 'Rufisque', manager: 'Ndeye Gueye', phone: '77 321 44 10', plan: 'boutique' },
  { id: 'd2', name: 'Quincaillerie Ba', city: 'Mbour', manager: 'Ousmane Ba', phone: '78 490 12 77', plan: 'multi' },
  { id: 'd3', name: 'Salon Aminata', city: 'Ziguinchor', manager: 'Aminata Diallo', phone: '77 905 63 21', plan: 'decouverte' },
];

const SEED_PAYMENTS: SubscriptionPayment[] = [
  { ref: '#PAY-904', shopName: 'Awa Beauté • Diourbel', plan: 'boutique', channel: 'Wave', amount: 5000, paid: true },
  { ref: '#PAY-903', shopName: 'Chez Mamadou • Dakar', plan: 'multi', channel: 'Orange Money', amount: 12000, paid: true },
  { ref: '#PAY-902', shopName: 'Keur Fatou Cosmétiques • Thiès', plan: 'boutique', channel: 'Wave', amount: 5000, paid: false },
];

const SEED_SETTINGS: PlatformSettings = {
  adminName: 'Cheikh Ndiaye',
  waveNumber: '77 000 00 00',
  orangeMoneyNumber: '77 111 22 33',
};

const SHARE_COLORS = ['var(--primary)', 'var(--green)', 'var(--amber)', 'var(--secondary)', 'var(--red)', 'var(--ink-muted)'];

/** Données du backoffice, gardées dans ce navigateur en attendant un serveur. */
@Injectable({ providedIn: 'root' })
export class AdminStore {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly offers = inject(OffersStore);
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  readonly shops = signal<AdminShop[]>(SEED_SHOPS.map((s) => ({ ...s })));
  readonly requests = signal<ShopRequest[]>(SEED_REQUESTS.map((r) => ({ ...r })));
  readonly payments = signal<SubscriptionPayment[]>(SEED_PAYMENTS.map((p) => ({ ...p })));
  readonly settings = signal<PlatformSettings>({ ...SEED_SETTINGS });

  readonly tab = signal<AdminTab>('overview');
  readonly statusFilter = signal<StatusFilter>('all');
  readonly search = signal('');
  readonly detailShopId = signal<string | null>(null);
  readonly addShopOpen = signal(false);
  readonly toast = signal<string | null>(null);

  readonly filteredShops = computed(() => {
    const filter = this.statusFilter();
    const q = this.search().trim().toLowerCase();
    return this.shops().filter(
      (s) =>
        (filter === 'all' || s.status === filter) &&
        (!q || [s.name, s.city, s.manager].some((v) => v.toLowerCase().includes(q))),
    );
  });

  readonly activeCount = computed(() => this.shops().filter((s) => s.status === 'actif').length);

  /** Revenu mensuel récurrent : boutiques actives sur une offre payante */
  readonly mrr = computed(() =>
    this.shops()
      .filter((s) => s.status === 'actif')
      .reduce((sum, s) => sum + this.planPrice(s.plan), 0),
  );

  readonly paidRatio = computed(() => {
    const all = this.payments();
    const total = all.reduce((sum, p) => sum + p.amount, 0);
    const paid = all.filter((p) => p.paid).reduce((sum, p) => sum + p.amount, 0);
    return total ? Math.round((paid / total) * 100) : 0;
  });

  readonly volumeToday = computed(() => this.shops().reduce((sum, s) => sum + s.cashToday, 0));
  readonly salesToday = computed(() => this.shops().reduce((sum, s) => sum + s.salesToday, 0));

  readonly planShare = computed(() => {
    const shops = this.shops();
    const total = shops.length || 1;
    return [...this.offers.sorted()]
      .reverse()
      .map((o, i) => ({
        plan: o.id,
        label: `${o.name} (${this.offers.priceLabel(o.id)})`,
        pct: Math.round((shops.filter((s) => s.plan === o.id).length / total) * 100),
        color: SHARE_COLORS[i % SHARE_COLORS.length],
      }));
  });

  /** Nombre de boutiques abonnées à chaque offre */
  readonly shopsPerOffer = computed(() => {
    const counts: Partial<Record<string, number>> = {};
    for (const s of this.shops()) counts[s.plan] = (counts[s.plan] ?? 0) + 1;
    return counts;
  });

  readonly detailShop = computed(() => {
    const id = this.detailShopId();
    return id ? (this.shops().find((s) => s.id === id) ?? null) : null;
  });

  constructor() {
    if (!this.isBrowser) return;
    this.hydrate();
    effect(() => {
      const payload: AdminPersisted = {
        shops: this.shops(),
        requests: this.requests(),
        payments: this.payments(),
        settings: this.settings(),
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Stockage plein ou bloqué : les changements restent pour cette visite
      }
    });
  }

  private hydrate(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AdminPersisted>;
      if (Array.isArray(parsed.shops)) this.shops.set(parsed.shops);
      if (Array.isArray(parsed.requests)) this.requests.set(parsed.requests);
      if (Array.isArray(parsed.payments)) this.payments.set(parsed.payments);
      if (parsed.settings) this.settings.set({ ...SEED_SETTINGS, ...parsed.settings });
    } catch {
      // Données illisibles : on garde la démo
    }
  }

  planPrice(plan: PlanId): number {
    return this.offers.price(plan);
  }

  planName(plan: PlanId): string {
    return this.offers.name(plan);
  }

  priceLabel(plan: PlanId): string {
    return this.offers.priceLabel(plan);
  }

  showTab(tab: AdminTab): void {
    this.tab.set(tab);
  }

  openShop(id: string): void {
    this.detailShopId.set(id);
  }

  closeShop(): void {
    this.detailShopId.set(null);
  }

  setPlan(id: string, plan: PlanId): void {
    const shop = this.shops().find((s) => s.id === id);
    this.shops.update((list) => list.map((s) => (s.id === id ? { ...s, plan } : s)));
    this.closeShop();
    if (shop) this.notify(`Offre mise à jour pour ${shop.name}`);
  }

  toggleSuspended(id: string): void {
    const shop = this.shops().find((s) => s.id === id);
    if (!shop) return;
    const status: ShopStatus = shop.status === 'suspendu' ? 'actif' : 'suspendu';
    this.shops.update((list) => list.map((s) => (s.id === id ? { ...s, status } : s)));
    this.closeShop();
    this.notify(`${shop.name} : ${status === 'suspendu' ? 'accès suspendu' : 'accès réactivé'}`);
  }

  addShop(input: { name: string; city: string; manager: string; phone: string; plan: PlanId }): void {
    const shop: AdminShop = {
      id: `b-${Date.now()}`,
      ...input,
      products: 0,
      cashToday: 0,
      salesToday: 0,
      lastSync: 'À l’instant',
      status: 'actif',
    };
    this.shops.update((list) => [shop, ...list]);
    this.addShopOpen.set(false);
    this.notify(`Boutique « ${shop.name} » créée et activée`);
  }

  approveRequest(id: string): void {
    const req = this.requests().find((r) => r.id === id);
    if (!req) return;
    this.requests.update((list) => list.filter((r) => r.id !== id));
    this.shops.update((list) => [
      {
        id: `b-${Date.now()}`,
        name: req.name,
        city: req.city,
        manager: req.manager,
        phone: req.phone,
        plan: req.plan,
        products: 0,
        cashToday: 0,
        salesToday: 0,
        lastSync: 'À l’instant',
        status: 'essai',
      },
      ...list,
    ]);
    this.notify(`${req.name} activée en essai`);
  }

  markPaid(ref: string): void {
    this.payments.update((list) => list.map((p) => (p.ref === ref ? { ...p, paid: true } : p)));
    this.notify(`Paiement ${ref} marqué comme reçu`);
  }

  saveSettings(settings: PlatformSettings): void {
    this.settings.set(settings);
    this.notify('Paramètres enregistrés');
  }

  notify(message: string): void {
    this.toast.set(message);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 2600);
  }
}

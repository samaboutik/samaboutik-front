export type OperationType = 'sale' | 'credit' | 'pay' | 'cancel';

export interface Operation {
  id: string;
  /** Jour de l'opération, format YYYY-MM-DD */
  date?: string;
  time: string;
  type: OperationType;
  title: string;
  sub: string;
  amount: number;
  /** Numéro du reçu donné par le serveur (ex. SB-204) */
  numeroRecu?: string;
  /** Vrai si l'opération a été annulée depuis */
  annulee?: boolean;
  /** Vrai si l'opération a été faite sans réseau et n'est pas encore arrivée au serveur */
  enAttente?: boolean;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  note: string;
  debt: number;
  avoir: number;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  qty: number;
  soldCount: number;
  img: string;
}

export interface ShopProfile {
  name: string;
  owner: string;
  city: string;
  /** Numéro de la boutique, sert aussi d'identifiant de connexion */
  phone: string;
  /** Logo de la boutique en data URL (PNG 256×256), null si aucun */
  logo: string | null;
}

export const SEED_SHOP: ShopProfile = {
  name: 'Awa Beauté',
  owner: 'Awa Diagne',
  city: 'Diourbel',
  phone: '77 450 12 88',
  logo: null,
};

export function shopInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? 'B').slice(0, 2);
  return letters.toUpperCase();
}

export function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, '').replace(/^221(?=\d{9}$)/, '');
}

export interface CartItem {
  productId: string;
  qty: number;
}

export type ThemeId = 'kola' | 'bleu' | 'mauve' | 'terrecuite' | 'rose' | 'indigo' | 'noir' | 'turquoise';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  dotColor: string;
}

export const THEME_OPTIONS: readonly ThemeOption[] = [
  { id: 'kola', label: 'Kola', dotColor: '#45210D' },
  { id: 'bleu', label: 'Bleu', dotColor: '#0F2357' },
  { id: 'mauve', label: 'Mauve', dotColor: '#3B0764' },
  { id: 'terrecuite', label: 'Terre cuite', dotColor: '#7C2D12' },
  { id: 'rose', label: 'Rose', dotColor: '#831843' },
  { id: 'indigo', label: 'Indigo', dotColor: '#312E81' },
  { id: 'noir', label: 'Noir', dotColor: '#1F2937' },
  { id: 'turquoise', label: 'Turquoise', dotColor: '#134E4A' },
];

export type ViewId = 'accueil' | 'fil' | 'caisse' | 'dettes' | 'stock' | 'assistant' | 'menu';

export type CaisseMode = 'sale' | 'credit' | 'pay' | 'avoir';

export type FilFilter = 'all' | OperationType;

export interface ViewMeta {
  title: string;
  sub: string;
}

export const PRESET_PRODUCT_PHOTOS: readonly { label: string; url: string }[] = [
  { label: 'Karité', url: '/assets/images/prod_karite_1797951641514.jpg' },
  { label: 'Parfum', url: '/assets/images/prod_oud_royal_1797951641973.jpg' },
  { label: 'Savon', url: '/assets/images/prod_savon_noir_1797951639231.jpg' },
  { label: 'Lait', url: '/assets/images/prod_lait_corps_1797951640143.jpg' },
];

export const PAYMENT_METHODS: readonly string[] = [
  'Espèces',
  'Wave',
  'Orange Money',
];

export const VIEW_META: Record<ViewId, ViewMeta> = {
  accueil: {
    title: 'Tableau de bord & Caisse',
    sub: 'Awa Beauté • Activité du jour en direct',
  },
  fil: {
    title: 'Fil du jour',
    sub: 'Toutes les ventes, crédits et paiements',
  },
  caisse: {
    title: 'Caisse rapide',
    sub: 'Saisie directe',
  },
  assistant: {
    title: 'Assistant',
    sub: 'Posez une question : la réponse vient des chiffres de votre boutique',
  },
  dettes: {
    title: 'Qui me doit ?',
    sub: 'Dettes, numéros et argent laissé (avoir)',
  },
  stock: {
    title: 'Mon Stock',
    sub: 'Ajuster les quantités en rayon',
  },
  menu: {
    title: 'Menu & Réglages',
    sub: 'Awa Beauté • Diourbel • Patron : Awa Diagne',
  },
};

export function todayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatFcfa(n: number): string {
  const safe = Number.isFinite(n) ? Math.round(n) : 0;
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} F`;
}

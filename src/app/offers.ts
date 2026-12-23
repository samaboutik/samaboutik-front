import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { formatFcfa } from './models';

/** Pack d'abonnement proposé aux boutiques (affiché sur la page Tarifs). */
export interface Offer {
  id: string;
  name: string;
  /** Phrase courte sous le nom, ex. « Pour tester dans votre boutique » */
  hint: string;
  /** Prix mensuel en FCFA, 0 pour une offre gratuite */
  price: number;
  perks: string[];
  /** Mise en avant « Le plus choisi » (une seule offre à la fois) */
  featured: boolean;
}

export type OfferInput = Omit<Offer, 'id'>;

const STORAGE_KEY = 'samaboutik_offers_v1';

export const SEED_OFFERS: readonly Offer[] = [
  {
    id: 'decouverte',
    name: 'Découverte',
    hint: 'Pour tester dans votre boutique',
    price: 0,
    perks: ['1 boutique sur mobile', 'Jusqu’à 50 produits', 'Caisse rapide & reçus', 'Historique des ventes du jour'],
    featured: false,
  },
  {
    id: 'boutique',
    name: 'Boutique',
    hint: 'Pour une boutique au quotidien',
    price: 5000,
    perks: ['Produits & photos illimités', 'Dettes, numéros & argent laissé (Avoir)', 'Reçus WhatsApp & mode hors-ligne', 'Accès téléphone + ordinateur'],
    featured: true,
  },
  {
    id: 'multi',
    name: 'Multi-boutiques',
    hint: 'Pour plusieurs points de vente',
    price: 12000,
    perks: ['Jusqu’à 3 boutiques synchronisées', 'Suivi des caisses à distance', 'Alertes stock consolidées', 'Accompagnement prioritaire WhatsApp'],
    featured: false,
  },
];

export function offerPriceLabel(price: number): string {
  return price > 0 ? `${formatFcfa(price)}/mois` : 'Gratuit';
}

/** Catalogue des offres, partagé entre la page Tarifs et le Super Admin. */
@Injectable({ providedIn: 'root' })
export class OffersStore {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly offers = signal<Offer[]>(SEED_OFFERS.map((o) => ({ ...o, perks: [...o.perks] })));

  /** Offres triées du moins cher au plus cher, pour l'affichage */
  readonly sorted = computed(() => [...this.offers()].sort((a, b) => a.price - b.price));

  constructor() {
    if (!this.isBrowser) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as Offer[]) : null;
      if (Array.isArray(parsed) && parsed.length > 0) this.offers.set(parsed);
    } catch {
      // Données illisibles : on garde les offres de départ
    }
    effect(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.offers()));
      } catch {
        // Stockage indisponible : les changements restent pour cette visite
      }
    });
  }

  byId(id: string): Offer | undefined {
    return this.offers().find((o) => o.id === id);
  }

  name(id: string): string {
    return this.byId(id)?.name ?? 'Offre supprimée';
  }

  price(id: string): number {
    return this.byId(id)?.price ?? 0;
  }

  priceLabel(id: string): string {
    return offerPriceLabel(this.price(id));
  }

  add(input: OfferInput): Offer {
    const offer: Offer = { ...input, id: `offre-${Date.now()}` };
    this.offers.update((list) => this.withSingleFeatured([...list, offer], offer));
    return offer;
  }

  update(id: string, input: OfferInput): void {
    const offer: Offer = { ...input, id };
    this.offers.update((list) => this.withSingleFeatured(list.map((o) => (o.id === id ? offer : o)), offer));
  }

  remove(id: string): void {
    this.offers.update((list) => list.filter((o) => o.id !== id));
  }

  private withSingleFeatured(list: Offer[], changed: Offer): Offer[] {
    return changed.featured ? list.map((o) => (o.id === changed.id ? o : { ...o, featured: false })) : list;
  }
}

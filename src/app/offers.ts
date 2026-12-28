import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { ApiService } from './core/api';
import { messageErreur } from './core/erreurs';
import { DroitsOffre } from './droits';
import { formatFcfa } from './models';

/** Pack d'abonnement proposé aux boutiques (affiché sur la page Tarifs). */
export interface Offer {
  id: string;
  slug: string;
  name: string;
  /** Phrase courte sous le nom, ex. « Pour tester dans votre boutique » */
  hint: string;
  /** Prix mensuel en FCFA, 0 pour une offre gratuite */
  price: number;
  perks: string[];
  /** Mise en avant « Le plus choisi » (une seule offre à la fois) */
  featured: boolean;
  /** Proposée à la vente sur la page Tarifs */
  active: boolean;
  /** Fonctions et limites (reçues seulement dans le Super Admin) */
  droits?: DroitsOffre;
}

/** Ce que changerait l'enregistrement de nouveaux droits. */
export interface ApercuDroits {
  boutiques: number;
  depassements: { boutique_id: number; boutique: string; limite: string; utilise: number; maximum: number }[];
}

export type OfferInput = Pick<Offer, 'name' | 'hint' | 'price' | 'perks' | 'featured'>;

interface ApiOffre {
  id: number;
  slug: string;
  nom: string;
  accroche: string | null;
  prix_mensuel: number;
  avantages: string[];
  mise_en_avant: boolean;
  active: boolean;
  droits?: DroitsOffre;
}

/** Offres affichées tant que l'API n'a pas répondu (page pré-rendue, serveur injoignable). */
export const SEED_OFFERS: readonly Offer[] = [
  {
    id: 'decouverte',
    slug: 'decouverte',
    name: 'Découverte',
    hint: 'Pour tester dans votre boutique',
    price: 0,
    perks: ['1 boutique sur mobile', 'Jusqu’à 50 produits', 'Caisse rapide & reçus', 'Historique des ventes du jour'],
    featured: false,
    active: true,
  },
  {
    id: 'boutique',
    slug: 'boutique',
    name: 'Boutique',
    hint: 'Pour une boutique au quotidien',
    price: 5000,
    perks: ['Produits & photos illimités', 'Dettes, numéros & argent laissé (Avoir)', 'Reçus WhatsApp & mode hors-ligne', 'Accès téléphone + ordinateur'],
    featured: true,
    active: true,
  },
  {
    id: 'multi',
    slug: 'multi',
    name: 'Multi-boutiques',
    hint: 'Pour plusieurs points de vente',
    price: 12000,
    perks: ['Jusqu’à 3 boutiques synchronisées', 'Suivi des caisses à distance', 'Alertes stock consolidées', 'Accompagnement prioritaire WhatsApp'],
    featured: false,
    active: true,
  },
];

export function offerPriceLabel(price: number): string {
  return price > 0 ? `${formatFcfa(price)}/mois` : 'Gratuit';
}

function versOffre(o: ApiOffre): Offer {
  return {
    id: String(o.id),
    slug: o.slug,
    name: o.nom,
    hint: o.accroche ?? '',
    price: o.prix_mensuel,
    perks: o.avantages,
    featured: o.mise_en_avant,
    active: o.active,
    ...(o.droits ? { droits: o.droits } : {}),
  };
}

function versApi(input: OfferInput): Record<string, unknown> {
  return {
    nom: input.name,
    accroche: input.hint || null,
    prix_mensuel: input.price,
    avantages: input.perks,
    mise_en_avant: input.featured,
  };
}

/** Catalogue des offres, partagé entre la page Tarifs et le Super Admin (données de l'API). */
@Injectable({ providedIn: 'root' })
export class OffersStore {
  private readonly api = inject(ApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly offers = signal<Offer[]>(SEED_OFFERS.map((o) => ({ ...o, perks: [...o.perks] })));

  /** Toutes les offres, de la moins chère à la plus chère (Super Admin). */
  readonly sorted = computed(() => [...this.offers()].sort((a, b) => a.price - b.price));

  /** Offres proposées à la vente (page Tarifs). */
  readonly enVente = computed(() => this.sorted().filter((o) => o.active));

  /** Offres de la page Tarifs. En cas d'échec, les offres de départ restent affichées. */
  async chargerPublic(): Promise<void> {
    if (!this.isBrowser) return;
    try {
      const reponse = await this.api.get<{ data: ApiOffre[] }>('offres');
      if (reponse.data.length > 0) this.offers.set(reponse.data.map(versOffre));
    } catch {
      // Le site reste consultable avec les offres de départ.
    }
  }

  /** Toutes les offres, y compris retirées de la vente (Super Admin). */
  async chargerAdmin(): Promise<void> {
    const reponse = await this.api.get<{ data: ApiOffre[] }>('admin/offres');
    this.offers.set(reponse.data.map(versOffre));
  }

  byId(id: string): Offer | undefined {
    return this.offers().find((o) => o.id === id);
  }

  name(id: string): string {
    return this.byId(id)?.name ?? 'Sans offre';
  }

  price(id: string): number {
    return this.byId(id)?.price ?? 0;
  }

  priceLabel(id: string): string {
    return offerPriceLabel(this.price(id));
  }

  /** Crée une offre. Renvoie null si c'est fait, sinon le message d'erreur. */
  async add(input: OfferInput): Promise<string | null> {
    return this.envoyer(() => this.api.post('admin/offres', versApi(input)));
  }

  async update(id: string, input: OfferInput): Promise<string | null> {
    return this.envoyer(() => this.api.patch(`admin/offres/${id}`, versApi(input)));
  }

  /** Boutiques concernées et dépassements, avant d'enregistrer de nouveaux droits. */
  async apercuDroits(id: string, droits: DroitsOffre): Promise<ApercuDroits | string> {
    try {
      return (await this.api.post<{ data: ApercuDroits }>(`admin/offres/${id}/apercu-droits`, { droits })).data;
    } catch (erreur) {
      return messageErreur(erreur);
    }
  }

  async majDroits(id: string, droits: DroitsOffre): Promise<string | null> {
    return this.envoyer(() => this.api.patch(`admin/offres/${id}`, { droits }));
  }

  async remove(id: string): Promise<string | null> {
    return this.envoyer(() => this.api.delete(`admin/offres/${id}`));
  }

  private async envoyer(appel: () => Promise<unknown>): Promise<string | null> {
    try {
      await appel();
      await this.chargerAdmin();
      return null;
    } catch (erreur) {
      return messageErreur(erreur);
    }
  }
}

import { Client, Operation, Product, ShopProfile } from '../models';
import { ApiDroits, ApiOperation, TypeOperationApi } from './api-types';
import { versOperation } from './mappers';

/** Opération de caisse telle qu'elle est envoyée à l'API. */
export interface CorpsOperation {
  id: string;
  type: TypeOperationApi;
  montant: number;
  moyen_paiement?: string;
  client_id?: string;
  lignes?: { produit_id: string; quantite: number }[];
  effectuee_le?: string;
}

/** Client créé sur le téléphone, tel qu'il est envoyé à l'API. */
export interface CorpsClient {
  id: string;
  nom: string;
  telephone: string | null;
  note: string | null;
}

/** Action faite sans réseau, envoyée au serveur dès que possible, dans l'ordre. */
export type ElementEnAttente =
  | { genre: 'client'; corps: CorpsClient; libelle: string }
  | { genre: 'operation'; corps: CorpsOperation; libelle: string };

/** Action refusée par le serveur au moment de l'envoi (ex. client supprimé entre-temps). */
export interface Rejet {
  libelle: string;
  message: string;
}

/** Copie des données de la boutique gardée sur l'appareil pour travailler sans réseau. */
export interface DonneesLocales {
  shop: ShopProfile;
  products: Product[];
  clients: Client[];
  operations: Operation[];
  caisseDuJour: number;
  /** Jour de la copie (YYYY-MM-DD) : le Fil du jour et la caisse ne valent que pour ce jour-là. */
  jour: string;
  /** Droits de l'offre, pour les connaître même quand l'app s'ouvre sans réseau. */
  droits?: ApiDroits | null;
}

const PREFIXE = 'samaboutik_hors_ligne_v1';

/** Les données d'un compte et d'une boutique ne sont jamais mélangées avec celles d'un autre. */
export function cleStockage(type: 'donnees' | 'file', utilisateurId: number, boutiqueId: number): string {
  return `${PREFIXE}_${type}_${utilisateurId}_${boutiqueId}`;
}

export function lire<T>(cle: string, stockage: Storage = localStorage): T | null {
  try {
    const brut = stockage.getItem(cle);
    return brut ? (JSON.parse(brut) as T) : null;
  } catch {
    return null;
  }
}

export function ecrire(cle: string, valeur: unknown, stockage: Storage = localStorage): void {
  try {
    stockage.setItem(cle, JSON.stringify(valeur));
  } catch {
    // Stockage plein ou bloqué : le travail continue, seule la copie hors-ligne manque.
  }
}

export function effacer(cle: string): void {
  try {
    localStorage.removeItem(cle);
  } catch {
    // Rien à effacer.
  }
}

/** Efface les copies de données de l'appareil (pas les files d'attente : elles contiennent des ventes). */
export function effacerToutesLesDonnees(): void {
  for (const stockage of [localStorage, sessionStorage]) {
    try {
      Object.keys(stockage)
        .filter((cle) => cle.startsWith(`${PREFIXE}_donnees_`))
        .forEach((cle) => stockage.removeItem(cle));
    } catch {
      // Stockage indisponible.
    }
  }
}

interface EtatCaisse {
  products: Product[];
  clients: Client[];
  caisseDuJour: number;
}

/**
 * Applique une opération sur la copie locale, avec les mêmes règles que le serveur :
 * le stock baisse, l'avoir sert d'abord pour un crédit, un paiement en trop devient un avoir.
 * Le serveur recalcule tout à la synchronisation.
 */
export function appliquerOperation(etat: EtatCaisse, op: CorpsOperation): EtatCaisse {
  const quantites = new Map<string, number>();
  for (const ligne of op.lignes ?? []) {
    quantites.set(ligne.produit_id, (quantites.get(ligne.produit_id) ?? 0) + ligne.quantite);
  }

  const products = quantites.size === 0
    ? etat.products
    : etat.products.map((p) => {
        const vendu = quantites.get(p.id);
        return vendu ? { ...p, qty: p.qty - vendu, soldCount: p.soldCount + vendu } : p;
      });

  const clients = op.client_id === undefined
    ? etat.clients
    : etat.clients.map((c) => (c.id === op.client_id ? appliquerAuClient(c, op) : c));

  const entreEnCaisse = op.type === 'vente_comptant' || op.type === 'paiement_dette' || op.type === 'depot_avoir';

  return { products, clients, caisseDuJour: etat.caisseDuJour + (entreEnCaisse ? op.montant : 0) };
}

function appliquerAuClient(client: Client, op: CorpsOperation): Client {
  switch (op.type) {
    case 'vente_credit': {
      const avoirUtilise = Math.min(client.avoir, op.montant);
      return { ...client, avoir: client.avoir - avoirUtilise, debt: client.debt + op.montant - avoirUtilise };
    }
    case 'paiement_dette': {
      const detteReglee = Math.min(client.debt, op.montant);
      return { ...client, debt: client.debt - detteReglee, avoir: client.avoir + op.montant - detteReglee };
    }
    case 'depot_avoir':
      return { ...client, avoir: client.avoir + op.montant };
    default:
      return client;
  }
}

/** Ligne du Fil du jour pour une opération pas encore envoyée. */
export function operationEnAttente(op: CorpsOperation, products: Product[], clients: Client[]): Operation {
  const client = clients.find((c) => c.id === op.client_id);
  const apercu: ApiOperation = {
    id: op.id,
    numero_recu: 'En attente',
    type: op.type,
    montant: op.montant,
    moyen_paiement: (op.moyen_paiement as ApiOperation['moyen_paiement']) ?? null,
    variation_dette: 0,
    variation_avoir: 0,
    client: client ? { id: client.id, nom: client.name } : null,
    lignes: (op.lignes ?? []).map((l) => {
      const produit = products.find((p) => p.id === l.produit_id);
      const prix = produit?.price ?? 0;
      return { id: `${op.id}-${l.produit_id}`, produit_id: l.produit_id, nom_produit: produit?.name ?? 'Article', prix_unitaire: prix, quantite: l.quantite, total_ligne: prix * l.quantite };
    }),
    annule_operation_id: null,
    annulee: false,
    effectuee_le: op.effectuee_le ?? new Date().toISOString(),
    synchronisee_le: '',
  };
  return { ...versOperation(apercu), enAttente: true };
}

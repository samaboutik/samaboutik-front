import { Client, Operation, PRESET_PRODUCT_PHOTOS, Product, ShopProfile, todayKey } from '../models';
import { ApiBoutique, ApiClient, ApiOperation, ApiProduit, MoyenPaiementApi } from './api-types';

/** Libellés des moyens de paiement affichés dans la caisse, et leur valeur pour l'API. */
export const MOYENS_API: Record<string, MoyenPaiementApi> = {
  'Espèces': 'especes',
  Wave: 'wave',
  'Orange Money': 'orange_money',
};

const LIBELLES_MOYENS: Record<MoyenPaiementApi, string> = {
  especes: 'Espèces',
  wave: 'Wave',
  orange_money: 'Orange Money',
};

/** Photo par défaut d'un produit sans photo, choisie d'après son nom. */
function photoParDefaut(nom: string): string {
  const n = nom.toLowerCase();
  const [karite, parfum, savon, lait] = PRESET_PRODUCT_PHOTOS.map((p) => p.url);
  if (n.includes('savon')) return savon;
  if (n.includes('lait') || n.includes('gel') || n.includes('crème')) return lait;
  if (n.includes('parfum') || n.includes('oud') || n.includes('encens')) return parfum;
  return karite;
}

export function versProduit(p: ApiProduit): Product {
  return {
    id: p.id,
    name: p.nom,
    price: p.prix,
    qty: p.quantite_stock,
    soldCount: p.nombre_vendus,
    img: p.photo_url ?? photoParDefaut(p.nom),
  };
}

export function versClient(c: ApiClient): Client {
  return {
    id: c.id,
    name: c.nom,
    phone: c.telephone ?? '',
    note: c.note ?? '',
    debt: c.dette,
    avoir: c.avoir,
  };
}

export function versBoutique(b: ApiBoutique): ShopProfile {
  return {
    name: b.nom,
    owner: b.nom_patron,
    city: b.ville,
    phone: b.telephone,
    logo: b.logo_url,
  };
}

/** Une opération de l'API mise sous la forme affichée dans le Fil du jour et sur les reçus. */
export function versOperation(o: ApiOperation): Operation {
  const date = new Date(o.effectuee_le);
  const lignes = o.lignes ?? [];
  const client = o.client?.nom ?? 'Client';
  const moyen = o.moyen_paiement ? LIBELLES_MOYENS[o.moyen_paiement] : '';
  const articles = lignes.map((l) => `${l.quantite}× ${l.nom_produit}`).join(', ');
  const nbArticles = lignes.reduce((total, l) => total + l.quantite, 0);

  const [type, title, sub] = ((): [Operation['type'], string, string] => {
    switch (o.type) {
      case 'vente_comptant':
        return [
          'sale',
          lignes.length === 1 ? `Vente • ${lignes[0].nom_produit}` : lignes.length > 1 ? `Vente • ${nbArticles} articles` : 'Vente comptant',
          [moyen, articles].filter(Boolean).join(' • '),
        ];
      case 'vente_credit':
        return ['credit', `Crédit • ${client}`, articles || 'Vente à crédit'];
      case 'paiement_dette':
        return ['pay', `Paiement • ${client}`, moyen ? `Reçu par ${moyen}` : 'Reçu en caisse'];
      case 'depot_avoir':
        return ['pay', `Argent laissé • ${client}`, 'Avoir gardé en caisse'];
      default:
        return ['cancel', 'Annulation', o.client ? `Opération de ${client} annulée` : 'Opération annulée'];
    }
  })();

  return {
    id: o.id,
    date: todayKey(date),
    time: `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
    type,
    title,
    sub,
    amount: o.montant,
    numeroRecu: o.numero_recu,
    annulee: o.annulee ?? false,
    clientId: o.client?.id ?? null,
  };
}

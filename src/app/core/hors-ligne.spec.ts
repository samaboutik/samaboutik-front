import { Client, Product } from '../models';
import { appliquerOperation, cleStockage, operationEnAttente } from './hors-ligne';

const savon: Product = { id: 'p1', name: 'Savon Noir Pur', price: 2250, qty: 18, soldCount: 34, img: '' };
const moussa: Client = { id: 'c1', name: 'Moussa Ndiaye', phone: '', note: '', debt: 30000, avoir: 0 };
const khady: Client = { id: 'c2', name: 'Khady Ndiaye', phone: '', note: '', debt: 0, avoir: 5000 };
const etat = { products: [savon], clients: [moussa, khady], caisseDuJour: 68500 };

describe('appliquerOperation (mêmes règles que le serveur)', () => {
  it('une vente comptant baisse le stock et augmente la caisse', () => {
    const r = appliquerOperation(etat, { id: 'o1', type: 'vente_comptant', montant: 4500, lignes: [{ produit_id: 'p1', quantite: 2 }] });

    expect(r.products[0].qty).toBe(16);
    expect(r.products[0].soldCount).toBe(36);
    expect(r.caisseDuJour).toBe(73000);
  });

  it('un crédit utilise l’avoir d’abord et ne touche pas la caisse', () => {
    const r = appliquerOperation(etat, { id: 'o2', type: 'vente_credit', montant: 8000, client_id: 'c2' });

    expect(r.clients[1]).toMatchObject({ avoir: 0, debt: 3000 });
    expect(r.caisseDuJour).toBe(68500);
  });

  it('un paiement plus grand que la dette devient un avoir', () => {
    const r = appliquerOperation(etat, { id: 'o3', type: 'paiement_dette', montant: 35000, client_id: 'c1' });

    expect(r.clients[0]).toMatchObject({ debt: 0, avoir: 5000 });
    expect(r.caisseDuJour).toBe(103500);
  });
});

describe('opérations en attente', () => {
  it('apparaissent dans le Fil du jour avec la mention « En attente »', () => {
    const op = operationEnAttente({ id: 'o4', type: 'vente_comptant', montant: 2250, moyen_paiement: 'wave', lignes: [{ produit_id: 'p1', quantite: 1 }] }, [savon], []);

    expect(op.enAttente).toBe(true);
    expect(op.numeroRecu).toBe('En attente');
    expect(op.title).toBe('Vente • Savon Noir Pur');
  });

  it('sont rangées à part pour chaque compte et chaque boutique', () => {
    expect(cleStockage('file', 1, 7)).not.toBe(cleStockage('file', 2, 7));
    expect(cleStockage('file', 1, 7)).not.toBe(cleStockage('file', 1, 8));
  });
});


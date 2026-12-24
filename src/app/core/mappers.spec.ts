import { ApiOperation } from './api-types';
import { versOperation, versProduit } from './mappers';
import { ulid } from './ulid';

const operation = (champs: Partial<ApiOperation>): ApiOperation => ({
  id: '01JFZ0000000000000000000AA',
  numero_recu: 'SB-12',
  type: 'vente_comptant',
  montant: 4500,
  moyen_paiement: 'especes',
  variation_dette: 0,
  variation_avoir: 0,
  client: null,
  lignes: [],
  annule_operation_id: null,
  annulee: false,
  effectuee_le: '2026-12-24T15:12:00+00:00',
  synchronisee_le: '2026-12-24T15:12:01+00:00',
  ...champs,
});

describe('versOperation', () => {
  it('décrit une vente comptant avec ses articles', () => {
    const op = versOperation(
      operation({
        lignes: [{ id: 'l1', produit_id: 'p1', nom_produit: 'Savon Noir Pur', prix_unitaire: 2250, quantite: 2, total_ligne: 4500 }],
      }),
    );

    expect(op.type).toBe('sale');
    expect(op.title).toBe('Vente • Savon Noir Pur');
    expect(op.sub).toBe('Espèces • 2× Savon Noir Pur');
    expect(op.numeroRecu).toBe('SB-12');
  });

  it('range paiements et avoirs dans les entrées, annulations à part', () => {
    const client = { id: 'c1', nom: 'Moussa Ndiaye' };

    expect(versOperation(operation({ type: 'paiement_dette', moyen_paiement: 'wave', client })).title).toBe('Paiement • Moussa Ndiaye');
    expect(versOperation(operation({ type: 'depot_avoir', client })).type).toBe('pay');
    expect(versOperation(operation({ type: 'vente_credit', client, moyen_paiement: null })).type).toBe('credit');
    expect(versOperation(operation({ type: 'annulation' })).type).toBe('cancel');
  });
});

describe('versProduit', () => {
  it('donne une photo par défaut selon le nom du produit', () => {
    const produit = versProduit({
      id: 'p1', nom: 'Savon Noir Pur', prix: 2250, photo_url: null,
      quantite_stock: 18, nombre_vendus: 34, seuil_alerte: 3, presque_fini: false, actif: true,
    });

    expect(produit.img).toContain('savon');
    expect(produit.qty).toBe(18);
  });
});

describe('ulid', () => {
  it('produit des identifiants de 26 caractères, uniques et triés dans le temps', () => {
    const premier = ulid(1_700_000_000_000);
    const second = ulid(1_700_000_000_001);

    expect(premier).toMatch(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
    expect(premier).not.toBe(ulid(1_700_000_000_000));
    expect(premier < second).toBe(true);
  });
});

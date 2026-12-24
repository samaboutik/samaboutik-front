import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from './core/api';
import { OffersStore, offerPriceLabel } from './offers';

const API = 'http://api.test/api/v1';

describe('OffersStore', () => {
  let store: OffersStore;
  let serveur: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_URL, useValue: API }],
    });
    store = TestBed.inject(OffersStore);
    serveur = TestBed.inject(HttpTestingController);
  });

  afterEach(() => serveur.verify());

  it('affiche les offres de départ tant que l’API n’a pas répondu', () => {
    expect(store.enVente().map((o) => o.price)).toEqual([0, 5000, 12000]);
  });

  it('remplace les offres par celles de l’API, triées par prix', async () => {
    const chargement = store.chargerPublic();
    serveur.expectOne(`${API}/offres`).flush({
      data: [
        { id: 7, slug: 'pro', nom: 'Pro', accroche: null, prix_mensuel: 20000, avantages: ['Tout illimité'], mise_en_avant: true, active: true },
        { id: 1, slug: 'decouverte', nom: 'Découverte', accroche: 'Pour tester', prix_mensuel: 0, avantages: [], mise_en_avant: false, active: true },
      ],
    });
    await chargement;

    expect(store.enVente().map((o) => o.name)).toEqual(['Découverte', 'Pro']);
    expect(store.byId('7')?.featured).toBe(true);
    expect(store.priceLabel('7')).toBe('20 000 F/mois');
  });

  it('garde les offres de départ si le serveur ne répond pas', async () => {
    const chargement = store.chargerPublic();
    serveur.expectOne(`${API}/offres`).error(new ProgressEvent('error'), { status: 0 });
    await chargement;

    expect(store.enVente().length).toBe(3);
  });

  it('renvoie le message du serveur quand une suppression est refusée', async () => {
    const suppression = store.remove('2');
    serveur.expectOne(`${API}/admin/offres/2`).flush(
      { message: 'Impossible : 4 boutique(s) utilisent encore cette offre.' },
      { status: 422, statusText: 'Unprocessable Content' },
    );

    expect(await suppression).toBe('Impossible : 4 boutique(s) utilisent encore cette offre.');
  });

  it('affiche « Gratuit » pour un prix nul', () => {
    expect(offerPriceLabel(0)).toBe('Gratuit');
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth';
import { API_URL } from './core/api';
import { BoutikStore } from './store';

const API = 'http://api.test/api/v1';

describe('BoutikStore', () => {
  let serveur: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_URL, useValue: API }],
    });
    serveur = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    auth.session.set({
      jeton: 'jeton',
      utilisateur: {
        id: 1, nom: 'Awa', telephone: '77 450 12 88', email: null, role_plateforme: 'commercant',
        boutiques: [{
          id: 7, nom: 'Awa Beauté', nom_patron: 'Awa Diagne', ville: 'Diourbel', telephone: '77 450 12 88',
          logo_url: null, theme: 'kola', statut: 'active', fin_essai_le: null, role: 'gerant',
        }],
      },
    });
  });

  afterEach(() => serveur.verify());

  function repondreAuChargement(): void {
    serveur.expectOne(`${API}/boutiques/7`).flush({ data: auth.boutique() });
    serveur.expectOne(`${API}/boutiques/7/produits`).flush({
      data: [{ id: 'p1', nom: 'Savon Noir Pur', prix: 2250, photo_url: null, quantite_stock: 18, nombre_vendus: 34, seuil_alerte: 3, presque_fini: false, actif: true }],
    });
    serveur.expectOne(`${API}/boutiques/7/clients`).flush({ data: [] });
    serveur.expectOne(`${API}/boutiques/7/operations`).flush({ data: [] });
    serveur.expectOne(`${API}/boutiques/7/tableau-de-bord`).flush({ data: { caisse_du_jour: 68500 } });
  }

  it('charge les données de la boutique depuis l’API', async () => {
    const store = TestBed.inject(BoutikStore);

    const chargement = store.charger();
    repondreAuChargement();
    await chargement;

    expect(store.etat()).toBe('pret');
    expect(store.products()[0].name).toBe('Savon Noir Pur');
    expect(store.cashTotal()).toBe(68500);
    expect(store.shop().name).toBe('Awa Beauté');
  });

  it('ignore les réponses arrivées après une déconnexion et vide les données', async () => {
    const store = TestBed.inject(BoutikStore);
    TestBed.tick();

    const chargement = store.charger();
    auth.oublierSession();
    TestBed.tick();
    repondreAuChargement();
    await chargement;

    expect(store.products()).toEqual([]);
    expect(store.cashTotal()).toBe(0);
    expect(store.etat()).toBe('vide');
  });
});

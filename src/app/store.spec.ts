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
    localStorage.clear();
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
    serveur.expectOne(`${API}/boutiques/7`).flush({
      data: auth.boutique(),
      droits: {
        offre: { slug: 'boutique', nom: 'Boutique', prix_mensuel: 5000 }, source: 'abonnement', fin_le: '2026-12-31',
        fonctions: { export_excel: true }, limites: { produits: null }, consommation: { produits: 1 },
        abonnement: null, dernier_paiement: null,
      },
    });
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
    expect(store.droits()?.offre.nom).toBe('Boutique');
    expect(store.droits()?.source).toBe('abonnement');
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
  it('garde une vente faite sans réseau et l’envoie une seule fois au retour de la connexion', async () => {
    const store = TestBed.inject(BoutikStore);
    const chargement = store.charger();
    repondreAuChargement();
    await chargement;

    store.addToCart('p1');
    const vente = store.validateOperation();
    const envoi = serveur.expectOne(`${API}/boutiques/7/operations`);
    envoi.error(new ProgressEvent('error'), { status: 0 });
    await vente;

    expect(store.enAttente()).toBe(1);
    expect(store.enLigne()).toBe(false);
    expect(store.products()[0].qty).toBe(17);
    expect(store.cashTotal()).toBe(70750);
    expect(store.operations()[0].enAttente).toBe(true);
    const idVente = (envoi.request.body as { id: string }).id;

    const synchro = store.synchroniser();
    const renvoi = serveur.expectOne(`${API}/boutiques/7/operations`);
    expect((renvoi.request.body as { id: string }).id).toBe(idVente);
    renvoi.flush({ data: {} }, { status: 201, statusText: 'Created' });
    await synchro;

    expect(store.enAttente()).toBe(0);
  });

  it('sans la vente hors ligne dans l’offre, refuse la vente sans réseau, garde le panier et la renvoie avec le même identifiant', async () => {
    const store = TestBed.inject(BoutikStore);
    const chargement = store.charger();
    repondreAuChargement();
    await chargement;
    store.droits.set({ ...store.droits()!, fonctions: { ...store.droits()!.fonctions, hors_ligne: false } });

    store.addToCart('p1');
    const vente = store.validateOperation();
    const envoi = serveur.expectOne(`${API}/boutiques/7/operations`);
    envoi.error(new ProgressEvent('error'), { status: 0 });
    await vente;

    expect(store.enAttente()).toBe(0);
    expect(store.cart().length).toBe(1);
    expect(store.products()[0].qty).toBe(18);

    const nouvelEssai = store.validateOperation();
    const renvoi = serveur.expectOne(`${API}/boutiques/7/operations`);
    expect((renvoi.request.body as { id: string }).id).toBe((envoi.request.body as { id: string }).id);
    renvoi.flush({ data: { id: 'x', numero_recu: 'SB-1', type: 'vente_comptant', montant: 2250, moyen_paiement: 'especes', variation_dette: 0, variation_avoir: 0, client: null, lignes: [], annule_operation_id: null, effectuee_le: new Date().toISOString(), synchronisee_le: new Date().toISOString() } }, { status: 201, statusText: 'Created' });
    await nouvelEssai;
    serveur.match(() => true).forEach((r) => r.flush({ data: [] }));
  });

  it('met de côté une vente refusée par le serveur au moment de l’envoi', async () => {
    const store = TestBed.inject(BoutikStore);
    const chargement = store.charger();
    repondreAuChargement();
    await chargement;

    store.addToCart('p1');
    const vente = store.validateOperation();
    serveur.expectOne(`${API}/boutiques/7/operations`).error(new ProgressEvent('error'), { status: 0 });
    await vente;

    const synchro = store.synchroniser();
    serveur.expectOne(`${API}/boutiques/7/operations`).flush(
      { message: 'Cette boutique est suspendue : aucune opération ne peut être enregistrée.' },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await synchro;

    expect(store.enAttente()).toBe(0);
    expect(store.rejets()[0].message).toContain('suspendue');
  });
  it('efface la copie des données à la fin de la session mais garde les ventes à envoyer', async () => {
    const store = TestBed.inject(BoutikStore);
    TestBed.tick();
    const chargement = store.charger();
    repondreAuChargement();
    await chargement;

    store.addToCart('p1');
    const vente = store.validateOperation();
    serveur.expectOne(`${API}/boutiques/7/operations`).error(new ProgressEvent('error'), { status: 0 });
    await vente;
    const cles = () => [...Object.keys(localStorage), ...Object.keys(sessionStorage)];
    expect(cles().some((cle) => cle.includes('_donnees_1_7'))).toBe(true);

    auth.oublierSession();
    TestBed.tick();

    expect(cles().some((cle) => cle.includes('_donnees_'))).toBe(false);
    expect(cles().some((cle) => cle.includes('_file_1_7'))).toBe(true);
  });
  it('termine une vente acceptée même si la mise à jour qui suit échoue', async () => {
    const store = TestBed.inject(BoutikStore);
    const chargement = store.charger();
    repondreAuChargement();
    await chargement;

    store.addToCart('p1');
    const vente = store.validateOperation();
    serveur.expectOne(`${API}/boutiques/7/operations`).flush({
      data: { id: '01JFZ0000000000000000000AA', numero_recu: 'SB-1', type: 'vente_comptant', montant: 2250, moyen_paiement: 'especes', variation_dette: 0, variation_avoir: 0, client: null, lignes: [], annule_operation_id: null, annulee: false, effectuee_le: new Date().toISOString(), synchronisee_le: new Date().toISOString() },
    }, { status: 201, statusText: 'Created' });
    await vente;

    expect(store.cart()).toEqual([]);
    expect(store.lcdAmount()).toBe(0);
    expect(store.enAttente()).toBe(0);
    expect(store.lastSavedMessage()).toBe('Opération enregistrée');

    for (const chemin of ['', '/produits', '/clients', '/operations', '/tableau-de-bord']) {
      serveur.expectOne(`${API}/boutiques/7${chemin}`).error(new ProgressEvent('error'), { status: 0 });
    }
    await new Promise((fin) => setTimeout(fin));

    expect(store.enAttente()).toBe(0);
    expect(store.lastSavedMessage()).toBe('Opération enregistrée');
  });

  it('modifie le nom, le téléphone et la note d’un client sans toucher à sa dette', async () => {
    const store = TestBed.inject(BoutikStore);
    const chargement = store.charger();
    repondreAuChargement();
    await chargement;
    store.clients.set([{ id: 'c1', name: 'Moussa Ndiaye', phone: '77 412 30 10', note: '', debt: 30000, avoir: 0 }]);
    store.ouvrirModifClient('c1');

    const modification = store.modifierClient('c1', { name: 'Moussa Ndiaye Fall', phone: '77 412 30 99', note: 'Marché Ocass' });
    const requete = serveur.expectOne(`${API}/boutiques/7/clients/c1`);
    expect(requete.request.method).toBe('PATCH');
    expect(requete.request.body).toEqual({ nom: 'Moussa Ndiaye Fall', telephone: '77 412 30 99', note: 'Marché Ocass' });
    requete.flush({ data: { id: 'c1', nom: 'Moussa Ndiaye Fall', telephone: '77 412 30 99', note: 'Marché Ocass', dette: 30000, avoir: 0 } });

    expect(await modification).toBeNull();
    expect(store.clients()[0]).toMatchObject({ name: 'Moussa Ndiaye Fall', phone: '77 412 30 99', debt: 30000 });
    expect(store.clientEnModification()).toBeNull();
  });

  it('prépare la relance WhatsApp d’un client qui doit, seulement s’il a un numéro', () => {
    const store = TestBed.inject(BoutikStore);
    store.shop.set({ ...store.shop(), name: 'Awa Beauté' });

    const lien = store.lienRelance({ id: 'c1', name: 'Moussa Ndiaye', phone: '77 412 30 10', note: '', debt: 30000, avoir: 0 });
    expect(lien).toContain('https://wa.me/221774123010?text=');
    expect(decodeURIComponent(lien!.split('text=')[1])).toContain('il reste 30');
    expect(store.lienRelance({ id: 'c2', name: 'Sans numéro', phone: '', note: '', debt: 5000, avoir: 0 })).toBeNull();
    expect(store.lienRelance({ id: 'c3', name: 'Rien à payer', phone: '77 000 11 22', note: '', debt: 0, avoir: 0 })).toBeNull();
  });

  it('télécharge le fichier Excel, ou lit le message du serveur quand l’offre ne l’inclut pas', async () => {
    const store = TestBed.inject(BoutikStore);
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    const export1 = store.exporterExcel('2026-12-01', '2026-12-28');
    const requete = serveur.expectOne(`${API}/boutiques/7/export?du=2026-12-01&au=2026-12-28`);
    expect(requete.request.responseType).toBe('blob');
    requete.flush(new Blob(['xlsx']));
    expect(await export1).toBeNull();
    expect(clic).toHaveBeenCalled();

    const export2 = store.exporterExcel('2026-12-01', '2026-12-28');
    serveur.expectOne(`${API}/boutiques/7/export?du=2026-12-01&au=2026-12-28`).flush(
      new Blob([JSON.stringify({ message: 'L’export Excel : non inclus dans l’offre Découverte.' })]),
      { status: 422, statusText: 'Unprocessable Content' },
    );
    expect(await export2).toBe('L’export Excel : non inclus dans l’offre Découverte.');
    clic.mockRestore();
  });
});

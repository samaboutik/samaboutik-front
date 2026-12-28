import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../auth';
import { API_URL } from '../core/api';
import { AdminStore } from './admin-store';

const API = 'http://api.test/api/v1';

describe('AdminStore', () => {
  let serveur: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_URL, useValue: API }],
    });
    serveur = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    auth.session.set({
      jeton: 'jeton-admin',
      utilisateur: { id: 1, nom: 'Cheikh Ndiaye', telephone: null, email: 'admin@samaboutik.sn', role_plateforme: 'super_admin' },
    });
  });

  afterEach(() => serveur.verify());

  function repondre(boutiques: unknown[]): void {
    serveur.expectOne(`${API}/admin/tableau-de-bord`).flush({ data: { boutiques_actives: 4, revenus_mensuels: 27000, taux_encaissement: 77, volume_du_jour: 68500, ventes_du_jour: 3, demandes_en_attente: 1, repartition_offres: [] } });
    serveur.expectOne(`${API}/admin/statistiques`).flush({ data: { ventes_par_jour: [{ date: '2026-12-24', montant: 68500, ventes: 4 }], inscriptions_par_mois: [{ mois: '2026-12', boutiques: 6 }] } });
    serveur.expectOne(`${API}/admin/boutiques`).flush({ data: boutiques });
    serveur.expectOne(`${API}/admin/demandes`).flush({ data: [] });
    serveur.expectOne(`${API}/admin/demandes-boutiques`).flush({ data: [] });
    serveur.expectOne(`${API}/admin/paiements`).flush({ data: [] });
    serveur.expectOne(`${API}/admin/parametres`).flush({ data: { nom_admin: 'Cheikh Ndiaye', numero_wave: '77 000 00 00', numero_orange_money: '77 111 22 33' } });
    serveur.expectOne(`${API}/admin/offres`).flush({ data: [] });
  }

  const awaBeaute = {
    id: 1, nom: 'Awa Beauté', ville: 'Diourbel', nom_patron: 'Awa Diagne', telephone: '77 450 12 88', statut: 'active',
    offre: { id: 2, nom: 'Boutique', prix_mensuel: 5000 }, gerant: { nom: 'Awa Diagne', telephone: '77 450 12 88' },
    nombre_produits: 7, caisse_du_jour: 68500, derniere_synchro: null,
  };

  it('charge les boutiques et les chiffres de la plateforme', async () => {
    const admin = TestBed.inject(AdminStore);

    const chargement = admin.charger();
    repondre([awaBeaute]);
    await chargement;

    expect(admin.etat()).toBe('pret');
    const [boutique] = admin.shops();
    expect(boutique.name).toBe('Awa Beauté');
    expect(boutique.status).toBe('actif');
    expect(boutique.cashToday).toBe(68500);
    expect(boutique.plan).toBe('2');
    expect(admin.mrr()).toBe(27000);
    expect(admin.ventesParJour()[0].valeur).toBe(68500);
    expect(admin.inscriptionsParMois()[0].valeur).toBe(6);
  });

  it('ignore les réponses arrivées après une déconnexion', async () => {
    const admin = TestBed.inject(AdminStore);
    TestBed.tick();

    const chargement = admin.charger();
    auth.oublierSession();
    TestBed.tick();
    repondre([awaBeaute]);
    await chargement;

    expect(admin.shops()).toEqual([]);
    expect(admin.mrr()).toBe(0);
    expect(admin.etat()).toBe('vide');
  });

  it('ouvre la fiche d’une boutique et donne un nouveau code au gérant', async () => {
    const admin = TestBed.inject(AdminStore);
    const chargement = admin.charger();
    repondre([awaBeaute]);
    await chargement;

    const fiche = {
      boutique: awaBeaute,
      gerant: { nom: 'Awa Diagne', telephone: '77 450 12 88', actif: true, derniere_connexion: null, code_provisoire_en_cours: false, autres_boutiques: [] },
      chiffres: { volume_30_jours: 68500, ventes_30_jours: 4, clients: 5, dettes_clients: 72500, produits_stock_bas: 2 },
      ventes_par_jour: [{ date: '2026-12-24', montant: 68500, ventes: 4 }],
      abonnements: [],
      paiements: [],
      dernieres_operations: [],
    };

    admin.openShop(1);
    serveur.expectOne(`${API}/admin/boutiques/1`).flush({ data: fiche });
    serveur.expectOne(`${API}/admin/boutiques/1/droits`).flush({
      data: {
        droits: { offre: { slug: 'boutique', nom: 'Boutique', prix_mensuel: 5000 }, source: 'abonnement', fin_le: null, fonctions: {}, limites: {}, consommation: {} },
        exceptions: [], statut: 'active', fin_essai_le: null,
      },
    });
    await new Promise((fin) => setTimeout(fin));
    expect(admin.detailShop()?.name).toBe('Awa Beauté');
    expect(admin.fiche()?.chiffres.dettes_clients).toBe(72500);
    expect(admin.droitsBoutique()?.droits.offre.nom).toBe('Boutique');
    expect(admin.ficheVentes()[0].valeur).toBe(68500);

    const code = admin.nouveauCode(1);
    serveur.expectOne(`${API}/admin/boutiques/1/nouveau-code`).flush({ data: { nom: 'Awa Diagne', telephone: '77 450 12 88' }, code_provisoire: '123456' });
    await code;
    expect(admin.codeAAnnoncer()).toEqual({ boutique: 'Awa Beauté', telephone: '77 450 12 88', code: '123456' });
    serveur.expectOne(`${API}/admin/boutiques/1`).flush({ data: { ...fiche, gerant: { ...fiche.gerant, code_provisoire_en_cours: true } } });
    await new Promise((fin) => setTimeout(fin));
    expect(admin.fiche()?.gerant?.code_provisoire_en_cours).toBe(true);

    admin.showTab('boutiques');
    expect(admin.detailShopId()).toBeNull();
    expect(admin.fiche()).toBeNull();
  });
});


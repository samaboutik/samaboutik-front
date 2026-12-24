import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AssistantService, libelleEcran, lireNombre } from './assistant';
import { AuthService } from './auth';
import { API_URL } from './core/api';

const API = 'http://api.test/api/v1';

describe('AssistantService', () => {
  let serveur: HttpTestingController;
  let assistant: AssistantService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_URL, useValue: API }],
    });
    serveur = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).session.set({
      jeton: 'jeton',
      utilisateur: {
        id: 1, nom: 'Awa', telephone: '77 450 12 88', email: null, role_plateforme: 'commercant',
        boutiques: [{
          id: 7, nom: 'Awa Beauté', nom_patron: 'Awa Diagne', ville: 'Diourbel', telephone: '77 450 12 88',
          logo_url: null, theme: 'kola', statut: 'active', fin_essai_le: null, role: 'gerant',
        }],
      },
    });
    assistant = TestBed.inject(AssistantService);
    TestBed.tick();
  });

  afterEach(() => serveur.verify());

  it('montre la question tout de suite, puis la réponse calculée par l’API', async () => {
    const question = assistant.poser('a-racheter');
    expect(assistant.echanges()).toEqual([{ id: 1, question: 'a-racheter', libelle: 'Ce qui va manquer', reponse: null, suggestions: [], erreur: null }]);

    const reponse = {
      question: 'a-racheter', titre: 'Ce qui va manquer', reponse: '2 produits sont à racheter.', chiffre: '2 produits', note: null,
      elements: [{ libelle: 'Parfum Oud Royal', detail: 'Reste 1 · seuil d’alerte 3', valeur: 'Sous le seuil', alerte: false }],
      ecran: 'stock',
    };
    serveur.expectOne(`${API}/boutiques/7/assistant/a-racheter`).flush({ data: reponse });
    await question;

    expect(assistant.echanges()[0].reponse).toEqual(reponse);
    expect(libelleEcran('stock')).toBe('Ouvrir Mon stock');
  });

  it('affiche un message quand le serveur ne répond pas', async () => {
    const question = assistant.poser('dettes');
    serveur.expectOne(`${API}/boutiques/7/assistant/dettes`).error(new ProgressEvent('error'), { status: 0 });
    await question;

    expect(assistant.echanges()[0].erreur).toContain('Impossible de joindre le serveur');
    assistant.effacer();
    expect(assistant.echanges()).toEqual([]);
  });

  it('envoie une question écrite et propose des questions proches si elle n’est pas comprise', async () => {
    const question = assistant.ecrire('la météo de demain');
    const requete = serveur.expectOne(`${API}/boutiques/7/assistant/question`);
    expect(requete.request.body).toEqual({ texte: 'la météo de demain' });
    requete.flush({ data: { compris: false, reponse: null, suggestions: [{ id: 'dettes', libelle: 'Qui me doit ?' }] } });
    await question;

    expect(assistant.echanges()[0]).toMatchObject({ question: null, libelle: 'la météo de demain', reponse: null });
    expect(assistant.echanges()[0].suggestions.map((s) => s.id)).toEqual(['dettes']);
  });

  it('charge les conseils du jour à l’ouverture, sans bloquer si le réseau manque', async () => {
    assistant.ouvrir();
    serveur.expectOne(`${API}/boutiques/7/assistant/conseils`).flush({
      data: [{ ton: 'alerte', texte: 'Savon Noir Pur sera fini dans environ 2 jours.', question: 'a-racheter', libelle: 'Ce qui va manquer' }],
    });
    await new Promise((fin) => setTimeout(fin));
    expect(assistant.ouvert()).toBe(true);
    expect(assistant.conseils()[0].question).toBe('a-racheter');

    const rechargement = assistant.chargerConseils();
    serveur.expectOne(`${API}/boutiques/7/assistant/conseils`).error(new ProgressEvent('error'), { status: 0 });
    await rechargement;
    expect(assistant.conseils().length).toBe(1);
  });

  it('fait le changement de stock seulement après la confirmation', async () => {
    const question = assistant.ecrire('j’ai reçu 20 karité');
    const action = { type: 'stock', produit_id: 'p2', produit: 'Crème Karité 250g', quantite: 20, avant: 2, apres: 22 };
    serveur.expectOne(`${API}/boutiques/7/assistant/question`).flush({
      data: { compris: true, suggestions: [], reponse: { question: 'action', titre: 'Crème Karité 250g', reponse: 'Ajouter 20… Je confirme ?', chiffre: null, note: null, elements: [], ecran: null, action } },
    });
    await question;
    const echange = assistant.echanges()[0];
    expect(echange.etat).toBe('a-confirmer');
    expect(assistant.actionEnAttente()).toBe(true);

    const confirmation = assistant.confirmer(echange);
    const mouvement = serveur.expectOne(`${API}/boutiques/7/produits/p2/mouvements`);
    expect(mouvement.request.body).toMatchObject({ quantite: 20, motif: 'reassort' });
    mouvement.flush({ produit: { id: 'p2', nom: 'Crème Karité 250g', prix: 7500, photo_url: null, quantite_stock: 22, nombre_vendus: 28, seuil_alerte: 3, presque_fini: false, actif: true } });
    await confirmation;

    expect(assistant.echanges()[0]).toMatchObject({ etat: 'fait', resultat: 'C’est fait : le stock de Crème Karité 250g est maintenant à 22.' });
  });

  it('ajoute un produit pas à pas, sans rien envoyer avant la confirmation', () => {
    assistant.commencerProduit();
    expect(assistant.parcours()?.etape).toBe('nom');

    void assistant.ecrire('Beurre de karité');
    void assistant.ecrire('deux mille');
    expect(assistant.parcours()?.etape).toBe('prix');
    void assistant.ecrire('2 500 F');
    void assistant.ecrire('12');
    assistant.garderLeSeuil();
    expect(assistant.parcours()?.etape).toBe('photo');
    assistant.choisirPhoto(null);

    expect(assistant.parcours()).toBeNull();
    const recap = assistant.echanges().at(-1);
    expect(recap?.etat).toBe('a-confirmer');
    expect(recap?.reponse?.action).toEqual({ type: 'nouveau-produit', nom: 'Beurre de karité', prix: 2500, quantite: 12, seuil: 3, photo: null });

    assistant.annuler(recap!);
    expect(assistant.echanges().at(-1)?.etat).toBe('annule');
    serveur.expectNone(`${API}/boutiques/7/produits`);
  });

  it('lit les nombres écrits avec des espaces ou une unité', () => {
    expect(lireNombre('2 500 F')).toBe(2500);
    expect(lireNombre('12')).toBe(12);
    expect(lireNombre('deux mille')).toBeNull();
  });
});

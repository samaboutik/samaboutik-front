import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../auth';
import { API_URL } from './api';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let serveur: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'connexion', children: [] }]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: 'http://api.test/api/v1' },
      ],
    });
    http = TestBed.inject(HttpClient);
    serveur = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    auth.session.set({
      jeton: 'jeton-de-test',
      utilisateur: { id: 1, nom: 'Awa', telephone: '77 450 12 88', email: null, role_plateforme: 'commercant' },
    });
  });

  afterEach(() => serveur.verify());

  it('ajoute le jeton aux appels de l’API seulement', () => {
    http.get('http://api.test/api/v1/moi').subscribe();
    http.get('https://ailleurs.example/donnees').subscribe();

    expect(serveur.expectOne('http://api.test/api/v1/moi').request.headers.get('Authorization')).toBe('Bearer jeton-de-test');
    expect(serveur.expectOne('https://ailleurs.example/donnees').request.headers.has('Authorization')).toBe(false);
  });

  it('demande au service worker de laisser passer les appels de l’API', () => {
    http.get('http://api.test/api/v1/moi').subscribe();

    expect(serveur.expectOne('http://api.test/api/v1/moi').request.headers.get('ngsw-bypass')).toBe('true');
  });

  it('ferme la session quand l’API répond « non connecté »', () => {
    http.get('http://api.test/api/v1/moi').subscribe({ error: () => undefined });

    serveur.expectOne('http://api.test/api/v1/moi').flush({ message: 'Connectez-vous pour continuer.' }, { status: 401, statusText: 'Unauthorized' });

    expect(auth.session()).toBeNull();
  });
});

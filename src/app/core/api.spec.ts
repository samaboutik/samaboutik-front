import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL, ApiService, PingReponse } from './api';

describe('ApiService', () => {
  let api: ApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: 'http://127.0.0.1:8001/api/v1/' },
      ],
    });
    api = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('construit les adresses sans double barre oblique', () => {
    expect(api.url('/clients')).toBe('http://127.0.0.1:8001/api/v1/clients');
  });

  it('appelle la route ping de l’API', () => {
    let reponse: PingReponse | undefined;
    api.ping().subscribe((r) => (reponse = r));

    const requete = http.expectOne('http://127.0.0.1:8001/api/v1/ping');
    expect(requete.request.method).toBe('GET');
    requete.flush({ app: 'SamaBoutik', ok: true });

    expect(reponse).toEqual({ app: 'SamaBoutik', ok: true });
  });
});

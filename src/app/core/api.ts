import { HttpClient } from '@angular/common/http';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Adresse de base de l'API Laravel (ex. http://127.0.0.1:8001/api/v1). */
export const API_URL = new InjectionToken<string>('API_URL', {
  providedIn: 'root',
  factory: () => environment.apiUrl,
});

export interface PingReponse {
  app: string;
  ok: boolean;
}

/** Point d'entrée unique vers l'API SamaBoutik. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_URL);

  /** Construit l'adresse complète d'une route de l'API. */
  url(chemin: string): string {
    return `${this.baseUrl.replace(/\/+$/, '')}/${chemin.replace(/^\/+/, '')}`;
  }

  /** Vérifie que l'API répond. */
  ping(): Observable<PingReponse> {
    return this.http.get<PingReponse>(this.url('ping'));
  }
}

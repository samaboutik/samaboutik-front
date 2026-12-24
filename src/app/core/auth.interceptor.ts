import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth';
import { API_URL } from './api';

/**
 * Ajoute le jeton de connexion aux appels de l'API.
 * Si l'API répond « non connecté » (jeton expiré ou compte désactivé), la session est fermée.
 */
export const authInterceptor: HttpInterceptorFn = (requete, suivant) => {
  const baseUrl = inject(API_URL);
  if (!requete.url.startsWith(baseUrl)) {
    return suivant(requete);
  }

  const auth = inject(AuthService);
  const router = inject(Router);
  const jeton = auth.jeton();

  const avecJeton = requete.clone({
    setHeaders: { Accept: 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
  });

  return suivant(avecJeton).pipe(
    catchError((erreur: unknown) => {
      if (erreur instanceof HttpErrorResponse && erreur.status === 401 && jeton !== null) {
        auth.oublierSession();
        void router.navigateByUrl('/connexion');
      }
      return throwError(() => erreur);
    }),
  );
};

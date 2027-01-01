import { HttpErrorResponse } from '@angular/common/http';

/**
 * L'appel n'a pas pu joindre le serveur : pas de réseau, ou réponse 504 vide fabriquée par le service worker
 * (les vraies erreurs du serveur ou de l'hébergeur ont un contenu).
 */
export function estErreurReseau(erreur: unknown): boolean {
  if (!(erreur instanceof HttpErrorResponse)) return false;
  return erreur.status === 0 || (erreur.status === 504 && (erreur.error === null || erreur.error === ''));
}

/** Traduit une erreur d'appel à l'API en phrase à montrer à l'utilisateur. */
export function messageErreur(erreur: unknown): string {
  if (!(erreur instanceof HttpErrorResponse)) {
    return 'Une erreur inattendue est survenue. Réessayez.';
  }

  if (estErreurReseau(erreur)) {
    return 'Impossible de joindre le serveur. Vérifiez votre connexion internet.';
  }

  const corps = erreur.error as { message?: unknown; errors?: Record<string, string[]> } | null;
  const premiereErreur = corps?.errors ? Object.values(corps.errors)[0]?.[0] : undefined;
  if (typeof premiereErreur === 'string') {
    return premiereErreur;
  }

  if (typeof corps?.message === 'string' && corps.message !== '') {
    return corps.message;
  }

  return erreur.status >= 500
    ? 'Le serveur a rencontré un problème. Réessayez dans un instant.'
    : 'La demande a été refusée.';
}

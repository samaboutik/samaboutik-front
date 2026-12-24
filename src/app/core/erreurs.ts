import { HttpErrorResponse } from '@angular/common/http';

/** Traduit une erreur d'appel à l'API en phrase à montrer à l'utilisateur. */
export function messageErreur(erreur: unknown): string {
  if (!(erreur instanceof HttpErrorResponse)) {
    return 'Une erreur inattendue est survenue. Réessayez.';
  }

  if (erreur.status === 0) {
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

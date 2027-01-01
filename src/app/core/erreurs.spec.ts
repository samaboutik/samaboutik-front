import { HttpErrorResponse } from '@angular/common/http';
import { estErreurReseau, messageErreur } from './erreurs';

describe('erreurs', () => {
  it('une réponse 504 vide (fabriquée par le service worker sans réseau) compte comme une erreur réseau', () => {
    const erreur = new HttpErrorResponse({ status: 504, statusText: 'Gateway Timeout', error: null });

    expect(estErreurReseau(erreur)).toBe(true);
    expect(messageErreur(erreur)).toBe('Impossible de joindre le serveur. Vérifiez votre connexion internet.');
  });

  it('une vraie erreur du serveur reste une erreur du serveur', () => {
    const erreur = new HttpErrorResponse({ status: 500, error: { message: 'Server Error' } });
    const passerelle = new HttpErrorResponse({ status: 504, error: '<html>Gateway Timeout</html>' });

    expect(estErreurReseau(erreur)).toBe(false);
    expect(estErreurReseau(passerelle)).toBe(false);
  });

  it('sans réseau du tout, c’est une erreur réseau', () => {
    expect(estErreurReseau(new HttpErrorResponse({ status: 0 }))).toBe(true);
  });
});

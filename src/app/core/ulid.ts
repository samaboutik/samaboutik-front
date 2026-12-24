const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Identifiant unique créé sur l'appareil (format ULID, accepté par l'API).
 * Une opération renvoyée deux fois avec le même identifiant n'est enregistrée qu'une fois.
 */
export function ulid(maintenant: number = Date.now()): string {
  let temps = '';
  let reste = maintenant;
  for (let i = 0; i < 10; i++) {
    temps = ALPHABET[reste % 32] + temps;
    reste = Math.floor(reste / 32);
  }

  const octets = crypto.getRandomValues(new Uint8Array(16));
  let aleatoire = '';
  for (const octet of octets) {
    aleatoire += ALPHABET[octet % 32];
  }

  return temps + aleatoire;
}

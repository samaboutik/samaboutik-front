/** Numéro WhatsApp de l'équipe SamaBoutik (format international, sans + ni espaces). */
export const CONTACT_WHATSAPP = '221785830419';
/** Le même numéro, tel qu'il est affiché sur le site. */
export const CONTACT_WHATSAPP_LABEL = '+221 78 583 04 19';

export function whatsAppUrl(lines: readonly string[]): string {
  return `https://wa.me/${CONTACT_WHATSAPP}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * Numéro sénégalais au format WhatsApp (221 suivi des 9 chiffres), ou null s'il n'en a pas l'air.
 * Accepte « 77 412 30 10 », « 774123010 », « +221 77 412 30 10 » ou « 00221… ».
 */
export function numeroWhatsApp(telephone: string | null | undefined): string | null {
  let chiffres = (telephone ?? '').replace(/\D/g, '');
  if (chiffres.startsWith('00')) chiffres = chiffres.slice(2);
  if (chiffres.length === 9) chiffres = `221${chiffres}`;
  return /^221[0-9]{9}$/.test(chiffres) ? chiffres : null;
}

/** Lien qui ouvre WhatsApp avec le message prêt : vers ce numéro, ou au choix du contact si aucun numéro. */
export function lienWhatsApp(numero: string | null, texte: string): string {
  return `https://wa.me/${numero ?? ''}?text=${encodeURIComponent(texte)}`;
}

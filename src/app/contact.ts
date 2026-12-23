/** Numéro WhatsApp de l'équipe SamaBoutik (format international, sans + ni espaces). */
export const CONTACT_WHATSAPP = '221770000000';
/** Le même numéro, tel qu'il est affiché sur le site. */
export const CONTACT_WHATSAPP_LABEL = '+221 77 000 00 00';

export function whatsAppUrl(lines: readonly string[]): string {
  return `https://wa.me/${CONTACT_WHATSAPP}?text=${encodeURIComponent(lines.join('\n'))}`;
}

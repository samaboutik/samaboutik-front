/** Fonctions et limites qu'une offre peut contenir (mêmes clés et libellés que le serveur). */

export interface DroitsOffre {
  fonctions: Record<string, boolean>;
  /** null = illimité */
  limites: Record<string, number | null>;
}

export const FONCTIONS: readonly { cle: string; libelle: string }[] = [
  { cle: 'photos_produits', libelle: 'Photos des produits' },
  { cle: 'recu_whatsapp', libelle: 'Reçu partagé sur WhatsApp' },
  { cle: 'relance_dettes', libelle: 'Relance des dettes sur WhatsApp' },
  { cle: 'hors_ligne', libelle: 'Vente sans réseau' },
  { cle: 'assistant_complet', libelle: 'Questions écrites et actions de l’assistant' },
  { cle: 'logo_recus', libelle: 'Logo et couleur sur les reçus' },
  { cle: 'export_excel', libelle: 'Export Excel' },
  { cle: 'comparaison_boutiques', libelle: 'Comparaison entre boutiques' },
];

/** Les caissiers ne sont pas encore utilisés : la limite existe côté serveur mais n'est pas proposée. */
export const LIMITES: readonly { cle: string; libelle: string }[] = [
  { cle: 'boutiques', libelle: 'Boutiques' },
  { cle: 'produits', libelle: 'Produits' },
  { cle: 'clients_avec_dette', libelle: 'Clients avec une dette' },
  { cle: 'appareils', libelle: 'Appareils connectés' },
  { cle: 'jours_historique', libelle: 'Jours d’historique' },
];

export function libelleDroit(cle: string): string {
  return [...FONCTIONS, ...LIMITES].find((d) => d.cle === cle)?.libelle ?? cle;
}

export function estUneFonction(cle: string): boolean {
  return FONCTIONS.some((f) => f.cle === cle);
}

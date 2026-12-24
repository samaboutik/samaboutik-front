/** Un point d'un graphique à une seule série. */
export interface PointGraphique {
  /** Libellé court sur l'axe (ex. « 24 déc. ») */
  libelle: string;
  /** Libellé complet dans la bulle (ex. « mardi 24 décembre ») */
  detail: string;
  valeur: number;
}

/** Maximum « rond » de l'axe et ses graduations (0 compris), pour 4 intervalles. */
export function graduations(maximum: number, intervalles = 4): number[] {
  if (maximum <= 0) return Array.from({ length: intervalles + 1 }, (_, i) => i);
  const brut = maximum / intervalles;
  const ordre = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * ordre).find((p) => p >= brut) ?? 10 * ordre;
  const pasEntier = Math.max(1, pas);
  return Array.from({ length: intervalles + 1 }, (_, i) => i * pasEntier);
}

/** 1 284 → « 1,3K », 68 500 → « 69K », 1 200 000 → « 1,2M » (graduations des axes). */
export function compact(valeur: number): string {
  const absolu = Math.abs(valeur);
  if (absolu >= 1_000_000) return `${(valeur / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}M`;
  if (absolu >= 10_000) return `${Math.round(valeur / 1000)}K`;
  if (absolu >= 1000) return `${(valeur / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}K`;
  return valeur.toLocaleString('fr-FR');
}

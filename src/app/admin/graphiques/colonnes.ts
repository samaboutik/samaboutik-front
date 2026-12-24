import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { PointGraphique, compact, graduations } from './echelle';

const L = 360;
const H = 200;
const MARGE = { gauche: 32, droite: 8, haut: 20, bas: 26 };
const EPAISSEUR_MAX = 24;
const ARRONDI = 4;

/**
 * Colonnes d'une seule série (≤ 24 px, bout arrondi de 4 px, base droite).
 * Survol ou focus : bulle avec la valeur. La dernière colonne (période en cours) est annotée.
 */
@Component({
  selector: 'app-colonnes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="relative">
      <svg [attr.viewBox]="'0 0 ' + largeur + ' ' + hauteur" class="w-full h-auto block" role="img" [attr.aria-label]="titre() + ' : ' + resume()">
        @for (t of axe(); track t) {
          <line [attr.x1]="marge.gauche" [attr.x2]="largeur - marge.droite" [attr.y1]="y(t)" [attr.y2]="y(t)" stroke="var(--border)" stroke-width="1" />
          <text [attr.x]="marge.gauche - 6" [attr.y]="y(t) + 4" text-anchor="end" font-size="11" fill="var(--ink-muted)" class="tabular">{{ compact(t) }}</text>
        }
        @for (c of colonnes(); track c.i) {
          <g
            tabindex="0"
            class="outline-none cursor-default"
            [attr.aria-label]="c.detail + ' : ' + formater()(c.valeur)"
            (pointerenter)="survol.set(c.i)"
            (pointerleave)="survol.set(null)"
            (focus)="survol.set(c.i)"
            (blur)="survol.set(null)"
          >
            <rect [attr.x]="c.bande" [attr.y]="marge.haut" [attr.width]="c.largeurBande" [attr.height]="hauteur - marge.haut - marge.bas" fill="transparent" />
            <path [attr.d]="c.chemin" fill="var(--primary)" [attr.fill-opacity]="survol() === null || survol() === c.i ? 1 : 0.45" />
            <text [attr.x]="c.centre" [attr.y]="hauteur - 8" text-anchor="middle" font-size="11" fill="var(--ink-muted)">{{ c.libelle }}</text>
          </g>
        }
        @if (derniere(); as d) {
          <text [attr.x]="d.centre" [attr.y]="d.haut - 6" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">{{ d.valeur }}</text>
        }
      </svg>
      @if (colonneSurvolee(); as c) {
        <div
          class="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 shadow-md text-xs whitespace-nowrap"
          [style.left.%]="(c.centre / largeur) * 100"
          role="status"
        >
          <div class="text-[var(--ink-muted)]">{{ c.detail }}</div>
          <div class="font-extrabold text-sm text-[var(--ink)]">{{ formater()(c.valeur) }}</div>
        </div>
      }
    </div>
    <details class="mt-2 text-xs">
      <summary class="cursor-pointer font-bold text-[var(--ink-muted)] hover:text-[var(--ink)]">Voir les données</summary>
      <table class="mt-2 w-full text-left border-collapse rounded-[10px] border border-[var(--border)]">
        <tbody>
          @for (p of points(); track $index) {
            <tr class="border-t border-[var(--border)] first:border-t-0"><td class="py-1.5 px-3">{{ p.detail }}</td><td class="py-1.5 px-3 text-right tabular">{{ formater()(p.valeur) }}</td></tr>
          }
        </tbody>
      </table>
    </details>
  `,
})
export class Colonnes {
  readonly points = input.required<PointGraphique[]>();
  readonly titre = input('Valeur');
  readonly formater = input<(valeur: number) => string>((valeur) => valeur.toLocaleString('fr-FR'));

  readonly largeur = L;
  readonly hauteur = H;
  readonly marge = MARGE;
  readonly compact = compact;
  readonly survol = signal<number | null>(null);

  readonly axe = computed(() => graduations(Math.max(0, ...this.points().map((p) => p.valeur))));
  private readonly maxAxe = computed(() => this.axe()[this.axe().length - 1] || 1);

  readonly colonnes = computed(() => {
    const n = Math.max(1, this.points().length);
    const largeurBande = (L - MARGE.gauche - MARGE.droite) / n;
    const epaisseur = Math.min(EPAISSEUR_MAX, largeurBande * 0.6);
    const base = H - MARGE.bas;
    return this.points().map((p, i) => {
      const bande = MARGE.gauche + i * largeurBande;
      const centre = bande + largeurBande / 2;
      const haut = this.y(p.valeur);
      return { i, bande, largeurBande, centre, haut, valeur: p.valeur, libelle: p.libelle, detail: p.detail, chemin: this.chemin(centre - epaisseur / 2, haut, epaisseur, base) };
    });
  });

  readonly derniere = computed(() => {
    const liste = this.colonnes();
    return liste.length ? liste[liste.length - 1] : null;
  });

  readonly colonneSurvolee = computed(() => {
    const i = this.survol();
    return i === null ? null : (this.colonnes()[i] ?? null);
  });

  readonly resume = computed(() => this.points().map((p) => `${p.detail} ${this.formater()(p.valeur)}`).join(', '));

  y(valeur: number): number {
    return H - MARGE.bas - (valeur / this.maxAxe()) * (H - MARGE.haut - MARGE.bas);
  }

  /** Colonne au bout arrondi de 4 px, posée à plat sur la ligne de base. */
  private chemin(x: number, haut: number, largeur: number, base: number): string {
    const hauteur = base - haut;
    if (hauteur <= 0) return '';
    const r = Math.min(ARRONDI, hauteur, largeur / 2);
    return `M${x} ${base} V${haut + r} Q${x} ${haut} ${x + r} ${haut} H${x + largeur - r} Q${x + largeur} ${haut} ${x + largeur} ${haut + r} V${base} Z`;
  }
}

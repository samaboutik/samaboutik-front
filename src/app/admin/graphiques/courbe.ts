import { ChangeDetectionStrategy, Component, ElementRef, computed, input, signal, viewChild } from '@angular/core';
import { PointGraphique, compact, graduations } from './echelle';

const L = 640;
const H = 220;
const MARGE = { gauche: 44, droite: 64, haut: 16, bas: 28 };

/**
 * Courbe d'une seule série dans le temps (ligne 2 px, voile à 10 %, point final annoté).
 * Survol ou flèches du clavier : réticule et bulle avec la valeur du jour. Tableau des données à côté.
 */
@Component({
  selector: 'app-courbe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="relative">
      <svg
        #zone
        [attr.viewBox]="'0 0 ' + largeur + ' ' + hauteur"
        class="w-full h-auto block outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-[12px]"
        role="img"
        [attr.aria-label]="titre() + ' : ' + resume()"
        tabindex="0"
        (pointermove)="survoler($event)"
        (pointerleave)="survol.set(null)"
        (keydown.arrowleft)="deplacer(-1, $event)"
        (keydown.arrowright)="deplacer(1, $event)"
        (blur)="survol.set(null)"
      >
        @for (t of axe(); track t) {
          <line [attr.x1]="marge.gauche" [attr.x2]="largeur - marge.droite" [attr.y1]="y(t)" [attr.y2]="y(t)" stroke="var(--border)" stroke-width="1" />
          <text [attr.x]="marge.gauche - 8" [attr.y]="y(t) + 4" text-anchor="end" font-size="11" fill="var(--ink-muted)" class="tabular">{{ compact(t) }}</text>
        }
        @for (p of reperes(); track p.i) {
          <text [attr.x]="x(p.i)" [attr.y]="hauteur - 8" text-anchor="middle" font-size="11" fill="var(--ink-muted)">{{ p.libelle }}</text>
        }
        <path [attr.d]="aire()" fill="var(--primary)" fill-opacity="0.1" />
        <path [attr.d]="ligne()" fill="none" stroke="var(--primary)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
        @if (dernier(); as d) {
          <circle [attr.cx]="x(d.i)" [attr.cy]="y(d.valeur)" r="4" fill="var(--primary)" stroke="var(--surface)" stroke-width="2" />
          <text [attr.x]="x(d.i) + 10" [attr.y]="y(d.valeur) + 4" font-size="12" font-weight="700" fill="var(--ink)">{{ compact(d.valeur) }}</text>
        }
        @if (pointSurvole(); as s) {
          <line [attr.x1]="x(s.i)" [attr.x2]="x(s.i)" [attr.y1]="marge.haut" [attr.y2]="hauteur - marge.bas" stroke="var(--ink-muted)" stroke-width="1" />
          <circle [attr.cx]="x(s.i)" [attr.cy]="y(s.valeur)" r="5" fill="var(--primary)" stroke="var(--surface)" stroke-width="2" />
        }
      </svg>
      @if (pointSurvole(); as s) {
        <div
          class="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 shadow-md text-xs whitespace-nowrap"
          [style.left.%]="(x(s.i) / largeur) * 100"
          role="status"
        >
          <div class="text-[var(--ink-muted)]">{{ s.detail }}</div>
          <div class="font-extrabold text-sm text-[var(--ink)]">{{ formater()(s.valeur) }}</div>
        </div>
      }
    </div>
    <details class="mt-2 text-xs">
      <summary class="cursor-pointer font-bold text-[var(--ink-muted)] hover:text-[var(--ink)]">Voir les données</summary>
      <div class="mt-2 max-h-56 overflow-auto rounded-[10px] border border-[var(--border)]">
        <table class="w-full text-left border-collapse">
          <thead><tr class="bg-[var(--muted-bg)] text-[var(--ink-muted)]"><th class="py-1.5 px-3">Jour</th><th class="py-1.5 px-3 text-right">{{ titre() }}</th></tr></thead>
          <tbody>
            @for (p of points(); track $index) {
              <tr class="border-t border-[var(--border)]"><td class="py-1.5 px-3">{{ p.detail }}</td><td class="py-1.5 px-3 text-right tabular">{{ formater()(p.valeur) }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </details>
  `,
})
export class Courbe {
  readonly points = input.required<PointGraphique[]>();
  readonly titre = input('Valeur');
  readonly formater = input<(valeur: number) => string>((valeur) => valeur.toLocaleString('fr-FR'));

  readonly largeur = L;
  readonly hauteur = H;
  readonly marge = MARGE;
  readonly compact = compact;
  readonly survol = signal<number | null>(null);
  private readonly zone = viewChild.required<ElementRef<SVGSVGElement>>('zone');

  readonly axe = computed(() => graduations(Math.max(0, ...this.points().map((p) => p.valeur))));
  private readonly maxAxe = computed(() => this.axe()[this.axe().length - 1] || 1);

  /** Un libellé de date environ tous les 7 jours, toujours le dernier. */
  readonly reperes = computed(() => {
    const n = this.points().length;
    return this.points()
      .map((p, i) => ({ i, libelle: p.libelle }))
      .filter(({ i }) => i === n - 1 || (n - 1 - i) % 7 === 0);
  });

  readonly ligne = computed(() => this.points().map((p, i) => `${i ? 'L' : 'M'}${this.x(i)} ${this.y(p.valeur)}`).join(' '));
  readonly aire = computed(() => {
    const n = this.points().length;
    if (n === 0) return '';
    const bas = H - MARGE.bas;
    return `${this.ligne()} L${this.x(n - 1)} ${bas} L${this.x(0)} ${bas} Z`;
  });
  readonly dernier = computed(() => {
    const n = this.points().length;
    return n ? { i: n - 1, valeur: this.points()[n - 1].valeur } : null;
  });
  readonly pointSurvole = computed(() => {
    const i = this.survol();
    const p = i === null ? undefined : this.points()[i];
    return p && i !== null ? { i, valeur: p.valeur, detail: p.detail } : null;
  });
  readonly resume = computed(() => {
    const valeurs = this.points().map((p) => p.valeur);
    const total = valeurs.reduce((s, v) => s + v, 0);
    return `${valeurs.length} jours, total ${this.formater()(total)}, dernier jour ${this.formater()(valeurs[valeurs.length - 1] ?? 0)}`;
  });

  x(i: number): number {
    const n = Math.max(1, this.points().length - 1);
    return MARGE.gauche + (i / n) * (L - MARGE.gauche - MARGE.droite);
  }

  y(valeur: number): number {
    return H - MARGE.bas - (valeur / this.maxAxe()) * (H - MARGE.haut - MARGE.bas);
  }

  survoler(evenement: PointerEvent): void {
    const zone = this.zone().nativeElement.getBoundingClientRect();
    const xSvg = ((evenement.clientX - zone.left) / zone.width) * L;
    const n = this.points().length;
    const ratio = (xSvg - MARGE.gauche) / (L - MARGE.gauche - MARGE.droite);
    this.survol.set(Math.min(n - 1, Math.max(0, Math.round(ratio * (n - 1)))));
  }

  deplacer(sens: number, evenement: Event): void {
    evenement.preventDefault();
    const n = this.points().length;
    const actuel = this.survol() ?? n - 1;
    this.survol.set(Math.min(n - 1, Math.max(0, actuel + sens)));
  }
}

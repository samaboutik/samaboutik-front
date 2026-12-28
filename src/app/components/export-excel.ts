import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { BoutikStore } from '../store';

type Periode = 'mois' | 'mois-dernier' | '7-jours' | '30-jours' | 'choix';

function jour(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Bornes de chaque période proposée (YYYY-MM-DD). */
function bornes(periode: Exclude<Periode, 'choix'>): { du: string; au: string } {
  const aujourdhui = new Date();
  const a = aujourdhui.getFullYear();
  const m = aujourdhui.getMonth();
  switch (periode) {
    case 'mois':
      return { du: jour(new Date(a, m, 1)), au: jour(aujourdhui) };
    case 'mois-dernier':
      return { du: jour(new Date(a, m - 1, 1)), au: jour(new Date(a, m, 0)) };
    case '7-jours':
      return { du: jour(new Date(a, m, aujourdhui.getDate() - 6)), au: jour(aujourdhui) };
    case '30-jours':
      return { du: jour(new Date(a, m, aujourdhui.getDate() - 29)), au: jour(aujourdhui) };
  }
}

/** Export Excel de la boutique (gérant) : résumé, ventes de la période, clients et stock. */
@Component({
  selector: 'app-export-excel',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px] lg:rounded-xl p-4 lg:p-5 flex flex-col gap-3" aria-labelledby="exportTitre">
      <div class="flex items-start gap-3">
        <span class="w-10 h-10 rounded-[10px] bg-[var(--secondary-soft)] text-[var(--secondary-dark)] grid place-items-center shrink-0" aria-hidden="true">
          <mat-icon class="mat-icon-md">table_view</mat-icon>
        </span>
        <div class="min-w-0">
          <h2 id="exportTitre" class="m-0 font-display font-extrabold text-base text-[var(--ink)]">Exporter mes données</h2>
          <p class="m-0 text-[13px] text-[var(--ink-muted)]">Un fichier Excel avec le résumé, toutes les ventes de la période, vos clients et votre stock.</p>
        </div>
      </div>

      @if (!store.exportInclus()) {
        <p class="m-0 flex items-center gap-2 rounded-[10px] border-2 border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[13px] font-semibold text-[var(--ink-muted)]">
          <mat-icon class="mat-icon-sm shrink-0" aria-hidden="true">lock</mat-icon>
          L’export Excel est inclus dans l’offre Boutique.
        </p>
      } @else {
        <div class="flex flex-wrap items-end gap-2.5">
          <label class="flex flex-col gap-1 text-xs font-extrabold uppercase text-[var(--ink-muted)]">
            Période
            <select
              class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[14px] font-semibold normal-case focus:border-[var(--secondary)] focus:outline-none"
              [value]="periode()"
              (change)="periode.set($any($event.target).value)"
            >
              <option value="mois">Ce mois-ci</option>
              <option value="mois-dernier">Le mois dernier</option>
              <option value="7-jours">Les 7 derniers jours</option>
              <option value="30-jours">Les 30 derniers jours</option>
              <option value="choix">Choisir les dates</option>
            </select>
          </label>
          @if (periode() === 'choix') {
            <label class="flex flex-col gap-1 text-xs font-extrabold uppercase text-[var(--ink-muted)]">
              Du
              <input type="date" [max]="aujourdhui" class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[14px] font-semibold focus:border-[var(--secondary)] focus:outline-none" [value]="du()" (input)="du.set($any($event.target).value)" />
            </label>
            <label class="flex flex-col gap-1 text-xs font-extrabold uppercase text-[var(--ink-muted)]">
              Au
              <input type="date" [max]="aujourdhui" class="h-11 px-3 rounded-[9px] border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] text-[14px] font-semibold focus:border-[var(--secondary)] focus:outline-none" [value]="au()" (input)="au.set($any($event.target).value)" />
            </label>
          }
          <button
            type="button"
            class="h-11 px-4 rounded-[10px] border-2 border-[var(--secondary-dark)] bg-[var(--secondary)] text-white font-display font-extrabold text-[13px] inline-flex items-center gap-1.5 hover:brightness-110 transition-all disabled:opacity-50"
            [disabled]="enCours() || !store.enLigne() || !dates()"
            (click)="telecharger()"
          >
            <mat-icon class="mat-icon-sm" aria-hidden="true">download</mat-icon>
            <span>{{ enCours() ? 'Préparation…' : 'Télécharger le fichier Excel' }}</span>
          </button>
        </div>
        @if (!store.enLigne()) {
          <p class="m-0 text-[12px] text-[var(--ink-muted)]">L’export a besoin d’internet.</p>
        }
        @if (message(); as m) {
          <p class="m-0 text-[13px] font-semibold" [class.text-[var(--green-ink)]]="m.ok" [class.text-[var(--red)]]="!m.ok" role="status">{{ m.texte }}</p>
        }
      }
    </section>
  `,
})
export class ExportExcel {
  readonly store = inject(BoutikStore);
  readonly aujourdhui = jour(new Date());
  readonly periode = signal<Periode>('mois');
  readonly du = signal(bornes('mois').du);
  readonly au = signal(this.aujourdhui);
  readonly enCours = signal(false);
  readonly message = signal<{ ok: boolean; texte: string } | null>(null);

  /** Dates à envoyer, ou null si les dates choisies ne vont pas. */
  readonly dates = computed(() => {
    const p = this.periode();
    if (p !== 'choix') return bornes(p);
    const du = this.du();
    const au = this.au();
    return du && au && du <= au ? { du, au } : null;
  });

  async telecharger(): Promise<void> {
    const dates = this.dates();
    if (!dates) return;
    this.enCours.set(true);
    this.message.set(null);
    const erreur = await this.store.exporterExcel(dates.du, dates.au);
    this.enCours.set(false);
    this.message.set(erreur ? { ok: false, texte: erreur } : { ok: true, texte: 'Le fichier Excel est téléchargé.' });
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AdminStore, LigneJournal } from './admin-store';

const ACTIONS: Record<string, { libelle: string; classe: string }> = {
  droits_offre: { libelle: 'Offre', classe: 'bg-[var(--secondary-soft)] text-[var(--primary)]' },
  exception_ajoutee: { libelle: 'Exception', classe: 'bg-[var(--green-bg)] text-[var(--green-ink)]' },
  exception_retiree: { libelle: 'Exception retirée', classe: 'bg-[var(--muted-bg)] text-[var(--ink-muted)]' },
  essai_prolonge: { libelle: 'Essai', classe: 'bg-[var(--amber-bg)] text-[var(--amber-ink)]' },
  mois_offert: { libelle: 'Mois offert', classe: 'bg-[var(--green-bg)] text-[var(--green-ink)]' },
  offre_changee: { libelle: 'Changement d’offre', classe: 'bg-[var(--secondary-soft)] text-[var(--primary)]' },
  statut_change: { libelle: 'Statut', classe: 'bg-[var(--red-bg)] text-[var(--red-ink)]' },
};

/** Journal des actions du Super Admin : qui a changé quoi et quand, groupé par jour. */
@Component({
  selector: 'app-journal-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5 flex flex-col gap-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-extrabold m-0">Ce qui a été changé</h2>
          <p class="text-xs text-[var(--ink-muted)] m-0">Droits des offres, exceptions, essais, mois offerts, changements d’offre et suspensions. Les 200 dernières actions.</p>
        </div>
        <label class="flex items-center gap-2 text-xs font-bold">
          Filtrer
          <input type="search" placeholder="Boutique, offre, action…" class="px-3 py-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-xs font-semibold w-56" [value]="filtre()" (input)="filtre.set($any($event.target).value)" />
        </label>
      </div>

      @for (jour of jours(); track jour.date) {
        <div>
          <h3 class="m-0 mb-1.5 text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)]">{{ jour.date }}</h3>
          <ul class="list-none m-0 p-0 flex flex-col divide-y divide-[var(--border)] border-y border-[var(--border)]">
            @for (l of jour.lignes; track l.id) {
              <li class="py-2.5 flex flex-wrap items-start gap-x-3 gap-y-1 text-sm">
                <span class="text-xs font-bold text-[var(--ink-muted)] tabular w-12 shrink-0 pt-0.5">{{ heure(l.fait_le) }}</span>
                <span class="px-2 py-0.5 rounded-[6px] text-xs font-bold whitespace-nowrap {{ action(l.action).classe }}">{{ action(l.action).libelle }}</span>
                <span class="flex-1 min-w-[200px]">
                  {{ l.description }}
                  <span class="block text-xs text-[var(--ink-muted)]">
                    par {{ l.auteur ?? 'compte supprimé' }}
                    @if (l.boutique_id) {
                      • <button type="button" class="font-bold text-[var(--primary)] underline" (click)="ouvrir(l)">voir la boutique</button>
                    }
                  </span>
                </span>
              </li>
            }
          </ul>
        </div>
      } @empty {
        <p class="m-0 text-sm text-[var(--ink-muted)]">{{ filtre().trim() ? 'Aucune action ne correspond.' : 'Aucune action pour l’instant.' }}</p>
      }
    </section>
  `,
})
export class JournalAdmin {
  private readonly admin = inject(AdminStore);
  readonly filtre = signal('');

  readonly jours = computed(() => {
    const filtre = this.filtre().trim().toLowerCase();
    const groupes = new Map<string, LigneJournal[]>();
    for (const ligne of this.admin.journal()) {
      if (filtre && !`${ligne.description} ${ligne.auteur ?? ''} ${this.action(ligne.action).libelle}`.toLowerCase().includes(filtre)) continue;
      const date = new Date(ligne.fait_le).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      groupes.set(date, [...(groupes.get(date) ?? []), ligne]);
    }
    return [...groupes].map(([date, lignes]) => ({ date, lignes }));
  });

  action(cle: string): { libelle: string; classe: string } {
    return ACTIONS[cle] ?? { libelle: cle, classe: 'bg-[var(--muted-bg)] text-[var(--ink-muted)]' };
  }

  heure(iso: string): string {
    return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  ouvrir(ligne: LigneJournal): void {
    if (ligne.boutique_id === null) return;
    this.admin.showTab('boutiques');
    this.admin.openShop(ligne.boutique_id);
  }
}

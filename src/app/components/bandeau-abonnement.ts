import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../auth';
import { BoutikStore } from '../store';

/** Le bandeau apparaît à partir de 3 jours avant la fin de l'essai. */
const JOURS_AVANT_FIN_ESSAI = 3;

function jourEtMois(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}

function joursAvant(date: string): number {
  const aujourdhui = new Date();
  aujourdhui.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${date}T00:00:00`).getTime() - aujourdhui.getTime()) / 86_400_000);
}

function aujourdhuiCle(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Bandeau en haut de l'app du gérant : fin d'essai proche, ou abonnement terminé (période de grâce).
 * Il peut être fermé pour la journée ; il revient le lendemain tant que rien n'a changé.
 */
@Component({
  selector: 'app-bandeau-abonnement',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (message(); as m) {
      <div
        class="m-4 lg:m-0 lg:mb-4 rounded-[10px] border-2 px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2"
        [class.border-[var(--amber-border)]]="m.ton === 'essai'"
        [class.bg-[var(--amber-bg)]]="m.ton === 'essai'"
        [class.border-[var(--red-border)]]="m.ton === 'grace'"
        [class.bg-[var(--red-bg)]]="m.ton === 'grace'"
        role="status"
      >
        <mat-icon class="mat-icon-sm shrink-0" [class.text-[var(--amber-ink)]]="m.ton === 'essai'" [class.text-[var(--red-ink)]]="m.ton === 'grace'" aria-hidden="true">
          {{ m.ton === 'essai' ? 'hourglass_bottom' : 'error' }}
        </mat-icon>
        <p class="m-0 flex-1 min-w-[220px] text-sm font-semibold" [class.text-[var(--amber-ink)]]="m.ton === 'essai'" [class.text-[var(--red-ink)]]="m.ton === 'grace'">
          {{ m.texte }}
        </p>
        <div class="flex flex-wrap items-center gap-2">
          @if (m.ton === 'essai') {
            <button type="button" class="h-9 px-3.5 rounded-lg bg-[var(--secondary)] text-white border-2 border-[var(--secondary-dark)] font-display font-bold text-[13px] inline-flex items-center gap-1.5 hover:brightness-110" (click)="store.switchView('menu')">
              <mat-icon class="mat-icon-xs" aria-hidden="true">workspace_premium</mat-icon>
              Choisir une offre
            </button>
          } @else {
            <button type="button" class="h-9 px-3.5 rounded-lg bg-[var(--secondary)] text-white border-2 border-[var(--secondary-dark)] font-display font-bold text-[13px] inline-flex items-center gap-1.5 hover:brightness-110 disabled:opacity-60" [disabled]="enCours()" (click)="payer()">
              <mat-icon class="mat-icon-xs" aria-hidden="true">payments</mat-icon>
              {{ envoye() ? 'Demande envoyée' : 'Payer mon abonnement' }}
            </button>
            <button type="button" class="h-9 px-3 rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] text-[13px] font-bold text-[var(--ink)]" (click)="store.switchView('menu')">
              Mon abonnement
            </button>
          }
          <button type="button" class="w-9 h-9 rounded-lg grid place-items-center text-[var(--ink-muted)] hover:bg-black/5" aria-label="Masquer pour aujourd’hui" (click)="masquer(m.cle)">
            <mat-icon class="mat-icon-sm" aria-hidden="true">close</mat-icon>
          </button>
        </div>
      </div>
    }
  `,
})
export class BandeauAbonnement {
  readonly store = inject(BoutikStore);
  private readonly auth = inject(AuthService);
  private readonly masques = signal<readonly string[]>(this.lireMasques());

  /** Message à montrer, avec une clé propre à la situation (elle change si l'essai est prolongé ou l'abonnement payé). */
  readonly message = computed<{ ton: 'essai' | 'grace'; texte: string; cle: string } | null>(() => {
    const d = this.store.droits();
    if (!d?.fin_le) return null;
    const jours = joursAvant(d.fin_le);
    const cle = `${this.auth.boutiqueId()}|${d.source}|${d.fin_le}|${aujourdhuiCle()}`;
    if (this.masques().includes(cle)) return null;

    if (d.source === 'essai' && jours >= 0 && jours <= JOURS_AVANT_FIN_ESSAI) {
      const quand = jours === 0 ? 'aujourd’hui' : jours === 1 ? 'demain' : `dans ${jours} jours (${jourEtMois(d.fin_le)})`;
      return {
        ton: 'essai',
        cle,
        texte: `Votre essai gratuit se termine ${quand}. Choisissez une offre pour garder toutes les fonctions ; sinon la boutique passera sur l’offre gratuite, sans rien perdre.`,
      };
    }
    if (d.source === 'grace') {
      return {
        ton: 'grace',
        cle,
        texte: `Votre abonnement ${d.offre.nom} est terminé. Vous gardez ses fonctions jusqu’au ${jourEtMois(d.fin_le)} : payez avant pour ne pas passer sur l’offre gratuite.`,
      };
    }
    return null;
  });

  readonly enCours = signal(false);
  readonly envoye = signal(false);

  /** Période de grâce : la demande de paiement est enregistrée pour l'équipe SamaBoutik, puis WhatsApp s'ouvre. */
  async payer(): Promise<void> {
    const d = this.store.droits();
    if (!d) return;
    this.enCours.set(true);
    const erreur = await this.store.demanderAvecWhatsApp('paiement', { slug: d.offre.slug, nom: d.offre.nom });
    this.enCours.set(false);
    this.envoye.set(erreur === null);
  }

  masquer(cle: string): void {
    const liste = [...this.masques().filter((c) => c.endsWith(aujourdhuiCle())), cle];
    this.masques.set(liste);
    try {
      localStorage.setItem('samaboutik_bandeaux_masques', JSON.stringify(liste));
    } catch {
      // Stockage indisponible : le bandeau reste masqué pour cette visite.
    }
  }

  private lireMasques(): readonly string[] {
    try {
      const brut = JSON.parse(localStorage.getItem('samaboutik_bandeaux_masques') ?? '[]') as unknown;
      return Array.isArray(brut) ? brut.filter((c): c is string => typeof c === 'string') : [];
    } catch {
      return [];
    }
  }
}

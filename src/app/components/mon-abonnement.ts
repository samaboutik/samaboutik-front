import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { FONCTIONS } from '../droits';
import { ApiDroits } from '../core/api-types';
import { formatFcfa } from '../models';
import { OffersStore, offerPriceLabel } from '../offers';
import { BoutikStore } from '../store';

const SOURCES: Record<ApiDroits['source'], { badge: string; classes: string }> = {
  essai: { badge: 'Essai gratuit', classes: 'bg-[var(--secondary-soft)] text-[var(--secondary-dark)]' },
  abonnement: { badge: 'Actif', classes: 'bg-[var(--green-bg)] text-[var(--green-ink)]' },
  grace: { badge: 'Période de grâce', classes: 'bg-[var(--amber-bg)] text-[var(--amber-ink)]' },
  gratuit: { badge: 'Offre gratuite', classes: 'bg-[var(--muted-bg)] text-[var(--ink-muted)]' },
  manuel: { badge: 'Actif', classes: 'bg-[var(--green-bg)] text-[var(--green-ink)]' },
};

/**
 * « alerte » : approcher de la limite gêne le travail de tous les jours (produits, crédits), on le signale.
 * Pas de compteur de caissiers pour le moment : le gérant gère seul sa boutique.
 */
const COMPTEURS: readonly { cle: string; libelle: string; alerte: boolean }[] = [
  { cle: 'produits', libelle: 'Produits', alerte: true },
  { cle: 'clients_avec_dette', libelle: 'Clients avec une dette', alerte: true },
  { cle: 'appareils', libelle: 'Appareils connectés', alerte: false },
  { cle: 'boutiques', libelle: 'Boutiques', alerte: false },
];

const CANAUX: Record<string, string> = { wave: 'Wave', orange_money: 'Orange Money', especes: 'Espèces' };

/** « 31 décembre » */
function jourEtMois(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}

function joursAvant(date: string): number {
  const aujourdhui = new Date();
  aujourdhui.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${date}T00:00:00`).getTime() - aujourdhui.getTime()) / 86_400_000);
}

/**
 * Abonnement de la boutique vu par le gérant : offre du moment, date de fin, consommation et fonctions incluses.
 */
@Component({
  selector: 'app-mon-abonnement',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-[10px] lg:rounded-xl p-4 lg:p-5 flex flex-col gap-4" aria-labelledby="abonnementTitre">
      @if (droits(); as d) {
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)]">Mon abonnement</div>
            <h2 id="abonnementTitre" class="m-0 mt-0.5 font-display font-extrabold text-[22px] text-[var(--ink)] flex flex-wrap items-center gap-2">
              Offre {{ d.offre.nom }}
              <span class="text-[12px] font-extrabold px-2 py-0.5 rounded-md {{ source().classes }}">{{ source().badge }}</span>
            </h2>
            <p class="m-0 mt-1 text-[14px] text-[var(--ink)]">{{ resume() }}</p>
            @if (paiement(); as p) {
              <p class="m-0 mt-0.5 text-[13px] text-[var(--ink-muted)]">{{ p }}</p>
            }
          </div>
          @if (d.offre.prix_mensuel > 0 && d.source !== 'essai') {
            <button
              type="button"
              class="h-10 px-4 rounded-[10px] border-2 border-[var(--secondary-dark)] bg-[var(--secondary)] text-white font-display font-extrabold text-[13px] inline-flex items-center gap-1.5 hover:brightness-110 transition-all whitespace-nowrap disabled:opacity-60"
              [disabled]="enCours()"
              (click)="demander('paiement', d.offre.slug, d.offre.nom)"
            >
              <mat-icon class="mat-icon-sm" aria-hidden="true">payments</mat-icon>
              <span>Payer mon abonnement</span>
            </button>
          }
        </div>

        @if (autresOffres().length) {
          <div class="flex flex-col gap-2">
            <h3 class="m-0 text-[13px] font-extrabold text-[var(--ink)]">Changer d’offre</h3>
            <div class="flex flex-wrap gap-2">
              @for (o of autresOffres(); track o.id) {
                <button
                  type="button"
                  class="h-10 px-3.5 rounded-[10px] border-2 border-[var(--secondary)] bg-[var(--surface)] text-[var(--secondary)] font-display font-bold text-[13px] inline-flex items-center gap-1.5 hover:bg-[var(--secondary-soft)] transition-colors disabled:opacity-60"
                  [disabled]="enCours()"
                  (click)="demander('changement_offre', o.slug, o.name)"
                >
                  <span>Passer à {{ o.name }}</span>
                  <span class="text-[12px] font-semibold opacity-80">({{ prixOffre(o.price) }})</span>
                </button>
              }
            </div>
          </div>
        }
        @if (retour(); as r) {
          <p class="m-0 text-[13px] font-semibold" [class.text-[var(--green-ink)]]="r.ok" [class.text-[var(--red)]]="!r.ok" role="status">{{ r.texte }}</p>
        }

        @if (d.source === 'grace' || (d.source === 'essai' && joursRestants() !== null && joursRestants()! <= 3)) {
          <p class="m-0 rounded-[10px] border-2 border-[var(--amber-border)] bg-[var(--amber-bg)] px-3 py-2.5 text-[13px] font-semibold text-[var(--amber-ink)]" role="status">
            {{ alerte() }}
          </p>
        }

        <div>
          <h3 class="m-0 mb-2 text-[13px] font-extrabold text-[var(--ink)]">Ce que vous utilisez</h3>
          <ul class="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            @for (c of compteurs(); track c.cle) {
              <li>
                <div class="flex justify-between gap-2 text-[13px]">
                  <span class="font-semibold text-[var(--ink)]">{{ c.libelle }}</span>
                  <span class="font-extrabold tabular" [class.text-[var(--red-ink)]]="c.plein" [class.text-[var(--ink)]]="!c.plein">
                    {{ c.limite === null ? c.utilise + ' · illimité' : c.utilise + ' / ' + c.limite }}
                  </span>
                </div>
                @if (c.limite !== null) {
                  <div
                    class="mt-1 h-2 rounded-full bg-[var(--muted-bg)] overflow-hidden"
                    role="progressbar"
                    [attr.aria-label]="c.libelle"
                    [attr.aria-valuenow]="c.utilise"
                    aria-valuemin="0"
                    [attr.aria-valuemax]="c.limite"
                  >
                    <div
                      class="h-full rounded-full"
                      [style.width.%]="c.pourcentage"
                      [class.bg-[var(--red)]]="c.plein"
                      [class.bg-[var(--amber)]]="!c.plein && c.proche"
                      [class.bg-[var(--secondary)]]="!c.plein && !c.proche"
                    ></div>
                  </div>
                }
              </li>
            }
            <li class="flex justify-between gap-2 text-[13px]">
              <span class="font-semibold text-[var(--ink)]">Historique consultable</span>
              <span class="font-extrabold text-[var(--ink)]">{{ historique() }}</span>
            </li>
          </ul>
        </div>

        <div>
          <h3 class="m-0 mb-2 text-[13px] font-extrabold text-[var(--ink)]">Inclus dans votre offre</h3>
          <ul class="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
            @for (f of fonctions(); track f.cle) {
              <li class="flex items-center gap-2 text-[13px]" [class.text-[var(--ink)]]="f.incluse" [class.text-[var(--ink-muted)]]="!f.incluse">
                <mat-icon class="mat-icon-xs shrink-0" [class.text-[var(--green)]]="f.incluse" aria-hidden="true">{{ f.incluse ? 'check_circle' : 'lock' }}</mat-icon>
                <span>{{ f.libelle }}</span>
                @if (!f.incluse) {
                  <span class="sr-only">(non inclus)</span>
                }
              </li>
            }
          </ul>
        </div>
        <p class="m-0 text-[12px] text-[var(--ink-muted)]">Vos données sont toujours gardées, quelle que soit l’offre. Le paiement par Wave et Orange Money dans l’app arrive bientôt.</p>
      } @else {
        <h2 id="abonnementTitre" class="m-0 font-display font-extrabold text-base text-[var(--ink)]">Mon abonnement</h2>
        <p class="m-0 text-[13px] text-[var(--ink-muted)]">Les détails de votre abonnement s’affichent quand l’app est connectée au serveur.</p>
      }
    </section>
  `,
})
export class MonAbonnement {
  private readonly store = inject(BoutikStore);
  private readonly offres = inject(OffersStore);
  readonly droits = this.store.droits;

  readonly source = computed(() => SOURCES[this.droits()?.source ?? 'gratuit']);
  readonly joursRestants = computed(() => {
    const fin = this.droits()?.fin_le;
    return fin ? joursAvant(fin) : null;
  });

  readonly resume = computed(() => {
    const d = this.droits();
    if (!d) return '';
    const fin = d.fin_le ? jourEtMois(d.fin_le) : null;
    const jours = this.joursRestants();
    switch (d.source) {
      case 'essai':
        return fin
          ? `Essai gratuit de l’offre ${d.offre.nom} jusqu’au ${fin}${jours !== null && jours >= 0 ? ` (${jours} jour${jours > 1 ? 's' : ''} restant${jours > 1 ? 's' : ''})` : ''}. Ensuite, la boutique passe sur l’offre gratuite si vous ne choisissez pas d’offre.`
          : `Essai gratuit de l’offre ${d.offre.nom}.`;
      case 'abonnement':
        return `${formatFcfa(d.abonnement?.prix ?? d.offre.prix_mensuel)} par mois • payé jusqu’au ${fin}.`;
      case 'grace':
        return `Votre abonnement s’est terminé le ${d.abonnement?.fin_le ? jourEtMois(d.abonnement.fin_le) : '—'}. Vous gardez l’offre ${d.offre.nom} jusqu’au ${fin}.`;
      case 'manuel':
        return `Offre ${d.offre.nom} attribuée par SamaBoutik.`;
      default:
        // Un abonnement fini est rappelé ; s'il court encore, c'est que l'offre a été changée à la main
        return d.abonnement?.fin_le && joursAvant(d.abonnement.fin_le) < 0
          ? `Votre abonnement ${d.abonnement.offre} s’est terminé le ${jourEtMois(d.abonnement.fin_le)} : vous êtes sur l’offre gratuite ${d.offre.nom}. Toutes vos données sont gardées.`
          : `Vous êtes sur l’offre gratuite ${d.offre.nom}. Toutes vos données sont gardées.`;
    }
  });

  readonly paiement = computed(() => {
    const p = this.droits()?.dernier_paiement;
    return p ? `Dernier paiement : ${formatFcfa(p.montant)} par ${CANAUX[p.canal] ?? p.canal}${p.paye_le ? ` le ${jourEtMois(p.paye_le)}` : ''}.` : null;
  });

  readonly alerte = computed(() => {
    const d = this.droits();
    if (!d?.fin_le) return '';
    return d.source === 'grace'
      ? `Payez avant le ${jourEtMois(d.fin_le)} pour garder l’offre ${d.offre.nom}. Après, la boutique passe sur l’offre gratuite (rien n’est effacé).`
      : `Votre essai se termine le ${jourEtMois(d.fin_le)}. Choisissez une offre pour garder toutes les fonctions.`;
  });

  readonly compteurs = computed(() => {
    const d = this.droits();
    if (!d) return [];
    return COMPTEURS.map(({ cle, libelle, alerte }) => {
      const limite = d.limites[cle] ?? null;
      const utilise = d.consommation[cle] ?? 0;
      const pourcentage = limite ? Math.min(100, Math.round((utilise / limite) * 100)) : limite === 0 ? 100 : 0;
      return {
        cle,
        libelle,
        limite,
        utilise,
        pourcentage,
        // Au-delà de la limite (ex. un caissier gardé en passant à une offre qui n'en a pas), c'est toujours signalé
        plein: limite !== null && (utilise > limite || (alerte && utilise >= limite)),
        proche: alerte && limite !== null && pourcentage >= 80,
      };
    });
  });

  readonly historique = computed(() => {
    const jours = this.droits()?.limites['jours_historique'] ?? null;
    if (jours === null) return 'illimité';
    return jours >= 365 ? `${Math.round(jours / 30)} mois` : `${jours} jours`;
  });

  readonly fonctions = computed(() => {
    const d = this.droits();
    return d ? FONCTIONS.map((f) => ({ ...f, incluse: d.fonctions[f.cle] === true })) : [];
  });

  readonly autresOffres = computed(() => this.offres.enVente().filter((o) => o.slug !== this.droits()?.offre.slug));
  readonly prixOffre = offerPriceLabel;
  readonly enCours = signal(false);
  readonly retour = signal<{ ok: boolean; texte: string } | null>(null);

  constructor() {
    void this.offres.chargerPublic();
  }

  /** La demande est enregistrée pour l'équipe SamaBoutik, puis WhatsApp s'ouvre avec le message prêt. */
  async demander(type: 'changement_offre' | 'paiement', slug: string, nom: string): Promise<void> {
    this.enCours.set(true);
    const erreur = await this.store.demanderAvecWhatsApp(type, { slug, nom });
    this.enCours.set(false);
    this.retour.set(erreur ? { ok: false, texte: erreur } : { ok: true, texte: 'Demande envoyée : l’équipe SamaBoutik vous recontacte sur WhatsApp.' });
  }
}

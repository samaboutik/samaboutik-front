import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { TypeOperationApi } from '../core/api-types';
import { formatFcfa, shopInitials } from '../models';
import { AdminStore, STATUS_CLASSES, STATUS_LABELS } from './admin-store';
import { DroitsBoutique } from './droits-boutique';
import { Courbe } from './graphiques/courbe';

const TYPES: Record<TypeOperationApi, string> = {
  vente_comptant: 'Vente comptant',
  vente_credit: 'Vente à crédit',
  paiement_dette: 'Paiement de dette',
  depot_avoir: 'Dépôt d’avoir',
  annulation: 'Annulation',
};

const CANAUX: Partial<Record<string, string>> = { wave: 'Wave', orange_money: 'Orange Money', especes: 'Espèces' };

const STATUTS_PAIEMENT: Record<string, { libelle: string; classe: string }> = {
  paye: { libelle: 'Payé', classe: 'bg-[var(--green-bg)] text-[var(--green-ink)]' },
  en_attente: { libelle: 'En attente', classe: 'bg-[var(--amber-bg)] text-[var(--amber-ink)]' },
  echoue: { libelle: 'Échoué', classe: 'bg-[var(--red-bg)] text-[var(--red-ink)]' },
};

const STATUTS_ABONNEMENT: Record<string, { libelle: string; classe: string }> = {
  actif: { libelle: 'En cours', classe: 'bg-[var(--green-bg)] text-[var(--green-ink)]' },
  expire: { libelle: 'Terminé', classe: 'bg-[var(--muted-bg)] text-[var(--ink-muted)]' },
  annule: { libelle: 'Annulé', classe: 'bg-[var(--red-bg)] text-[var(--red-ink)]' },
};

const CARTE = 'bg-[var(--surface)] border border-[var(--border)] rounded-[20px] min-w-0';

/** Page complète d'une boutique dans le Super Admin. */
@Component({
  selector: 'app-fiche-boutique',
  imports: [Courbe, DroitsBoutique],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-6' },
  template: `
    <button type="button" class="self-start text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center gap-1.5" (click)="admin.closeShop()">
      <span aria-hidden="true">←</span> Retour aux boutiques
    </button>

    @if (shop(); as s) {
      <!-- En-tête -->
      <section [class]="carte + ' p-5 flex flex-wrap items-center gap-4'">
        <span class="w-14 h-14 rounded-[16px] bg-[var(--secondary-soft)] text-[var(--primary)] text-lg font-extrabold flex items-center justify-center shrink-0">{{ initiales(s.name) }}</span>
        <div class="flex-1 min-w-[12rem]">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-xl font-extrabold m-0">{{ s.name }}</h2>
            <span class="px-2.5 py-1 rounded-[6px] text-xs font-bold whitespace-nowrap" [class]="statusClasses[s.status]">{{ statusLabels[s.status] }}</span>
          </div>
          <p class="text-xs text-[var(--ink-muted)] mt-1 mb-0">
            {{ s.city }} • Offre {{ admin.planName(s.plan) }}
            @if (fiche()?.boutique?.inscrite_le; as d) { • Inscrite le {{ date(d) }} }
            @if (s.status === 'essai' && fiche()?.boutique?.fin_essai_le; as d) { • Essai jusqu’au {{ date(d) }} }
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <select #offre aria-label="Offre de la boutique" (change)="offreChoisie.set(offre.value)" class="px-3 py-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-xs font-semibold focus:outline-none focus:border-[var(--primary)]">
            @for (o of admin.offers.sorted(); track o.id) {
              <option [value]="o.id" [selected]="o.id === s.plan">{{ o.name }} ({{ admin.priceLabel(o.id) }})</option>
            }
          </select>
          <button type="button" class="px-3.5 py-2 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] text-xs font-bold disabled:opacity-50" [disabled]="(offreChoisie() ?? s.plan) === s.plan" (click)="changerOffre(s.id)">Changer l’offre</button>
          <button
            type="button"
            class="px-3.5 py-2 rounded-[12px] border border-[var(--border)] text-xs font-bold"
            [class]="s.status === 'suspendu' ? 'bg-[var(--green-bg)] text-[var(--green-ink)]' : 'bg-[var(--red-bg)] text-[var(--red-ink)]'"
            (click)="admin.toggleSuspended(s.id)"
          >
            {{ s.status === 'suspendu' ? 'Réactiver l’accès' : 'Suspendre l’accès' }}
          </button>
        </div>
      </section>

      @if (admin.ficheErreur(); as erreur) {
        <div class="rounded-[16px] border border-[var(--red-border)] bg-[var(--red-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-3" role="alert">
          <span class="text-sm font-semibold text-[var(--red-ink)]">{{ erreur }}</span>
          <button type="button" class="px-3.5 py-1.5 rounded-[12px] border border-[var(--red-border)] bg-[var(--surface)] text-xs font-bold text-[var(--red-ink)]" (click)="admin.chargerFiche(s.id)">Réessayer</button>
        </div>
      }

      @if (fiche(); as f) {
        <!-- Chiffres -->
        <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <div [class]="carte + ' p-4'">
            <div class="text-xs font-bold text-[var(--ink-muted)]">Caisse du jour</div>
            <div class="text-2xl font-extrabold mt-1.5 whitespace-nowrap">{{ fcfa(f.boutique.caisse_du_jour) }}</div>
            <div class="text-xs text-[var(--ink-muted)] mt-1">Synchro {{ s.lastSync }}</div>
          </div>
          <div [class]="carte + ' p-4'">
            <div class="text-xs font-bold text-[var(--ink-muted)]">Encaissé sur 30 jours</div>
            <div class="text-2xl font-extrabold mt-1.5 whitespace-nowrap">{{ fcfa(f.chiffres.volume_30_jours) }}</div>
            <div class="text-xs text-[var(--ink-muted)] mt-1">{{ f.chiffres.ventes_30_jours }} ventes</div>
          </div>
          <div [class]="carte + ' p-4'">
            <div class="text-xs font-bold text-[var(--ink-muted)]">Dettes des clients</div>
            <div class="text-2xl font-extrabold mt-1.5 whitespace-nowrap">{{ fcfa(f.chiffres.dettes_clients) }}</div>
            <div class="text-xs text-[var(--ink-muted)] mt-1">{{ f.chiffres.clients }} clients enregistrés</div>
          </div>
          <div [class]="carte + ' p-4'">
            <div class="text-xs font-bold text-[var(--ink-muted)]">Produits</div>
            <div class="text-2xl font-extrabold mt-1.5">{{ s.products }}</div>
            <div class="text-xs mt-1" [class]="f.chiffres.produits_stock_bas ? 'font-bold text-[var(--amber-ink)]' : 'text-[var(--ink-muted)]'">
              {{ f.chiffres.produits_stock_bas ? f.chiffres.produits_stock_bas + (f.chiffres.produits_stock_bas > 1 ? ' presque finis' : ' presque fini') : 'Stock correct' }}
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <!-- Courbe -->
          <section [class]="carte + ' p-5 xl:col-span-8'">
            <h3 class="text-base font-extrabold m-0">Argent encaissé</h3>
            <p class="text-xs text-[var(--ink-muted)] m-0 mb-3">30 derniers jours, annulations déduites</p>
            <app-courbe [points]="admin.ficheVentes()" titre="Encaissé" [formater]="fcfa" />
          </section>

          <!-- Gérant -->
          <section [class]="carte + ' p-5 xl:col-span-4 flex flex-col gap-4'">
            <h3 class="text-base font-extrabold m-0">Gérant</h3>
            @if (f.gerant; as g) {
              <div class="flex items-center gap-3">
                <span class="w-10 h-10 rounded-full bg-[var(--primary)] text-[var(--on-primary)] text-xs font-bold flex items-center justify-center shrink-0">{{ initiales(g.nom) }}</span>
                <div class="min-w-0">
                  <div class="font-bold truncate">{{ g.nom }}</div>
                  @if (g.telephone) {
                    <a class="text-xs font-semibold text-[var(--primary)] hover:underline tabular" [href]="whatsapp(g.telephone)" target="_blank" rel="noopener">WhatsApp : {{ g.telephone }}</a>
                  }
                </div>
              </div>
              <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs m-0">
                <dt class="text-[var(--ink-muted)]">Dernière connexion</dt>
                <dd class="m-0 font-semibold text-right">{{ g.derniere_connexion ? dateHeure(g.derniere_connexion) : 'Jamais' }}</dd>
                <dt class="text-[var(--ink-muted)]">Code secret</dt>
                <dd class="m-0 text-right">
                  @if (g.code_provisoire_en_cours) {
                    <span class="px-2 py-0.5 rounded-[6px] bg-[var(--amber-bg)] text-[var(--amber-ink)] font-bold">Code provisoire pas encore changé</span>
                  } @else {
                    <span class="font-semibold">Choisi par le gérant</span>
                  }
                </dd>
                @if (!g.actif) {
                  <dt class="text-[var(--ink-muted)]">Compte</dt>
                  <dd class="m-0 text-right font-bold text-[var(--red-ink)]">Désactivé</dd>
                }
                @if (g.autres_boutiques.length) {
                  <dt class="text-[var(--ink-muted)]">Autres boutiques</dt>
                  <dd class="m-0 text-right font-semibold">{{ g.autres_boutiques.join(', ') }}</dd>
                }
              </dl>
              <div class="border-t border-[var(--border)] pt-4">
                @if (confirmerCode()) {
                  <div class="bg-[var(--amber-bg)] border border-[var(--amber-border)] rounded-[12px] p-3 flex flex-col gap-2 text-xs text-[var(--amber-ink)]" role="alert">
                    <span class="font-semibold">Créer un nouveau code pour {{ g.nom }} ? L’ancien ne marchera plus et ses téléphones seront déconnectés{{ g.autres_boutiques.length ? ' (ce compte sert aussi pour ses autres boutiques)' : '' }}.</span>
                    <span class="flex gap-2">
                      <button type="button" class="px-3 py-1.5 rounded-[10px] bg-[var(--primary)] text-[var(--on-primary)] font-bold" (click)="envoyerCode(s.id)">Créer le code</button>
                      <button type="button" class="px-3 py-1.5 rounded-[10px] border border-[var(--amber-border)] font-bold" (click)="confirmerCode.set(false)">Annuler</button>
                    </span>
                  </div>
                } @else {
                  <button type="button" class="w-full py-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--muted-bg)] text-xs font-bold hover:bg-[var(--border)]" (click)="confirmerCode.set(true)">Code oublié : créer un nouveau code</button>
                }
              </div>
            } @else {
              <p class="text-xs text-[var(--ink-muted)] m-0">Aucun gérant n’est rattaché à cette boutique.</p>
            }
          </section>
        </div>

        <app-droits-boutique [boutiqueId]="s.id" />

        <div class="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          <!-- Dernières opérations -->
          <section [class]="carte + ' overflow-hidden'">
            <div class="px-5 py-4 border-b border-[var(--border)]">
              <h3 class="text-base font-extrabold m-0">Dernières opérations</h3>
              <p class="text-xs text-[var(--ink-muted)] m-0">Les 10 plus récentes, tous jours confondus</p>
            </div>
            <ul class="list-none m-0 p-0 divide-y divide-[var(--border)]">
              @for (op of f.dernieres_operations; track op.id) {
                <li class="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                  <div class="min-w-0">
                    <div class="font-bold truncate" [class.line-through]="op.annulee">{{ types[op.type] }}@if (op.client) { • {{ op.client.nom }} }</div>
                    <div class="text-xs text-[var(--ink-muted)] tabular">{{ op.numero_recu }} • {{ dateHeure(op.effectuee_le) }}@if (op.annulee) { • annulée }</div>
                  </div>
                  <span class="font-extrabold tabular whitespace-nowrap" [class.text-[var(--ink-muted)]]="op.annulee">{{ op.type === 'annulation' ? '−' : '' }}{{ fcfa(op.montant) }}</span>
                </li>
              } @empty {
                <li class="px-5 py-6 text-center text-xs text-[var(--ink-muted)]">Aucune opération pour l’instant.</li>
              }
            </ul>
          </section>

          <div class="flex flex-col gap-6">
            <!-- Abonnements -->
            <section [class]="carte + ' overflow-hidden'">
              <div class="px-5 py-4 border-b border-[var(--border)]">
                <h3 class="text-base font-extrabold m-0">Abonnements</h3>
              </div>
              <ul class="list-none m-0 p-0 divide-y divide-[var(--border)]">
                @for (a of f.abonnements; track a.id) {
                  <li class="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                    <div class="min-w-0">
                      <div class="font-bold">{{ a.offre ?? 'Offre supprimée' }} • {{ fcfa(a.prix) }}/mois</div>
                      <div class="text-xs text-[var(--ink-muted)]">Du {{ date(a.debut_le) }}{{ a.fin_le ? ' au ' + date(a.fin_le) : '' }}</div>
                    </div>
                    <span class="px-2 py-0.5 rounded-[6px] text-xs font-bold whitespace-nowrap" [class]="statutAbonnement(a.statut).classe">{{ statutAbonnement(a.statut).libelle }}</span>
                  </li>
                } @empty {
                  <li class="px-5 py-6 text-center text-xs text-[var(--ink-muted)]">Pas encore d’abonnement payant{{ s.status === 'essai' ? ' (boutique en essai)' : '' }}.</li>
                }
              </ul>
            </section>

            <!-- Paiements -->
            <section [class]="carte + ' overflow-hidden'">
              <div class="px-5 py-4 border-b border-[var(--border)]">
                <h3 class="text-base font-extrabold m-0">Paiements reçus</h3>
              </div>
              <ul class="list-none m-0 p-0 divide-y divide-[var(--border)]">
                @for (p of f.paiements; track p.id) {
                  <li class="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                    <div class="min-w-0">
                      <div class="font-bold tabular">{{ fcfa(p.montant) }} • {{ canaux[p.canal] ?? p.canal }}</div>
                      <div class="text-xs text-[var(--ink-muted)] tabular">{{ p.reference }}{{ p.paye_le ? ' • ' + date(p.paye_le) : '' }}</div>
                    </div>
                    <span class="px-2 py-0.5 rounded-[6px] text-xs font-bold whitespace-nowrap" [class]="statutPaiement(p.statut).classe">{{ statutPaiement(p.statut).libelle }}</span>
                  </li>
                } @empty {
                  <li class="px-5 py-6 text-center text-xs text-[var(--ink-muted)]">Aucun paiement enregistré.</li>
                }
              </ul>
            </section>
          </div>
        </div>
      } @else if (!admin.ficheErreur()) {
        <div [class]="carte + ' px-4 py-3 text-sm font-semibold text-[var(--ink-muted)]'" role="status">Chargement de la fiche…</div>
      }
    }
  `,
})
export class FicheBoutique {
  readonly admin = inject(AdminStore);
  /** Offre choisie dans la liste, pas encore enregistrée (null : rien de changé). */
  readonly offreChoisie = signal<string | null>(null);

  async changerOffre(id: number): Promise<void> {
    const offre = this.offreChoisie();
    if (offre === null) return;
    await this.admin.setPlan(id, offre);
    this.offreChoisie.set(null);
  }

  readonly carte = CARTE;
  readonly types = TYPES;
  readonly canaux = CANAUX;
  readonly statusLabels = STATUS_LABELS;
  readonly statusClasses = STATUS_CLASSES;
  readonly initiales = shopInitials;
  readonly fcfa = formatFcfa;

  readonly shop = this.admin.detailShop;
  readonly fiche = computed(() => this.admin.fiche());
  readonly confirmerCode = signal(false);

  constructor() {
    afterNextRender(() => window.scrollTo({ top: 0 }));
  }

  async envoyerCode(id: number): Promise<void> {
    this.confirmerCode.set(false);
    await this.admin.nouveauCode(id);
  }

  statutPaiement(statut: string): { libelle: string; classe: string } {
    return STATUTS_PAIEMENT[statut] ?? { libelle: statut, classe: 'bg-[var(--muted-bg)] text-[var(--ink-muted)]' };
  }

  statutAbonnement(statut: string): { libelle: string; classe: string } {
    return STATUTS_ABONNEMENT[statut] ?? { libelle: statut, classe: 'bg-[var(--muted-bg)] text-[var(--ink-muted)]' };
  }

  /** Lien WhatsApp vers un numéro sénégalais (77 450 12 88 → wa.me/221774501288). */
  whatsapp(telephone: string): string {
    return `https://wa.me/221${telephone.replace(/\D/g, '')}`;
  }

  date(iso: string): string {
    return new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  dateHeure(iso: string): string {
    return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
}

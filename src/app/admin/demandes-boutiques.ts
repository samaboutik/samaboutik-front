import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { numeroWhatsApp } from '../contact';
import { formatFcfa } from '../models';
import { AdminStore, DemandeBoutique } from './admin-store';

const TYPES: Record<DemandeBoutique['type'], string> = {
  changement_offre: 'bg-[var(--secondary-soft)] text-[var(--primary)]',
  paiement: 'bg-[var(--green-bg)] text-[var(--green-ink)]',
  code_oublie: 'bg-[var(--amber-bg)] text-[var(--amber-ink)]',
  activation: 'bg-[var(--muted-bg)] text-[var(--ink)]',
};

/**
 * Demandes des gérants dans le Super Admin : changement d'offre, paiement, code oublié, activation.
 * Les actions les plus courantes se font d'ici (changer l'offre, créer un nouveau code), puis la demande est close.
 */
@Component({
  selector: 'app-demandes-boutiques',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5 flex flex-col gap-4 mb-6" aria-labelledby="demandesBoutiquesTitre">
      <div>
        <h2 id="demandesBoutiquesTitre" class="text-base font-extrabold m-0">Demandes des boutiques</h2>
        <p class="text-xs text-[var(--ink-muted)] m-0">Changements d’offre et paiements demandés depuis l’app, codes oubliés et activations demandés depuis la page de connexion.</p>
      </div>

      @if (erreur()) {
        <p class="m-0 text-xs font-semibold text-[var(--red-ink)] bg-[var(--red-bg)] border border-[var(--red-border)] rounded-[12px] px-3 py-2" role="alert">{{ erreur() }}</p>
      }

      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        @for (d of admin.demandesBoutiques(); track d.id) {
          <article class="bg-[var(--muted-bg)] border border-[var(--border)] rounded-[20px] p-4 flex flex-col justify-between gap-3">
            <div class="flex flex-col gap-1">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2 py-0.5 rounded-[6px] text-xs font-bold {{ classes[d.type] }}">{{ d.libelle }}</span>
                <span class="text-xs text-[var(--ink-muted)] tabular">{{ date(d.cree_le) }}</span>
              </div>
              @if (d.boutique) {
                <button type="button" class="text-left text-base font-extrabold hover:underline" (click)="ouvrir(d.boutique.id)">{{ d.boutique.nom }}</button>
                <div class="text-xs text-[var(--ink-muted)]">Offre actuelle : {{ d.boutique.offre ?? '—' }}{{ d.demandeur ? ' • ' + d.demandeur : '' }}</div>
              } @else {
                <div class="text-base font-extrabold">{{ d.type === 'activation' ? 'Nouvelle boutique' : 'Numéro sans compte' }}</div>
              }
              @if (d.type === 'changement_offre' && d.offre) {
                <div class="text-sm font-bold text-[var(--primary)]">Veut passer à : {{ d.offre.nom }} ({{ prix(d.offre.prix_mensuel) }})</div>
              }
              @if (d.type === 'paiement' && d.offre) {
                <div class="text-sm font-bold text-[var(--green-ink)]">Veut payer : {{ d.offre.nom }} ({{ prix(d.offre.prix_mensuel) }})</div>
              }
              @if (d.telephone) {
                @if (lienTel(d.telephone); as lien) {
                  <a class="text-xs font-bold text-[var(--primary)] underline tabular" [href]="lien" target="_blank" rel="noopener">WhatsApp : {{ d.telephone }}</a>
                } @else {
                  <span class="text-xs tabular">{{ d.telephone }}</span>
                }
              }
            </div>

            @if (d.type === 'code_oublie') {
              <p class="m-0 text-xs font-semibold text-[var(--amber-ink)] bg-[var(--amber-bg)] rounded-[10px] px-2.5 py-1.5">
                Non vérifiée : n’importe qui peut taper un numéro. Ne créez un code que si ce numéro vous a écrit sur WhatsApp, et envoyez-le uniquement à ce numéro.
              </p>
            }
            @if (confirmation() === d.id) {
              <div class="rounded-[12px] border-2 border-[var(--amber-border)] p-3 flex flex-col gap-2 text-xs" role="alertdialog" [attr.aria-label]="'Confirmer le nouveau code pour ' + d.telephone">
                <span class="font-bold">Avez-vous reçu un message WhatsApp du {{ d.telephone }} demandant un nouveau code ? L’ancien code ne marchera plus.</span>
                <span class="flex gap-2">
                  <button type="button" [class]="principal" [disabled]="enCours()" (click)="nouveauCode(d)">Oui, créer le code</button>
                  <button type="button" [class]="secondaire" [disabled]="enCours()" (click)="confirmation.set(null)">Annuler</button>
                </span>
              </div>
            }
            <div class="flex flex-wrap gap-2">
              @if (d.type === 'changement_offre' && d.boutique && d.offre) {
                <button type="button" [class]="principal" [disabled]="enCours()" (click)="passerALOffre(d)">Passer à {{ d.offre.nom }}</button>
              }
              @if (d.type === 'code_oublie' && d.boutique && confirmation() !== d.id) {
                <button type="button" [class]="principal" [disabled]="enCours()" (click)="confirmation.set(d.id)">Créer un nouveau code</button>
              }
              <button type="button" [class]="secondaire" [disabled]="enCours()" (click)="cloturer(d, 'traiter')">Marquer traitée</button>
              <button type="button" class="px-3 py-2 rounded-[12px] border border-[var(--red-border)] bg-[var(--red-bg)] text-[var(--red-ink)] text-xs font-bold disabled:opacity-50" [disabled]="enCours()" (click)="cloturer(d, 'refuser')">Refuser</button>
            </div>
          </article>
        } @empty {
          <div class="text-sm text-[var(--ink-muted)]">Aucune demande des boutiques en attente.</div>
        }
      </div>
    </section>
  `,
})
export class DemandesBoutiques {
  readonly admin = inject(AdminStore);
  readonly classes = TYPES;
  readonly principal = 'px-3 py-2 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] text-xs font-bold disabled:opacity-50';
  readonly secondaire = 'px-3 py-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-xs font-bold disabled:opacity-50';
  readonly enCours = signal(false);
  readonly erreur = signal<string | null>(null);
  /** Demande « code oublié » dont la création du code attend la confirmation du Super Admin. */
  readonly confirmation = signal<number | null>(null);

  prix(montant: number): string {
    return montant > 0 ? `${formatFcfa(montant)}/mois` : 'Gratuit';
  }

  date(iso: string): string {
    return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  lienTel(telephone: string): string | null {
    const numero = numeroWhatsApp(telephone);
    return numero ? `https://wa.me/${numero}` : null;
  }

  ouvrir(boutiqueId: number): void {
    this.admin.showTab('boutiques');
    this.admin.openShop(boutiqueId);
  }

  async passerALOffre(d: DemandeBoutique): Promise<void> {
    if (!d.boutique || !d.offre) return;
    // La demande n'est close que si le changement d'offre a réussi
    await this.agir(async () => {
      const erreur = await this.admin.setPlan(d.boutique!.id, String(d.offre!.id));
      return erreur ?? this.admin.cloturerDemande(d.id, 'traiter', `Passée à l’offre ${d.offre!.nom}`);
    });
  }

  /** Le nouveau code s'affiche en haut de l'écran pour être transmis au gérant, puis la demande est close. */
  async nouveauCode(d: DemandeBoutique): Promise<void> {
    if (!d.boutique) return;
    this.confirmation.set(null);
    await this.agir(async () => {
      const erreur = await this.admin.nouveauCode(d.boutique!.id);
      return erreur ?? this.admin.cloturerDemande(d.id, 'traiter', 'Nouveau code créé après message WhatsApp du numéro');
    });
  }

  cloturer(d: DemandeBoutique, decision: 'traiter' | 'refuser'): Promise<void> {
    return this.agir(() => this.admin.cloturerDemande(d.id, decision));
  }

  private async agir(action: () => Promise<string | null>): Promise<void> {
    this.enCours.set(true);
    this.erreur.set(null);
    this.erreur.set(await action());
    this.enCours.set(false);
  }
}

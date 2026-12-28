import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DroitsOffre, FONCTIONS, LIMITES } from '../droits';
import { ApercuDroits, Offer, offerPriceLabel } from '../offers';
import { AdminStore } from './admin-store';

type Brouillon = Record<string, DroitsOffre>;

function copie(droits: DroitsOffre): DroitsOffre {
  return { fonctions: { ...droits.fonctions }, limites: { ...droits.limites } };
}

/**
 * Tableau « ce que contient chaque offre » du Super Admin : une case par fonction, un nombre par limite.
 * Avant d'enregistrer, un aperçu dit combien de boutiques sont concernées et lesquelles dépassent déjà.
 */
@Component({
  selector: 'app-droits-offres',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5 flex flex-col gap-4" aria-labelledby="droitsOffresTitre">
      <div>
        <h2 id="droitsOffresTitre" class="text-base font-extrabold m-0">Ce que contient chaque offre</h2>
        <p class="text-xs text-[var(--ink-muted)] m-0">Cochez les fonctions, écrivez les limites (vide = illimité). Les boutiques de l’offre reçoivent les changements tout de suite, sans rien perdre.</p>
      </div>

      <div class="overflow-x-auto -mx-5 px-5">
        <table class="w-full min-w-[560px] text-sm border-collapse">
          <thead>
            <tr class="text-left">
              <th scope="col" class="py-2 pr-3 text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)]">Fonction</th>
              @for (o of offres(); track o.id) {
                <th scope="col" class="py-2 px-2 text-center">
                  <div class="font-extrabold">{{ o.name }}</div>
                  <div class="text-xs font-semibold text-[var(--ink-muted)] tabular">{{ prix(o.price) }}</div>
                </th>
              }
            </tr>
          </thead>
          <tbody>
            @for (f of fonctions; track f.cle) {
              <tr class="border-t border-[var(--border)]">
                <th scope="row" class="py-2 pr-3 text-left font-semibold">{{ f.libelle }}</th>
                @for (o of offres(); track o.id) {
                  <td class="py-2 px-2 text-center">
                    <input
                      type="checkbox"
                      class="w-5 h-5 accent-[var(--primary)] cursor-pointer"
                      [attr.aria-label]="f.libelle + ' — offre ' + o.name"
                      [checked]="brouillon()[o.id]?.fonctions?.[f.cle] ?? false"
                      (change)="changerFonction(o.id, f.cle, $any($event.target).checked)"
                    />
                  </td>
                }
              </tr>
            }
            <tr class="border-t-2 border-[var(--border)]">
              <th scope="col" class="pt-4 pb-2 pr-3 text-left text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)]" [attr.colspan]="offres().length + 1">Limites</th>
            </tr>
            @for (l of limites; track l.cle) {
              <tr class="border-t border-[var(--border)]">
                <th scope="row" class="py-2 pr-3 text-left font-semibold">{{ l.libelle }}</th>
                @for (o of offres(); track o.id) {
                  <td class="py-2 px-2 text-center">
                    <input
                      type="number"
                      min="0"
                      max="100000"
                      inputmode="numeric"
                      placeholder="illimité"
                      class="w-24 px-2 py-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] text-center text-xs font-bold tabular focus:outline-none focus:border-[var(--primary)]"
                      [attr.aria-label]="l.libelle + ' — offre ' + o.name"
                      [value]="brouillon()[o.id]?.limites?.[l.cle] ?? ''"
                      (input)="changerLimite(o.id, l.cle, $any($event.target).value)"
                    />
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (erreur()) {
        <p class="m-0 text-xs font-semibold text-[var(--red-ink)] bg-[var(--red-bg)] border border-[var(--red-border)] rounded-[12px] px-3 py-2" role="alert">{{ erreur() }}</p>
      }

      @if (apercu(); as a) {
        <div class="rounded-[14px] border-2 border-[var(--amber-border)] bg-[var(--amber-bg)] p-4 flex flex-col gap-2 text-sm" role="alertdialog" aria-labelledby="apercuTitre">
          <h3 id="apercuTitre" class="m-0 text-sm font-extrabold text-[var(--amber-ink)]">Avant d’enregistrer</h3>
          <ul class="m-0 pl-5 flex flex-col gap-1">
            @for (ligne of a; track ligne.offre) {
              <li>
                <b>{{ ligne.offre }}</b> : {{ ligne.apercu.boutiques }} boutique(s) concernée(s).
                @for (d of ligne.apercu.depassements; track d.boutique_id + d.limite) {
                  <div class="text-xs">⚠ {{ d.boutique }} a déjà {{ d.utilise }} {{ d.limite.toLowerCase() }} pour {{ d.maximum }} permis : elle garde tout, mais ne pourra plus en ajouter.</div>
                }
              </li>
            }
          </ul>
          <div class="flex flex-wrap gap-2 mt-1">
            <button type="button" class="px-3.5 py-2 rounded-[12px] bg-[var(--primary)] text-[var(--on-primary)] text-xs font-bold disabled:opacity-50" [disabled]="enCours()" (click)="enregistrer()">Confirmer et enregistrer</button>
            <button type="button" class="px-3.5 py-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-xs font-bold" [disabled]="enCours()" (click)="apercu.set(null)">Revenir</button>
          </div>
        </div>
      } @else if (modifiees().length) {
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-bold text-[var(--amber-ink)]">Changements non enregistrés : {{ modifiees().join(', ') }}</span>
          <div class="flex gap-2">
            <button type="button" class="px-3.5 py-2 rounded-[12px] border border-[var(--border)] bg-[var(--muted-bg)] text-xs font-bold" (click)="annuler()">Annuler</button>
            <button type="button" class="px-3.5 py-2 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] text-xs font-bold disabled:opacity-50" [disabled]="enCours()" (click)="verifier()">Vérifier et enregistrer</button>
          </div>
        </div>
      }
    </section>
  `,
})
export class DroitsOffres {
  private readonly admin = inject(AdminStore);

  readonly fonctions = FONCTIONS;
  readonly limites = LIMITES;
  readonly prix = offerPriceLabel;

  readonly offres = computed(() => this.admin.offers.sorted().filter((o): o is Offer & { droits: DroitsOffre } => o.droits !== undefined));
  readonly brouillon = signal<Brouillon>({});
  readonly apercu = signal<{ offre: string; id: string; apercu: ApercuDroits }[] | null>(null);
  readonly enCours = signal(false);
  readonly erreur = signal<string | null>(null);

  /** Noms des offres dont le brouillon diffère de ce qui est enregistré. */
  readonly modifiees = computed(() =>
    this.offres()
      .filter((o) => JSON.stringify(this.brouillon()[o.id]) !== JSON.stringify(copie(o.droits)))
      .map((o) => o.name),
  );

  constructor() {
    // Le brouillon repart des offres enregistrées à chaque rechargement
    effect(() => {
      const offres = this.offres();
      untracked(() => this.brouillon.set(Object.fromEntries(offres.map((o) => [o.id, copie(o.droits)]))));
    });
  }

  changerFonction(offre: string, cle: string, inclus: boolean): void {
    this.apercu.set(null);
    this.brouillon.update((b) => ({ ...b, [offre]: { ...b[offre], fonctions: { ...b[offre].fonctions, [cle]: inclus } } }));
  }

  changerLimite(offre: string, cle: string, texte: string): void {
    this.apercu.set(null);
    const valeur = texte.trim() === '' ? null : Math.max(0, Math.floor(Number(texte)));
    if (valeur !== null && !Number.isFinite(valeur)) return;
    this.brouillon.update((b) => ({ ...b, [offre]: { ...b[offre], limites: { ...b[offre].limites, [cle]: valeur } } }));
  }

  annuler(): void {
    this.apercu.set(null);
    this.erreur.set(null);
    this.brouillon.set(Object.fromEntries(this.offres().map((o) => [o.id, copie(o.droits)])));
  }

  async verifier(): Promise<void> {
    this.enCours.set(true);
    this.erreur.set(null);
    const lignes: { offre: string; id: string; apercu: ApercuDroits }[] = [];
    for (const o of this.offres().filter((x) => this.modifiees().includes(x.name))) {
      const resultat = await this.admin.offers.apercuDroits(o.id, this.brouillon()[o.id]);
      if (typeof resultat === 'string') {
        this.erreur.set(`${o.name} : ${resultat}`);
        this.enCours.set(false);
        return;
      }
      lignes.push({ offre: o.name, id: o.id, apercu: resultat });
    }
    this.apercu.set(lignes);
    this.enCours.set(false);
  }

  async enregistrer(): Promise<void> {
    const lignes = this.apercu() ?? [];
    this.enCours.set(true);
    for (const ligne of lignes) {
      const erreur = await this.admin.offers.majDroits(ligne.id, this.brouillon()[ligne.id]);
      if (erreur) {
        this.erreur.set(`${ligne.offre} : ${erreur}`);
        break;
      }
    }
    this.enCours.set(false);
    this.apercu.set(null);
    if (!this.erreur()) this.admin.notify('Droits des offres enregistrés');
  }
}

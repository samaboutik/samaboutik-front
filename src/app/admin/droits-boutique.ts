import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FONCTIONS, LIMITES, estUneFonction } from '../droits';
import { AdminStore } from './admin-store';

const CARTE = 'bg-[var(--surface)] border border-[var(--border)] rounded-[20px] min-w-0';

const SOURCES: Record<string, string> = {
  essai: 'Essai gratuit',
  abonnement: 'Abonnement payé',
  grace: 'Période de grâce',
  gratuit: 'Offre gratuite',
  manuel: 'Offre attribuée',
};

function date(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Droits d'une boutique dans sa fiche du Super Admin : droits du moment, exceptions accordées,
 * et gestes commerciaux (prolonger l'essai, offrir un mois).
 */
@Component({
  selector: 'app-droits-boutique',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section [class]="carte + ' p-5 flex flex-col gap-5'" aria-labelledby="droitsTitre">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="droitsTitre" class="text-base font-extrabold m-0">Droits et exceptions</h3>
          @if (etat(); as e) {
            <p class="text-xs text-[var(--ink-muted)] m-0 mt-0.5">
              Droits de l’offre <b class="text-[var(--ink)]">{{ e.droits.offre.nom }}</b> • {{ source() }}{{ e.droits.fin_le ? ' jusqu’au ' + date(e.droits.fin_le) : '' }}
            </p>
          }
        </div>
        @if (etat(); as e) {
          <div class="flex flex-wrap items-center gap-2">
            @if (e.statut === 'essai') {
              <select #jours aria-label="Jours d’essai en plus" class="px-2.5 py-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-xs font-semibold">
                <option value="7">7 jours</option>
                <option value="14">14 jours</option>
                <option value="30">30 jours</option>
              </select>
              <button type="button" [class]="boutonSecondaire" [disabled]="enCours()" (click)="prolonger(+jours.value)">Prolonger l’essai</button>
            }
            @if (e.droits.offre.prix_mensuel > 0 && e.statut !== 'suspendue') {
              <button type="button" [class]="boutonSecondaire" [disabled]="enCours()" (click)="offrirUnMois()">Offrir un mois</button>
            }
          </div>
        }
      </div>

      @if (erreur()) {
        <p class="m-0 text-xs font-semibold text-[var(--red-ink)] bg-[var(--red-bg)] border border-[var(--red-border)] rounded-[12px] px-3 py-2" role="alert">{{ erreur() }}</p>
      }

      @if (etat(); as e) {
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div>
            <h4 class="text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)] m-0 mb-2">Limites et consommation</h4>
            <ul class="list-none m-0 p-0 flex flex-col gap-1.5 text-sm">
              @for (l of limites; track l.cle) {
                <li class="flex justify-between gap-3">
                  <span>{{ l.libelle }}</span>
                  <span class="font-bold tabular" [class.text-[var(--red-ink)]]="depasse(l.cle)">
                    @if (l.cle !== 'jours_historique' && e.droits.consommation[l.cle] !== undefined) {
                      {{ e.droits.consommation[l.cle] }} /
                    }
                    {{ e.droits.limites[l.cle] ?? 'illimité' }}
                  </span>
                </li>
              }
            </ul>
          </div>
          <div>
            <h4 class="text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)] m-0 mb-2">Fonctions</h4>
            <ul class="list-none m-0 p-0 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-sm">
              @for (f of fonctions; track f.cle) {
                <li class="flex items-center gap-1.5" [class.text-[var(--ink-muted)]]="!e.droits.fonctions[f.cle]">
                  <span aria-hidden="true">{{ e.droits.fonctions[f.cle] ? '✓' : '🔒' }}</span>
                  <span>{{ f.libelle }}</span>
                  <span class="sr-only">{{ e.droits.fonctions[f.cle] ? '(inclus)' : '(non inclus)' }}</span>
                </li>
              }
            </ul>
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <h4 class="text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)] m-0">Exceptions pour cette boutique</h4>
          @for (x of e.exceptions; track x.id) {
            <div class="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--border)] px-3 py-2 text-sm" [class.opacity-60]="x.expiree">
              <div class="min-w-0">
                <span class="font-bold">{{ x.libelle }} : {{ valeur(x.cle, x.valeur) }}</span>
                <span class="text-xs text-[var(--ink-muted)]">
                  {{ x.fin_le ? (x.expiree ? ' • terminée le ' : ' • jusqu’au ') + date(x.fin_le) : ' • sans date de fin' }}{{ x.motif ? ' • ' + x.motif : '' }}{{ x.accordee_par ? ' • par ' + x.accordee_par : '' }}
                </span>
              </div>
              <button type="button" class="text-xs font-bold text-[var(--red-ink)] underline" [disabled]="enCours()" (click)="retirer(x.id)">Retirer</button>
            </div>
          } @empty {
            <p class="m-0 text-xs text-[var(--ink-muted)]">Aucune exception : la boutique a exactement les droits de son offre.</p>
          }

          <form class="mt-1 grid grid-cols-1 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 items-end rounded-[14px] bg-[var(--muted-bg)] p-3" (submit)="ajouter($event)">
            <label class="flex flex-col gap-1 text-xs font-bold">
              Fonction ou limite
              <select class="px-2.5 py-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold" [value]="cle()" (change)="choisirCle($any($event.target).value)">
                <optgroup label="Limites">
                  @for (l of limites; track l.cle) {
                    <option [value]="l.cle">{{ l.libelle }}</option>
                  }
                </optgroup>
                <optgroup label="Fonctions">
                  @for (f of fonctions; track f.cle) {
                    <option [value]="f.cle">{{ f.libelle }}</option>
                  }
                </optgroup>
              </select>
            </label>
            @if (estFonction()) {
              <label class="flex flex-col gap-1 text-xs font-bold">
                Pour cette boutique
                <select class="px-2.5 py-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold" (change)="inclus.set($any($event.target).value === 'oui')">
                  <option value="oui" [selected]="inclus()">Inclus (offert)</option>
                  <option value="non" [selected]="!inclus()">Non inclus</option>
                </select>
              </label>
            } @else {
              <label class="flex flex-col gap-1 text-xs font-bold">
                Nouvelle limite
                <input type="number" min="0" max="100000" inputmode="numeric" placeholder="vide = illimité" class="px-2.5 py-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold tabular" [value]="nombre()" (input)="nombre.set($any($event.target).value)" />
              </label>
            }
            <label class="flex flex-col gap-1 text-xs font-bold">
              Jusqu’au (facultatif)
              <input type="date" [min]="aujourdhui" class="px-2.5 py-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold" [value]="finLe()" (input)="finLe.set($any($event.target).value)" />
            </label>
            <label class="flex flex-col gap-1 text-xs font-bold sm:col-span-2">
              Motif (facultatif)
              <input type="text" maxlength="120" placeholder="Ex. geste commercial, bon client" class="px-2.5 py-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-xs" [value]="motif()" (input)="motif.set($any($event.target).value)" />
            </label>
            <button type="submit" class="px-3.5 py-2 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-[var(--on-primary)] text-xs font-bold disabled:opacity-50" [disabled]="enCours()">Accorder l’exception</button>
          </form>
        </div>
      } @else {
        <p class="m-0 text-xs text-[var(--ink-muted)]" role="status">Chargement des droits…</p>
      }
    </section>
  `,
})
export class DroitsBoutique {
  readonly admin = inject(AdminStore);
  readonly boutiqueId = input.required<number>();

  readonly carte = CARTE;
  readonly boutonSecondaire = 'px-3.5 py-2 rounded-[12px] border border-[var(--border)] bg-[var(--muted-bg)] text-xs font-bold hover:bg-[var(--border)] disabled:opacity-50';
  readonly fonctions = FONCTIONS;
  readonly limites = LIMITES;
  readonly date = date;
  readonly aujourdhui = new Date().toISOString().slice(0, 10);

  readonly etat = this.admin.droitsBoutique;
  readonly source = computed(() => SOURCES[this.etat()?.droits.source ?? ''] ?? '');
  readonly enCours = signal(false);
  readonly erreur = signal<string | null>(null);

  // Formulaire d'exception
  readonly cle = signal(LIMITES[1].cle);
  readonly estFonction = computed(() => estUneFonction(this.cle()));
  readonly inclus = signal(true);
  readonly nombre = signal('');
  readonly finLe = signal('');
  readonly motif = signal('');

  depasse(cle: string): boolean {
    const d = this.etat()?.droits;
    const limite = d?.limites[cle];
    const utilise = d?.consommation[cle];
    return limite !== null && limite !== undefined && utilise !== undefined && utilise > limite;
  }

  valeur(cle: string, valeur: boolean | number | null): string {
    if (estUneFonction(cle)) return valeur ? 'inclus' : 'non inclus';
    return valeur === null ? 'illimité' : String(valeur);
  }

  prolonger(jours: number): Promise<boolean> {
    return this.agir(() => this.admin.prolongerEssai(this.boutiqueId(), jours));
  }

  offrirUnMois(): Promise<boolean> {
    return this.agir(() => this.admin.offrirUnMois(this.boutiqueId()));
  }

  retirer(exceptionId: number): Promise<boolean> {
    return this.agir(() => this.admin.retirerException(this.boutiqueId(), exceptionId));
  }

  choisirCle(cle: string): void {
    this.cle.set(cle);
    this.erreur.set(null);
  }

  async ajouter(evenement: Event): Promise<void> {
    evenement.preventDefault();
    const texte = this.nombre().trim();
    if (!this.estFonction() && texte !== '' && !/^\d+$/.test(texte)) {
      this.erreur.set('Écrivez un nombre, ou laissez vide pour illimité.');
      return;
    }
    const valeur = this.estFonction() ? this.inclus() : texte === '' ? null : Number(texte);
    const fait = await this.agir(() => this.admin.ajouterException(this.boutiqueId(), { cle: this.cle(), valeur, fin_le: this.finLe() || null, motif: this.motif() }));
    if (fait) {
      this.nombre.set('');
      this.finLe.set('');
      this.motif.set('');
    }
  }

  /** Lance une action ; affiche son erreur s'il y en a une. Renvoie vrai si elle a réussi. */
  async agir(action: () => Promise<string | null>): Promise<boolean> {
    this.enCours.set(true);
    this.erreur.set(null);
    const erreur = await action();
    this.enCours.set(false);
    this.erreur.set(erreur);
    return erreur === null;
  }
}

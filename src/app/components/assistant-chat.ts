import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AssistantService, QUESTIONS, QuestionAssistant, libelleEcran } from '../assistant';
import { ViewId } from '../models';
import { BoutikStore } from '../store';

/**
 * Bulle de l'assistant, présente sur tous les écrans du gérant : un bouton rond qui ouvre la conversation
 * dans une fenêtre (plein écran sur téléphone).
 */
@Component({
  selector: 'app-assistant-chat',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (assistant.ouvert()) {
      <section
        #fenetre
        class="sb-sheet-enter fixed z-40 inset-0 lg:inset-auto lg:right-6 lg:bottom-6 lg:w-[420px] lg:h-[min(680px,calc(100vh-48px))] bg-[var(--bg)] lg:rounded-2xl lg:border-2 lg:border-[var(--border)] lg:shadow-[0_24px_60px_rgba(28,25,23,0.28)] flex flex-col overflow-hidden"
        role="dialog"
        aria-labelledby="assistantTitre"
      >
        <!-- En-tête -->
        <header class="bg-[var(--primary)] text-white px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] lg:pt-3 flex items-center gap-2.5 shrink-0">
          <span class="w-9 h-9 rounded-full bg-white/15 grid place-items-center shrink-0" aria-hidden="true">
            <mat-icon class="mat-icon-sm">auto_awesome</mat-icon>
          </span>
          <div class="min-w-0 flex-1">
            <h2 id="assistantTitre" class="m-0 font-display font-extrabold text-[16px] leading-tight">Assistant SamaBoutik</h2>
            <div class="text-[12px] text-white/80 truncate">
              {{ store.enLigne() ? 'Répond avec les chiffres de ' + store.shop().name : 'Hors ligne : revient avec le réseau' }}
            </div>
          </div>
          @if (assistant.echanges().length) {
            <button type="button" class="h-9 px-2.5 rounded-lg bg-white/15 border border-white/25 text-[12px] font-bold shrink-0 hover:bg-white/25" (click)="assistant.effacer()">
              Effacer
            </button>
          }
          <button
            #boutonFermer
            type="button"
            class="w-9 h-9 rounded-lg bg-white/15 border border-white/25 grid place-items-center shrink-0 hover:bg-white/25"
            aria-label="Fermer l’assistant"
            (click)="fermer()"
          >
            <mat-icon class="mat-icon-sm" aria-hidden="true">close</mat-icon>
          </button>
        </header>

        <!-- Conversation -->
        <div #fil class="flex-1 overflow-y-auto px-3.5 py-4 flex flex-col gap-3" aria-live="polite">
          <div class="flex gap-2 items-start">
            <span class="w-8 h-8 rounded-full bg-[var(--primary)] text-white grid place-items-center shrink-0" aria-hidden="true">
              <mat-icon class="mat-icon-xs">auto_awesome</mat-icon>
            </span>
            <div class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-xl rounded-tl-sm px-3 py-2.5 text-[14px] text-[var(--ink)]">
              Bonjour {{ store.shop().owner }} ! Choisissez une question en bas : je réponds avec les vrais chiffres de votre boutique.
            </div>
          </div>

          @for (e of assistant.echanges(); track e.id) {
            <div class="self-end max-w-[85%] bg-[var(--secondary)] text-white rounded-xl rounded-tr-sm px-3 py-2 text-[14px] font-bold">
              {{ e.libelle }}
            </div>

            <div class="flex gap-2 items-start">
              <span class="w-8 h-8 rounded-full bg-[var(--primary)] text-white grid place-items-center shrink-0" aria-hidden="true">
                <mat-icon class="mat-icon-xs">auto_awesome</mat-icon>
              </span>
              <div class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-xl rounded-tl-sm px-3 py-2.5 min-w-0 flex-1 flex flex-col gap-2">
                @if (e.reponse; as r) {
                  @if (r.chiffre) {
                    <div class="font-display font-extrabold text-[22px] leading-tight text-[var(--ink)] tabular">{{ r.chiffre }}</div>
                  }
                  <p class="m-0 text-[14px] leading-relaxed text-[var(--ink)]">{{ r.reponse }}</p>

                  @if (r.elements.length) {
                    <ul class="m-0 p-0 list-none flex flex-col divide-y divide-[var(--border)] border-y border-[var(--border)]">
                      @for (el of r.elements; track $index) {
                        <li class="flex items-center justify-between gap-3 py-1.5">
                          <div class="min-w-0">
                            <div class="text-[13px] font-bold text-[var(--ink)] truncate">{{ el.libelle }}</div>
                            @if (el.detail) {
                              <div class="text-[11.5px] text-[var(--ink-muted)] tabular">{{ el.detail }}</div>
                            }
                          </div>
                          @if (el.valeur) {
                            <div
                              class="shrink-0 inline-flex items-center gap-1 text-[12.5px] font-extrabold tabular text-right"
                              [class.text-[var(--red-ink)]]="el.alerte"
                              [class.text-[var(--ink)]]="!el.alerte"
                            >
                              @if (el.alerte) {
                                <mat-icon class="mat-icon-xs" aria-hidden="true">error</mat-icon>
                                <span class="sr-only">Attention :</span>
                              }
                              {{ el.valeur }}
                            </div>
                          }
                        </li>
                      }
                    </ul>
                  }

                  @if (r.note) {
                    <p class="m-0 text-[11.5px] text-[var(--ink-muted)]">{{ r.note }}</p>
                  }
                  @if (ecran(r.ecran); as libelle) {
                    <button
                      type="button"
                      class="self-start h-9 px-3 rounded-lg border-2 border-[var(--secondary)] text-[var(--secondary)] font-display font-bold text-[13px] inline-flex items-center gap-1 hover:bg-[var(--secondary-soft)] transition-colors"
                      (click)="ouvrirEcran(r.ecran)"
                    >
                      <span>{{ libelle }}</span>
                      <mat-icon class="mat-icon-xs" aria-hidden="true">arrow_forward</mat-icon>
                    </button>
                  }
                } @else if (e.erreur) {
                  <p class="m-0 text-[14px] font-semibold text-[var(--red)]" role="alert">{{ e.erreur }}</p>
                  <button
                    type="button"
                    class="self-start h-9 px-3 rounded-lg border-2 border-[var(--red)] text-[var(--red)] font-display font-bold text-[13px]"
                    (click)="demander(e.question)"
                  >
                    Redemander
                  </button>
                } @else {
                  <p class="m-0 text-[14px] text-[var(--ink-muted)]">Je calcule…</p>
                }
              </div>
            </div>
          }
        </div>

        <!-- Questions toutes prêtes -->
        <div class="shrink-0 border-t-2 border-[var(--border)] bg-[var(--surface)] px-3 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] lg:pb-3 flex flex-col gap-2">
          @if (!store.enLigne()) {
            <p class="m-0 text-[12px] font-semibold text-[var(--amber-ink)]" role="status">
              L’assistant a besoin d’internet. Vos ventes, elles, continuent sans réseau.
            </p>
          }
          <div class="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[var(--muted-bg)]" role="group" aria-label="Thème des questions">
            @for (g of questions; track g.titre; let i = $index) {
              <button
                type="button"
                class="h-8 rounded-lg text-[12.5px] font-bold inline-flex items-center justify-center gap-1 transition-colors"
                [class.bg-[var(--surface)]]="groupe() === i"
                [class.text-[var(--ink)]]="groupe() === i"
                [class.shadow-sm]="groupe() === i"
                [class.text-[var(--ink-muted)]]="groupe() !== i"
                [attr.aria-pressed]="groupe() === i"
                [attr.aria-label]="g.titre"
                (click)="groupe.set(i)"
              >
                <mat-icon class="mat-icon-xs" aria-hidden="true">{{ g.icone }}</mat-icon>
                {{ g.court }}
              </button>
            }
          </div>
          <div class="flex flex-wrap gap-1.5">
            @for (q of questionsDuGroupe(); track q.id) {
              <button
                type="button"
                class="min-h-9 px-3 py-1.5 rounded-full border-2 border-[var(--border)] bg-[var(--bg)] text-[13px] font-bold text-[var(--ink)] hover:border-[var(--secondary)] hover:bg-[var(--secondary-soft)] disabled:opacity-50 disabled:pointer-events-none transition-colors"
                [disabled]="!store.enLigne()"
                (click)="demander(q.id)"
              >
                {{ q.libelle }}
              </button>
            }
          </div>
        </div>
      </section>
    } @else if (boutonVisible()) {
      <button
        #boutonOuvrir
        type="button"
        class="fixed z-40 right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] lg:right-6 lg:bottom-6 h-14 w-14 lg:w-auto lg:px-5 rounded-full bg-[var(--primary)] text-white border-2 border-[var(--primary-dark)] shadow-[0_10px_28px_rgba(28,25,23,0.3)] inline-flex items-center justify-center gap-2 font-display font-extrabold text-[14px] hover:brightness-110 active:scale-95 transition-all"
        aria-label="Ouvrir l’assistant"
        (click)="assistant.ouvrir()"
      >
        <mat-icon aria-hidden="true">auto_awesome</mat-icon>
        <span class="hidden lg:inline">Assistant</span>
      </button>
    }
  `,
})
export class AssistantChat {
  readonly store = inject(BoutikStore);
  readonly assistant = inject(AssistantService);
  private readonly injector = inject(Injector);

  private readonly fil = viewChild<ElementRef<HTMLElement>>('fil');
  private readonly boutonFermer = viewChild<ElementRef<HTMLButtonElement>>('boutonFermer');
  private readonly boutonOuvrir = viewChild<ElementRef<HTMLButtonElement>>('boutonOuvrir');

  readonly questions = QUESTIONS;
  readonly ecran = libelleEcran;
  readonly groupe = signal(0);
  readonly questionsDuGroupe = computed(() => QUESTIONS[this.groupe()].questions);

  /** Sur la caisse du téléphone, le bouton cacherait « Encaisser » : on le retire. */
  readonly boutonVisible = computed(() => this.store.activeView() !== 'caisse');

  constructor() {
    // Écouté avant l'écran principal, qui ferme ses propres fenêtres avec Échap
    const surEchap = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') this.echap();
    };
    document.addEventListener('keydown', surEchap, { capture: true });
    inject(DestroyRef).onDestroy(() => document.removeEventListener('keydown', surEchap, { capture: true }));

    // À l'ouverture, le clavier arrive sur la fenêtre ; à la fermeture, il revient sur le bouton
    let premier = true;
    effect(() => {
      const ouvert = this.assistant.ouvert();
      if (premier) {
        premier = false;
        if (!ouvert) return;
      }
      untracked(() =>
        afterNextRender(
          () => {
            if (ouvert) {
              this.boutonFermer()?.nativeElement.focus();
              this.descendre();
            } else {
              this.boutonOuvrir()?.nativeElement.focus({ preventScroll: true });
            }
          },
          { injector: this.injector },
        ),
      );
    });
  }

  async demander(question: QuestionAssistant): Promise<void> {
    const reponse = this.assistant.poser(question);
    this.apresAffichage(() => this.descendre());
    await reponse;
    this.apresAffichage(() => this.descendre());
  }

  ouvrirEcran(ecran: ViewId | null): void {
    if (!ecran) return;
    this.store.switchView(ecran);
    // Sur téléphone la fenêtre couvre tout l'écran : on la ferme pour montrer l'écran demandé
    if (!matchMedia('(min-width: 1024px)').matches) this.assistant.fermer();
  }

  fermer(): void {
    this.assistant.fermer();
  }

  /** Échap ferme d'abord la fenêtre (produit, client, reçu) ouverte par-dessus, pas l'assistant. */
  echap(): void {
    const s = this.store;
    if (s.activeReceiptOp() || s.activeProductId() || s.addProductModalOpen() || s.addClientModalOpen()) return;
    this.assistant.fermer();
  }

  private descendre(): void {
    const fil = this.fil()?.nativeElement;
    fil?.scrollTo({ top: fil.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  private apresAffichage(f: () => void): void {
    afterNextRender(f, { injector: this.injector });
  }
}

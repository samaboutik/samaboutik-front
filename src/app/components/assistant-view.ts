import { ChangeDetectionStrategy, Component, Injector, afterNextRender, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AssistantService, QUESTIONS, QuestionAssistant, libelleEcran } from '../assistant';
import { BoutikStore } from '../store';

@Component({
  selector: 'app-assistant-view',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sb-enter">
      <!-- Mobile Hero Header -->
      <header class="lg:hidden bg-[var(--primary)] text-white px-4 py-3.5 border-b-[3px] border-[var(--primary-dark)] flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="font-display font-extrabold text-[17px] leading-tight">Assistant</div>
          <div class="text-xs text-white/80 truncate">Les chiffres de votre boutique, en une question</div>
        </div>
        @if (assistant.echanges().length) {
          <button type="button" class="h-9 px-3 rounded-lg bg-white/15 border border-white/30 text-[12px] font-bold shrink-0" (click)="assistant.effacer()">
            Effacer
          </button>
        }
      </header>

      <div class="px-4 pt-3.5 lg:p-0 grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-4 lg:gap-5 items-start">
        <!-- Questions toutes prêtes -->
        <section class="flex flex-col gap-3 lg:sticky lg:top-6 order-2 lg:order-1" aria-label="Questions">
          @if (!store.enLigne()) {
            <p class="m-0 rounded-[10px] border-2 border-[var(--amber-border)] bg-[var(--amber-bg)] px-3 py-2.5 text-[13px] font-semibold text-[var(--amber-ink)]" role="status">
              L’assistant a besoin d’internet pour calculer vos chiffres. Vos ventes, elles, continuent sans réseau.
            </p>
          }
          @for (groupe of questions; track groupe.titre) {
            <div class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-xl p-3">
              <h2 class="m-0 mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                <mat-icon class="mat-icon-xs" aria-hidden="true">{{ groupe.icone }}</mat-icon>
                {{ groupe.titre }}
              </h2>
              <div class="flex flex-wrap gap-2">
                @for (q of groupe.questions; track q.id) {
                  <button
                    type="button"
                    class="min-h-10 px-3 py-2 rounded-full border-2 border-[var(--border)] bg-[var(--bg)] text-[13px] font-bold text-[var(--ink)] text-left hover:border-[var(--secondary)] hover:bg-[var(--secondary-soft)] disabled:opacity-50 disabled:pointer-events-none transition-colors"
                    [disabled]="!store.enLigne()"
                    (click)="demander(q.id)"
                  >
                    {{ q.libelle }}
                  </button>
                }
              </div>
            </div>
          }
        </section>

        <!-- Conversation -->
        <section class="flex flex-col gap-3 order-1 lg:order-2 min-w-0" aria-label="Conversation avec l’assistant" aria-live="polite">
          <div class="hidden lg:flex items-center justify-between gap-3">
            <p class="m-0 text-[13px] text-[var(--ink-muted)] font-medium">Les réponses sont calculées sur vos ventes, vos clients et votre stock.</p>
            @if (assistant.echanges().length) {
              <button type="button" class="h-9 px-3 rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] text-[13px] font-bold text-[var(--ink-muted)] hover:text-[var(--ink)]" (click)="assistant.effacer()">
                Effacer la conversation
              </button>
            }
          </div>

          <div class="flex gap-2.5 items-start">
            <div class="w-9 h-9 rounded-full bg-[var(--primary)] text-white grid place-items-center shrink-0" aria-hidden="true">
              <mat-icon class="mat-icon-sm">auto_awesome</mat-icon>
            </div>
            <div class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-xl rounded-tl-sm px-3.5 py-3 text-[14px] text-[var(--ink)] max-w-[560px]">
              Bonjour {{ store.shop().owner }} ! Touchez une question
              <span class="lg:hidden">ci-dessous</span><span class="hidden lg:inline">à gauche</span> :
              je réponds avec les vrais chiffres de {{ store.shop().name }}.
            </div>
          </div>

          @for (e of assistant.echanges(); track e.id) {
            <div class="self-end max-w-[85%] bg-[var(--secondary)] text-white rounded-xl rounded-tr-sm px-3.5 py-2.5 text-[14px] font-bold">
              {{ e.libelle }}
            </div>

            <div class="flex gap-2.5 items-start">
              <div class="w-9 h-9 rounded-full bg-[var(--primary)] text-white grid place-items-center shrink-0" aria-hidden="true">
                <mat-icon class="mat-icon-sm">auto_awesome</mat-icon>
              </div>
              <div class="bg-[var(--surface)] border-2 border-[var(--border)] rounded-xl rounded-tl-sm px-3.5 py-3 min-w-0 flex-1 max-w-[560px] flex flex-col gap-2.5">
                @if (e.reponse; as r) {
                  @if (r.chiffre) {
                    <div class="font-display font-extrabold text-[24px] leading-tight text-[var(--ink)] tabular">{{ r.chiffre }}</div>
                  }
                  <p class="m-0 text-[14px] leading-relaxed text-[var(--ink)]">{{ r.reponse }}</p>

                  @if (r.elements.length) {
                    <ul class="m-0 p-0 list-none flex flex-col divide-y divide-[var(--border)] border-y border-[var(--border)]">
                      @for (el of r.elements; track $index) {
                        <li class="flex items-center justify-between gap-3 py-2">
                          <div class="min-w-0">
                            <div class="text-[14px] font-bold text-[var(--ink)] truncate">{{ el.libelle }}</div>
                            @if (el.detail) {
                              <div class="text-[12px] text-[var(--ink-muted)] tabular">{{ el.detail }}</div>
                            }
                          </div>
                          @if (el.valeur) {
                            <div
                              class="shrink-0 inline-flex items-center gap-1 text-[13px] font-extrabold tabular text-right"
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
                    <p class="m-0 text-[12px] text-[var(--ink-muted)]">{{ r.note }}</p>
                  }
                  @if (ecran(r.ecran); as libelle) {
                    <button
                      type="button"
                      class="self-start h-9 px-3 rounded-lg border-2 border-[var(--secondary)] text-[var(--secondary)] font-display font-bold text-[13px] inline-flex items-center gap-1 hover:bg-[var(--secondary-soft)] transition-colors"
                      (click)="ouvrir(r.ecran)"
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
          <div id="finConversation"></div>
        </section>
      </div>
    </div>
  `,
})
export class AssistantView {
  readonly store = inject(BoutikStore);
  readonly assistant = inject(AssistantService);
  private readonly injector = inject(Injector);

  readonly questions = QUESTIONS;
  readonly ecran = libelleEcran;

  async demander(question: QuestionAssistant): Promise<void> {
    const reponse = this.assistant.poser(question);
    this.montrerLaFin();
    await reponse;
    this.montrerLaFin();
  }

  ouvrir(ecran: Parameters<BoutikStore['switchView']>[0] | null): void {
    if (ecran) this.store.switchView(ecran);
  }

  /** Fait défiler jusqu'à la dernière réponse une fois affichée. */
  private montrerLaFin(): void {
    afterNextRender(
      () => document.getElementById('finConversation')?.scrollIntoView({ behavior: 'smooth', block: 'end' }),
      { injector: this.injector },
    );
  }
}

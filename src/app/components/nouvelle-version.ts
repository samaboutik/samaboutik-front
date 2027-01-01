import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { PwaService } from '../core/pwa';

/** Bandeau en bas de l'écran, sur toutes les pages, quand une nouvelle version de SamaBoutik est prête. */
@Component({
  selector: 'app-nouvelle-version',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pwa.nouvelleVersion() && !plusTard()) {
      <div
        class="fixed left-4 right-4 bottom-4 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-sm z-[80] rounded-[14px] bg-[#45210D] text-white shadow-2xl px-4 py-3.5 flex flex-wrap items-center gap-3"
        role="status"
        aria-live="polite"
      >
        <p class="m-0 flex-1 min-w-[180px] text-sm font-semibold leading-snug">
          Une nouvelle version de SamaBoutik est disponible.
        </p>
        <div class="flex items-center gap-2">
          <button type="button" class="h-9 px-3 rounded-lg text-[13px] font-bold text-white/80 hover:text-white" (click)="plusTard.set(true)">
            Plus tard
          </button>
          <button
            type="button"
            class="h-9 px-3.5 rounded-lg bg-[#E9B44C] text-[#2A1307] font-bold text-[13px] hover:brightness-105 disabled:opacity-60"
            [disabled]="enCours()"
            (click)="installer()"
          >
            {{ enCours() ? 'Installation…' : 'Mettre à jour' }}
          </button>
        </div>
      </div>
    }
  `,
})
export class NouvelleVersion {
  readonly pwa = inject(PwaService);
  readonly plusTard = signal(false);
  readonly enCours = signal(false);

  installer(): void {
    this.enCours.set(true);
    void this.pwa.mettreAJour();
  }
}

import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { PwaService } from '../core/pwa';

/**
 * Invitation à installer SamaBoutik sur l'écran d'accueil, dans l'app du gérant.
 * Android, Chrome et Edge : un bouton. iPhone : le geste à faire dans Safari (pas d'installation automatique).
 */
@Component({
  selector: 'app-installer-app',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <div class="m-4 lg:m-0 lg:mb-4 rounded-[10px] border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2" role="status">
        <mat-icon class="mat-icon-sm shrink-0 text-[var(--secondary)]" aria-hidden="true">install_mobile</mat-icon>
        <p class="m-0 flex-1 min-w-[220px] text-sm font-semibold text-[var(--ink)]">
          @if (pwa.installable()) {
            Installez SamaBoutik sur cet appareil : il s’ouvre comme une application, même sans réseau.
          } @else {
            Pour installer SamaBoutik sur votre iPhone : dans Safari, touchez
            <mat-icon class="mat-icon-xs align-middle" aria-label="Partager">ios_share</mat-icon>
            (Partager) puis « Sur l’écran d’accueil ».
          }
        </p>
        <div class="flex flex-wrap items-center gap-2">
          @if (pwa.installable()) {
            <button type="button" class="h-9 px-3.5 rounded-lg bg-[var(--secondary)] text-white border-2 border-[var(--secondary-dark)] font-display font-bold text-[13px] inline-flex items-center gap-1.5 hover:brightness-110" (click)="pwa.installer()">
              <mat-icon class="mat-icon-xs" aria-hidden="true">download</mat-icon>
              Installer
            </button>
          }
          <button type="button" class="h-9 px-3 rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] text-[13px] font-bold text-[var(--ink)]" (click)="pwa.masquerInstallation()">
            Plus tard
          </button>
        </div>
      </div>
    }
  `,
})
export class InstallerApp {
  readonly pwa = inject(PwaService);
  readonly visible = computed(() => !this.pwa.installationMasquee() && (this.pwa.installable() || this.pwa.iosAInstaller()));
}

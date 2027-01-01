import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NouvelleVersion } from './components/nouvelle-version';
import { PwaService } from './core/pwa';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NouvelleVersion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<router-outlet /><app-nouvelle-version />`,
})
export class App {
  constructor() {
    // Démarré dès l'ouverture, pour ne pas manquer l'invitation à installer envoyée par le navigateur
    inject(PwaService);
  }
}

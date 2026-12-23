import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

// Auvent de 5 bandes (alternance accent / crème) avec un festonnage en bas
const AWNING_STRIPES = Array.from({ length: 5 }, (_, i) => {
  const topL = 18 + 12.8 * i;
  const topR = topL + 12.8;
  const botL = 9 + 16.4 * i;
  const botR = botL + 16.4;
  return {
    d: `M${topL} 13 L${topR} 13 L${botR} 38 A8.2 8.2 0 0 1 ${botL} 38 Z`,
    cream: i % 2 === 1,
  };
});

/**
 * Logo SamaBoutik : boutique avec auvent et sac.
 * Le fond suit la couleur du thème choisi dans Menu & Réglages.
 */
@Component({
  selector: 'app-brand-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block shrink-0 leading-none' },
  template: `
    <svg
      viewBox="0 0 100 100"
      [attr.width]="size()"
      [attr.height]="size()"
      role="img"
      aria-label="SamaBoutik"
      class="block"
    >
      <rect
        x="1"
        y="1"
        width="98"
        height="98"
        rx="24"
        [attr.fill]="background()"
        [attr.stroke]="onBrand() ? 'rgba(255,255,255,0.28)' : 'none'"
        stroke-width="2"
      />
      @for (s of stripes; track s.d) {
        <path [attr.d]="s.d" [attr.fill]="s.cream ? cream : 'var(--accent)'" />
      }
      <!-- Sac -->
      <path d="M44 61 V57 a6 6 0 0 1 12 0 V61" fill="none" [attr.stroke]="cream" stroke-width="3.2" stroke-linecap="round" />
      <path d="M38.5 61 H61.5 L65.5 85 Q66 88 63 88 H37 Q34 88 34.5 85 Z" fill="var(--accent)" />
      <circle cx="45.5" cy="66" r="1.5" [attr.fill]="background()" />
      <circle cx="54.5" cy="66" r="1.5" [attr.fill]="background()" />
      <path d="M45.5 67 V70 a4.5 4.5 0 0 0 9 0 V67" fill="none" [attr.stroke]="cream" stroke-width="2.4" stroke-linecap="round" />
    </svg>
  `,
})
export class BrandLogo {
  /** Taille en pixels */
  readonly size = input(40);
  /** À utiliser quand le logo est posé sur un fond déjà à la couleur du thème */
  readonly onBrand = input(false);

  readonly stripes = AWNING_STRIPES;
  readonly cream = '#FBF1CC';
  readonly background = computed(() => (this.onBrand() ? 'var(--primary-dark)' : 'var(--primary)'));
}

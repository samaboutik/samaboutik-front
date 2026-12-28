import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { shopInitials } from '../models';
import { BoutikStore } from '../store';

/** Logo de la boutique, ou ses initiales tant qu'aucun logo n'a été ajouté ou que l'offre ne l'inclut pas. */
@Component({
  selector: 'app-shop-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block shrink-0 leading-none' },
  template: `
    @if (store.logoInclus() && store.shop().logo; as logo) {
      <img
        [src]="logo"
        [alt]="'Logo ' + store.shop().name"
        [width]="size()"
        [height]="size()"
        class="block object-cover bg-white border border-black/10"
        [style.border-radius.px]="size() * 0.24"
        [style.width.px]="size()"
        [style.height.px]="size()"
      />
    } @else {
      <span
        class="flex items-center justify-center bg-[var(--accent)] text-[var(--on-accent)] font-display font-extrabold"
        [style.border-radius.px]="size() * 0.24"
        [style.width.px]="size()"
        [style.height.px]="size()"
        [style.font-size.px]="size() * 0.4"
        aria-hidden="true"
      >
        {{ initials() }}
      </span>
    }
  `,
})
export class ShopAvatar {
  readonly store = inject(BoutikStore);
  readonly size = input(40);
  readonly initials = computed(() => shopInitials(this.store.shop().name));
}

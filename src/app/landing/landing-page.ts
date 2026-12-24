import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BrandLogo } from '../components/brand-logo';
import { CONTACT_WHATSAPP_LABEL, whatsAppUrl } from '../contact';
import { ApiService } from '../core/api';
import { formatFcfa } from '../models';
import { Offer, OffersStore, offerPriceLabel } from '../offers';


const IMG = '/images/landing';

interface Feature {
  tag: string;
  title: string;
  text: string;
}

const FEATURES: readonly Feature[] = [
  {
    tag: '01 • Caisse rapide',
    title: 'Vente multi-produits en 3 gestes',
    text: 'Retrouvez immédiatement vos 5 produits les plus vendus ou cherchez parmi plus de 100 articles. Ajoutez plusieurs produits au panier, choisissez Comptant (Espèces, Wave, Orange Money) ou Crédit, et le stock diminue tout seul.',
  },
  {
    tag: '02 • Clients, dettes & avoirs',
    title: 'Zéro oubli sur les crédits et la monnaie laissée',
    text: 'Enregistrez chaque client avec son numéro de téléphone. Suivez ce qu’il vous doit (Dette) mais aussi l’argent qu’il a laissé en caisse (Avoir) pour son prochain passage.',
  },
  {
    tag: '03 • Stock avec photos',
    title: 'Reconnaissez vos articles d’un coup d’œil',
    text: 'Ajoutez la photo de chaque produit, ajustez les quantités d’un simple bouton « − / + » lors d’un réassort et recevez une alerte « Presque fini » avant la rupture de stock.',
  },
  {
    tag: '04 • Reçus & historique',
    title: 'Reçu client instantané, même hors-ligne',
    text: 'Chaque vente crée un reçu détaillé (articles, quantités, mode de paiement, client) prêt à partager sur WhatsApp. Et si la connexion coupe, vos ventes restent enregistrées sans rien perdre.',
  },
];

const STEPS: readonly { title: string; text: string }[] = [
  {
    title: 'Ajoutez vos produits',
    text: 'Entrez le nom, le prix, la photo et la quantité en stock de vos articles principaux. Vous pourrez toujours en ajouter d’autres plus tard.',
  },
  {
    title: 'Encaissez au comptoir',
    text: 'Sur téléphone ou ordinateur, sélectionnez les produits du client, encaissez en espèces, Wave, Orange Money ou notez le crédit.',
  },
  {
    title: 'Faites le point le soir',
    text: 'Consultez le total encaissé du jour, l’historique détaillé des ventes, les clients à relancer et les produits presque finis.',
  },
];

@Component({
  selector: 'app-landing-page',
  imports: [RouterLink, ReactiveFormsModule, BrandLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block font-display bg-[var(--bg)] text-[var(--ink)]',
    '(document:keydown.escape)': 'closeDemo()',
  },
  template: `
    <!-- Barre de navigation -->
    <header class="sticky top-0 z-40 bg-[var(--surface)] border-b border-[var(--border)]">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <a routerLink="/" fragment="accueil" class="flex items-center gap-3 shrink-0">
          <app-brand-logo [size]="40" />
          <span class="leading-tight">
            <span class="block font-extrabold text-lg">SamaBoutik</span>
            <span class="hidden sm:block text-xs text-[var(--ink-muted)] font-medium">Caisse &amp; gestion de boutique</span>
          </span>
        </a>

        <nav class="hidden md:flex items-center gap-7 text-sm font-semibold text-[var(--ink-muted)]" aria-label="Sections">
          <a routerLink="/" fragment="fonctionnalites" class="hover:text-[var(--ink)] transition-colors">Fonctionnalités</a>
          <a routerLink="/" fragment="comment-ca-marche" class="hover:text-[var(--ink)] transition-colors">Comment ça marche</a>
          <a routerLink="/" fragment="tarifs" class="hover:text-[var(--ink)] transition-colors">Tarifs</a>
          <a routerLink="/" fragment="contact" class="hover:text-[var(--ink)] transition-colors">Contact</a>
        </nav>

        <div class="flex items-center gap-2 sm:gap-3">
          <a routerLink="/connexion" class="hidden sm:inline-flex px-3.5 py-2.5 rounded-[12px] text-sm font-bold text-[var(--ink)] hover:bg-[#F3EFE6] transition-colors">
            Ouvrir mon espace
          </a>
          <button type="button" class="px-4 py-2.5 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-sm font-bold transition-colors whitespace-nowrap" (click)="openDemo()">
            Demander une démo
          </button>
        </div>
      </div>
    </header>

    <!-- Hero -->
    <section id="accueil" class="scroll-mt-16 py-12 lg:py-20 border-b border-[var(--border)]">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div class="lg:col-span-6 flex flex-col gap-6">
          <div class="self-start inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--secondary-soft)] text-[var(--primary)] text-xs font-bold">
            <span class="w-2 h-2 rounded-full bg-[var(--green)]" aria-hidden="true"></span>
            Conçu pour les commerces &amp; boutiques du Sénégal
          </div>

          <h1 class="text-[34px] leading-[1.1] lg:text-5xl font-extrabold tracking-tight m-0 text-balance">
            Votre boutique bien tenue, sur téléphone et ordinateur.
          </h1>

          <p class="text-lg text-[var(--ink-muted)] leading-relaxed max-w-xl m-0">
            Encaissez vos ventes en quelques secondes, suivez les dettes et l’argent laissé par vos clients, contrôlez votre stock avec photos et envoyez des reçus clairs sur WhatsApp.
          </p>

          <div class="flex flex-wrap items-center gap-3 pt-1">
            <a routerLink="/connexion" class="px-6 py-3.5 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-base font-bold transition-colors">
              Démarrer gratuitement
            </a>
            <a routerLink="/" fragment="fonctionnalites" class="px-6 py-3.5 rounded-[12px] text-base font-bold bg-[var(--surface)] border border-[var(--border)] hover:bg-[#F3EFE6] transition-colors">
              Voir les fonctionnalités
            </a>
          </div>

          <div class="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[var(--border)]">
            <div>
              <div class="text-sm font-bold">Hors-ligne prêt</div>
              <div class="text-xs text-[var(--ink-muted)] mt-0.5">Vendez même sans réseau</div>
            </div>
            <div>
              <div class="text-sm font-bold">Wave &amp; Orange Money</div>
              <div class="text-xs text-[var(--ink-muted)] mt-0.5">Espèces, mobile et crédit</div>
            </div>
            <div>
              <div class="text-sm font-bold">Reçus WhatsApp</div>
              <div class="text-xs text-[var(--ink-muted)] mt-0.5">Partage client en 1 clic</div>
            </div>
          </div>
        </div>

        <div class="lg:col-span-6">
          <div class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-3 sm:p-4 flex flex-col gap-3 sm:gap-4">
            <div class="overflow-hidden rounded-[16px] border border-[var(--border)] aspect-[4/3] bg-[#F3EFE6]">
              <img
                [src]="img + '/commercante-comptoir.jpg'"
                alt="Commerçante utilisant SamaBoutik au comptoir de sa boutique"
                width="1200"
                height="896"
                fetchpriority="high"
                class="w-full h-full object-cover"
              />
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div class="bg-[#F3EFE6] border border-[var(--border)] rounded-[12px] p-3">
                <div class="text-xs font-semibold text-[var(--ink-muted)]">Caisse du jour</div>
                <div class="text-lg font-extrabold text-[var(--primary)] tabular mt-0.5">68 500 F</div>
              </div>
              <div class="bg-[#F3EFE6] border border-[var(--border)] rounded-[12px] p-3">
                <div class="text-xs font-semibold text-[var(--ink-muted)]">À encaisser</div>
                <div class="text-lg font-extrabold text-[var(--red)] tabular mt-0.5">24 000 F</div>
              </div>
              <div class="col-span-2 sm:col-span-1 bg-[var(--green-bg)] border border-[var(--border)] rounded-[12px] p-3 text-[#14532D]">
                <div class="text-xs font-semibold">Boutique</div>
                <div class="text-sm font-bold mt-1">Awa Beauté • Ouverte</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Fonctionnalités -->
    <section id="fonctionnalites" class="scroll-mt-16 py-16 lg:py-20">
      <div class="max-w-7xl mx-auto px-4 sm:px-6">
        <div class="max-w-2xl mb-10 lg:mb-12">
          <div class="text-xs font-extrabold uppercase tracking-wider text-[var(--primary)] mb-2">Tout l’essentiel au comptoir</div>
          <h2 class="text-[26px] sm:text-3xl font-extrabold tracking-tight m-0 text-balance">
            Pensé pour aller vite quand il y a du monde dans la boutique.
          </h2>
          <p class="text-base text-[var(--ink-muted)] mt-3 mb-0">
            Pas de menus compliqués. Chaque écran va droit au but, avec des chiffres lisibles même en plein soleil.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6">
          @for (f of features; track f.tag; let i = $index) {
            <article class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div class="flex flex-col gap-2.5">
                <span class="self-start px-2.5 py-1 rounded-[6px] bg-[var(--secondary-soft)] text-[var(--primary)] text-xs font-bold">{{ f.tag }}</span>
                <h3 class="text-xl font-bold m-0">{{ f.title }}</h3>
                <p class="text-sm text-[var(--ink-muted)] leading-relaxed m-0">{{ f.text }}</p>
              </div>

              @switch (i) {
                @case (0) {
                  <div class="bg-[#F3EFE6] border border-[var(--border)] rounded-[16px] p-4 flex flex-col gap-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-1 text-xs font-bold text-[var(--ink-muted)]">
                      <span>PANIER EN COURS (2 ARTICLES)</span>
                      <span class="text-[var(--primary)]">Comptant • Wave</span>
                    </div>
                    <div class="flex items-center justify-between bg-[var(--surface)] border border-[var(--border)] rounded-[12px] px-3 py-2 text-sm">
                      <span class="font-semibold">Beurre de karité × 2</span>
                      <span class="font-bold tabular">7 000 F</span>
                    </div>
                    <div class="flex items-center justify-between bg-[var(--surface)] border border-[var(--border)] rounded-[12px] px-3 py-2 text-sm">
                      <span class="font-semibold">Parfum Oud × 1</span>
                      <span class="font-bold tabular">5 000 F</span>
                    </div>
                  </div>
                }
                @case (1) {
                  <div class="bg-[#F3EFE6] border border-[var(--border)] rounded-[16px] p-4 flex flex-col gap-2.5">
                    <div class="flex items-center justify-between gap-3 bg-[var(--surface)] border border-[var(--border)] rounded-[12px] px-3 py-2.5">
                      <div>
                        <div class="text-sm font-bold">Moussa Diop</div>
                        <div class="text-xs text-[var(--ink-muted)] tabular">77 412 89 00</div>
                      </div>
                      <span class="px-2.5 py-1 rounded-[6px] bg-[var(--red-bg)] text-[#991B1B] text-xs font-bold tabular whitespace-nowrap">Doit 12 500 F</span>
                    </div>
                    <div class="flex items-center justify-between gap-3 bg-[var(--surface)] border border-[var(--border)] rounded-[12px] px-3 py-2.5">
                      <div>
                        <div class="text-sm font-bold">Fatou Ndiaye</div>
                        <div class="text-xs text-[var(--ink-muted)] tabular">78 205 14 33</div>
                      </div>
                      <span class="px-2.5 py-1 rounded-[6px] bg-[var(--green-bg)] text-[#14532D] text-xs font-bold tabular whitespace-nowrap">Avoir 3 000 F</span>
                    </div>
                  </div>
                }
                @case (2) {
                  <div class="grid grid-cols-3 gap-2 sm:gap-3">
                    @for (p of stockSamples; track p.name) {
                      <div class="bg-[#F3EFE6] border border-[var(--border)] rounded-[16px] p-2 sm:p-2.5 min-w-0">
                        <img [src]="img + '/' + p.file" [alt]="p.alt" width="480" height="480" loading="lazy" class="w-full h-20 object-cover rounded-[6px] mb-2" />
                        <div class="text-xs font-bold truncate">{{ p.name }}</div>
                        <div class="text-xs tabular" [class]="p.low ? 'font-bold text-[var(--amber)]' : 'text-[var(--ink-muted)]'">{{ p.stock }}</div>
                      </div>
                    }
                  </div>
                }
                @case (3) {
                  <div class="bg-[#F3EFE6] border border-[var(--border)] rounded-[16px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div>
                      <div class="text-xs font-bold text-[var(--ink-muted)]">REÇU #SB-204 • AUJOURD’HUI</div>
                      <div class="text-base font-extrabold tabular mt-0.5">12 000 F — Payé (Wave)</div>
                      <div class="text-xs text-[var(--ink-muted)] mt-0.5">3 articles • Awa Beauté, Diourbel</div>
                    </div>
                    <span class="self-start sm:self-auto px-3 py-2 rounded-[12px] bg-[var(--green)] text-white text-xs font-bold shrink-0">Partager WhatsApp</span>
                  </div>
                }
              }
            </article>
          }
        </div>
      </div>
    </section>

    <!-- Comment ça marche -->
    <section id="comment-ca-marche" class="scroll-mt-16 py-16 bg-[#F3EFE6] border-y border-[var(--border)]">
      <div class="max-w-7xl mx-auto px-4 sm:px-6">
        <div class="text-center max-w-2xl mx-auto mb-10 lg:mb-12">
          <div class="text-xs font-extrabold uppercase tracking-wider text-[var(--primary)] mb-2">Mise en route rapide</div>
          <h2 class="text-[26px] sm:text-3xl font-extrabold tracking-tight m-0 text-balance">Prêt en 5 minutes dans votre boutique</h2>
        </div>
        <ol class="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6 list-none p-0 m-0">
          @for (s of steps; track s.title; let i = $index) {
            <li class="bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-6 flex flex-col gap-3">
              <span class="w-9 h-9 rounded-full bg-[var(--primary)] text-white font-extrabold text-sm flex items-center justify-center">{{ i + 1 }}</span>
              <h3 class="text-lg font-bold m-0">{{ s.title }}</h3>
              <p class="text-sm text-[var(--ink-muted)] leading-relaxed m-0">{{ s.text }}</p>
            </li>
          }
        </ol>
      </div>
    </section>

    <!-- Tarifs -->
    <section id="tarifs" class="scroll-mt-16 py-16 lg:py-20">
      <div class="max-w-7xl mx-auto px-4 sm:px-6">
        <div class="text-center max-w-2xl mx-auto mb-10 lg:mb-12">
          <div class="text-xs font-extrabold uppercase tracking-wider text-[var(--primary)] mb-2">Tarifs transparents</div>
          <h2 class="text-[26px] sm:text-3xl font-extrabold tracking-tight m-0 text-balance">Commencez gratuitement, évoluez à votre rythme</h2>
          <p class="text-base text-[var(--ink-muted)] mt-3 mb-0">Sans engagement. Paiement simple par Wave ou Orange Money.</p>
        </div>

        <div class="grid grid-cols-1 gap-5 lg:gap-6 items-stretch" [class]="offerGridClass()">
          @for (plan of offers.enVente(); track plan.id) {
            <article
              class="bg-[var(--surface)] rounded-[20px] p-6 flex flex-col justify-between gap-6"
              [class]="plan.featured ? 'border-2 border-[var(--primary)]' : 'border border-[var(--border)]'"
            >
              <div class="flex flex-col gap-4">
                <div>
                  <div class="flex items-center justify-between gap-2">
                    <h3 class="text-lg font-bold m-0">{{ plan.name }}</h3>
                    @if (plan.featured) {
                      <span class="px-2.5 py-1 rounded-full bg-[var(--secondary-soft)] text-[var(--primary)] text-xs font-extrabold">Le plus choisi</span>
                    }
                  </div>
                  @if (plan.hint) {
                    <p class="text-xs text-[var(--ink-muted)] mt-1 mb-0">{{ plan.hint }}</p>
                  }
                </div>
                <div>
                  <span class="text-3xl font-extrabold tabular" [class.text-[var(--primary)]]="plan.featured">{{ plan.price > 0 ? fcfa(plan.price) : 'Gratuit' }}</span>
                  @if (plan.price > 0) {
                    <span class="text-sm text-[var(--ink-muted)] font-medium"> / mois</span>
                  }
                </div>
                <ul class="flex flex-col gap-2.5 text-sm list-none p-0 m-0" [class.text-[var(--ink-muted)]]="!plan.featured">
                  @for (perk of plan.perks; track $index) {
                    <li>✓ {{ perk }}</li>
                  }
                </ul>
              </div>
              @if (plan.price === 0) {
                <a routerLink="/connexion" class="w-full py-3 rounded-[12px] border border-[var(--border)] bg-[#F3EFE6] hover:bg-[var(--border)] font-bold text-sm text-center transition-colors">
                  Essayer gratuitement
                </a>
              } @else {
                <button
                  type="button"
                  class="w-full py-3 rounded-[12px] font-bold text-sm transition-colors"
                  [class]="plan.featured
                    ? 'bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white'
                    : 'border border-[var(--border)] bg-[#F3EFE6] hover:bg-[var(--border)]'"
                  (click)="openDemo(plan)"
                >
                  {{ plan.featured ? 'Choisir l’offre ' + plan.name : 'Demander cette offre' }}
                </button>
              }
            </article>
          }
        </div>
      </div>
    </section>

    <!-- Appel à l'action final -->
    <section id="contact" class="scroll-mt-16 py-12 px-4 sm:px-6">
      <div class="max-w-7xl mx-auto bg-[var(--primary)] text-white rounded-[20px] p-6 sm:p-8 lg:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div class="flex flex-col gap-2 max-w-2xl">
          <h2 class="text-2xl lg:text-3xl font-extrabold tracking-tight m-0 text-balance">Envie de voir SamaBoutik avec vos propres produits ?</h2>
          <p class="text-sm lg:text-base text-white/85 m-0">
            Laissez votre numéro WhatsApp : nous préparons votre espace de démonstration en quelques minutes.
          </p>
        </div>
        <button type="button" class="px-6 py-3.5 rounded-[12px] bg-white text-[var(--primary)] font-extrabold text-sm hover:bg-[#F3EFE6] transition-colors shrink-0" (click)="openDemo()">
          Demander une démo WhatsApp
        </button>
      </div>
    </section>

    <!-- Pied de page -->
    <footer class="border-t border-[var(--border)] bg-[var(--surface)] py-8">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[var(--ink-muted)]">
        <div class="flex flex-wrap items-center gap-2.5">
          <app-brand-logo [size]="28" />
          <span class="font-bold text-[var(--ink)]">SamaBoutik</span>
          <span>— Votre commerce, mieux organisé.</span>
        </div>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold">
          <span>Dakar &amp; Diourbel, Sénégal</span>
          <span class="tabular">WhatsApp : {{ contactLabel }}</span>
          <span>© {{ year }} SamaBoutik</span>
        </div>
      </div>
    </footer>

    <!-- Modal Demande de démo -->
    @if (demoOpen()) {
      <div
        class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="demoTitle"
        tabindex="-1"
        (click)="onBackdrop($event)"
        (keydown.escape)="closeDemo()"
      >
        <div class="sb-enter bg-[var(--surface)] border border-[var(--border)] rounded-t-[20px] sm:rounded-[20px] w-full max-w-md p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 flex flex-col gap-5">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h3 id="demoTitle" class="text-xl font-extrabold m-0">Demander une démo SamaBoutik</h3>
              <p class="text-xs text-[var(--ink-muted)] mt-1 mb-0">
                @if (demoPlan()) {
                  Offre sélectionnée : {{ demoPlan() }}. Nous vous contactons sur WhatsApp.
                } @else {
                  Nous vous contactons sur WhatsApp pour activer votre boutique.
                }
              </p>
            </div>
            <button type="button" class="w-8 h-8 rounded-[6px] border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)] hover:bg-[#F3EFE6] font-bold shrink-0" aria-label="Fermer" (click)="closeDemo()">✕</button>
          </div>

          @if (!demoSent()) {
            <form [formGroup]="demoForm" (ngSubmit)="submitDemo()" class="flex flex-col gap-4">
              <div>
                <label for="demoShop" class="block text-xs font-bold mb-1.5">Nom de votre boutique</label>
                <input id="demoShop" type="text" formControlName="shop" placeholder="Ex : Awa Beauté" class="w-full px-3.5 py-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-sm focus:outline-none focus:border-[var(--primary)]" />
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="demoCity" class="block text-xs font-bold mb-1.5">Ville / Quartier</label>
                  <input id="demoCity" type="text" formControlName="city" placeholder="Ex : Diourbel" class="w-full px-3.5 py-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-sm focus:outline-none focus:border-[var(--primary)]" />
                </div>
                <div>
                  <label for="demoPhone" class="block text-xs font-bold mb-1.5">Téléphone WhatsApp</label>
                  <input id="demoPhone" type="tel" inputmode="tel" formControlName="phone" placeholder="77 000 00 00" class="w-full px-3.5 py-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] text-sm tabular focus:outline-none focus:border-[var(--primary)]" />
                </div>
              </div>
              <button type="submit" class="w-full py-3 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white font-bold text-sm transition-colors disabled:opacity-50" [disabled]="demoForm.invalid">
                Envoyer ma demande sur WhatsApp
              </button>
            </form>
          } @else {
            <div class="bg-[var(--green-bg)] border border-[var(--border)] rounded-[16px] p-4 text-sm text-[#14532D] flex flex-col gap-2" role="status">
              <div class="font-extrabold">✓ Votre message est prêt dans WhatsApp</div>
              <p class="text-xs leading-relaxed m-0">Envoyez-le depuis WhatsApp : notre équipe vous répondra très vite pour vous montrer SamaBoutik en direct.</p>
              <button type="button" class="self-start mt-2 px-4 py-2 rounded-[12px] bg-[var(--green)] text-white text-xs font-bold" (click)="closeDemo()">Fermer</button>
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class LandingPage {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly img = IMG;
  readonly features = FEATURES;
  readonly steps = STEPS;
  readonly offers = inject(OffersStore);
  private readonly api = inject(ApiService);
  /** Nombre de colonnes adapté au nombre d'offres */
  readonly offerGridClass = computed(() => {
    const n = this.offers.enVente().length;
    if (n <= 1) return 'max-w-md mx-auto w-full';
    if (n === 2) return 'md:grid-cols-2 max-w-4xl mx-auto w-full';
    if (n === 3) return 'md:grid-cols-3';
    if (n === 4) return 'md:grid-cols-2 xl:grid-cols-4';
    return 'md:grid-cols-2 lg:grid-cols-3';
  });
  readonly contactLabel = CONTACT_WHATSAPP_LABEL;
  readonly year = new Date().getFullYear();
  readonly stockSamples = [
    { file: 'karite.jpg', alt: 'Beurre de karité', name: 'Karité pur', stock: '14 en stock', low: false },
    { file: 'parfum-oud.jpg', alt: 'Parfum Oud', name: 'Parfum Oud', stock: 'Presque fini (2)', low: true },
    { file: 'savon-noir.jpg', alt: 'Savon noir', name: 'Savon noir', stock: '22 en stock', low: false },
  ];

  readonly demoOpen = signal(false);
  readonly demoPlan = signal<string | null>(null);
  private readonly demoOffreSlug = signal<string | null>(null);
  readonly demoSent = signal(false);

  readonly demoForm = new FormGroup({
    shop: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^[\d\s+]{8,}$/)] }),
  });

  fcfa(n: number): string {
    return formatFcfa(n);
  }

  planLabel(offer: Offer): string {
    return `${offer.name} (${offerPriceLabel(offer.price)})`;
  }

  openDemo(offre?: Offer): void {
    this.demoPlan.set(offre ? this.planLabel(offre) : null);
    this.demoOffreSlug.set(offre?.slug ?? null);
    this.demoSent.set(false);
    this.demoOpen.set(true);
  }

  closeDemo(): void {
    this.demoOpen.set(false);
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeDemo();
  }

  /**
   * La demande est enregistrée pour le Super Admin, et WhatsApp s'ouvre pour un contact immédiat.
   * Si le serveur ne répond pas, le message WhatsApp suffit.
   */
  async submitDemo(): Promise<void> {
    if (this.demoForm.invalid || !this.isBrowser) return;
    const { shop, city, phone } = this.demoForm.getRawValue();
    const fenetre = window.open('', '_blank');
    const lines = [
      'Bonjour, je souhaite une démo de SamaBoutik.',
      `Boutique : ${shop.trim()}`,
      `Ville / Quartier : ${city.trim()}`,
      `WhatsApp : ${phone.trim()}`,
    ];
    const plan = this.demoPlan();
    if (plan) lines.push(`Offre : ${plan}`);

    try {
      await this.api.post('demandes-demo', {
        nom_boutique: shop.trim(),
        ville: city.trim(),
        whatsapp: phone.trim(),
        offre_slug: this.demoOffreSlug(),
      });
    } catch {
      // Le message WhatsApp ci-dessous transmet quand même la demande.
    }

    if (fenetre) {
      fenetre.opener = null;
      fenetre.location.href = whatsAppUrl(lines);
    } else {
      window.open(whatsAppUrl(lines), '_blank', 'noopener');
    }
    this.demoSent.set(true);
    this.demoForm.reset();
  }
}

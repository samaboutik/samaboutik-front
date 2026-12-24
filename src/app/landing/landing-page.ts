import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  signal,
  type WritableSignal,
} from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { BrandLogo } from '../components/brand-logo';
import { CONTACT_WHATSAPP_LABEL, whatsAppUrl } from '../contact';
import { ApiService } from '../core/api';
import { Offer, OffersStore } from '../offers';

const IMG = 'images/landing';

/** Articles d'exemple de la boutique de démonstration (les 3 premiers ont une photo). */
interface Produit {
  nom: string;
  prix: number;
  stock: number;
  photo?: string;
}

const PRODUITS: readonly Produit[] = [
  { nom: 'Karité pur', prix: 3500, stock: 14, photo: `${IMG}/karite.jpg` },
  { nom: 'Parfum Oud', prix: 5000, stock: 2, photo: `${IMG}/parfum-oud.jpg` },
  { nom: 'Savon noir', prix: 1500, stock: 22, photo: `${IMG}/savon-noir.jpg` },
  { nom: 'Huile de baobab', prix: 4000, stock: 9 },
  { nom: 'Encens thiouraye', prix: 2000, stock: 18 },
  { nom: 'Poudre de moringa', prix: 2500, stock: 12 },
  { nom: 'Beurre de cacao', prix: 3000, stock: 8 },
  { nom: 'Henné naturel', prix: 1000, stock: 30 },
  { nom: 'Gant de gommage', prix: 1500, stock: 15 },
  { nom: 'Eau de rose', prix: 2500, stock: 11 },
];

interface ClientDemo {
  nom: string;
  tel: string;
  dette?: number;
  avoir?: number;
  /** Client ajouté par une vente à crédit faite sur la page */
  test?: boolean;
}

const CLIENTS: readonly ClientDemo[] = [
  { nom: 'Moussa Diop', tel: '77 412 89 00', dette: 12500 },
  { nom: 'Khady Sarr', tel: '70 318 22 45', dette: 11500 },
  { nom: 'Fatou Ndiaye', tel: '78 205 14 33', avoir: 3000 },
];

const MOYENS = ['Espèces', 'Wave', 'Orange Money', 'Crédit'] as const;
type Moyen = (typeof MOYENS)[number];

type Panier = Partial<Record<number, number>>;
type Lignes = [index: number, quantite: number][];

interface Recu {
  numero: number;
  lignes: Lignes;
  moyen: Moyen;
}

const BANDEAU = ['Espèces', 'Wave', 'Orange Money', 'Crédit', 'Reçus WhatsApp', 'Stock à jour', 'Dettes suivies', 'Même hors-ligne'];

const ETAPES = [
  { titre: 'Ajoutez vos produits', texte: 'Entrez le nom, le prix, la photo et la quantité en stock de vos articles principaux. Vous pourrez toujours en ajouter d’autres plus tard.' },
  { titre: 'Encaissez au comptoir', texte: 'Sur téléphone ou ordinateur, sélectionnez les produits du client, encaissez en espèces, Wave, Orange Money ou notez le crédit.' },
  { titre: 'Faites le point le soir', texte: 'Consultez le total encaissé du jour, l’historique détaillé des ventes, les clients à relancer et les produits presque finis.' },
];

/** Espace insécable : un montant ou « ? » ne passe jamais seul à la ligne. */
const INSECABLE = String.fromCharCode(160);

/** « Pensé pour aller vite » → mots animés un par un. */
const mots = (texte: string): string[] => texte.replace(/ ([?!:])/g, `${INSECABLE}$1`).split(' ');

const TITRES = {
  hero: mots('Votre boutique bien tenue, sur téléphone et ordinateur.'),
  fonc: mots('Pensé pour aller vite quand il y a du monde dans la boutique.'),
  etapes: mots('Prêt en 5 minutes dans votre boutique'),
  tarifs: mots('Commencez gratuitement, évoluez à votre rythme'),
  demo: mots('Envie de voir SamaBoutik avec vos propres produits ?'),
};

/** 68500 → « 68 500 F » avec des espaces insécables. */
const F = (n: number): string => `${n.toLocaleString('fr-FR').replace(/\s/g, INSECABLE)}${INSECABLE}F`;

const total = (panier: Panier, produits: readonly Produit[]): number =>
  Object.entries(panier).reduce((somme, [k, q]) => somme + produits[+k].prix * (q ?? 0), 0);
const nombre = (panier: Panier): number => Object.values(panier).reduce((a: number, b) => a + (b ?? 0), 0);
const sansAccents = (texte: string): string => texte.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

/** Interrompt les démonstrations automatiques dès que la personne prend la main. */
const ARRET = Symbol('arret');

@Component({
  selector: 'app-landing-page',
  imports: [RouterLink, BrandLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './landing-page.css',
  host: { '[class.anim]': 'anime()' },
  templateUrl: './landing-page.html',
})
export class LandingPage {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly api = inject(ApiService);
  readonly offers = inject(OffersStore);

  readonly img = IMG;
  readonly titres = TITRES;
  readonly bandeau = BANDEAU;
  readonly etapes = ETAPES;
  readonly moyens = MOYENS;
  readonly contact = CONTACT_WHATSAPP_LABEL;
  readonly annee = new Date().getFullYear();
  readonly F = F;

  /** Animations d'apparition : seulement dans le navigateur, si la personne n'a pas demandé moins de mouvement. */
  readonly anime = signal(false);
  readonly menuOuvert = signal(false);
  readonly fermee = signal(false);

  // ===== Caisse de démonstration (tout est local à la page) =====
  readonly produits = signal<Produit[]>(PRODUITS.map((p) => ({ ...p })));
  readonly clients = signal<ClientDemo[]>(CLIENTS.map((c) => ({ ...c })));
  readonly caisse = signal(68500);
  readonly moyen = signal<Moyen>('Wave');
  readonly selection = signal<Panier>({});
  readonly panier = signal<Panier>({ 0: 2, 1: 1 });
  readonly panierMessage = signal('');
  readonly panierNouveau = signal<number | null>(null);
  readonly recherche = signal('');
  private numero = 204;
  readonly recu = signal<Recu>({ numero: 204, lignes: [[0, 2], [1, 1]], moyen: 'Wave' });
  readonly ticketOuvert = signal(false);
  readonly ticket = signal<(Recu & { total: number }) | null>(null);
  readonly paye = signal<{ total: number; moyen: Moyen } | null>(null);
  readonly enLigne = signal(true);
  readonly enAttente = signal(0);
  readonly messageReseau = signal('');
  readonly bulle = signal(false);

  /** Montants affichés, qui défilent jusqu'à la nouvelle valeur. */
  readonly caisseAffichee = signal(68500);
  readonly detteAffichee = signal(24000);

  readonly vitrine = computed(() => this.produits().slice(0, 3));
  readonly totalSelection = computed(() => total(this.selection(), this.produits()));
  readonly lignesPanier = computed<Lignes>(() =>
    Object.entries(this.panier()).flatMap(([k, q]) => (q ? [[+k, q] as [number, number]] : [])),
  );
  readonly totalPanier = computed(() => total(this.panier(), this.produits()));
  readonly nombrePanier = computed(() => nombre(this.panier()));
  readonly resultats = computed(() => {
    const q = sansAccents(this.recherche().trim());
    return this.produits().map((p, k) => ({ p, k })).filter(({ p }) => sansAccents(p.nom).includes(q)).slice(0, 5);
  });
  readonly totalDettes = computed(() => this.clients().reduce((s, c) => s + (c.dette ?? 0), 0));
  readonly totalRecu = computed(() => this.recu().lignes.reduce((s, [k, q]) => s + this.produits()[k].prix * q, 0));
  readonly articlesRecu = computed(() => this.recu().lignes.reduce((s, [, q]) => s + q, 0));
  readonly texteReseau = computed(() => {
    if (this.enLigne()) return this.messageReseau() || 'Connexion active';
    const n = this.enAttente();
    return `Hors-ligne : ${n ? `${n} ${n > 1 ? 'ventes gardées' : 'vente gardée'} sur le téléphone` : 'touchez « Faire une vente »'}`;
  });

  // ===== Tarifs =====
  readonly nbProduits = signal(120);
  readonly nbBoutiques = signal(1);
  private readonly curseurTouche = signal(false);
  readonly choix = signal<Offer | null>(null);
  readonly offreConseillee = computed(() => {
    const n = this.offers.enVente().length;
    if (this.nbBoutiques() > 1) return n - 1;
    return this.nbProduits() > 50 ? Math.min(1, n - 1) : 0;
  });

  // ===== Demande de démo =====
  readonly demoNom = signal('');
  readonly demoVille = signal('');
  readonly demoTel = signal('');
  readonly demoErreur = signal('');
  readonly demoEnvoyee = signal(false);

  private touche = false;
  private detruit = false;

  constructor() {
    inject(Meta).updateTag({
      name: 'description',
      content: 'Caisse et gestion de boutique pour les commerces du Sénégal : ventes, stock avec photos, dettes et avoirs, reçus WhatsApp.',
    });
    void this.offers.chargerPublic();
    if (!this.isBrowser) return;

    let nettoyages: (() => void)[] = [];
    const arreter = (): void => {
      nettoyages.forEach((f) => f());
      nettoyages = [];
    };
    // Branche tout sur le contenu affiché. Si la page est redessinée (le serveur de dev le fait au
    // chargement), les anciens éléments ne sont plus à l'écran : on débranche et on rebranche.
    const brancher = (): void => {
      arreter();
      if (!this.detruit && this.hote.nativeElement.querySelector('.piste')) nettoyages = this.demarrer();
    };
    const redessin = new MutationObserver(brancher);
    inject(DestroyRef).onDestroy(() => {
      this.detruit = true;
      redessin.disconnect();
      arreter();
    });
    afterNextRender(() => {
      redessin.observe(this.hote.nativeElement, { childList: true });
      brancher();
    });
  }

  // ===== Caisse du téléphone =====

  etiquetteStock(p: Produit): { texte: string; bas: boolean } {
    if (p.stock < 1) return { texte: 'Rupture', bas: true };
    if (p.stock < 4) return { texte: `Presque fini (${p.stock})`, bas: true };
    return { texte: `${p.stock} en stock`, bas: false };
  }

  ajouterALaCaisse(k: number, bouton: HTMLElement, cible: HTMLElement): void {
    const photo = this.produits()[k].photo;
    if (photo) this.vole(bouton.querySelector('img') ?? bouton, cible, photo);
    this.selection.update((s) => ({ ...s, [k]: (s[k] ?? 0) + 1 }));
  }

  libelleEncaisser(): string {
    const t = this.totalSelection();
    if (!t) return 'Touchez un produit';
    return `${this.moyen() === 'Crédit' ? 'Noter le crédit' : 'Encaisser'} ${F(t)}`;
  }

  encaisser(bouton: HTMLElement): void {
    const panier = this.selection();
    const moyen = this.moyen();
    const t = total(panier, this.produits());
    if (!t) return;
    this.selection.set({});
    this.vendre(panier, moyen);
    this.ticket.set({ ...this.recu(), total: t });
    this.ticketOuvert.set(true);
    if (moyen !== 'Crédit') this.pieces(bouton, 20);
    this.paye.set({ total: t, moyen });
    clearTimeout(this.minuteurPaye);
    this.minuteurPaye = setTimeout(() => this.paye.set(null), 2800);
  }
  private minuteurPaye?: ReturnType<typeof setTimeout>;

  // ===== Vente multi-produits =====

  ajouterAuPanier(k: number): void {
    this.panier.update((p) => ({ ...p, [k]: (p[k] ?? 0) + 1 }));
    this.panierNouveau.set(k);
  }

  validerPanier(bouton: HTMLElement): void {
    const panier = this.panier();
    this.panier.set({});
    this.pieces(bouton, 20);
    this.vendre(panier, 'Wave');
    this.panierNouveau.set(null);
    this.panierMessage.set(`Vente enregistrée, reçu #SB-${this.numero}`);
  }

  // ===== Dettes et avoirs =====

  solder(i: number, bouton: HTMLElement): void {
    const client = this.clients()[i];
    if (client.dette) {
      this.pieces(bouton, 14);
      this.caisse.update((c) => c + (client.dette ?? 0));
    }
    this.clients.update((liste) => liste.map((c, j) => (j === i ? { ...c, dette: c.dette ? 0 : c.dette, avoir: c.dette ? c.avoir : 0 } : c)));
    this.compter();
  }

  // ===== Stock =====

  ajusterStock(k: number, sens: number): void {
    this.produits.update((liste) => liste.map((p, j) => (j === k ? { ...p, stock: Math.max(0, p.stock + sens) } : p)));
    this.selection.set({});
    this.limiterLePanier();
  }

  // ===== Reçu et hors-ligne =====

  basculerReseau(): void {
    const retour = !this.enLigne();
    const n = this.enAttente();
    this.messageReseau.set(retour && n ? `${n} ${n > 1 ? 'ventes synchronisées' : 'vente synchronisée'}, rien n’est perdu` : '');
    if (retour) this.enAttente.set(0);
    this.enLigne.set(retour);
  }

  faireUneVente(): void {
    const dispo = this.produits().map((p, k) => ({ p, k })).filter(({ p }) => p.stock > 0);
    if (dispo.length) this.vendre({ [dispo[this.numero % dispo.length].k]: 1 }, 'Espèces');
  }

  lignesTexte(lignes: Lignes): string[] {
    return lignes.map(([k, q]) => `${this.produits()[k].nom} × ${q}`);
  }

  private vendre(panier: Panier, moyen: Moyen): void {
    const lignes: Lignes = Object.entries(panier).flatMap(([k, q]) => (q ? [[+k, q] as [number, number]] : []));
    const t = total(panier, this.produits());
    this.produits.update((liste) => liste.map((p, k) => ({ ...p, stock: Math.max(0, p.stock - (panier[k] ?? 0)) })));
    this.numero++;
    this.recu.set({ numero: this.numero, lignes, moyen });
    if (moyen === 'Crédit') {
      this.clients.update((liste) =>
        liste.some((c) => c.test)
          ? liste.map((c) => (c.test ? { ...c, dette: (c.dette ?? 0) + t } : c))
          : [{ nom: 'Votre client test', tel: 'Vente à crédit', dette: t, test: true }, ...liste],
      );
    } else {
      this.caisse.update((c) => c + t);
    }
    if (!this.enLigne()) this.enAttente.update((n) => n + 1);
    this.messageReseau.set('');
    this.bulle.set(false);
    this.limiterLePanier();
    this.compter();
  }

  /** Le panier ne peut pas contenir plus que le stock restant. */
  private limiterLePanier(): void {
    const produits = this.produits();
    this.panier.update((p) => Object.fromEntries(Object.entries(p).map(([k, q]) => [k, Math.min(q ?? 0, produits[+k].stock)])));
  }

  // ===== Tarifs =====

  regler(curseur: 'produits' | 'boutiques', evenement: Event): void {
    const valeur = Number((evenement.target as HTMLInputElement).value);
    (curseur === 'produits' ? this.nbProduits : this.nbBoutiques).set(valeur);
    this.curseurTouche.set(true);
  }

  etatOffre(o: Offer, i: number): string {
    if (i === this.offreConseillee() && this.curseurTouche()) return 'Pour votre boutique';
    return o.featured ? 'Le plus choisi' : '';
  }

  boutonOffre(o: Offer): string {
    if (o.price === 0) return 'Essayer gratuitement';
    return o.featured ? `Choisir l’offre ${o.name}` : 'Demander cette offre';
  }

  // ===== Demande de démo =====

  champ(cible: 'nom' | 'ville' | 'tel', evenement: Event): void {
    const valeur = (evenement.target as HTMLInputElement).value;
    ({ nom: this.demoNom, ville: this.demoVille, tel: this.demoTel })[cible].set(valeur);
  }

  /**
   * La demande est enregistrée pour le Super Admin, et WhatsApp s'ouvre avec le message prêt à envoyer.
   * Si le serveur ne répond pas, le message WhatsApp suffit.
   */
  async demanderDemo(evenement: Event): Promise<void> {
    evenement.preventDefault();
    const nom = this.demoNom().trim();
    const ville = this.demoVille().trim();
    const numero = this.demoTel().replace(/\D/g, '').replace(/^(00)?221/, '');
    if (!nom) return this.demoErreur.set('Indiquez le nom de votre boutique.');
    if (!ville) return this.demoErreur.set('Indiquez votre ville ou votre quartier.');
    if (!/^7\d{8}$/.test(numero)) return this.demoErreur.set('Entrez un numéro mobile à 9 chiffres, par exemple 77 123 45 67.');
    this.demoErreur.set('');

    const telephone = numero.replace(/^(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4');
    const offre = this.choix();
    const fenetre = window.open('', '_blank');
    const lignes = [
      `Bonjour SamaBoutik, je voudrais une démo pour ma boutique ${nom} (${ville}).`,
      `Mon numéro WhatsApp : +221 ${telephone}.`,
      ...(offre ? [`Offre : ${offre.name}.`] : []),
    ];

    try {
      await this.api.post('demandes-demo', { nom_boutique: nom, ville, whatsapp: telephone, offre_slug: offre?.slug ?? null });
    } catch {
      // Le message WhatsApp transmet quand même la demande.
    }

    if (fenetre) {
      fenetre.opener = null;
      fenetre.location.href = whatsAppUrl(lignes);
    } else {
      window.open(whatsAppUrl(lignes), '_blank', 'noopener');
    }
    this.demoEnvoyee.set(true);
  }

  // ===== Effets (navigateur seulement) =====

  /** Les montants défilent jusqu'à leur nouvelle valeur. */
  private compter(): void {
    this.anime_(this.caisseAffichee, this.caisse());
    this.anime_(this.detteAffichee, this.totalDettes());
  }

  private anime_(affiche: WritableSignal<number>, cible: number): void {
    const depart = affiche();
    if (!this.isBrowser || depart === cible || this.calme()) return affiche.set(cible);
    const t0 = performance.now();
    const pas = (t: number): void => {
      const k = Math.max(0, Math.min(1, (t - t0) / 700));
      affiche.set(k < 1 ? Math.round((depart + (cible - depart) * (1 - (1 - k) ** 3)) / 100) * 100 : cible);
      if (k < 1 && !this.detruit) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  }

  private calme(): boolean {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** La photo de l'article vole jusqu'au bouton. */
  private vole(de: Element, vers: Element, src: string): void {
    if (this.calme()) return;
    const a = de.getBoundingClientRect();
    const b = vers.getBoundingClientRect();
    const image = document.createElement('img');
    image.src = src;
    image.alt = '';
    image.style.cssText = `position:fixed;z-index:50;width:48px;height:46px;border-radius:9px;object-fit:cover;left:${a.left}px;top:${a.top}px;pointer-events:none`;
    document.body.append(image);
    const x = b.left + b.width / 2 - a.left - 24;
    const y = b.top - a.top;
    image.animate(
      [{ transform: 'none' }, { transform: `translate(${x * 0.6}px,${y * 0.3 - 40}px) scale(1.1)` }, { transform: `translate(${x}px,${y}px) scale(.2)`, opacity: 0.3 }],
      { duration: 520, easing: 'ease-in' },
    ).onfinish = () => image.remove();
  }

  /** Des pièces jaillissent du bouton quand l'argent rentre. */
  private pieces(de: Element, n: number): void {
    if (!this.isBrowser || this.calme()) return;
    const a = de.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const piece = document.createElement('div');
      piece.textContent = 'F';
      piece.style.cssText = `position:fixed;z-index:60;width:28px;height:28px;margin:-14px;border-radius:50%;background:#ffd36e;border:3px solid #3f1d0b;color:#3f1d0b;font:800 14px/22px Gabarito,sans-serif;text-align:center;pointer-events:none;left:${a.left + a.width / 2}px;top:${a.top + a.height / 2}px`;
      document.body.append(piece);
      const x = (Math.random() - 0.5) * 420;
      const y = -140 - Math.random() * 240;
      const r = Math.random() * 720 - 360;
      piece.animate(
        [
          { transform: 'scale(.3)' },
          { transform: `translate(${x * 0.6}px,${y}px) rotate(${r / 2}deg)`, easing: 'ease-in', offset: 0.4 },
          { transform: `translate(${x}px,320px) rotate(${r}deg)`, opacity: 0 },
        ],
        { duration: 1100 + Math.random() * 600, easing: 'ease-out' },
      ).onfinish = () => piece.remove();
    }
  }

  /** Met en place le défilement, les apparitions et les démonstrations automatiques. Renvoie de quoi tout arrêter. */
  private demarrer(): (() => void)[] {
    const racine = this.hote.nativeElement;
    const $ = <T extends HTMLElement>(selecteur: string): T | null => racine.querySelector<T>(selecteur);
    const nettoyages: (() => void)[] = [];
    const ecoute = (cible: EventTarget, type: string, f: EventListener, options?: AddEventListenerOptions): void => {
      cible.addEventListener(type, f, options);
      nettoyages.push(() => cible.removeEventListener(type, f, options));
    };

    // Défilement doux, sous l'en-tête collant
    const html = document.documentElement;
    html.style.scrollBehavior = 'smooth';
    html.style.scrollPaddingTop = '84px';
    nettoyages.push(() => {
      html.style.scrollBehavior = '';
      html.style.scrollPaddingTop = '';
    });

    // Barre de lecture et sac qui avance sur la piste des étapes
    const calme = this.calme();
    const avance = (): void => {
      const piste = $('.piste');
      const lu = $('.lu');
      if (!piste || !lu) return;
      const h = innerHeight;
      const r = piste.getBoundingClientRect();
      const p = calme ? 1 : Math.max(0, Math.min(1, (h * 0.92 - r.top) / (h * 0.6)));
      piste.style.setProperty('--p', p.toFixed(3));
      piste.style.setProperty('--h', `${-Math.abs(Math.sin(p * Math.PI * 6)) * 22}px`);
      piste.style.setProperty('--a', `${Math.sin(p * Math.PI * 6) * 12}deg`);
      racine.querySelectorAll('.etapes li').forEach((li, i) => li.classList.toggle('on', p >= [0.04, 0.36, 0.7][i]));
      lu.style.setProperty('--lu', String(scrollY / Math.max(1, html.scrollHeight - h)));
    };
    ecoute(window, 'scroll', avance, { passive: true });
    ecoute(window, 'resize', avance);
    avance();

    if (calme) return nettoyages;
    this.anime.set(true);

    // Les démonstrations s'arrêtent dès que la personne touche une caisse ou un panneau
    const prendLaMain = (e: Event): void => {
      if (e.isTrusted && (e.target as Element | null)?.closest('.tel,.pan')) {
        this.touche = true;
        $('.doigt')?.classList.remove('on');
      }
    };
    ecoute(document, 'pointerdown', prendLaMain, { capture: true });
    ecoute(document, 'keydown', prendLaMain, { capture: true });

    let branche = true;
    nettoyages.push(() => (branche = false));
    const fini = (): boolean => this.touche || this.detruit || !branche;
    const attendre = (ms: number): Promise<void> => new Promise((fin) => setTimeout(fin, ms));
    const pas = async (ms: number, f: () => void): Promise<void> => {
      await attendre(ms);
      if (fini()) throw ARRET;
      f();
    };
    const joue = (f: () => Promise<void>): void => {
      f().catch((e: unknown) => {
        if (e !== ARRET) throw e;
      });
    };
    const clic = (selecteur: string): void => $(selecteur)?.click();

    const demos: Record<string, () => Promise<void>> = {
      p1: async () => {
        for (const v of ['s', 'sa', 'sav', 'savo', 'savon']) await pas(v === 's' ? 1300 : 170, () => this.recherche.set(v));
        await pas(700, () => {
          const b = $('.res button:not(:disabled)');
          const panier = $('.panier');
          if (b && panier) {
            this.vole(b, panier, `${IMG}/savon-noir.jpg`);
            b.click();
          }
        });
        await pas(1100, () => this.recherche.set(''));
      },
      p2: async () => {
        this.detteAffichee.set(0);
        this.compter();
      },
      p3: async () => {
        for (let i = 0; i < 3; i++) await pas(i ? 550 : 2200, () => clic('.stock [data-k="1"][data-v="1"]'));
      },
      p4: async () => {
        await pas(1500, () => clic('.sw'));
        await pas(1100, () => clic('.simule'));
        await pas(1000, () => clic('.simule'));
        await pas(1300, () => clic('.sw'));
        await pas(1100, () => clic('.partage'));
      },
    };

    // Apparitions au défilement, et démonstration de chaque panneau quand il devient visible
    const oeil = new IntersectionObserver(
      (entrees) => {
        for (const { isIntersecting, target } of entrees) {
          if (!isIntersecting) continue;
          oeil.unobserve(target);
          target.classList.add('vu');
          if (target.matches('.pan,.plans,.atouts .w')) {
            target.classList.add('entre');
            setTimeout(() => target.classList.remove('entre'), 1500);
          }
          const cle = ['p1', 'p2', 'p3', 'p4'].find((k) => target.classList.contains(k));
          if (cle && !this.touche) joue(demos[cle]);
        }
      },
      { threshold: 0.25 },
    );
    racine.querySelectorAll('.mv,h2,.plans,.atouts .w').forEach((e) => oeil.observe(e));
    nettoyages.push(() => oeil.disconnect());

    // Photo qui suit la souris, offres qui s'inclinent
    const vitrine = $('.vitrine');
    const hero = $('.hero');
    if (vitrine && hero) {
      ecoute(hero, 'pointermove', ((e: PointerEvent) => {
        vitrine.style.setProperty('--mx', String((e.clientX / innerWidth) * 2 - 1));
        vitrine.style.setProperty('--my', String((e.clientY / innerHeight) * 2 - 1));
      }) as EventListener);
    }
    if (matchMedia('(hover: hover)').matches) {
      ecoute(racine, 'pointermove', ((e: PointerEvent) => {
        const plan = (e.target as Element).closest<HTMLElement>('.plan');
        racine.querySelectorAll<HTMLElement>('.plan').forEach((p) => {
          if (p !== plan) {
            p.style.removeProperty('--rx');
            p.style.removeProperty('--ry');
          }
        });
        if (!plan) return;
        const b = plan.getBoundingClientRect();
        plan.style.setProperty('--ry', `${((e.clientX - b.left) / b.width - 0.5) * 14}deg`);
        plan.style.setProperty('--rx', `${(0.5 - (e.clientY - b.top) / b.height) * 10}deg`);
      }) as EventListener);
    }

    // La caisse du téléphone fait elle-même ses premières ventes
    let telVisible = true;
    const tel = $('.tel');
    const oeilTel = new IntersectionObserver((e) => (telVisible = e[0].isIntersecting), { threshold: 0.4 });
    if (tel) oeilTel.observe(tel);
    nettoyages.push(() => oeilTel.disconnect());
    const doigt = async (selecteur: string): Promise<void> => {
      while (!telVisible || document.hidden) {
        await attendre(400);
        if (fini()) throw ARRET;
      }
      const main = $('.doigt');
      await pas(0, () => {
        const b = $(selecteur)?.getBoundingClientRect();
        const t = tel?.getBoundingClientRect();
        if (!main || !b || !t) return;
        main.classList.add('on');
        main.style.transform = `translate(${b.left - t.left + b.width / 2}px,${b.top - t.top + b.height / 2}px)`;
      });
      await pas(750, () => {
        main?.classList.add('tap');
        clic(selecteur);
      });
      await pas(170, () => main?.classList.remove('tap'));
    };
    joue(async () => {
      await pas(2300, () => undefined);
      for (const [a, b, m] of [[0, 2, 'Wave'], [2, 0, 'Orange Money'], [0, 0, 'Espèces'], [2, 2, 'Wave']] as const) {
        await doigt(`.art[data-k="${a}"]`);
        await doigt(`.art[data-k="${b}"]`);
        await doigt(`.pays [data-p="${m}"]`);
        await doigt('.encaisser');
        await pas(200, () => $('.doigt')?.classList.remove('on'));
        await pas(2900, () => undefined);
        await doigt('.encore');
        await pas(700, () => undefined);
      }
      $('.doigt')?.classList.remove('on');
    });

    return nettoyages;
  }
}

import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth';
import { lienWhatsApp, numeroWhatsApp, whatsAppUrl } from './contact';
import { ApiService } from './core/api';
import {
  ApiBoutique,
  ApiDroits,
  ApiClient,
  ApiOperation,
  ApiProduit,
  ApiTableauDeBord,
  Donnees,
  TypeOperationApi,
} from './core/api-types';
import { messageErreur } from './core/erreurs';
import {
  CorpsClient,
  CorpsOperation,
  DonneesLocales,
  ElementEnAttente,
  Rejet,
  appliquerOperation,
  cleStockage,
  ecrire,
  effacerToutesLesDonnees,
  lire,
  operationEnAttente,
} from './core/hors-ligne';
import { MOYENS_API, versBoutique, versClient, versOperation, versProduit } from './core/mappers';
import { ulid } from './core/ulid';
import {
  CaisseMode,
  CartItem,
  Client,
  FilFilter,
  Operation,
  PAYMENT_METHODS,
  Product,
  ShopProfile,
  THEME_OPTIONS,
  ThemeId,
  VIEW_META,
  ViewId,
  formatFcfa,
  todayKey,
} from './models';

/** Couleur choisie, gardée sur l'appareil pour l'afficher dès l'ouverture (avant la réponse de l'API). */
const CLE_THEME = 'samaboutik_theme';

const BOUTIQUE_VIDE: ShopProfile = { name: '', owner: '', city: '', phone: '', logo: null };

const TYPES_API: Record<CaisseMode, TypeOperationApi> = {
  sale: 'vente_comptant',
  credit: 'vente_credit',
  pay: 'paiement_dette',
  avoir: 'depot_avoir',
};

export type EtatChargement = 'vide' | 'chargement' | 'pret' | 'erreur';

export interface ChoixCaisse {
  value: string;
  label: string;
}

/**
 * État de l'app de caisse. Les données viennent de l'API (samaboutik-api) et chaque action y est envoyée :
 * le serveur calcule le stock, les dettes, les avoirs et la caisse du jour.
 */
@Injectable({ providedIn: 'root' })
export class BoutikStore {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  /** Change à chaque connexion ou déconnexion : une réponse arrivée après coup est ignorée. */
  private generation = 0;
  private boutiqueCourante: number | null = this.auth.boutiqueId();

  // Données de la boutique (copie locale des réponses de l'API)
  readonly operations = signal<Operation[]>([]);
  readonly clients = signal<Client[]>([]);
  readonly products = signal<Product[]>([]);
  readonly theme = signal<ThemeId>(this.lireTheme());
  readonly shop = signal<ShopProfile>({ ...BOUTIQUE_VIDE });
  readonly caisseDuJour = signal(0);
  /** Droits de l'offre du moment (null tant qu'ils n'ont pas été reçus du serveur). */
  readonly droits = signal<ApiDroits | null>(null);
  /** Sans droits reçus (hors ligne au démarrage), on n'enlève rien à l'écran : c'est le serveur qui tranche. */
  readonly photosIncluses = computed(() => this.droits()?.fonctions['photos_produits'] !== false);
  readonly logoInclus = computed(() => this.droits()?.fonctions['logo_recus'] !== false);
  readonly recuWhatsAppInclus = computed(() => this.droits()?.fonctions['recu_whatsapp'] !== false);
  readonly relanceIncluse = computed(() => this.droits()?.fonctions['relance_dettes'] !== false);
  readonly horsLigneInclus = computed(() => this.droits()?.fonctions['hors_ligne'] !== false);
  readonly assistantCompletInclus = computed(() => this.droits()?.fonctions['assistant_complet'] !== false);
  readonly exportInclus = computed(() => this.droits()?.fonctions['export_excel'] !== false);

  /**
   * Vente refusée faute de réseau (offre sans vente hors ligne) : on garde son identifiant pour la renvoyer telle quelle.
   * Si elle était quand même arrivée au serveur, il la reconnaîtra au lieu de la compter deux fois.
   */
  private venteNonEnvoyee: { signature: string; id: string } | null = null;

  /**
   * Demande à l'équipe SamaBoutik (changement d'offre ou paiement), enregistrée pour le Super Admin.
   * Renvoie null si c'est enregistré, sinon le message à montrer.
   */
  async envoyerDemande(type: 'changement_offre' | 'paiement', offreSlug?: string): Promise<string | null> {
    try {
      await this.api.post(this.chemin('demandes'), { type, ...(offreSlug ? { offre_slug: offreSlug } : {}) });
      return null;
    } catch (erreur) {
      return messageErreur(erreur);
    }
  }

  /**
   * Enregistre la demande pour le Super Admin, puis ouvre WhatsApp vers SamaBoutik avec le message prêt.
   * La fenêtre est ouverte tout de suite (sinon le téléphone la bloque après l'attente du serveur).
   * Renvoie null si la demande est enregistrée, sinon le message à montrer (WhatsApp s'ouvre quand même).
   */
  async demanderAvecWhatsApp(type: 'changement_offre' | 'paiement', offre: { slug: string; nom: string }): Promise<string | null> {
    const fenetre = window.open('', '_blank');
    const erreur = await this.envoyerDemande(type, type === 'changement_offre' ? offre.slug : undefined);
    const shop = this.shop();
    const lien = whatsAppUrl([
      `Bonjour SamaBoutik, je suis ${shop.owner} de la boutique ${shop.name}.`,
      type === 'paiement' ? `Je voudrais payer mon abonnement ${offre.nom}.` : `Je voudrais passer à l’offre ${offre.nom}.`,
    ]);
    if (fenetre) fenetre.location.href = lien;
    else window.open(lien, '_blank', 'noopener');
    return erreur;
  }

  /**
   * Télécharge le fichier Excel de la boutique (résumé, ventes de la période, clients, stock).
   * Renvoie null si le téléchargement a commencé, sinon le message à montrer.
   */
  async exporterExcel(du: string, au: string): Promise<string | null> {
    try {
      const fichier = await this.api.fichier(this.chemin(`export?du=${du}&au=${au}`));
      const lien = this.document.createElement('a');
      lien.href = URL.createObjectURL(fichier);
      lien.download = `samaboutik-${du}-au-${au}.xlsx`;
      lien.click();
      setTimeout(() => URL.revokeObjectURL(lien.href), 10_000);
      return null;
    } catch (erreur) {
      // Le refus du serveur arrive lui aussi comme un fichier : on y lit le message
      if (erreur instanceof HttpErrorResponse && erreur.error instanceof Blob) {
        try {
          const texte = await new Promise<string>((fin, echec) => {
            const lecteur = new FileReader();
            lecteur.onload = () => fin(String(lecteur.result));
            lecteur.onerror = () => echec(lecteur.error);
            lecteur.readAsText(erreur.error as Blob);
          });
          const corps = JSON.parse(texte) as { message?: string; errors?: Record<string, string[]> };
          return Object.values(corps.errors ?? {})[0]?.[0] ?? corps.message ?? messageErreur(erreur);
        } catch {
          return messageErreur(erreur);
        }
      }
      return messageErreur(erreur);
    }
  }

  /** Lien WhatsApp vers le client avec un rappel poli de ce qu'il doit, ou null s'il n'a pas de numéro valable. */
  lienRelance(client: Client): string | null {
    const numero = numeroWhatsApp(client.phone);
    if (!numero || client.debt <= 0) return null;
    const shop = this.shop();
    return lienWhatsApp(
      numero,
      `Bonjour ${client.name}, c’est ${shop.name}. Petit rappel : il reste ${formatFcfa(client.debt)} à régler. ` +
        'Vous pouvez payer en espèces, par Wave ou Orange Money. Merci et à bientôt !',
    );
  }

  // Échanges avec l'API
  readonly etat = signal<EtatChargement>('vide');
  readonly erreurChargement = signal<string | null>(null);
  readonly envoiEnCours = signal(false);
  /** Le serveur a répondu au dernier échange (faux quand la connexion est coupée). */
  readonly enLigne = signal(true);
  /** Ventes et clients enregistrés sans réseau, envoyés dès que possible, dans l'ordre. */
  readonly fileAttente = signal<ElementEnAttente[]>([]);
  /** Actions refusées par le serveur au moment de l'envoi, à montrer au gérant. */
  readonly rejets = signal<Rejet[]>([]);
  readonly synchronisationEnCours = signal(false);
  readonly enAttente = computed(() => this.fileAttente().length);

  /** Texte et icône du badge de connexion. */
  readonly etatSynchro = computed(() => {
    const attente = this.enAttente();
    const suffixe = attente === 0 ? '' : ` • ${attente} en attente`;
    if (!this.enLigne()) return { icone: 'cloud_off', texte: `Hors ligne${suffixe}`, court: attente ? `${attente} en attente` : 'Hors ligne' };
    if (attente > 0) return { icone: 'sync', texte: `Envoi en cours${suffixe}`, court: `${attente} en attente` };
    return { icone: 'check_circle', texte: 'En ligne • Synchronisé', court: 'En ligne' };
  });

  // Navigation & UI state
  readonly activeView = signal<ViewId>('accueil');
  readonly mobileMenuOpen = signal<boolean>(false);
  readonly filFilter = signal<FilFilter>('all');

  // Integrated Caisse Rapide state
  readonly caisseMode = signal<CaisseMode>('sale');
  readonly selectedSub = signal<string>(PAYMENT_METHODS[0]);
  readonly digits = signal<string>('');
  readonly cart = signal<CartItem[]>([]);
  readonly prodSearchQuery = signal<string>('');
  readonly showToast = signal<boolean>(false);
  readonly lastSavedMessage = signal<string>('Opération enregistrée');

  // Modals state
  readonly addClientModalOpen = signal<boolean>(false);
  /** Client dont la fiche est ouverte pour modification (null : fenêtre fermée). */
  readonly clientEnModification = signal<string | null>(null);
  readonly addProductModalOpen = signal<boolean>(false);
  readonly activeProductId = signal<string | null>(null);
  readonly activeReceiptOp = signal<Operation | null>(null);
  readonly failedImageIds = signal<ReadonlySet<string>>(new Set());

  // Derived metadata & KPIs
  readonly currentViewMeta = computed(() => {
    const view = this.activeView();
    const shop = this.shop();
    if (view === 'accueil') return { ...VIEW_META.accueil, sub: `${shop.name} • Activité du jour en direct` };
    if (view === 'menu') return { ...VIEW_META.menu, sub: `${shop.name} • ${shop.city} • Patron : ${shop.owner}` };
    return VIEW_META[view];
  });

  /** Caisse du jour calculée par le serveur (annulations comprises). */
  readonly cashTotal = computed(() => this.caisseDuJour());

  readonly totalDebt = computed(() => this.clients().reduce((sum, c) => sum + c.debt, 0));

  readonly totalAvoir = computed(() => this.clients().reduce((sum, c) => sum + (c.avoir || 0), 0));

  readonly owedClientsCount = computed(() => this.clients().filter((c) => c.debt > 0).length);

  readonly avoirClientsCount = computed(() => this.clients().filter((c) => (c.avoir || 0) > 0).length);

  readonly lowStockCount = computed(() => this.products().filter((p) => p.qty <= 3).length);

  readonly recentOperations = computed(() => this.operations().slice(0, 4));
  readonly mobileRecentOperations = computed(() => this.operations().slice(0, 3));

  readonly topDebtClients = computed(() =>
    this.clients()
      .filter((c) => c.debt > 0)
      .sort((a, b) => b.debt - a.debt)
      .slice(0, 2),
  );

  /** Les opérations chargées sont celles du jour. */
  readonly filteredOperations = computed(() => {
    const filter = this.filFilter();
    const ops = this.operations();
    return filter === 'all' ? ops : ops.filter((o) => o.type === filter);
  });

  /** Moyens de paiement (vente comptant) ou clients (crédit, paiement, avoir). */
  readonly subChoices = computed<readonly ChoixCaisse[]>(() =>
    this.caisseMode() === 'sale'
      ? PAYMENT_METHODS.map((m) => ({ value: m, label: m }))
      : this.clients().map((c) => ({ value: c.id, label: c.name })),
  );

  readonly lcdLabel = computed(() => {
    switch (this.caisseMode()) {
      case 'sale':
        return 'Vente comptant';
      case 'credit':
        return 'Vente à crédit';
      case 'avoir':
        return 'Argent laissé (Avoir)';
      case 'pay':
        return 'Paiement de dette';
    }
  });

  readonly lcdAmount = computed(() => {
    const raw = this.digits();
    return raw ? parseInt(raw, 10) || 0 : 0;
  });

  readonly displayedProductsForCaisse = computed(() => {
    const q = this.prodSearchQuery().trim().toLowerCase();
    const prods = this.products();
    if (q) {
      return prods.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 6);
    }
    return [...prods].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0)).slice(0, 5);
  });

  readonly cartDetailedItems = computed(() => {
    const prods = this.products();
    return this.cart()
      .map((item) => {
        const product = prods.find((p) => p.id === item.productId);
        return product ? { ...item, product, lineTotal: product.price * item.qty } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  });

  readonly activeProduct = computed(() => {
    const id = this.activeProductId();
    return id ? (this.products().find((p) => p.id === id) ?? null) : null;
  });

  constructor() {
    // Les données appartiennent à la session : tout est vidé dès que le compte ou la boutique change
    // (déconnexion, jeton expiré, autre compte).
    effect(() => {
      const boutiqueId = this.auth.boutiqueId();
      untracked(() => {
        if (boutiqueId !== this.boutiqueCourante) {
          this.boutiqueCourante = boutiqueId;
          // Fin de session (déconnexion, jeton expiré, autre compte) : la copie des données est effacée.
          // Les ventes pas encore envoyées restent, rangées par compte et par boutique.
          if (this.isBrowser) effacerToutesLesDonnees();
          this.reinitialiser();
        }
      });
    });

    this.surveillerLaConnexion();

    if (this.isBrowser) {
      effect(() => {
        const currentTheme = this.theme();
        const root = this.document.documentElement;
        if (currentTheme === 'kola') {
          root.removeAttribute('data-theme');
        } else {
          root.setAttribute('data-theme', currentTheme);
        }
        try {
          localStorage.setItem(CLE_THEME, currentTheme);
        } catch {
          // Stockage indisponible : la couleur revient à Kola au prochain démarrage.
        }
      });
    }
  }

  // ------------------------------------------------------------------ Chargement

  /**
   * Charge les données de la boutique : la copie de l'appareil s'affiche tout de suite, puis les ventes
   * en attente sont envoyées et les données du serveur remplacent la copie. Sans réseau, on travaille
   * sur la copie de l'appareil.
   */
  async charger(): Promise<void> {
    if (this.auth.boutiqueId() === null) return;
    const valide = this.garde();
    this.erreurChargement.set(null);

    if (this.etat() !== 'pret') {
      this.fileAttente.set(lire<ElementEnAttente[]>(this.cle('file')) ?? []);
      this.etat.set(this.restaurerCopieLocale() ? 'pret' : 'chargement');
    }

    try {
      if (this.fileAttente().length > 0) await this.synchroniser();
      await this.rafraichir();
      if (valide()) this.etat.set('pret');
    } catch (erreur) {
      if (!valide()) return;
      const horsLigne = erreur instanceof HttpErrorResponse && erreur.status === 0;
      this.enLigne.set(!horsLigne);
      if (horsLigne && this.etat() === 'pret') return;
      this.erreurChargement.set(messageErreur(erreur));
      this.etat.set('erreur');
    }
  }

  /** Clé de stockage propre au compte et à la boutique connectés. */
  private cle(type: 'donnees' | 'file'): string {
    return cleStockage(type, this.auth.utilisateur()?.id ?? 0, this.auth.boutiqueId() ?? 0);
  }

  /** La copie suit le choix « Rester connecté » : sur l'appareil, ou seulement le temps de l'onglet. */
  private stockageCopie(): Storage {
    return this.auth.surAppareil() ? localStorage : sessionStorage;
  }

  private restaurerCopieLocale(): boolean {
    const copie = lire<DonneesLocales>(this.cle('donnees'), this.stockageCopie());
    if (copie === null) return false;
    const memeJour = copie.jour === todayKey();
    this.shop.set(copie.shop);
    this.products.set(copie.products);
    this.clients.set(copie.clients);
    this.operations.set(memeJour ? copie.operations : copie.operations.filter((o) => o.enAttente));
    this.caisseDuJour.set(memeJour ? copie.caisseDuJour : 0);
    this.droits.set(copie.droits ?? null);
    return true;
  }

  private sauvegarderCopieLocale(): void {
    if (!this.isBrowser || this.auth.boutiqueId() === null) return;
    const copie: DonneesLocales = {
      shop: this.shop(),
      products: this.products(),
      clients: this.clients(),
      operations: this.operations(),
      caisseDuJour: this.caisseDuJour(),
      jour: todayKey(),
      droits: this.droits(),
    };
    ecrire(this.cle('donnees'), copie, this.stockageCopie());
  }

  private sauvegarderFile(): void {
    if (this.isBrowser && this.auth.boutiqueId() !== null) ecrire(this.cle('file'), this.fileAttente());
  }

  /** Efface la copie des données de l'appareil (déconnexion volontaire). */
  oublierCopieLocale(): void {
    if (this.isBrowser) effacerToutesLesDonnees();
  }

  /**
   * Envoie les actions en attente, dans l'ordre. Grâce à leur identifiant, une action déjà reçue
   * n'est jamais enregistrée deux fois. Une action refusée par le serveur est mise de côté avec son motif.
   */
  async synchroniser(): Promise<void> {
    if (this.synchronisationEnCours() || this.fileAttente().length === 0 || this.auth.boutiqueId() === null) return;
    const valide = this.garde();
    this.synchronisationEnCours.set(true);
    let envoyees = 0;

    try {
      while (valide() && this.fileAttente().length > 0) {
        const element = this.fileAttente()[0];
        try {
          await this.api.post(this.chemin(element.genre === 'client' ? 'clients' : 'operations'), element.corps);
          envoyees++;
        } catch (erreur) {
          const reessayer = erreur instanceof HttpErrorResponse && (erreur.status === 0 || erreur.status === 401 || erreur.status === 429 || erreur.status >= 500);
          if (reessayer) throw erreur;
          if (!valide()) return;
          this.rejets.update((liste) => [...liste, { libelle: element.libelle, message: messageErreur(erreur) }]);
        }
        if (!valide()) return;
        this.fileAttente.update((file) => file.slice(1));
        this.sauvegarderFile();
      }
    } finally {
      if (valide()) this.synchronisationEnCours.set(false);
    }

    if (envoyees > 0 && valide()) {
      this.triggerToast(envoyees === 1 ? '1 opération envoyée au serveur' : `${envoyees} opérations envoyées au serveur`);
    }
  }

  /** Garde une action sur le téléphone et l'applique tout de suite à la copie locale. */
  private mettreEnAttente(element: ElementEnAttente): void {
    this.fileAttente.update((file) => [...file, element]);
    this.sauvegarderFile();
    this.appliquerLocalement(element);
    this.sauvegarderCopieLocale();
  }

  private appliquerLocalement(element: ElementEnAttente): void {
    if (element.genre === 'client') {
      const c = element.corps;
      if (!this.clients().some((client) => client.id === c.id)) {
        this.clients.update((liste) => [{ id: c.id, name: c.nom, phone: c.telephone ?? '', note: c.note ?? '', debt: 0, avoir: 0 }, ...liste]);
      }
      return;
    }

    const ligneDuFil = operationEnAttente(element.corps, this.products(), this.clients());
    const resultat = appliquerOperation(
      { products: this.products(), clients: this.clients(), caisseDuJour: this.caisseDuJour() },
      element.corps,
    );
    this.products.set(resultat.products);
    this.clients.set(resultat.clients);
    this.caisseDuJour.set(resultat.caisseDuJour);
    this.operations.update((liste) => [ligneDuFil, ...liste.filter((o) => o.id !== ligneDuFil.id)]);
  }

  private estHorsLigne(erreur: unknown): boolean {
    return erreur instanceof HttpErrorResponse && erreur.status === 0;
  }

  /** Vide les données (déconnexion). */
  reinitialiser(): void {
    this.generation++;
    this.fileAttente.set([]);
    this.rejets.set([]);
    this.synchronisationEnCours.set(false);
    this.operations.set([]);
    this.clients.set([]);
    this.products.set([]);
    this.shop.set({ ...BOUTIQUE_VIDE });
    this.caisseDuJour.set(0);
    this.droits.set(null);
    this.clearCart();
    this.prodSearchQuery.set('');
    this.caisseMode.set('sale');
    this.selectedSub.set(PAYMENT_METHODS[0]);
    this.activeView.set('accueil');
    this.activeReceiptOp.set(null);
    this.activeProductId.set(null);
    this.addClientModalOpen.set(false);
    this.clientEnModification.set(null);
    this.addProductModalOpen.set(false);
    this.failedImageIds.set(new Set());
    this.showToast.set(false);
    this.envoiEnCours.set(false);
    this.erreurChargement.set(null);
    this.etat.set('vide');
  }

  /** Renvoie une fonction qui dit si la session est toujours celle du début de l'appel. */
  private garde(): () => boolean {
    const generation = this.generation;
    return () => generation === this.generation;
  }

  private chemin(suite = ''): string {
    return `boutiques/${this.auth.boutiqueId()}${suite ? '/' + suite : ''}`;
  }

  private async rafraichir(): Promise<void> {
    const valide = this.garde();
    const [boutique, produits, clients, operations, tableau] = await Promise.all([
      this.api.get<Donnees<ApiBoutique> & { droits?: ApiDroits }>(this.chemin()),
      this.api.get<Donnees<ApiProduit[]>>(this.chemin('produits')),
      this.api.get<Donnees<ApiClient[]>>(this.chemin('clients')),
      this.api.get<Donnees<ApiOperation[]>>(this.chemin('operations')),
      this.api.get<Donnees<ApiTableauDeBord>>(this.chemin('tableau-de-bord')),
    ]);

    if (!valide()) return;
    this.enLigne.set(true);
    this.appliquerBoutique(boutique.data);
    this.droits.set(boutique.droits ?? null);
    this.products.set(produits.data.map(versProduit));
    this.clients.set(clients.data.map(versClient));
    this.operations.set(operations.data.map(versOperation));
    this.caisseDuJour.set(tableau.data.caisse_du_jour);
    // Les actions pas encore envoyées restent visibles par-dessus les données du serveur.
    this.fileAttente().forEach((element) => this.appliquerLocalement(element));
    this.sauvegarderCopieLocale();
  }

  private appliquerBoutique(boutique: ApiBoutique): void {
    this.shop.set(versBoutique(boutique));
    const theme = THEME_OPTIONS.find((t) => t.id === boutique.theme);
    if (theme) this.theme.set(theme.id);
  }

  // ------------------------------------------------------------------ Boutique

  /** Enregistre les informations de la boutique. Renvoie true si c'est fait. */
  async updateShop(patch: Partial<Pick<ShopProfile, 'name' | 'owner' | 'city' | 'phone'>>): Promise<boolean> {
    const corps: Record<string, string> = {};
    if (patch.name !== undefined) corps['nom'] = patch.name;
    if (patch.owner !== undefined) corps['nom_patron'] = patch.owner;
    if (patch.city !== undefined) corps['ville'] = patch.city;
    if (patch.phone !== undefined) corps['telephone'] = patch.phone;

    const valide = this.garde();
    try {
      const reponse = await this.api.patch<Donnees<ApiBoutique>>(this.chemin(), corps);
      if (!valide()) return false;
      this.appliquerBoutique(reponse.data);
      return true;
    } catch (erreur) {
      this.triggerToast(messageErreur(erreur));
      return false;
    }
  }

  /** Envoie le logo (image déjà recadrée en data URL). */
  async changerLogo(imageDataUrl: string): Promise<boolean> {
    const valide = this.garde();
    try {
      const fichier = await (await fetch(imageDataUrl)).blob();
      const formulaire = new FormData();
      formulaire.append('image', fichier, 'logo.png');
      const reponse = await this.api.post<Donnees<ApiBoutique>>(this.chemin('logo'), formulaire);
      if (!valide()) return false;
      this.appliquerBoutique(reponse.data);
      return true;
    } catch (erreur) {
      this.triggerToast(messageErreur(erreur));
      return false;
    }
  }

  async retirerLogo(): Promise<void> {
    const valide = this.garde();
    try {
      const reponse = await this.api.delete<Donnees<ApiBoutique>>(this.chemin('logo'));
      if (valide()) this.appliquerBoutique(reponse.data);
    } catch (erreur) {
      this.triggerToast(messageErreur(erreur));
    }
  }

  setTheme(theme: ThemeId): void {
    this.theme.set(theme);
    if (this.auth.boutiqueId() === null) return;
    this.api.patch(this.chemin(), { theme }).catch((erreur: unknown) => this.triggerToast(messageErreur(erreur)));
  }

  markImageFailed(key: string): void {
    this.failedImageIds.update((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }

  /** La photo d'un produit s'affiche si l'offre inclut les photos et si l'image a pu être chargée. */
  afficherPhoto(produitId: string): boolean {
    return this.photosIncluses() && !this.failedImageIds().has(produitId);
  }

  isImageFailed(key: string): boolean {
    return this.failedImageIds().has(key);
  }

  // ------------------------------------------------------------------ Navigation

  switchView(view: ViewId): void {
    this.activeView.set(view);
    this.mobileMenuOpen.set(false);
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((v) => !v);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  setFilFilter(filter: FilFilter): void {
    this.filFilter.set(filter);
  }

  private choixPour(mode: CaisseMode): readonly string[] {
    return mode === 'sale' ? PAYMENT_METHODS : this.clients().map((c) => c.id);
  }

  setCaisseMode(mode: CaisseMode): void {
    this.caisseMode.set(mode);
    const choices = this.choixPour(mode);
    if (!choices.includes(this.selectedSub())) {
      this.selectedSub.set(choices[0] ?? '');
    }
  }

  setSelectedSub(sub: string): void {
    this.selectedSub.set(sub);
  }

  private isCompactViewport(): boolean {
    return this.isBrowser && window.innerWidth < 1024;
  }

  private scrollTop(): void {
    if (!this.isBrowser) return;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  openMobileCaisse(mode: CaisseMode = 'sale'): void {
    this.setCaisseMode(mode);
    this.digits.set('');
    this.cart.set([]);
    this.prodSearchQuery.set('');
    this.switchView('caisse');
    this.scrollTop();
  }

  startQuickNewSale(): void {
    this.caisseMode.set('sale');
    this.selectedSub.set(PAYMENT_METHODS[0]);
    this.digits.set('');
    this.cart.set([]);
    this.prodSearchQuery.set('');
    this.switchView(this.isCompactViewport() ? 'caisse' : 'accueil');
    this.scrollTop();
  }

  prepareClientAction(clientId: string, mode: 'pay' | 'credit' | 'avoir'): void {
    this.caisseMode.set(mode);
    this.selectedSub.set(clientId);
    this.digits.set('');
    this.cart.set([]);
    this.prodSearchQuery.set('');
    this.switchView(this.isCompactViewport() ? 'caisse' : 'accueil');
    this.scrollTop();
  }

  // ------------------------------------------------------------------ Caisse

  pressKey(key: string): void {
    const current = this.digits();
    if (key === 'del') {
      this.digits.set(current.slice(0, -1));
      return;
    }
    if (current.length >= 7) return;
    const next = current === '0' ? key : current + key;
    this.digits.set(next.replace(/^0+/, '') || '0');
  }

  private syncCartTotal(): void {
    const prods = this.products();
    const total = this.cart().reduce((sum, item) => {
      const p = prods.find((prod) => prod.id === item.productId);
      return sum + (p ? p.price * item.qty : 0);
    }, 0);
    this.digits.set(total > 0 ? String(total) : '');
  }

  setProdSearchQuery(query: string): void {
    this.prodSearchQuery.set(query);
  }

  addToCart(productId: string): void {
    const product = this.products().find((p) => p.id === productId);
    if (!product || product.qty <= 0) return;
    this.cart.update((items) => {
      const existing = items.find((i) => i.productId === productId);
      if (existing) {
        if (existing.qty >= product.qty) return items;
        return items.map((i) => (i.productId === productId ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...items, { productId, qty: 1 }];
    });
    this.syncCartTotal();
  }

  decCartItem(productId: string): void {
    this.cart.update((items) => {
      const existing = items.find((i) => i.productId === productId);
      if (!existing) return items;
      if (existing.qty <= 1) {
        return items.filter((i) => i.productId !== productId);
      }
      return items.map((i) => (i.productId === productId ? { ...i, qty: i.qty - 1 } : i));
    });
    this.syncCartTotal();
  }

  incCartItem(productId: string): void {
    const product = this.products().find((p) => p.id === productId);
    if (!product) return;
    this.cart.update((items) =>
      items.map((i) => (i.productId === productId && i.qty < product.qty ? { ...i, qty: i.qty + 1 } : i)),
    );
    this.syncCartTotal();
  }

  removeCartItem(productId: string): void {
    this.cart.update((items) => items.filter((i) => i.productId !== productId));
    this.syncCartTotal();
  }

  clearCart(): void {
    this.cart.set([]);
    this.digits.set('');
  }

  isProductInCart(productId: string): boolean {
    return this.cart().some((i) => i.productId === productId);
  }

  /** Envoie l'opération à l'API, puis recharge le stock, les clients, le Fil du jour et la caisse. */
  async validateOperation(): Promise<void> {
    const amount = this.lcdAmount();
    if (amount <= 0 || this.envoiEnCours()) return;

    const mode = this.caisseMode();
    const corps: CorpsOperation = {
      id: ulid(),
      type: TYPES_API[mode],
      montant: amount,
      effectuee_le: new Date().toISOString(),
    };

    if (mode === 'sale') {
      corps.moyen_paiement = MOYENS_API[this.selectedSub()] ?? 'especes';
    } else {
      corps.client_id = this.selectedSub();
      if (mode !== 'credit') corps.moyen_paiement = 'especes';
    }

    if (mode === 'sale' || mode === 'credit') {
      corps.lignes = this.cartDetailedItems().map((item) => ({ produit_id: item.productId, quantite: item.qty }));
    }

    const signature = JSON.stringify([corps.type, corps.montant, corps.client_id, corps.moyen_paiement, corps.lignes]);
    if (this.venteNonEnvoyee?.signature === signature) corps.id = this.venteNonEnvoyee.id;

    const libelle = `${this.lcdLabel()} de ${amount.toLocaleString('fr-FR')} F`;
    const valide = this.garde();
    this.envoiEnCours.set(true);
    try {
      // Des ventes attendent déjà : celle-ci passe derrière, pour garder l'ordre des opérations.
      if (this.fileAttente().length > 0 && !this.horsLigneInclus()) {
        this.triggerToast('Des opérations attendent encore d’être envoyées : réessayez dans un instant.');
        void this.synchroniser().then(() => this.rafraichir()).catch(() => undefined);
        return;
      }
      if (this.fileAttente().length > 0) {
        this.mettreEnAttente({ genre: 'operation', corps, libelle });
        this.terminerLaVente(operationEnAttente(corps, this.products(), this.clients()), 'Vente gardée sur le téléphone : elle part juste après les précédentes.');
        void this.synchroniser().then(() => this.rafraichir()).catch(() => undefined);
        return;
      }

      const reponse = await this.api.post<Donnees<ApiOperation>>(this.chemin('operations'), corps);
      if (!valide()) return;
      // La vente est enregistrée : elle est terminée tout de suite, la mise à jour de l'écran suit à part.
      this.venteNonEnvoyee = null;
      this.terminerLaVente(versOperation(reponse.data), 'Opération enregistrée');
      void this.rafraichirSansBloquer();
    } catch (erreur) {
      if (!valide()) return;
      if (this.estHorsLigne(erreur) && !this.horsLigneInclus()) {
        // Sans vente hors ligne dans l'offre : rien n'est gardé, le panier reste pour réessayer
        this.enLigne.set(false);
        this.venteNonEnvoyee = { signature, id: corps.id };
        this.triggerToast('Pas de réseau. La vente sans réseau est incluse dans l’offre Boutique : votre panier est gardé, réessayez dès que le réseau revient.');
      } else if (this.estHorsLigne(erreur)) {
        this.enLigne.set(false);
        this.mettreEnAttente({ genre: 'operation', corps, libelle });
        this.terminerLaVente(
          this.operations().find((o) => o.id === corps.id) ?? operationEnAttente(corps, this.products(), this.clients()),
          'Pas de réseau : vente gardée sur le téléphone, elle sera envoyée automatiquement.',
        );
      } else {
        this.triggerToast(messageErreur(erreur));
      }
    } finally {
      if (valide()) this.envoiEnCours.set(false);
    }
  }

  /**
   * Met l'écran à jour après une action déjà enregistrée par le serveur. Un échec ici (réseau coupé juste
   * après) ne doit jamais faire croire que l'action a échoué : on garde l'affichage et on réessaiera plus tard.
   */
  private async rafraichirSansBloquer(): Promise<void> {
    try {
      await this.rafraichir();
    } catch (erreur) {
      if (this.estHorsLigne(erreur)) this.enLigne.set(false);
    }
  }

  private terminerLaVente(operation: Operation, message: string): void {
    this.digits.set('');
    this.cart.set([]);
    this.prodSearchQuery.set('');
    if (this.activeView() === 'caisse') {
      this.switchView('fil');
      this.openReceipt(operation);
      this.scrollTop();
    }
    this.triggerToast(message);
  }

  /** Suit la connexion internet de l'appareil et recharge les données au retour du réseau. */
  private surveillerLaConnexion(): void {
    if (!this.isBrowser) return;
    this.enLigne.set(navigator.onLine);
    window.addEventListener('offline', () => this.enLigne.set(false));
    window.addEventListener('online', () => {
      this.enLigne.set(true);
      if (this.etat() !== 'vide') void this.charger();
    });
    // Tant que des ventes attendent, on réessaie régulièrement de les envoyer.
    setInterval(() => {
      if (this.enAttente() > 0 && navigator.onLine && this.etat() === 'pret' && !this.synchronisationEnCours()) {
        void this.charger();
      }
    }, 30_000);
    // L'offre peut changer pendant que l'app est ouverte (Super Admin, fin d'essai) : on relit les droits
    // au retour sur l'onglet et chaque minute, pour que la vente sans réseau suive toujours l'offre du moment.
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible') void this.rafraichirDroits();
    });
    setInterval(() => void this.rafraichirDroits(), 60_000);
  }

  /** Relit la boutique et ses droits auprès du serveur, sans gêner l'écran si le réseau manque. */
  private async rafraichirDroits(): Promise<void> {
    if (!navigator.onLine || this.etat() !== 'pret' || this.auth.boutiqueId() === null) return;
    const valide = this.garde();
    try {
      const reponse = await this.api.get<Donnees<ApiBoutique> & { droits?: ApiDroits }>(this.chemin());
      if (!valide()) return;
      this.appliquerBoutique(reponse.data);
      this.droits.set(reponse.droits ?? null);
      this.sauvegarderCopieLocale();
    } catch (erreur) {
      if (valide() && this.estHorsLigne(erreur)) this.enLigne.set(false);
    }
  }

  private triggerToast(message: string): void {
    this.lastSavedMessage.set(message);
    this.showToast.set(true);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.showToast.set(false);
    }, 3200);
  }

  // ------------------------------------------------------------------ Clients

  ouvrirModifClient(id: string): void {
    this.clientEnModification.set(id);
  }

  fermerModifClient(): void {
    this.clientEnModification.set(null);
  }

  /** Change le nom, le téléphone ou la note d'un client. Renvoie null si c'est fait, sinon le message à montrer. */
  async modifierClient(id: string, input: { name: string; phone: string; note: string }): Promise<string | null> {
    if (this.fileAttente().some((e) => e.genre === 'client' && e.corps.id === id)) {
      return 'Ce client n’est pas encore envoyé au serveur. Réessayez quand le téléphone sera synchronisé.';
    }
    const valide = this.garde();
    try {
      const reponse = await this.api.patch<Donnees<ApiClient>>(this.chemin(`clients/${id}`), {
        nom: input.name.trim(),
        telephone: input.phone.trim() || null,
        note: input.note.trim() || null,
      });
      if (!valide()) return null;
      this.clients.update((liste) => liste.map((c) => (c.id === id ? versClient(reponse.data) : c)));
      this.sauvegarderCopieLocale();
      this.fermerModifClient();
      this.triggerToast('Client modifié');
      return null;
    } catch (erreur) {
      return this.estHorsLigne(erreur) ? 'Il faut du réseau pour modifier un client.' : messageErreur(erreur);
    }
  }

  openAddClientModal(): void {
    this.addClientModalOpen.set(true);
  }

  closeAddClientModal(): void {
    this.addClientModalOpen.set(false);
  }

  /** Ajoute un client. Une dette ou un avoir de départ est enregistré comme une opération. */
  async addClient(input: {
    name: string;
    phone: string;
    note: string;
    balanceType: 'debt' | 'avoir';
    amount: number;
  }): Promise<void> {
    const nom = input.name.trim();
    if (!nom) return;
    const valide = this.garde();

    const client: CorpsClient = { id: ulid(), nom, telephone: input.phone.trim() || null, note: input.note.trim() || null };
    const montant = Math.max(0, Math.round(input.amount || 0));
    const soldeDeDepart: CorpsOperation | null = montant > 0
      ? {
          id: ulid(),
          type: input.balanceType === 'debt' ? 'vente_credit' : 'depot_avoir',
          montant,
          client_id: client.id,
          effectuee_le: new Date().toISOString(),
          ...(input.balanceType === 'avoir' ? { moyen_paiement: 'especes' } : {}),
        }
      : null;
    const elements: ElementEnAttente[] = [
      { genre: 'client', corps: client, libelle: `Nouveau client ${nom}` },
      ...(soldeDeDepart ? [{ genre: 'operation' as const, corps: soldeDeDepart, libelle: `Solde de départ de ${nom}` }] : []),
    ];

    const terminer = (message: string): void => {
      if (this.caisseMode() !== 'sale') this.selectedSub.set(client.id);
      this.closeAddClientModal();
      this.triggerToast(message);
    };

    try {
      if (this.fileAttente().length > 0) {
        elements.forEach((element) => this.mettreEnAttente(element));
        terminer('Client gardé sur le téléphone : il sera envoyé avec les ventes en attente.');
        return;
      }

      await this.api.post<Donnees<ApiClient>>(this.chemin('clients'), client);
      if (soldeDeDepart) {
        await this.api.post(this.chemin('operations'), soldeDeDepart);
      }
      if (!valide()) return;
      terminer('Client ajouté');
      void this.rafraichirSansBloquer();
    } catch (erreur) {
      if (!valide()) return;
      if (this.estHorsLigne(erreur) && !this.horsLigneInclus()) {
        this.enLigne.set(false);
        this.triggerToast('Pas de réseau. Ajouter un client sans réseau est inclus dans l’offre Boutique : réessayez dès que le réseau revient.');
      } else if (this.estHorsLigne(erreur)) {
        this.enLigne.set(false);
        // Ce qui est déjà arrivé au serveur sera reconnu grâce aux identifiants : rien n'est doublé.
        elements.forEach((element) => this.mettreEnAttente(element));
        terminer('Pas de réseau : client gardé sur le téléphone, il sera envoyé automatiquement.');
      } else {
        this.triggerToast(messageErreur(erreur));
      }
    }
  }

  // ------------------------------------------------------------------ Produits

  openAddProductModal(): void {
    this.addProductModalOpen.set(true);
  }

  closeAddProductModal(): void {
    this.addProductModalOpen.set(false);
  }

  /** Ajoute un produit avec son stock de départ, puis envoie la photo choisie. Renvoie true si le produit est créé. */
  async addProduct(input: { name: string; price: number; qty: number; img: string; seuil?: number }): Promise<boolean> {
    const nom = input.name.trim();
    if (!nom) return false;
    const valide = this.garde();

    try {
      const reponse = await this.api.post<Donnees<ApiProduit>>(this.chemin('produits'), {
        id: ulid(),
        nom,
        prix: Math.max(0, Math.round(input.price || 0)),
        quantite_initiale: Math.max(0, Math.round(input.qty || 0)),
        ...(input.seuil === undefined ? {} : { seuil_alerte: Math.max(0, Math.round(input.seuil)) }),
      });

      if (input.img && this.photosIncluses()) {
        await this.envoyerPhoto(reponse.data.id, input.img);
      }

      await this.rafraichir();
      if (!valide()) return true;
      this.closeAddProductModal();
      this.triggerToast('Produit ajouté');
      return true;
    } catch (erreur) {
      this.triggerToast(messageErreur(erreur));
      return false;
    }
  }

  /** La photo est facultative : un échec n'empêche pas l'ajout du produit. */
  private async envoyerPhoto(produitId: string, adresseImage: string): Promise<void> {
    try {
      const image = await (await fetch(adresseImage)).blob();
      const formulaire = new FormData();
      formulaire.append('image', image, 'photo.jpg');
      await this.api.post(this.chemin(`produits/${produitId}/photo`), formulaire);
    } catch {
      this.triggerToast('Produit ajouté sans photo : l’image n’a pas pu être envoyée.');
    }
  }

  openProductDetail(productId: string): void {
    this.activeProductId.set(productId);
  }

  closeProductDetail(): void {
    this.activeProductId.set(null);
  }

  /** Positif = réassort, négatif = correction. Renvoie true si le serveur a enregistré le mouvement. */
  async adjustProductQty(productId: string, delta: number): Promise<boolean> {
    const valide = this.garde();
    try {
      const reponse = await this.api.post<{ produit: ApiProduit }>(this.chemin(`produits/${productId}/mouvements`), {
        id: ulid(),
        quantite: delta,
        motif: delta > 0 ? 'reassort' : 'correction',
      });
      if (valide()) this.remplacerProduit(versProduit(reponse.produit));
      return true;
    } catch (erreur) {
      this.triggerToast(messageErreur(erreur));
      return false;
    }
  }

  /** Renvoie true si le nouveau prix est enregistré. */
  async updateProductPrice(productId: string, price: number): Promise<boolean> {
    const valide = this.garde();
    try {
      const reponse = await this.api.patch<Donnees<ApiProduit>>(this.chemin(`produits/${productId}`), {
        prix: Math.max(0, Math.round(price || 0)),
      });
      if (valide()) this.remplacerProduit(versProduit(reponse.data));
      return true;
    } catch (erreur) {
      this.triggerToast(messageErreur(erreur));
      return false;
    }
  }

  private remplacerProduit(produit: Product): void {
    this.products.update((prods) => prods.map((p) => (p.id === produit.id ? produit : p)));
  }

  sellProductFromDetail(productId: string): void {
    this.caisseMode.set('sale');
    this.cart.set([]);
    this.addToCart(productId);
    this.closeProductDetail();
    this.switchView(this.isCompactViewport() ? 'caisse' : 'accueil');
    this.scrollTop();
  }

  // ------------------------------------------------------------------ Reçus

  openReceipt(op: Operation): void {
    this.activeReceiptOp.set(op);
  }

  openLastReceipt(): void {
    const first = this.operations()[0];
    if (first) this.activeReceiptOp.set(first);
  }

  closeReceipt(): void {
    this.activeReceiptOp.set(null);
  }

  private lireTheme(): ThemeId {
    if (!this.isBrowser) return 'kola';
    try {
      const enregistre = localStorage.getItem(CLE_THEME);
      return THEME_OPTIONS.find((t) => t.id === enregistre)?.id ?? 'kola';
    } catch {
      return 'kola';
    }
  }
}

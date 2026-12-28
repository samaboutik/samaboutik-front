import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from '../auth';
import { ApiService } from '../core/api';
import { ApiDroits, ApiOperation } from '../core/api-types';
import { messageErreur } from '../core/erreurs';
import { OffersStore } from '../offers';
import { PointGraphique } from './graphiques/echelle';

/** Identifiant d'une offre du catalogue (voir OffersStore) */
export type PlanId = string;
export type ShopStatus = 'actif' | 'essai' | 'suspendu';
export type StatusFilter = 'all' | ShopStatus;
export type AdminTab = 'overview' | 'boutiques' | 'demandes' | 'offres' | 'abonnements' | 'journal' | 'parametres';
export type EtatAdmin = 'vide' | 'chargement' | 'pret' | 'erreur';

export interface AdminShop {
  id: number;
  name: string;
  city: string;
  manager: string;
  phone: string;
  plan: PlanId;
  products: number;
  cashToday: number;
  lastSync: string;
  status: ShopStatus;
}

export interface ShopRequest {
  id: number;
  name: string;
  city: string;
  manager: string;
  phone: string;
  plan: PlanId;
}

export interface SubscriptionPayment {
  id: number;
  ref: string;
  shopName: string;
  offerName: string;
  channel: string;
  amount: number;
  paid: boolean;
}

export interface PlatformSettings {
  adminName: string;
  waveNumber: string;
  orangeMoneyNumber: string;
}

/** Code provisoire à transmettre au gérant d'une boutique qui vient d'être créée. */
export const STATUS_CLASSES: Record<ShopStatus, string> = {
  actif: 'bg-[var(--green-bg)] text-[var(--green-ink)]',
  essai: 'bg-[var(--amber-bg)] text-[var(--amber-ink)]',
  suspendu: 'bg-[var(--red-bg)] text-[var(--red-ink)]',
};

export interface CodeAAnnoncer {
  boutique: string;
  telephone: string;
  code: string;
}

export interface ApiAdminBoutique {
  id: number;
  nom: string;
  ville: string;
  nom_patron: string;
  telephone: string;
  statut: 'active' | 'essai' | 'suspendue';
  offre?: { id: number; nom: string; prix_mensuel: number };
  gerant: { nom: string; telephone: string } | null;
  nombre_produits?: number;
  caisse_du_jour: number;
  derniere_synchro: string | null;
  fin_essai_le?: string | null;
  inscrite_le?: string | null;
}

interface ApiDemande {
  id: number;
  nom_boutique: string;
  ville: string;
  nom_gerant: string | null;
  whatsapp: string;
  offre?: { id: number; nom: string } | null;
}

export interface ApiPaiement {
  id: number;
  reference: string;
  boutique?: { id: number; nom: string; ville: string };
  offre: string | null;
  montant: number;
  canal: 'wave' | 'orange_money' | 'especes';
  statut: 'en_attente' | 'paye' | 'echoue';
  paye_le?: string | null;
}

/** Fiche complète d'une boutique, telle que renvoyée par l'API. */
export interface FicheBoutique {
  boutique: ApiAdminBoutique;
  gerant: {
    nom: string;
    telephone: string | null;
    actif: boolean;
    derniere_connexion: string | null;
    code_provisoire_en_cours: boolean;
    autres_boutiques: string[];
  } | null;
  chiffres: {
    volume_30_jours: number;
    ventes_30_jours: number;
    clients: number;
    dettes_clients: number;
    produits_stock_bas: number;
  };
  ventes_par_jour: { date: string; montant: number; ventes: number }[];
  abonnements: { id: number; offre: string | null; prix: number; debut_le: string; fin_le: string | null; statut: string }[];
  paiements: ApiPaiement[];
  dernieres_operations: ApiOperation[];
}

/** Jours de ventes de l'API → points d'une courbe. */
function versPointsJour(jours: { date: string; montant: number; ventes: number }[]): PointGraphique[] {
  return jours.map((j) => {
    const date = new Date(`${j.date}T12:00:00`);
    return {
      libelle: date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
      detail: `${date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} • ${j.ventes} vente${j.ventes > 1 ? 's' : ''}`,
      valeur: j.montant,
    };
  });
}

interface ApiParametres {
  nom_admin: string;
  numero_wave: string | null;
  numero_orange_money: string | null;
}

interface ApiChiffres {
  boutiques_actives: number;
  boutiques_inscrites: number;
  revenus_mensuels: number;
  taux_encaissement: number;
  volume_du_jour: number;
  ventes_du_jour: number;
  demandes_en_attente: number;
  repartition_offres: { offre_id: number; nom: string; prix_mensuel: number; boutiques: number; pourcentage: number }[];
}

interface ApiCreation {
  data: ApiAdminBoutique;
  code_provisoire: string | null;
}

export const STATUS_LABELS: Record<ShopStatus, string> = {
  actif: 'Actif',
  essai: 'En essai',
  suspendu: 'Suspendu',
};

/** L'action a été faite mais le Super Admin s'est déconnecté ou a changé de compte entre-temps. */
const SESSION_CHANGEE = 'La session a changé pendant l’opération : rechargez la page.';

export const TAB_TITLES: Record<AdminTab, string> = {
  overview: 'Vue d’ensemble de la plateforme',
  boutiques: 'Gestion des boutiques',
  demandes: 'Demandes & Essais en attente',
  offres: 'Offres & Packs',
  abonnements: 'Abonnements & Paiements',
  journal: 'Journal des actions',
  parametres: 'Paramètres plateforme',
};

/** Droits d'une boutique vus par le Super Admin. */
export interface DroitsBoutiqueAdmin {
  droits: ApiDroits;
  exceptions: {
    id: number;
    cle: string;
    libelle: string;
    valeur: boolean | number | null;
    fin_le: string | null;
    motif: string | null;
    expiree: boolean;
    accordee_par: string | null;
  }[];
  statut: 'active' | 'essai' | 'suspendue';
  fin_essai_le: string | null;
}

/** Demande d'un gérant (changement d'offre, paiement) ou de la page de connexion (code oublié, activation). */
export interface DemandeBoutique {
  id: number;
  type: 'changement_offre' | 'paiement' | 'code_oublie' | 'activation';
  libelle: string;
  statut: 'en_attente' | 'traitee' | 'refusee';
  boutique: { id: number; nom: string; offre: string | null; offre_id: number } | null;
  demandeur: string | null;
  telephone: string | null;
  offre: { id: number; nom: string; prix_mensuel: number } | null;
  note: string | null;
  cree_le: string;
}

export interface LigneJournal {
  id: number;
  action: string;
  description: string;
  auteur: string | null;
  boutique_id: number | null;
  boutique: string | null;
  fait_le: string;
}

const STATUTS: Record<ApiAdminBoutique['statut'], ShopStatus> = { active: 'actif', essai: 'essai', suspendue: 'suspendu' };
const CANAUX: Record<ApiPaiement['canal'], string> = { wave: 'Wave', orange_money: 'Orange Money', especes: 'Espèces' };
const SHARE_COLORS = ['var(--primary)', 'var(--green)', 'var(--amber)', 'var(--secondary)', 'var(--red)', 'var(--ink-muted)'];

/** « Il y a 4 min », « Il y a 2 h », « Hier »… */
function depuis(iso: string | null): string {
  if (iso === null) return 'Jamais';
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 2) return 'À l’instant';
  if (minutes < 60) return `Il y a ${minutes} min`;
  const heures = Math.round(minutes / 60);
  if (heures < 24) return `Il y a ${heures} h`;
  const jours = Math.round(heures / 24);
  return jours === 1 ? 'Hier' : `Il y a ${jours} j`;
}

function versBoutique(b: ApiAdminBoutique): AdminShop {
  return {
    id: b.id,
    name: b.nom,
    city: b.ville,
    manager: b.gerant?.nom ?? b.nom_patron,
    phone: b.gerant?.telephone ?? b.telephone,
    plan: b.offre ? String(b.offre.id) : '',
    products: b.nombre_produits ?? 0,
    cashToday: b.caisse_du_jour,
    lastSync: depuis(b.derniere_synchro),
    status: STATUTS[b.statut],
  };
}

/** Données du backoffice Super Admin, lues et modifiées par l'API. */
interface ApiStatistiques {
  ventes_par_jour: { date: string; montant: number; ventes: number }[];
  inscriptions_par_mois: { mois: string; boutiques: number }[];
}

@Injectable({ providedIn: 'root' })
export class AdminStore {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  readonly offers = inject(OffersStore);
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  /** Change à chaque connexion ou déconnexion : une réponse arrivée après coup est ignorée. */
  private generation = 0;
  private compteCourant: number | null = this.auth.adminLoggedIn() ? (this.auth.utilisateur()?.id ?? null) : null;

  readonly shops = signal<AdminShop[]>([]);
  readonly requests = signal<ShopRequest[]>([]);
  readonly demandesBoutiques = signal<DemandeBoutique[]>([]);
  /** Tout ce qui attend une réponse : demandes de démo et demandes des gérants. */
  readonly nombreDemandes = computed(() => this.requests().length + this.demandesBoutiques().length);
  readonly payments = signal<SubscriptionPayment[]>([]);
  readonly settings = signal<PlatformSettings>({ adminName: '', waveNumber: '', orangeMoneyNumber: '' });
  private readonly chiffres = signal<ApiChiffres | null>(null);
  private readonly statistiques = signal<ApiStatistiques | null>(null);

  readonly etat = signal<EtatAdmin>('vide');
  readonly erreurChargement = signal<string | null>(null);
  readonly codeAAnnoncer = signal<CodeAAnnoncer | null>(null);

  readonly tab = signal<AdminTab>('overview');
  readonly statusFilter = signal<StatusFilter>('all');
  readonly search = signal('');
  readonly detailShopId = signal<number | null>(null);
  readonly addShopOpen = signal(false);
  readonly toast = signal<string | null>(null);

  readonly filteredShops = computed(() => {
    const filter = this.statusFilter();
    const q = this.search().trim().toLowerCase();
    return this.shops().filter(
      (s) =>
        (filter === 'all' || s.status === filter) &&
        (!q || [s.name, s.city, s.manager].some((v) => v.toLowerCase().includes(q))),
    );
  });

  readonly activeCount = computed(() => this.chiffres()?.boutiques_actives ?? 0);
  /** Revenu mensuel récurrent : boutiques actives sur une offre payante */
  readonly mrr = computed(() => this.chiffres()?.revenus_mensuels ?? 0);
  readonly paidRatio = computed(() => this.chiffres()?.taux_encaissement ?? 0);
  readonly volumeToday = computed(() => this.chiffres()?.volume_du_jour ?? 0);
  readonly salesToday = computed(() => this.chiffres()?.ventes_du_jour ?? 0);

  /** Argent encaissé par toutes les boutiques, jour par jour sur 30 jours. */
  readonly ventesParJour = computed<PointGraphique[]>(() => versPointsJour(this.statistiques()?.ventes_par_jour ?? []));

  /** Fiche de la boutique ouverte. */
  readonly fiche = signal<FicheBoutique | null>(null);
  readonly droitsBoutique = signal<DroitsBoutiqueAdmin | null>(null);
  readonly journal = signal<LigneJournal[]>([]);
  readonly ficheErreur = signal<string | null>(null);
  readonly ficheVentes = computed<PointGraphique[]>(() => versPointsJour(this.fiche()?.ventes_par_jour ?? []));
  readonly volume30Jours = computed(() => this.ventesParJour().reduce((total, j) => total + j.valeur, 0));

  /** Nouvelles boutiques inscrites, mois par mois sur 6 mois. */
  readonly inscriptionsParMois = computed<PointGraphique[]>(() =>
    (this.statistiques()?.inscriptions_par_mois ?? []).map((m) => {
      const date = new Date(`${m.mois}-15T12:00:00`);
      return {
        libelle: date.toLocaleDateString('fr-FR', { month: 'short' }),
        detail: date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
        valeur: m.boutiques,
      };
    }),
  );

  readonly planShare = computed(() =>
    (this.chiffres()?.repartition_offres ?? []).map((r, i) => ({
      plan: String(r.offre_id),
      label: `${r.nom} (${this.offers.priceLabel(String(r.offre_id))})`,
      pct: r.pourcentage,
      color: SHARE_COLORS[i % SHARE_COLORS.length],
    })),
  );

  /** Nombre de boutiques abonnées à chaque offre */
  readonly shopsPerOffer = computed(() => {
    const counts: Partial<Record<string, number>> = {};
    for (const s of this.shops()) counts[s.plan] = (counts[s.plan] ?? 0) + 1;
    return counts;
  });

  readonly detailShop = computed(() => {
    const id = this.detailShopId();
    return id === null ? null : (this.shops().find((s) => s.id === id) ?? null);
  });

  constructor() {
    // Les données appartiennent à la session : tout est vidé dès que le compte change ou n'est plus Super Admin.
    effect(() => {
      const compte = this.auth.adminLoggedIn() ? (this.auth.utilisateur()?.id ?? null) : null;
      untracked(() => {
        if (compte !== this.compteCourant) {
          this.compteCourant = compte;
          this.reinitialiser();
        }
      });
    });
  }

  /** Renvoie une fonction qui dit si la session est toujours celle du début de l'appel. */
  private garde(): () => boolean {
    const generation = this.generation;
    return () => generation === this.generation;
  }

  /** Charge toutes les données du backoffice. */
  async charger(): Promise<void> {
    const valide = this.garde();
    if (this.etat() !== 'pret') this.etat.set('chargement');
    this.erreurChargement.set(null);
    try {
      await Promise.all([
        this.chargerChiffres(valide),
        this.chargerBoutiques(valide),
        this.chargerDemandes(valide),
        this.chargerDemandesBoutiques(valide),
        this.chargerPaiements(valide),
        this.chargerParametres(valide),
        this.offers.chargerAdmin(),
      ]);
      if (valide()) this.etat.set('pret');
    } catch (erreur) {
      if (!valide()) return;
      this.erreurChargement.set(messageErreur(erreur));
      this.etat.set('erreur');
    }
  }

  /** Vide les données (déconnexion). */
  reinitialiser(): void {
    this.generation++;
    this.shops.set([]);
    this.requests.set([]);
    this.demandesBoutiques.set([]);
    this.payments.set([]);
    this.chiffres.set(null);
    this.statistiques.set(null);
    this.settings.set({ adminName: '', waveNumber: '', orangeMoneyNumber: '' });
    this.codeAAnnoncer.set(null);
    this.detailShopId.set(null);
    this.fiche.set(null);
    this.droitsBoutique.set(null);
    this.journal.set([]);
    this.ficheErreur.set(null);
    this.addShopOpen.set(false);
    this.toast.set(null);
    this.erreurChargement.set(null);
    this.etat.set('vide');
  }

  private async chargerChiffres(valide = this.garde()): Promise<void> {
    const [chiffres, statistiques] = await Promise.all([
      this.api.get<{ data: ApiChiffres }>('admin/tableau-de-bord'),
      this.api.get<{ data: ApiStatistiques }>('admin/statistiques'),
    ]);
    if (!valide()) return;
    this.chiffres.set(chiffres.data);
    this.statistiques.set(statistiques.data);
  }

  private async chargerBoutiques(valide = this.garde()): Promise<void> {
    const boutiques = (await this.api.get<{ data: ApiAdminBoutique[] }>('admin/boutiques')).data;
    if (valide()) this.shops.set(boutiques.map(versBoutique));
  }

  /** Un échec ici (serveur pas encore à jour) ne doit pas empêcher le reste du Super Admin de s'ouvrir. */
  async chargerDemandesBoutiques(valide = this.garde()): Promise<void> {
    try {
      const demandes = (await this.api.get<{ data: DemandeBoutique[] }>('admin/demandes-boutiques')).data;
      if (valide()) this.demandesBoutiques.set(demandes);
    } catch {
      if (valide()) this.demandesBoutiques.set([]);
    }
  }

  /** Marque une demande traitée (ou refusée). Renvoie null si c'est fait, sinon le message d'erreur. */
  async cloturerDemande(id: number, decision: 'traiter' | 'refuser', note = ''): Promise<string | null> {
    const valide = this.garde();
    try {
      await this.api.post(`admin/demandes-boutiques/${id}/${decision}`, { note: note.trim() || null });
      if (!valide()) return null;
      this.demandesBoutiques.update((liste) => liste.filter((d) => d.id !== id));
      this.notify(decision === 'traiter' ? 'Demande traitée' : 'Demande refusée');
      return null;
    } catch (erreur) {
      return messageErreur(erreur);
    }
  }

  private async chargerDemandes(valide = this.garde()): Promise<void> {
    const demandes = (await this.api.get<{ data: ApiDemande[] }>('admin/demandes')).data;
    if (!valide()) return;
    this.requests.set(demandes.map((d) => ({
      id: d.id,
      name: d.nom_boutique,
      city: d.ville,
      manager: d.nom_gerant ?? '—',
      phone: d.whatsapp,
      plan: d.offre ? String(d.offre.id) : '',
    })));
  }

  private async chargerPaiements(valide = this.garde()): Promise<void> {
    const paiements = (await this.api.get<{ data: ApiPaiement[] }>('admin/paiements')).data;
    if (!valide()) return;
    this.payments.set(paiements.map((p) => ({
      id: p.id,
      ref: p.reference,
      shopName: p.boutique ? `${p.boutique.nom} • ${p.boutique.ville}` : '—',
      offerName: p.offre ?? '—',
      channel: CANAUX[p.canal],
      amount: p.montant,
      paid: p.statut === 'paye',
    })));
  }

  private async chargerParametres(valide = this.garde()): Promise<void> {
    const p = (await this.api.get<{ data: ApiParametres }>('admin/parametres')).data;
    if (!valide()) return;
    this.settings.set({ adminName: p.nom_admin, waveNumber: p.numero_wave ?? '', orangeMoneyNumber: p.numero_orange_money ?? '' });
  }

  planPrice(plan: PlanId): number {
    return this.offers.price(plan);
  }

  planName(plan: PlanId): string {
    return this.offers.name(plan);
  }

  priceLabel(plan: PlanId): string {
    return this.offers.priceLabel(plan);
  }

  showTab(tab: AdminTab): void {
    this.tab.set(tab);
    this.closeShop();
    if (tab === 'journal') void this.chargerJournal();
  }

  openShop(id: number): void {
    this.detailShopId.set(id);
    this.fiche.set(null);
    this.droitsBoutique.set(null);
    void this.chargerFiche(id);
    void this.chargerDroits(id);
  }

  async chargerFiche(id: number): Promise<void> {
    const valide = this.garde();
    this.ficheErreur.set(null);
    try {
      const fiche = (await this.api.get<{ data: FicheBoutique }>(`admin/boutiques/${id}`)).data;
      if (valide() && this.detailShopId() === id) this.fiche.set(fiche);
    } catch (erreur) {
      if (valide() && this.detailShopId() === id) this.ficheErreur.set(messageErreur(erreur));
    }
  }

  /** Code oublié : un nouveau code provisoire est créé pour le gérant, à lui transmettre. */
  /** Renvoie null si le nouveau code est créé, sinon le message d'erreur. */
  async nouveauCode(id: number): Promise<string | null> {
    const valide = this.garde();
    try {
      const reponse = await this.api.post<{ data: { nom: string; telephone: string | null }; code_provisoire: string }>(
        `admin/boutiques/${id}/nouveau-code`,
        {},
      );
      if (!valide()) return SESSION_CHANGEE;
      const boutique = this.shops().find((s) => s.id === id)?.name ?? reponse.data.nom;
      this.codeAAnnoncer.set({ boutique, telephone: reponse.data.telephone ?? '', code: reponse.code_provisoire });
      if (this.detailShopId() === id) void this.chargerFiche(id);
      return null;
    } catch (erreur) {
      const message = messageErreur(erreur);
      if (valide()) this.notify(message);
      return message;
    }
  }

  // ------------------------------------------------------------------ Droits d'une boutique

  async chargerDroits(id: number): Promise<void> {
    const valide = this.garde();
    try {
      const etat = (await this.api.get<{ data: DroitsBoutiqueAdmin }>(`admin/boutiques/${id}/droits`)).data;
      if (valide() && this.detailShopId() === id) this.droitsBoutique.set(etat);
    } catch (erreur) {
      if (valide()) this.notify(messageErreur(erreur));
    }
  }

  /** Accorde une exception. Renvoie null si c'est fait, sinon le message d'erreur. */
  async ajouterException(id: number, exception: { cle: string; valeur: boolean | number | null; fin_le: string | null; motif: string }): Promise<string | null> {
    return this.actionSurLesDroits(id, () =>
      this.api.post<{ data: DroitsBoutiqueAdmin }>(`admin/boutiques/${id}/exceptions`, { ...exception, motif: exception.motif.trim() || null }),
      'Exception accordée',
    );
  }

  async retirerException(id: number, exceptionId: number): Promise<string | null> {
    const valide = this.garde();
    try {
      await this.api.delete(`admin/boutiques/${id}/exceptions/${exceptionId}`);
      if (!valide()) return null;
      this.notify('Exception retirée');
      await this.chargerDroits(id);
      return null;
    } catch (erreur) {
      return messageErreur(erreur);
    }
  }

  async prolongerEssai(id: number, jours: number): Promise<string | null> {
    return this.actionSurLesDroits(id, () => this.api.post<{ data: DroitsBoutiqueAdmin }>(`admin/boutiques/${id}/prolonger-essai`, { jours }), `Essai prolongé de ${jours} jours`);
  }

  async offrirUnMois(id: number): Promise<string | null> {
    return this.actionSurLesDroits(id, () => this.api.post<{ data: DroitsBoutiqueAdmin }>(`admin/boutiques/${id}/mois-offert`, {}), 'Un mois offert');
  }

  private async actionSurLesDroits(id: number, appel: () => Promise<{ data: DroitsBoutiqueAdmin }>, message: string): Promise<string | null> {
    const valide = this.garde();
    try {
      const reponse = await appel();
      if (!valide()) return null;
      if (this.detailShopId() === id) {
        this.droitsBoutique.set(reponse.data);
        void this.chargerFiche(id);
      }
      this.notify(message);
      return null;
    } catch (erreur) {
      return messageErreur(erreur);
    }
  }

  // ------------------------------------------------------------------ Journal

  async chargerJournal(): Promise<void> {
    const valide = this.garde();
    try {
      const lignes = (await this.api.get<{ data: LigneJournal[] }>('admin/journal')).data;
      if (valide()) this.journal.set(lignes);
    } catch (erreur) {
      if (valide()) this.notify(messageErreur(erreur));
    }
  }

  closeShop(): void {
    this.detailShopId.set(null);
    this.fiche.set(null);
    this.droitsBoutique.set(null);
    this.ficheErreur.set(null);
  }

  /** Renvoie null si l'offre est changée, sinon le message d'erreur. */
  setPlan(id: number, plan: PlanId): Promise<string | null> {
    return this.modifierBoutique(id, { offre_id: Number(plan) }, (nom) => `Offre mise à jour pour ${nom}`);
  }

  async toggleSuspended(id: number): Promise<void> {
    const shop = this.shops().find((s) => s.id === id);
    if (!shop) return;
    const suspendre = shop.status !== 'suspendu';
    await this.modifierBoutique(id, { statut: suspendre ? 'suspendue' : 'active' }, (nom) =>
      `${nom} : ${suspendre ? 'accès suspendu' : 'accès réactivé'}`,
    );
  }

  private async modifierBoutique(id: number, corps: object, message: (nom: string) => string): Promise<string | null> {
    const valide = this.garde();
    let reponse: { data: ApiAdminBoutique };
    try {
      reponse = await this.api.patch<{ data: ApiAdminBoutique }>(`admin/boutiques/${id}`, corps);
    } catch (erreur) {
      const texte = messageErreur(erreur);
      if (valide()) this.notify(texte);
      return texte;
    }
    if (!valide()) return SESSION_CHANGEE;
    const boutique = versBoutique(reponse.data);
    this.shops.update((liste) => liste.map((s) => (s.id === id ? { ...boutique, cashToday: s.cashToday } : s)));
    if (this.detailShopId() === id) void this.chargerFiche(id);
    this.notify(message(boutique.name));
    // Le changement est fait : un échec du recalcul des chiffres ne doit pas le faire passer pour raté
    void this.chargerChiffres().catch(() => undefined);
    return null;
  }

  async addShop(input: { name: string; city: string; manager: string; phone: string; plan: PlanId }): Promise<void> {
    const valide = this.garde();
    try {
      const reponse = await this.api.post<ApiCreation>('admin/boutiques', {
        nom: input.name,
        ville: input.city,
        nom_gerant: input.manager,
        telephone: input.phone,
        offre_id: Number(input.plan),
      });
      if (!valide()) return;
      this.addShopOpen.set(false);
      this.annoncerLeCode(reponse);
      this.notify(`Boutique « ${reponse.data.nom} » créée et activée`);
      await Promise.all([this.chargerBoutiques(), this.chargerChiffres()]);
    } catch (erreur) {
      if (valide()) this.notify(messageErreur(erreur));
    }
  }

  async approveRequest(id: number): Promise<void> {
    const valide = this.garde();
    try {
      const reponse = await this.api.post<ApiCreation>(`admin/demandes/${id}/activation`);
      if (!valide()) return;
      this.annoncerLeCode(reponse);
      this.notify(`${reponse.data.nom} activée en essai`);
      await Promise.all([this.chargerBoutiques(), this.chargerDemandes(), this.chargerChiffres()]);
    } catch (erreur) {
      if (valide()) this.notify(messageErreur(erreur));
    }
  }

  async declineRequest(id: number): Promise<void> {
    const valide = this.garde();
    try {
      await this.api.post(`admin/demandes/${id}/refus`);
      if (!valide()) return;
      this.notify('Demande refusée');
      await Promise.all([this.chargerDemandes(), this.chargerChiffres()]);
    } catch (erreur) {
      if (valide()) this.notify(messageErreur(erreur));
    }
  }

  async markPaid(id: number): Promise<void> {
    const valide = this.garde();
    try {
      const reponse = await this.api.post<{ data: ApiPaiement }>(`admin/paiements/${id}/recu`);
      if (!valide()) return;
      this.notify(`Paiement ${reponse.data.reference} marqué comme reçu`);
      await Promise.all([this.chargerPaiements(), this.chargerChiffres()]);
    } catch (erreur) {
      if (valide()) this.notify(messageErreur(erreur));
    }
  }

  async saveSettings(settings: PlatformSettings): Promise<void> {
    const valide = this.garde();
    try {
      const reponse = await this.api.put<{ data: ApiParametres }>('admin/parametres', {
        nom_admin: settings.adminName,
        numero_wave: settings.waveNumber,
        numero_orange_money: settings.orangeMoneyNumber,
      });
      if (!valide()) return;
      this.settings.set({
        adminName: reponse.data.nom_admin,
        waveNumber: reponse.data.numero_wave ?? '',
        orangeMoneyNumber: reponse.data.numero_orange_money ?? '',
      });
      this.notify('Paramètres enregistrés');
    } catch (erreur) {
      if (valide()) this.notify(messageErreur(erreur));
    }
  }

  private annoncerLeCode(reponse: ApiCreation): void {
    if (reponse.code_provisoire !== null) {
      this.codeAAnnoncer.set({
        boutique: reponse.data.nom,
        telephone: reponse.data.gerant?.telephone ?? reponse.data.telephone,
        code: reponse.code_provisoire,
      });
    }
  }

  notify(message: string): void {
    this.toast.set(message);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 3500);
  }
}

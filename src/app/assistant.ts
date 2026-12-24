import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth';
import { ApiService } from './core/api';
import { messageErreur } from './core/erreurs';
import { ViewId, formatFcfa } from './models';
import { BoutikStore } from './store';

export type QuestionAssistant =
  | 'ventes-du-jour'
  | 'ventes-d-hier'
  | 'ventes-de-la-semaine'
  | 'ventes-du-mois'
  | 'meilleurs-produits'
  | 'meilleurs-clients'
  | 'dettes'
  | 'avoirs'
  | 'a-racheter'
  | 'produits-qui-dorment'
  | 'valeur-du-stock'
  | 'liste-de-rachat'
  | 'produits-a-completer';

/**
 * Bouton tout prêt : une question à poser, l'ajout d'un produit pas à pas,
 * ou un début de phrase à compléter dans le champ (« J'ai reçu … »).
 */
export type Raccourci = { libelle: string } & ({ id: QuestionAssistant } | { parcours: 'nouveau-produit' } | { modele: string });

export interface GroupeDeQuestions {
  titre: string;
  court: string;
  icone: string;
  questions: readonly Raccourci[];
}

/** Questions toutes prêtes, rangées comme dans l'app. */
export const QUESTIONS: readonly GroupeDeQuestions[] = [
  {
    titre: 'Mes ventes',
    court: 'Ventes',
    icone: 'payments',
    questions: [
      { id: 'ventes-du-jour', libelle: 'Ma caisse du jour' },
      { id: 'ventes-d-hier', libelle: 'Mes ventes d’hier' },
      { id: 'ventes-de-la-semaine', libelle: 'Ma semaine' },
      { id: 'ventes-du-mois', libelle: 'Mon mois' },
      { id: 'meilleurs-produits', libelle: 'Mes meilleurs produits' },
    ],
  },
  {
    titre: 'Mes clients',
    court: 'Clients',
    icone: 'person',
    questions: [
      { id: 'dettes', libelle: 'Qui me doit ?' },
      { id: 'avoirs', libelle: 'Qui a laissé de l’argent ?' },
      { id: 'meilleurs-clients', libelle: 'Mes meilleurs clients' },
    ],
  },
  {
    titre: 'Mon stock',
    court: 'Stock',
    icone: 'inventory_2',
    questions: [
      { id: 'a-racheter', libelle: 'Ce qui va manquer' },
      { id: 'liste-de-rachat', libelle: 'Ma liste de rachat' },
      { id: 'produits-qui-dorment', libelle: 'Les produits qui dorment' },
      { id: 'valeur-du-stock', libelle: 'Combien vaut mon stock ?' },
    ],
  },
  {
    titre: 'Gérer mes produits',
    court: 'Gérer',
    icone: 'edit_note',
    questions: [
      { parcours: 'nouveau-produit', libelle: 'Ajouter un produit' },
      { modele: 'J’ai reçu ', libelle: 'J’ai reçu de la marchandise' },
      { modele: 'Prix du ', libelle: 'Changer un prix' },
      { id: 'produits-a-completer', libelle: 'Les produits à compléter' },
    ],
  },
];

export interface ElementReponse {
  libelle: string;
  detail: string | null;
  valeur: string | null;
  alerte: boolean;
}

/** Changement préparé par l'assistant : rien n'est fait avant que le gérant confirme. */
export type ActionAssistant =
  | { type: 'stock'; produit_id: string; produit: string; quantite: number; avant: number; apres: number }
  | { type: 'prix'; produit_id: string; produit: string; avant: number; apres: number }
  | { type: 'nouveau-produit'; nom?: string; prix?: number; quantite?: number; seuil?: number; photo?: string | null };

export interface ReponseAssistant {
  /**
   * Question toute prête, « produit » / « client » si la question écrite en cite un,
   * « politesse » pour une salutation, « action » pour un changement à confirmer.
   */
  question: QuestionAssistant | 'produit' | 'client' | 'politesse' | 'action';
  titre: string;
  reponse: string;
  chiffre: string | null;
  note: string | null;
  elements: ElementReponse[];
  ecran: ViewId | null;
  /** Texte prêt à envoyer sur WhatsApp (liste de rachat). */
  partage?: string | null;
  action?: ActionAssistant | null;
}

export interface Suggestion {
  id: QuestionAssistant;
  libelle: string;
}

/** Point important du jour, montré à l'ouverture de l'assistant. */
export interface Conseil {
  ton: 'alerte' | 'info' | 'bien';
  texte: string;
  question: QuestionAssistant;
  libelle: string;
}

/**
 * Un échange de la conversation : la question posée (toute prête ou écrite), puis la réponse quand elle arrive,
 * ou les questions proches si elle n'a pas été comprise, ou l'erreur. Une réponse qui porte une action
 * attend la confirmation du gérant (« etat »).
 */
export interface Echange {
  id: number;
  question: QuestionAssistant | null;
  libelle: string;
  reponse: ReponseAssistant | null;
  suggestions: Suggestion[];
  erreur: string | null;
  etat?: 'a-confirmer' | 'en-cours' | 'fait' | 'annule';
  resultat?: string;
}

interface ReponseEcrite {
  compris: boolean;
  reponse: ReponseAssistant | null;
  suggestions: Suggestion[];
}

/** Ajout d'un produit pas à pas : l'assistant pose une question à la fois. */
export interface ParcoursProduit {
  etape: 'nom' | 'prix' | 'quantite' | 'seuil' | 'photo';
  nom: string;
  prix: number;
  quantite: number;
  seuil: number;
}

export const SEUIL_PAR_DEFAUT = 3;

const QUESTIONS_DU_PARCOURS: Record<ParcoursProduit['etape'], string> = {
  nom: 'Quel est le nom du produit ?',
  prix: 'À quel prix le vendez-vous ? Écrivez le prix en francs, par exemple 2500.',
  quantite: 'Combien en avez-vous en stock aujourd’hui ?',
  seuil: `À partir de combien voulez-vous être prévenu qu’il va manquer ? (${SEUIL_PAR_DEFAUT} si vous ne savez pas)`,
  photo: 'Voulez-vous ajouter une photo ? Elle aide à trouver le produit vite à la caisse.',
};

const ECRANS: Partial<Record<ViewId, string>> = {
  fil: 'Ouvrir le Fil du jour',
  dettes: 'Ouvrir Qui me doit ?',
  stock: 'Ouvrir Mon stock',
};

/** Texte du bouton qui mène à l'écran où agir. */
export function libelleEcran(ecran: ViewId | null): string | null {
  return ecran ? (ECRANS[ecran] ?? null) : null;
}

/** Nombre écrit par le gérant (« 2 500 », « 2500 F ») ; null s'il n'y en a pas. */
export function lireNombre(texte: string): number | null {
  const trouve = texte.match(/\d[\d\s.]*/);
  if (!trouve) return null;
  const nombre = Number(trouve[0].replace(/\D/g, ''));
  return Number.isSafeInteger(nombre) ? nombre : null;
}

/** Garder les derniers échanges suffit : au-delà, la conversation devient longue à faire défiler. */
const ECHANGES_MAX = 12;

/**
 * Assistant du gérant : pose les questions (toutes prêtes ou écrites) à l'API, garde la conversation,
 * et fait les changements préparés (stock, prix, nouveau produit) une fois confirmés, par les mêmes
 * fonctions que l'écran Stock. Les réponses sont calculées par le serveur, sans modèle d'IA.
 */
@Injectable({ providedIn: 'root' })
export class AssistantService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly store = inject(BoutikStore);
  private compteur = 0;

  readonly echanges = signal<Echange[]>([]);
  readonly conseils = signal<Conseil[]>([]);
  readonly parcours = signal<ParcoursProduit | null>(null);
  /** Fenêtre de l'assistant ouverte par-dessus l'écran en cours. */
  readonly ouvert = signal(false);
  /** Début de phrase proposé dans le champ par un raccourci (« J'ai reçu »). */
  readonly modele = signal<string | null>(null);

  /** Une action attend encore la réponse du gérant. */
  readonly actionEnAttente = computed(() => this.echanges().some((e) => e.etat === 'a-confirmer' || e.etat === 'en-cours'));

  constructor() {
    // Nouvelle boutique ou déconnexion : la conversation de la précédente ne doit pas rester à l'écran
    effect(() => {
      this.auth.boutiqueId();
      untracked(() => {
        this.echanges.set([]);
        this.conseils.set([]);
        this.parcours.set(null);
        this.ouvert.set(false);
      });
    });
  }

  /** Bouton tout prêt. */
  lancer(raccourci: Raccourci): Promise<void> {
    if ('id' in raccourci) return this.poser(raccourci.id);
    if ('parcours' in raccourci) {
      this.commencerProduit(raccourci.libelle);
    } else {
      this.modele.set(raccourci.modele);
    }
    return Promise.resolve();
  }

  /** Question toute prête. */
  poser(question: QuestionAssistant): Promise<void> {
    const libelle = QUESTIONS.flatMap((g) => g.questions).find((q) => 'id' in q && q.id === question)?.libelle ?? question;
    return this.echanger(question, libelle, async () => ({
      reponse: (await this.api.get<{ data: ReponseAssistant }>(this.chemin(question))).data,
    }));
  }

  /** Question écrite avec ses mots, ou réponse à l'étape en cours de l'ajout d'un produit. */
  async ecrire(texte: string): Promise<void> {
    if (this.parcours()) {
      this.repondreAuParcours(texte);
      return;
    }

    await this.echanger(null, texte, async () => {
      const { data } = await this.api.post<{ data: ReponseEcrite }>(this.chemin('question'), { texte });
      return { reponse: data.reponse, suggestions: data.suggestions, ...this.etatInitial(data.reponse) };
    });

    // « ajouter un produit » écrit avec ses mots lance le pas à pas
    const action = this.echanges().at(-1)?.reponse?.action;
    if (action?.type === 'nouveau-produit' && action.nom === undefined) {
      this.parcours.set({ etape: 'nom', nom: '', prix: 0, quantite: 0, seuil: SEUIL_PAR_DEFAUT });
      this.dire(null, QUESTIONS_DU_PARCOURS.nom);
    }
  }

  /** Repose la question d'un échange qui n'a pas abouti. */
  reposer(echange: Echange): Promise<void> {
    return echange.question ? this.poser(echange.question) : this.ecrire(echange.libelle);
  }

  // ===== Ajout d'un produit pas à pas =====

  commencerProduit(libelle = 'Ajouter un produit'): void {
    this.parcours.set({ etape: 'nom', nom: '', prix: 0, quantite: 0, seuil: SEUIL_PAR_DEFAUT });
    this.dire(libelle, `D’accord, ajoutons un produit. ${QUESTIONS_DU_PARCOURS.nom}`);
  }

  /** Garde le seuil d'alerte par défaut. */
  garderLeSeuil(): void {
    this.repondreAuParcours(String(SEUIL_PAR_DEFAUT));
  }

  /** Photo choisie (adresse locale du fichier), ou null pour continuer sans photo. */
  choisirPhoto(photo: string | null): void {
    const p = this.parcours();
    if (p?.etape !== 'photo') return;
    this.parcours.set(null);
    const action: ActionAssistant = { type: 'nouveau-produit', nom: p.nom, prix: p.prix, quantite: p.quantite, seuil: p.seuil, photo };
    this.ajouter({
      libelle: photo ? 'Photo choisie' : 'Sans photo',
      reponse: this.message('Nouveau produit', 'Voici le produit à ajouter. Je confirme ?', {
        action,
        elements: [
          { libelle: 'Nom', detail: null, valeur: p.nom, alerte: false },
          { libelle: 'Prix de vente', detail: null, valeur: formatFcfa(p.prix), alerte: false },
          { libelle: 'En stock', detail: null, valeur: String(p.quantite), alerte: false },
          { libelle: 'Seuil d’alerte', detail: null, valeur: String(p.seuil), alerte: false },
          { libelle: 'Photo', detail: null, valeur: photo ? 'Oui' : 'Non', alerte: false },
        ],
      }),
      etat: 'a-confirmer',
    });
  }

  annulerParcours(): void {
    if (!this.parcours()) return;
    this.parcours.set(null);
    this.dire('Annuler', 'D’accord, je n’ajoute rien. Autre chose ?');
  }

  private repondreAuParcours(texte: string): void {
    const p = this.parcours();
    if (!p) return;
    const reponse = texte.trim();

    if (p.etape === 'nom') {
      if (!reponse || reponse.length > 120) {
        this.dire(texte, 'Écrivez le nom du produit, en 120 lettres au plus.');
        return;
      }
      const deja = this.store.products().find((produit) => produit.name.toLowerCase() === reponse.toLowerCase());
      if (deja) {
        this.dire(texte, `« ${deja.name} » existe déjà dans votre stock. Écrivez un autre nom, ou touchez « Annuler ».`);
        return;
      }
      this.avancer(texte, { ...p, etape: 'prix', nom: reponse });
      return;
    }

    const nombre = lireNombre(reponse);
    if (p.etape === 'prix') {
      if (nombre === null || nombre < 1 || nombre > 100_000_000) {
        this.dire(texte, 'Je n’ai pas trouvé le prix. Écrivez-le en chiffres, par exemple 2500.');
        return;
      }
      this.avancer(texte, { ...p, etape: 'quantite', prix: nombre });
    } else if (p.etape === 'quantite') {
      if (nombre === null || nombre > 100_000) {
        this.dire(texte, 'Écrivez la quantité en chiffres, par exemple 12. Mettez 0 si vous n’en avez pas encore.');
        return;
      }
      this.avancer(texte, { ...p, etape: 'seuil', quantite: nombre });
    } else if (p.etape === 'seuil') {
      if (nombre === null || nombre > 10_000) {
        this.dire(texte, `Écrivez un nombre, par exemple ${SEUIL_PAR_DEFAUT}.`);
        return;
      }
      this.avancer(texte, { ...p, etape: 'photo', seuil: nombre });
    } else {
      this.dire(texte, 'Touchez « Choisir une photo » ou « Sans photo » en bas.');
    }
  }

  private avancer(libelle: string, suite: ParcoursProduit): void {
    this.parcours.set(suite);
    this.dire(libelle, QUESTIONS_DU_PARCOURS[suite.etape]);
  }

  // ===== Changements à confirmer =====

  async confirmer(echange: Echange): Promise<void> {
    const action = echange.reponse?.action;
    if (!action || echange.etat !== 'a-confirmer') return;
    this.mettreAJour(echange.id, { etat: 'en-cours' });

    let reussi: boolean;
    let resultat: string;
    if (action.type === 'stock') {
      reussi = await this.store.adjustProductQty(action.produit_id, action.quantite);
      resultat = `C’est fait : le stock de ${action.produit} est maintenant à ${action.apres}.`;
    } else if (action.type === 'prix') {
      reussi = await this.store.updateProductPrice(action.produit_id, action.apres);
      resultat = `C’est fait : ${action.produit} est maintenant à ${formatFcfa(action.apres)}.`;
    } else {
      reussi = await this.store.addProduct({
        name: action.nom ?? '',
        price: action.prix ?? 0,
        qty: action.quantite ?? 0,
        seuil: action.seuil,
        img: action.photo ?? '',
      });
      resultat = `C’est fait : ${action.nom} est ajouté à votre stock.`;
      if (reussi && action.photo) URL.revokeObjectURL(action.photo);
    }

    this.mettreAJour(
      echange.id,
      reussi
        ? { etat: 'fait', resultat }
        : { etat: 'a-confirmer', resultat: 'Ça n’a pas marché : rien n’a été changé. Vérifiez la connexion et réessayez.' },
    );
  }

  annuler(echange: Echange): void {
    if (echange.etat !== 'a-confirmer') return;
    const action = echange.reponse?.action;
    if (action?.type === 'nouveau-produit' && action.photo) URL.revokeObjectURL(action.photo);
    this.mettreAJour(echange.id, { etat: 'annule', resultat: 'Annulé : rien n’a été changé.' });
  }

  // ===== Fenêtre et conseils =====

  async chargerConseils(): Promise<void> {
    try {
      this.conseils.set((await this.api.get<{ data: Conseil[] }>(this.chemin('conseils'))).data);
    } catch {
      // Les conseils sont un plus : sans réseau, l'assistant s'ouvre sans eux.
    }
  }

  ouvrir(): void {
    this.ouvert.set(true);
    void this.chargerConseils();
  }

  fermer(): void {
    this.ouvert.set(false);
  }

  effacer(): void {
    this.echanges.set([]);
    this.parcours.set(null);
  }

  // ===== Outils =====

  private etatInitial(reponse: ReponseAssistant | null): Partial<Echange> {
    const action = reponse?.action;
    return action && action.type !== 'nouveau-produit' ? { etat: 'a-confirmer' } : {};
  }

  /** Message de l'assistant fait sur l'appareil, sans appel au serveur (étapes de l'ajout d'un produit). */
  private dire(libelle: string | null, texte: string): void {
    this.ajouter({ libelle: libelle ?? '', reponse: this.message('Assistant', texte) });
  }

  private message(titre: string, reponse: string, plus: Partial<ReponseAssistant> = {}): ReponseAssistant {
    return { question: 'action', titre, reponse, chiffre: null, note: null, elements: [], ecran: null, ...plus };
  }

  private ajouter(echange: Omit<Echange, 'id' | 'question' | 'suggestions' | 'erreur'>): void {
    const id = ++this.compteur;
    this.echanges.update((liste) => [...liste, { id, question: null, suggestions: [], erreur: null, ...echange }].slice(-ECHANGES_MAX));
  }

  private mettreAJour(id: number, maj: Partial<Echange>): void {
    this.echanges.update((liste) => liste.map((e) => (e.id === id ? { ...e, ...maj } : e)));
  }

  private async echanger(question: QuestionAssistant | null, libelle: string, demander: () => Promise<Partial<Echange>>): Promise<void> {
    const id = ++this.compteur;
    this.echanges.update((liste) => [...liste, { id, question, libelle, reponse: null, suggestions: [], erreur: null }].slice(-ECHANGES_MAX));

    let maj: Partial<Echange>;
    try {
      maj = await demander();
    } catch (erreur) {
      maj = { erreur: messageErreur(erreur) };
    }
    this.mettreAJour(id, maj);
  }

  private chemin(suite: string): string {
    return `boutiques/${this.auth.boutiqueId()}/assistant/${suite}`;
  }
}

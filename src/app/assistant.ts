import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth';
import { ApiService } from './core/api';
import { messageErreur } from './core/erreurs';
import { ViewId } from './models';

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
  | 'valeur-du-stock';

export interface GroupeDeQuestions {
  titre: string;
  court: string;
  icone: string;
  questions: readonly { id: QuestionAssistant; libelle: string }[];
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
      { id: 'produits-qui-dorment', libelle: 'Les produits qui dorment' },
      { id: 'valeur-du-stock', libelle: 'Combien vaut mon stock ?' },
    ],
  },
];

export interface ElementReponse {
  libelle: string;
  detail: string | null;
  valeur: string | null;
  alerte: boolean;
}

export interface ReponseAssistant {
  /** Question toute prête, « produit » / « client » si la question écrite en cite un, « politesse » pour une salutation. */
  question: QuestionAssistant | 'produit' | 'client' | 'politesse';
  titre: string;
  reponse: string;
  chiffre: string | null;
  note: string | null;
  elements: ElementReponse[];
  ecran: ViewId | null;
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
 * ou les questions proches si elle n'a pas été comprise, ou l'erreur.
 */
export interface Echange {
  id: number;
  question: QuestionAssistant | null;
  libelle: string;
  reponse: ReponseAssistant | null;
  suggestions: Suggestion[];
  erreur: string | null;
}

interface ReponseEcrite {
  compris: boolean;
  reponse: ReponseAssistant | null;
  suggestions: Suggestion[];
}

const ECRANS: Partial<Record<ViewId, string>> = {
  fil: 'Ouvrir le Fil du jour',
  dettes: 'Ouvrir Qui me doit ?',
  stock: 'Ouvrir Mon stock',
};

/** Texte du bouton qui mène à l'écran où agir. */
export function libelleEcran(ecran: ViewId | null): string | null {
  return ecran ? (ECRANS[ecran] ?? null) : null;
}

/** Garder les derniers échanges suffit : au-delà, la conversation devient longue à faire défiler. */
const ECHANGES_MAX = 12;

/**
 * Assistant du gérant : pose les questions (toutes prêtes ou écrites) à l'API et garde la conversation.
 * Les réponses sont calculées par le serveur sur les données de la boutique, sans modèle d'IA.
 */
@Injectable({ providedIn: 'root' })
export class AssistantService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private compteur = 0;

  readonly echanges = signal<Echange[]>([]);
  readonly conseils = signal<Conseil[]>([]);
  /** Fenêtre de l'assistant ouverte par-dessus l'écran en cours. */
  readonly ouvert = signal(false);

  constructor() {
    // Nouvelle boutique ou déconnexion : la conversation de la précédente ne doit pas rester à l'écran
    effect(() => {
      this.auth.boutiqueId();
      untracked(() => {
        this.echanges.set([]);
        this.conseils.set([]);
        this.ouvert.set(false);
      });
    });
  }

  /** Question toute prête. */
  poser(question: QuestionAssistant): Promise<void> {
    const libelle = QUESTIONS.flatMap((g) => g.questions).find((q) => q.id === question)?.libelle ?? question;
    return this.echanger(question, libelle, async () => ({
      reponse: (await this.api.get<{ data: ReponseAssistant }>(this.chemin(question))).data,
    }));
  }

  /** Question écrite avec ses mots. */
  ecrire(texte: string): Promise<void> {
    return this.echanger(null, texte, async () => {
      const { data } = await this.api.post<{ data: ReponseEcrite }>(this.chemin('question'), { texte });
      return { reponse: data.reponse, suggestions: data.suggestions };
    });
  }

  /** Repose la question d'un échange qui n'a pas abouti. */
  reposer(echange: Echange): Promise<void> {
    return echange.question ? this.poser(echange.question) : this.ecrire(echange.libelle);
  }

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
    this.echanges.update((liste) => liste.map((e) => (e.id === id ? { ...e, ...maj } : e)));
  }

  private chemin(suite: string): string {
    return `boutiques/${this.auth.boutiqueId()}/assistant/${suite}`;
  }
}

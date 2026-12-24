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
  question: QuestionAssistant;
  titre: string;
  reponse: string;
  chiffre: string | null;
  note: string | null;
  elements: ElementReponse[];
  ecran: ViewId | null;
}

/** Un échange de la conversation : la question posée puis la réponse (ou l'erreur) quand elle arrive. */
export interface Echange {
  id: number;
  question: QuestionAssistant;
  libelle: string;
  reponse: ReponseAssistant | null;
  erreur: string | null;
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
 * Assistant du gérant : pose les questions toutes prêtes à l'API et garde la conversation.
 * Les réponses sont calculées par le serveur sur les données de la boutique, sans modèle d'IA.
 */
@Injectable({ providedIn: 'root' })
export class AssistantService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private compteur = 0;

  readonly echanges = signal<Echange[]>([]);
  /** Fenêtre de l'assistant ouverte par-dessus l'écran en cours. */
  readonly ouvert = signal(false);

  constructor() {
    // Nouvelle boutique ou déconnexion : la conversation de la précédente ne doit pas rester à l'écran
    effect(() => {
      this.auth.boutiqueId();
      untracked(() => {
        this.echanges.set([]);
        this.ouvert.set(false);
      });
    });
  }

  async poser(question: QuestionAssistant): Promise<void> {
    const libelle = QUESTIONS.flatMap((g) => g.questions).find((q) => q.id === question)?.libelle ?? question;
    const id = ++this.compteur;
    this.echanges.update((liste) => [...liste, { id, question, libelle, reponse: null, erreur: null }].slice(-ECHANGES_MAX));

    let maj: Partial<Echange>;
    try {
      const { data } = await this.api.get<{ data: ReponseAssistant }>(`boutiques/${this.auth.boutiqueId()}/assistant/${question}`);
      maj = { reponse: data };
    } catch (erreur) {
      maj = { erreur: messageErreur(erreur) };
    }
    this.echanges.update((liste) => liste.map((e) => (e.id === id ? { ...e, ...maj } : e)));
  }

  ouvrir(): void {
    this.ouvert.set(true);
  }

  fermer(): void {
    this.ouvert.set(false);
  }

  effacer(): void {
    this.echanges.set([]);
  }
}

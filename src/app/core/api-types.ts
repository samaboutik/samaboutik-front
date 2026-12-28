/** Formes des réponses de l'API Laravel (samaboutik-api, /api/v1). */

export type RolePlateforme = 'super_admin' | 'commercant';
export type RoleBoutique = 'gerant' | 'caissier';
export type TypeOperationApi = 'vente_comptant' | 'vente_credit' | 'paiement_dette' | 'depot_avoir' | 'annulation';
export type MoyenPaiementApi = 'especes' | 'wave' | 'orange_money';

export interface ApiBoutique {
  id: number;
  nom: string;
  nom_patron: string;
  ville: string;
  telephone: string;
  logo_url: string | null;
  theme: string;
  statut: 'active' | 'essai' | 'suspendue';
  fin_essai_le: string | null;
  offre?: { slug: string; nom: string; max_produits: number | null };
  role?: RoleBoutique;
}

export interface ApiUtilisateur {
  id: number;
  nom: string;
  telephone: string | null;
  email: string | null;
  role_plateforme: RolePlateforme;
  /** Le compte utilise un code provisoire à remplacer avant de continuer */
  doit_changer_code?: boolean;
  boutiques?: ApiBoutique[];
}

export interface ApiConnexion {
  jeton: string;
  utilisateur: ApiUtilisateur;
}

export interface ApiProduit {
  id: string;
  nom: string;
  prix: number;
  photo_url: string | null;
  quantite_stock: number;
  nombre_vendus: number;
  seuil_alerte: number;
  presque_fini: boolean;
  actif: boolean;
}

export interface ApiClient {
  id: string;
  nom: string;
  telephone: string | null;
  note: string | null;
  dette: number;
  avoir: number;
}

export interface ApiLigneOperation {
  id: string;
  produit_id: string | null;
  nom_produit: string;
  prix_unitaire: number;
  quantite: number;
  total_ligne: number;
}

export interface ApiOperation {
  id: string;
  numero_recu: string;
  type: TypeOperationApi;
  montant: number;
  moyen_paiement: MoyenPaiementApi | null;
  variation_dette: number;
  variation_avoir: number;
  client?: { id: string; nom: string } | null;
  lignes?: ApiLigneOperation[];
  annule_operation_id: string | null;
  annulee?: boolean;
  effectuee_le: string;
  synchronisee_le: string;
}

export interface ApiTableauDeBord {
  date: string;
  caisse_du_jour: number;
  ventes_du_jour: number;
  total_dettes: number;
  clients_qui_doivent: number;
  total_avoirs: number;
  clients_avec_avoir: number;
  produits_presque_finis: number;
}

/** Droits de la boutique selon son offre du moment, renvoyés avec la boutique. */
export interface ApiDroits {
  offre: { slug: string; nom: string; prix_mensuel: number };
  /** essai gratuit, abonnement payé, période de grâce, offre gratuite, ou offre attribuée à la main */
  source: 'essai' | 'abonnement' | 'grace' | 'gratuit' | 'manuel';
  fin_le: string | null;
  fonctions: Record<string, boolean>;
  /** null = illimité */
  limites: Record<string, number | null>;
  consommation: Record<string, number>;
  /** Absents pour le caissier : le prix et les paiements ne regardent que le gérant. */
  abonnement?: { offre: string; prix: number; debut_le: string | null; fin_le: string | null } | null;
  dernier_paiement?: { montant: number; canal: 'wave' | 'orange_money' | 'especes'; paye_le: string | null } | null;
}

/** Réponse standard d'une ressource Laravel. */
export interface Donnees<T> {
  data: T;
}

import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BrandLogo } from '../components/brand-logo';
import { CONTACT_WHATSAPP_LABEL } from '../contact';

/**
 * Informations sur l'éditeur, à compléter avant la mise en ligne.
 * Elles apparaissent dans les deux pages.
 */
const EDITEUR = {
  raisonSociale: 'SamaBoutik [raison sociale et forme juridique à compléter]',
  siege: '[adresse du siège à compléter], Sénégal',
  ninea: '[à compléter]',
  rccm: '[à compléter]',
  email: '[adresse e-mail de contact à compléter]',
  whatsapp: CONTACT_WHATSAPP_LABEL,
  hebergeur: '[nom et pays de l’hébergeur à compléter]',
};

const MISE_A_JOUR = '28 décembre 2026';

interface Section {
  titre: string;
  paragraphes: readonly string[];
  liste?: readonly string[];
  suite?: readonly string[];
}

interface Page {
  titre: string;
  intro: string;
  description: string;
  sections: readonly Section[];
}

const PAGES: Record<'cgu' | 'confidentialite', Page> = {
  cgu: {
    titre: 'Conditions générales d’utilisation',
    description: 'Conditions d’utilisation de SamaBoutik, l’application de caisse et de gestion pour les commerces du Sénégal.',
    intro:
      'Ces conditions expliquent comment utiliser SamaBoutik, ce que nous nous engageons à faire, et ce que nous attendons de vous. ' +
      'En créant un compte ou en utilisant l’application, vous les acceptez.',
    sections: [
      {
        titre: '1. Qui édite SamaBoutik',
        paragraphes: [
          `SamaBoutik est édité par ${EDITEUR.raisonSociale}, dont le siège est situé ${EDITEUR.siege}.`,
          `NINEA : ${EDITEUR.ninea}. RCCM : ${EDITEUR.rccm}.`,
          `Contact : ${EDITEUR.email}, ou sur WhatsApp au ${EDITEUR.whatsapp}.`,
        ],
      },
      {
        titre: '2. Le service',
        paragraphes: ['SamaBoutik est une application en ligne, utilisable sur téléphone et sur ordinateur, qui aide les commerçants à tenir leur boutique :'],
        liste: [
          'encaisser les ventes (espèces, Wave, Orange Money ou à crédit) et suivre la caisse du jour ;',
          'gérer le stock et les produits ;',
          'suivre les dettes et l’argent laissé (avoirs) des clients, et les relancer ;',
          'envoyer des reçus, notamment par WhatsApp ;',
          'consulter des chiffres et des conseils grâce à l’assistant ;',
          'continuer à vendre sans réseau, les ventes étant envoyées au retour de la connexion (selon l’offre).',
        ],
        suite: ['Les fonctions disponibles dépendent de l’offre choisie, décrite sur la page Tarifs du site.'],
      },
      {
        titre: '3. Votre compte',
        paragraphes: [
          'Le compte est ouvert au nom du gérant de la boutique, avec son numéro de téléphone et un code secret personnel. ' +
            'Ce code doit rester confidentiel : toute action faite avec votre compte est considérée comme faite par vous.',
          'Si vous pensez que votre code est connu d’une autre personne, changez-le dans Menu › Réglages ou contactez-nous pour en recevoir un nouveau. ' +
            'Selon votre offre, le nombre d’appareils connectés en même temps peut être limité : un nouvel appareil peut alors déconnecter le plus ancien.',
          'Le service est réservé aux professionnels majeurs qui l’utilisent pour leur activité commerciale.',
        ],
      },
      {
        titre: '4. Offres, essai et paiement',
        paragraphes: [
          'Une offre gratuite est proposée, avec des limites (nombre de produits, de clients avec une dette, d’appareils, durée de l’historique). ' +
            'Les offres payantes donnent accès à plus de fonctions. Les prix sont indiqués en francs CFA, par mois.',
          'Une nouvelle boutique peut bénéficier d’un essai gratuit de 14 jours de l’offre Boutique. À la fin de l’essai, ou à la fin d’un abonnement non renouvelé, ' +
            'la boutique garde son offre encore 7 jours, puis passe sur l’offre gratuite.',
          'Le passage sur l’offre gratuite n’efface aucune donnée et ne bloque jamais la caisse : seules les fonctions et limites de l’offre gratuite s’appliquent.',
          'Les abonnements sont sans engagement : vous pouvez arrêter à tout moment, la période déjà payée restant due et utilisable. ' +
            'Le paiement se fait par Wave, Orange Money ou tout autre moyen indiqué par SamaBoutik.',
        ],
      },
      {
        titre: '5. Vos engagements',
        paragraphes: ['En utilisant SamaBoutik, vous vous engagez à :'],
        liste: [
          'donner des informations exactes sur votre boutique et les tenir à jour ;',
          'utiliser l’application pour une activité commerciale légale ;',
          'informer vos clients que vous enregistrez leur nom, leur numéro et leurs dettes dans SamaBoutik, et ne leur envoyer des messages (reçus, relances) que dans le cadre de votre relation commerciale ;',
          'ne pas chercher à contourner la sécurité ou les limites de votre offre, ni à accéder aux données d’une autre boutique.',
        ],
      },
      {
        titre: '6. Vos données',
        paragraphes: [
          'Les données de votre boutique (ventes, produits, clients, dettes) vous appartiennent. SamaBoutik les conserve pour vous fournir le service, ne les vend pas et ne les utilise pas à d’autres fins.',
          'Pour les données de vos clients, vous êtes responsable de leur traitement et SamaBoutik agit pour votre compte. ' +
            'Le détail figure dans notre politique de confidentialité.',
        ],
      },
      {
        titre: '7. Disponibilité et responsabilité',
        paragraphes: [
          'Nous faisons notre possible pour que SamaBoutik soit disponible et fiable, et pour sauvegarder les données chaque jour. ' +
            'Des interruptions peuvent avoir lieu pour la maintenance ou à cause de problèmes de réseau qui ne dépendent pas de nous.',
          'Les chiffres et conseils de l’application (caisse, prévisions de rupture, assistant) sont calculés à partir de ce que vous saisissez : ' +
            'ils vous aident à décider mais ne remplacent pas votre vérification. SamaBoutik n’est pas responsable des erreurs de saisie ni des pertes indirectes.',
        ],
      },
      {
        titre: '8. Suspension et fermeture du compte',
        paragraphes: [
          'Nous pouvons suspendre un compte en cas d’utilisation frauduleuse, de non-respect de ces conditions ou de risque pour la sécurité, en vous en informant.',
          'Vous pouvez demander la fermeture de votre compte à tout moment. Sur demande, nous vous remettons une copie de vos données avant leur suppression, ' +
            'sous réserve des durées de conservation imposées par la loi.',
        ],
      },
      {
        titre: '9. Propriété intellectuelle',
        paragraphes: [
          'L’application, son nom, son logo et ses contenus appartiennent à SamaBoutik. Vous recevez un droit d’utilisation personnel, pour votre boutique, pendant la durée de votre compte.',
        ],
      },
      {
        titre: '10. Modification des conditions',
        paragraphes: [
          'Ces conditions peuvent évoluer. En cas de changement important, nous vous prévenons dans l’application ou par WhatsApp avant qu’il s’applique.',
        ],
      },
      {
        titre: '11. Droit applicable',
        paragraphes: [
          'Ces conditions sont soumises au droit sénégalais. En cas de désaccord, nous chercherons d’abord une solution à l’amiable ; ' +
            'à défaut, les tribunaux compétents de Dakar seront saisis.',
        ],
      },
    ],
  },
  confidentialite: {
    titre: 'Politique de confidentialité',
    description: 'Comment SamaBoutik collecte, utilise et protège les données personnelles, conformément à la loi sénégalaise n° 2008-12.',
    intro:
      'Cette politique explique quelles données personnelles SamaBoutik utilise, pourquoi, pendant combien de temps, et quels sont vos droits. ' +
      'Elle suit la loi sénégalaise n° 2008-12 du 25 janvier 2008 sur la protection des données à caractère personnel.',
    sections: [
      {
        titre: '1. Responsable du traitement',
        paragraphes: [
          `Le responsable du traitement est ${EDITEUR.raisonSociale}, ${EDITEUR.siege}.`,
          `Pour toute question sur vos données : ${EDITEUR.email}, ou WhatsApp au ${EDITEUR.whatsapp}.`,
        ],
      },
      {
        titre: '2. Les données que nous utilisons',
        paragraphes: [],
        liste: [
          'Gérant et boutique : nom, numéro de téléphone, code secret (enregistré chiffré, jamais lisible par nous), nom, ville, téléphone et logo de la boutique.',
          'Demandes de démonstration : nom de la boutique, ville, numéro WhatsApp et offre choisie.',
          'Données saisies par le commerçant : produits, ventes, caisse, et pour ses clients le nom, le numéro, une note, les dettes et les avoirs.',
          'Abonnement : offre, périodes et paiements reçus.',
          'Données techniques : appareils connectés, dates de connexion, et journal des actions sensibles, pour la sécurité.',
        ],
      },
      {
        titre: '3. Pourquoi nous les utilisons',
        paragraphes: [],
        liste: [
          'fournir le service (caisse, stock, clients, reçus, assistant) : c’est nécessaire au contrat qui nous lie ;',
          'gérer les abonnements et les paiements ;',
          'assurer la sécurité des comptes et prévenir les fraudes ;',
          'répondre à vos demandes et vous accompagner ;',
          'vous recontacter après une demande de démonstration, avec votre accord ;',
          'améliorer le service grâce à des statistiques anonymes.',
        ],
        suite: ['Nous ne vendons aucune donnée et n’envoyons pas de publicité de la part d’autres entreprises.'],
      },
      {
        titre: '4. Les données des clients des commerçants',
        paragraphes: [
          'Quand un commerçant enregistre ses clients dans SamaBoutik, c’est lui qui décide de ces données : SamaBoutik les traite seulement pour son compte et selon ses instructions.',
          'Si vous êtes client d’une boutique et voulez consulter, corriger ou faire supprimer vos informations, adressez-vous d’abord au commerçant ; nous l’aidons à répondre à votre demande.',
        ],
      },
      {
        titre: '5. Qui peut y accéder',
        paragraphes: [],
        liste: [
          'le commerçant et les personnes qu’il autorise dans sa boutique ;',
          'l’équipe SamaBoutik, seulement quand c’est nécessaire (assistance, sécurité) ;',
          `notre hébergeur : ${EDITEUR.hebergeur} ;`,
          'les prestataires de paiement (Wave, Orange Money) pour les paiements d’abonnement, quand ils seront faits dans l’application ;',
          'les autorités, seulement si la loi l’exige.',
        ],
        suite: [
          'Les reçus et relances envoyés par WhatsApp partent depuis le téléphone du commerçant, à son initiative : WhatsApp applique alors ses propres règles de confidentialité.',
        ],
      },
      {
        titre: '6. Durée de conservation',
        paragraphes: [],
        liste: [
          'compte et données de la boutique : tant que le compte existe, puis jusqu’à 3 ans après sa fermeture, sauf demande de suppression ;',
          'pièces comptables (paiements d’abonnement) : 10 ans, comme le demande la réglementation comptable OHADA ;',
          'demandes de démonstration sans suite : 12 mois ;',
          'journaux de sécurité : 12 mois.',
        ],
      },
      {
        titre: '7. Sécurité',
        paragraphes: [
          'Les échanges avec SamaBoutik sont chiffrés (HTTPS), les codes secrets sont enregistrés chiffrés, l’accès aux données est limité et contrôlé, ' +
            'et les données sont sauvegardées régulièrement. Chaque boutique ne voit que ses propres données.',
        ],
      },
      {
        titre: '8. Ce qui est gardé sur votre appareil',
        paragraphes: [
          'Pour fonctionner sans réseau, l’application garde sur votre téléphone ou votre ordinateur une copie des données de la boutique et les ventes pas encore envoyées. ' +
            'Elle garde aussi votre connexion (si vous choisissez « Rester connecté ») et vos préférences d’affichage.',
          'Cette copie est effacée quand vous vous déconnectez. SamaBoutik n’utilise pas de cookies publicitaires ni de traceurs d’autres entreprises.',
        ],
      },
      {
        titre: '9. Transferts hors du Sénégal',
        paragraphes: [
          'Si les données sont hébergées hors du Sénégal, ce transfert se fait vers un pays ou un prestataire offrant un niveau de protection suffisant, ' +
            'comme l’exige la loi n° 2008-12, et après les formalités nécessaires auprès de la CDP.',
        ],
      },
      {
        titre: '10. Vos droits',
        paragraphes: ['Vous pouvez à tout moment :'],
        liste: [
          'savoir quelles données vous concernent et en recevoir une copie ;',
          'les faire corriger ou compléter ;',
          'vous opposer à leur utilisation pour un motif légitime, ou retirer votre accord (par exemple pour être recontacté après une démo) ;',
          'demander leur suppression, sous réserve des obligations légales de conservation.',
        ],
        suite: [
          `Écrivez-nous à ${EDITEUR.email} ou sur WhatsApp au ${EDITEUR.whatsapp} ; nous répondons dans un délai d’un mois au plus.`,
          'Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir la Commission de protection des Données Personnelles (CDP) du Sénégal : www.cdp.sn.',
        ],
      },
      {
        titre: '11. Modification de cette politique',
        paragraphes: [
          'Cette politique peut évoluer, notamment quand de nouvelles fonctions arrivent. La date de dernière mise à jour est indiquée en haut de cette page.',
        ],
      },
    ],
  },
};

/** Conditions générales d'utilisation et politique de confidentialité du site. */
@Component({
  selector: 'app-page-legale',
  imports: [RouterLink, BrandLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]' },
  template: `
    <header class="h-16 shrink-0 bg-[var(--surface)] border-b border-[var(--border)] px-4 sm:px-6 flex items-center justify-between gap-4">
      <a routerLink="/" class="flex items-center gap-3" title="Retour à l’accueil du site">
        <app-brand-logo [size]="36" />
        <span class="font-display font-extrabold text-base">SamaBoutik</span>
      </a>
      <a routerLink="/" class="text-sm font-bold text-[var(--ink-muted)] hover:text-[var(--ink)]">← Retour au site</a>
    </header>

    <main class="flex-1 px-4 sm:px-6 py-8 sm:py-12">
      <article class="max-w-3xl mx-auto bg-[var(--surface)] border border-[var(--border)] rounded-[20px] p-6 sm:p-10">
        <p class="m-0 text-xs font-bold uppercase tracking-[0.05em] text-[var(--ink-muted)]">Mise à jour le {{ miseAJour }}</p>
        <h1 class="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mt-2 mb-4">{{ page().titre }}</h1>
        <p class="text-[15px] leading-relaxed text-[var(--ink-muted)] m-0">{{ page().intro }}</p>

        <nav class="mt-6 rounded-[14px] bg-[var(--muted-bg)] p-4" aria-label="Sommaire">
          <ol class="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
            @for (s of page().sections; track s.titre; let i = $index) {
              <li><a class="font-semibold hover:underline" [href]="'#section-' + i" (click)="aller($event, i)">{{ s.titre }}</a></li>
            }
          </ol>
        </nav>

        @for (s of page().sections; track s.titre; let i = $index) {
          <section class="mt-8 scroll-mt-6" [id]="'section-' + i">
            <h2 class="font-display font-extrabold text-xl m-0 mb-3">{{ s.titre }}</h2>
            @for (p of s.paragraphes; track $index) {
              <p class="text-[15px] leading-relaxed m-0 mb-3">{{ p }}</p>
            }
            @if (s.liste) {
              <ul class="m-0 mb-3 pl-5 flex flex-col gap-1.5 text-[15px] leading-relaxed list-disc">
                @for (l of s.liste; track $index) {
                  <li>{{ l }}</li>
                }
              </ul>
            }
            @for (p of s.suite ?? []; track $index) {
              <p class="text-[15px] leading-relaxed m-0 mb-3">{{ p }}</p>
            }
          </section>
        }

        <p class="mt-10 pt-6 border-t border-[var(--border)] text-sm text-[var(--ink-muted)] m-0">
          Voir aussi :
          @if (cle() === 'cgu') {
            <a routerLink="/confidentialite" class="font-bold underline text-[var(--ink)]">politique de confidentialité</a>
          } @else {
            <a routerLink="/cgu" class="font-bold underline text-[var(--ink)]">conditions générales d’utilisation</a>
          }
        </p>
      </article>
    </main>
  `,
})
export class PageLegale {
  private readonly route = inject(ActivatedRoute);
  readonly miseAJour = MISE_A_JOUR;

  readonly cle = computed<'cgu' | 'confidentialite'>(() => (this.route.snapshot.data['page'] === 'confidentialite' ? 'confidentialite' : 'cgu'));
  readonly page = computed(() => PAGES[this.cle()]);

  constructor() {
    inject(Meta).updateTag({ name: 'description', content: this.page().description });
  }

  /** Le sommaire fait défiler jusqu'à la section sans changer l'adresse de la page. */
  aller(evenement: Event, index: number): void {
    evenement.preventDefault();
    document.getElementById(`section-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

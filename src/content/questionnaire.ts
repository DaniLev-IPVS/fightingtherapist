/**
 * Zack's private coaching application, the "advanced form" on /programs/[slug]/apply
 * and /go/[slug]/apply. Copied word for word from the Tally forms:
 * English tally.so/r/OQA81a, French tally.so/r/NqA8qO.
 *
 * Each entry in `steps` is one full-screen slide. Edit wording here and the form,
 * the checks and the admin lead page follow. Keep an `id` once it's live.
 */
export type Lang = "en" | "fr";
export type Text = Record<Lang, string>;

export type Question = {
  id: string;
  label: Text;
  /** short = one line, long = paragraph, number = whole number, choice = pick one, scale = 1 to 10, check = tick box. */
  type: "short" | "long" | "number" | "choice" | "scale" | "check";
  options?: readonly Text[];
  required?: boolean;
  placeholder?: Text;
  note?: Text;
};

export type Step = {
  id: string;
  section: Text;
  questions: readonly Question[];
  /** Only shown when this coaching program is picked (index in the `program` options). */
  program?: number;
};

const t = (en: string, fr: string): Text => ({ en, fr });
const yes = t("Yes", "Oui");
const no = t("No", "Non");

const about = t("About you", "À propos de vous");
const goals = t("Your goals", "Vos objectifs");
const commitment = t("Commitment and investment", "Engagement et investissement");

/** Options of the `program` question, in order. */
export const PROGRAM = { fighter: 0, action: 1, strength: 2 } as const;

/** The program picked for the visitor at the start, from the offer they're on. They can change it. */
export const programForGoal: Record<string, number> = {
  rehab: PROGRAM.action,
  "fight-camp": PROGRAM.fighter,
  training: PROGRAM.strength,
  nutrition: PROGRAM.strength,
  group: PROGRAM.strength,
};

export const steps: readonly Step[] = [
  {
    id: "about",
    section: about,
    questions: [
      { id: "age", label: t("Age", "Âge"), type: "number", required: true, placeholder: t("e.g. 28", "ex. 28") },
      { id: "country", label: t("Country of residence", "Pays de résidence"), type: "short", required: true, placeholder: t("e.g. Canada", "ex. Canada") },
      { id: "occupation", label: t("Occupation", "Profession"), type: "short", required: true, placeholder: t("e.g. Software Engineer", "ex. Ingénieur logiciel") },
      { id: "instagram", label: t("Instagram username", "Nom d'utilisateur Instagram"), type: "short", placeholder: t("@username", "@nomdutilisateur") },
    ],
  },
  {
    id: "program",
    section: goals,
    questions: [
      {
        id: "program",
        label: t("Which coaching program are you primarily interested in?", "Quel programme de coaching vous intéresse principalement ?"),
        type: "choice",
        required: true,
        options: [t("Fighter Performance", "Performance combattant"), t("Back to Action", "Retour à l'action"), t("Strength & Transformation", "Force & Transformation")],
      },
    ],
  },
  {
    id: "results",
    section: goals,
    questions: [
      {
        id: "results",
        label: t("What are the main results you would like to achieve over the next 3–6 months?", "Quels sont les principaux résultats que vous aimeriez atteindre au cours des 3 à 6 prochains mois ?"),
        type: "long",
        required: true,
        placeholder: t("Tell me what you hope to achieve...", "Dites-moi ce que vous espérez atteindre..."),
      },
    ],
  },
  {
    id: "obstacles",
    section: goals,
    questions: [
      {
        id: "obstacles",
        label: t("What is currently preventing you from achieving these results?", "Qu'est-ce qui vous empêche actuellement d'atteindre ces résultats ?"),
        type: "long",
        required: true,
        placeholder: t("Share the obstacles...", "Partagez les obstacles..."),
      },
    ],
  },
  {
    id: "why",
    section: goals,
    questions: [
      {
        id: "why",
        label: t("Why is achieving these goals important to you right now?", "Pourquoi est-il important pour vous d'atteindre ces objectifs en ce moment ?"),
        type: "long",
        required: true,
        placeholder: t("Explain your motivation...", "Expliquez votre motivation..."),
      },
    ],
  },
  {
    id: "coached",
    section: goals,
    questions: [{ id: "coached", label: t("Have you previously worked with a coach?", "Avez-vous déjà travaillé avec un coach ?"), type: "choice", required: true, options: [yes, no] }],
  },

  // Fighter Performance
  {
    id: "fighter-sport",
    section: goals,
    program: PROGRAM.fighter,
    questions: [
      { id: "combat_sports", label: t("Which combat sports do you practice?", "Quels sports de combat pratiquez-vous ?"), type: "short", required: true, placeholder: t("e.g. BJJ, Boxing, Muay Thai", "ex. BJJ, Boxe, Muay Thai") },
      { id: "level", label: t("Are you a recreational, amateur or professional athlete?", "Êtes-vous un athlète récréatif, amateur ou professionnel ?"), type: "short", required: true, placeholder: t("e.g. Amateur athlete", "ex. Athlète amateur") },
      { id: "competition", label: t("Do you have an upcoming competition? If yes, when?", "Avez-vous une compétition à venir ? Si oui, quand ?"), type: "short", required: true, placeholder: t("e.g. Yes, in October 2027", "ex. Oui, en octobre 2027") },
    ],
  },
  {
    id: "fighter-schedule",
    section: goals,
    program: PROGRAM.fighter,
    questions: [
      { id: "schedule", label: t("What does your current weekly training schedule look like?", "À quoi ressemble votre emploi du temps d'entraînement hebdomadaire actuel ?"), type: "long", required: true, placeholder: t("Describe your schedule...", "Décrivez votre emploi du temps...") },
    ],
  },

  // Back to Action
  {
    id: "action-limits",
    section: goals,
    program: PROGRAM.action,
    questions: [
      { id: "return_to", label: t("What activities or sports are you hoping to return to?", "À quelles activités ou sports espérez-vous revenir ?"), type: "short", required: true, placeholder: t("e.g. Running, BJJ, weightlifting", "ex. Course à pied, BJJ, musculation") },
      { id: "limited_for", label: t("How long have your activities been limited?", "Depuis combien de temps vos activités sont-elles limitées ?"), type: "short", required: true, placeholder: t("e.g. 3 months", "ex. 3 mois") },
    ],
  },
  {
    id: "action-success",
    section: goals,
    program: PROGRAM.action,
    questions: [
      { id: "success", label: t("What would a successful return to activity look like for you?", "À quoi ressemblerait pour vous un retour réussi à l'activité ?"), type: "long", required: true, placeholder: t("Share your expectations...", "Partagez vos attentes...") },
    ],
  },
  {
    id: "action-support",
    section: goals,
    program: PROGRAM.action,
    questions: [
      {
        id: "rehab_support",
        label: t("Are you currently receiving professional rehabilitation support?", "Recevez-vous actuellement un soutien professionnel en rééducation ?"),
        type: "choice",
        required: true,
        options: [yes, no, t("I was, but not anymore", "Oui auparavant, mais plus maintenant")],
      },
    ],
  },

  // Strength & Transformation
  {
    id: "strength-goal",
    section: goals,
    program: PROGRAM.strength,
    questions: [
      { id: "fitness_goal", label: t("What is your primary fitness goal?", "Quel est votre objectif de fitness principal ?"), type: "short", required: true, placeholder: t("e.g. Weight loss, muscle gain", "ex. Perte de poids, prise de muscle") },
      { id: "train_where", label: t("Do you train at home or in a gym?", "Vous entraînez-vous à la maison ou dans une salle de sport ?"), type: "short", required: true, placeholder: t("e.g. Local gym", "ex. Salle de sport locale") },
    ],
  },
  {
    id: "strength-routine",
    section: goals,
    program: PROGRAM.strength,
    questions: [
      { id: "routine", label: t("What does your current training routine look like?", "À quoi ressemble votre routine d'entraînement actuelle ?"), type: "long", required: true, placeholder: t("Describe your current routine...", "Décrivez votre routine actuelle...") },
    ],
  },
  {
    id: "strength-challenge",
    section: goals,
    program: PROGRAM.strength,
    questions: [
      { id: "challenge", label: t("What is your biggest challenge with nutrition, training or consistency?", "Quel est votre plus grand défi en matière de nutrition, d'entraînement ou de régularité ?"), type: "long", required: true, placeholder: t("Tell me more...", "Dites-m'en plus...") },
    ],
  },

  {
    id: "committed",
    section: commitment,
    questions: [
      { id: "committed", label: t("On a scale of 1–10, how committed are you to achieving your goals?", "Sur une échelle de 1 à 10, à quel point êtes-vous déterminé à atteindre vos objectifs ?"), type: "scale", required: true },
    ],
  },
  {
    id: "start",
    section: commitment,
    questions: [
      {
        id: "start",
        label: t("If we determine that we’re a good fit, when would you be ready to start?", "Si nous déterminons que nous sommes faits pour travailler ensemble, quand seriez-vous prêt à commencer ?"),
        type: "choice",
        required: true,
        options: [
          t("Immediately", "Immédiatement"),
          t("Within the next 14 days", "Dans les 14 prochains jours"),
          t("Within the next 30 days", "Dans les 30 prochains jours"),
          t("Within 1–3 months", "Dans 1 à 3 mois"),
          t("Within 3–6 months", "Dans 3 à 6 mois"),
          t("I’m currently exploring my options", "J'explore actuellement mes options"),
        ],
      },
    ],
  },
  {
    id: "invest",
    section: commitment,
    questions: [
      {
        id: "invest",
        label: t("What are you realistically prepared to invest in personalized coaching over the next 12 weeks?", "Combien êtes-vous réalistement prêt à investir dans un coaching personnalisé au cours des 12 prochaines semaines ?"),
        type: "choice",
        required: true,
        options: [
          t("Less than $500", "Moins de 500 $"),
          t("$500–$999", "500 $ – 999 $"),
          t("$1,000–$1,999", "1 000 $ – 1 999 $"),
          t("$2,000–$2,999", "2 000 $ – 2 999 $"),
          t("$3,000–$4,999", "3 000 $ – 4 999 $"),
          t("$5,000 or more", "5 000 $ ou plus"),
        ],
      },
    ],
  },
  {
    id: "finance",
    section: commitment,
    questions: [
      {
        id: "finance",
        label: t("If we determine that our coaching is the right fit for you, are you in a position to make the financial commitment?", "Si nous déterminons que notre coaching vous convient, êtes-vous en mesure de prendre cet engagement financier ?"),
        type: "choice",
        required: true,
        options: [
          t("Yes, I am ready to invest upfront.", "Oui, je suis prêt à investir dès maintenant."),
          t("Yes, I would prefer a payment plan.", "Oui, je préférerais un plan de paiement."),
          t("I would need to discuss the investment with someone first.", "Je devrais d'abord discuter de l'investissement avec quelqu'un."),
          t("I am not financially ready at this time.", "Je ne suis pas financièrement prêt pour le moment."),
        ],
      },
    ],
  },
  {
    id: "finish",
    section: commitment,
    questions: [
      {
        id: "anything_else",
        label: t("Is there anything else you would like me to know?", "Y a-t-il autre chose que vous aimeriez que je sache ?"),
        note: t("Please do not include sensitive medical information or medical records.", "Veuillez ne pas inclure d'informations médicales sensibles ou de dossiers médicaux."),
        type: "long",
      },
      {
        id: "consent",
        label: t(
          "I agree to be contacted by The Fighting Therapist regarding my application. I understand that submitting this application does not guarantee acceptance into a coaching program.",
          "J'accepte d'être contacté par The Fighting Therapist concernant ma candidature. Je comprends que la soumission de cette candidature ne garantit pas l'acceptation dans un programme de coaching.",
        ),
        type: "check",
        required: true,
      },
      {
        id: "newsletter",
        label: t(
          "Would you like to receive occasional training tips and updates from The Fighting Therapist by email?",
          "Souhaitez-vous recevoir occasionnellement des conseils d'entraînement et des nouvelles de The Fighting Therapist par courriel ?",
        ),
        note: t("You can unsubscribe at any time.", "Vous pouvez vous désabonner à tout moment."),
        type: "check",
      },
    ],
  },
];

/** Everything on the form that isn't a question. */
export const ui = {
  intro: t(
    "Complete this short application so we can better understand your goals and determine whether we are a good fit to work together.",
    "Remplissez cette courte candidature afin que nous puissions mieux comprendre vos objectifs et déterminer si nous sommes faits pour travailler ensemble.",
  ),
  title: t("Private coaching application", "Candidature pour coaching privé"),
  name: t("Full name", "Nom complet"),
  namePlaceholder: t("e.g. John Doe", "ex. Jean Dupont"),
  email: t("Email address", "Adresse e-mail"),
  emailPlaceholder: t("e.g. john@example.com", "ex. jean@exemple.com"),
  begin: t("Start my application", "Commencer ma candidature"),
  resume: t("Continue my application", "Continuer ma candidature"),
  next: t("Continue", "Continuer"),
  back: t("Back", "Retour"),
  close: t("Close", "Fermer"),
  submit: t("Send my application", "Envoyer ma candidature"),
  sending: t("Sending…", "Envoi…"),
  optional: t("optional", "facultatif"),
  step: t("Step", "Étape"),
  of: t("of", "sur"),
  failed: t(
    "That didn't go through. Check your connection and try again, or email info@fightingtherapist.com.",
    "L'envoi a échoué. Vérifiez votre connexion et réessayez, ou écrivez à info@fightingtherapist.com.",
  ),
  thanksTitle: t("Thank you for your application!", "Merci pour votre candidature !"),
  thanks: [
    t(
      "I personally review each application to ensure my coaching services align with your goals and that I can provide the appropriate support.",
      "J'examine personnellement chaque candidature pour m'assurer que mes services de coaching correspondent à vos objectifs et que je peux vous apporter le soutien approprié.",
    ),
    t("If your application is a good fit, I will contact you to discuss the next steps.", "Si votre candidature correspond à ce que je propose, je vous contacterai pour discuter des prochaines étapes."),
  ],
  done: t("Back to the page", "Retour à la page"),
} as const;

export const errorText = {
  name: t("Enter your name.", "Entrez votre nom."),
  email: t("Enter an email like name@example.com.", "Entrez une adresse comme nom@exemple.com."),
  required: t("Answer this one to continue.", "Répondez à cette question pour continuer."),
  choice: t("Pick one to continue.", "Choisissez une réponse pour continuer."),
  check: t("Tick this box to send your application.", "Cochez cette case pour envoyer votre candidature."),
  age: t("Enter your age as a number.", "Entrez votre âge en chiffres."),
  instagram: t("Just the username, like zack.fights.", "Seulement le nom d'utilisateur, comme zack.fights."),
  long: t("Make this a little shorter.", "Raccourcissez un peu votre réponse."),
} as const;

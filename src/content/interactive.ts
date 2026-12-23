/**
 * The interactive landing page (/go/interactive): its questions, programs and body map.
 * Male or female, then one of three programs, then only that program's questions, with the
 * contact details asked along the way. Everything asked is saved on the lead.
 * {areas} and {name} in a question are filled in with what the visitor said.
 */

/** The amount in the last Strength & Transformation question. */
const COMMIT = "$500";

/** Same values as the lead's goal, so the program picked is the lead's program. */
export type Program = "rehab" | "fight-camp" | "nutrition";
export type Sex = "m" | "f";
export type Field = "name" | "age" | "email" | "phone";
/** Only asked when an earlier question was answered with one of these options (counted from 0). */
type When = { id: string; is: number[] };

export type InteractiveStep =
  | { kind: "choice"; id: string; question: string; sub?: string; options: string[]; when?: When }
  | { kind: "field"; id: Field; question: string; label: string; when?: undefined }
  | { kind: "map"; id: "areas"; question: string; sub: string; when?: undefined }
  /** Shown when an answer needs a doctor first. Not a question. */
  | { kind: "alert"; id: "alert"; when: When };

export const page = {
  name: "Interactive landing page",
  metaTitle: "Find your program",
  metaDescription: "Answer a few questions and Zack will tell you how he can help: come back from an injury, get stronger and leaner, or get ready for your next fight.",
  title: "Get out of pain, get in shape or get ready for your fight",
};

export const sexQuestion = { question: "First, are you male or female?", options: { m: "Male", f: "Female" } satisfies Record<Sex, string> };
export const programQuestion = "What do you want help with?";

const NAME: InteractiveStep = { kind: "field", id: "name", question: "What is your first name?", label: "First name" };
const AGE: InteractiveStep = { kind: "field", id: "age", question: "How old are you, {name}?", label: "Age" };
const EMAIL: InteractiveStep = { kind: "field", id: "email", question: "What is your email?", label: "Email" };
const PHONE: InteractiveStep = { kind: "field", id: "phone", question: "What is your phone number?", label: "Phone" };

const ask = (id: string, question: string, options: string[], when?: When): InteractiveStep => ({ kind: "choice", id, question, options, when });
const wants = (...is: number[]): When => ({ id: "want", is });
const INJURY = ["No", "Yes, a small one", "Yes, and it limits my training"];

export const flows: Record<Program, InteractiveStep[]> = {
  rehab: [
    NAME,
    ask("who", "Which one sounds most like you?", ["I compete in a combat sport", "I compete in another sport", "I train to stay in shape", "I used to be active and want to get back to it"]),
    { kind: "map", id: "areas", question: "Where does it hurt?", sub: "Tap every spot that bothers you." },
    ask("what", "What is going on with {areas}?", ["A sudden injury, like a sprain or a tear", "Pain that built up over time", "Pain that goes away and comes back", "I had surgery", "I'm not sure"]),
    AGE,
    ask("onset", "When did it start?", ["It just happened (last 2 weeks)", "A few weeks ago", "Months or longer", "It comes and goes"]),
    ask("pain", "How bad is it right now?", ["Mild (1 to 3 out of 10)", "Moderate (4 to 6)", "Severe (7 to 10)"]),
    ask("flags", "Any of these right now?", ["I can't put weight on it or move it", "Numbness, tingling or weakness that is spreading", "It looks deformed or out of place", "None of these"]),
    { kind: "alert", id: "alert", when: { id: "flags", is: [0, 1, 2] } },
    EMAIL,
    ask("stop", "Is it stopping you from training?", ["Not really", "I train around it", "I had to stop"]),
    ask("support", "Are you currently receiving professional rehabilitation support?", ["Yes", "No", "I was, but not anymore"]),
    PHONE,
    ask("return", "What do you want to get back to?", ["My sport", "Lifting", "Running", "Everyday life without pain"]),
  ],
  nutrition: [
    NAME,
    ask("want", "What do you want most?", ["Lose weight", "Gain muscle", "Lose fat and gain muscle", "Get stronger", "Eat better and have more energy"]),
    AGE,
    ask("days", "How often do you train now?", ["I don't train yet", "1 to 2 days a week", "3 to 4 days", "5 or more days"]),
    ask("where", "Do you train at home or in a gym?", ["In a gym", "At home", "Both", "Neither yet"]),
    EMAIL,
    ask("block", "What is your biggest challenge right now?", ["Cravings and snacking", "I don't know what to eat", "I don't have a real training plan", "Staying consistent", "Not enough time"]),
    ask("hurt", "Any injury we should work around?", INJURY),
    PHONE,
    ask("start", "When would you be ready to start?", ["Immediately", "Within the next 14 days", "Within the next 30 days", "I'm currently exploring my options"]),
    {
      kind: "choice",
      id: "commit",
      question: "How serious are you about this?",
      sub: "Pick the one that is true for you today.",
      options: [`I'm willing to invest at least ${COMMIT} in my training because I'm serious`, `I'm not ready to invest ${COMMIT} right now`],
    },
  ],
  "fight-camp": [
    NAME,
    ask("want", "What do you want from Fighter Performance?", ["Make weight without feeling drained", "Rehydrate after weigh-ins", "Eat right for hard training days", "Support on fight day", "All of it"]),
    ask("sport", "Which combat sport do you compete in?", ["MMA", "Boxing", "Muay Thai or kickboxing", "BJJ or wrestling", "Another one"]),
    ask("level", "What level do you compete at?", ["Recreational", "Amateur", "Professional"]),
    AGE,
    ask("when", "When is your next fight?", ["Within 4 weeks", "In 1 to 2 months", "In 3 months or more", "Nothing booked yet"]),
    ask("cut", "How much do you need to lose to make weight?", ["I'm already on weight", "Up to 10 lb", "10 to 20 lb", "More than 20 lb", "I'm not sure"], wants(0, 4)),
    ask("gap", "How long do you have between weigh-ins and your fight?", ["A few hours", "About a day", "More than a day", "I'm not sure"], wants(1)),
    ask("days", "How many days a week do you train?", ["1 to 2 days", "3 to 4 days", "5 or more days"], wants(2)),
    ask("support", "Who helps you on fight day now?", ["My coach or gym", "A teammate or friend", "Nobody yet"], wants(3)),
    EMAIL,
    ask("past", "How did your last weight cut go?", ["It went well", "I made weight but felt drained", "I missed weight", "I've never cut weight"], wants(0, 1, 4)),
    ask("food", "What is hardest about eating well in camp?", ["I don't know what to eat", "I don't have time to cook", "I run out of energy in training", "Staying consistent"], wants(2)),
    PHONE,
    ask("hurt", "Any injury going into camp?", INJURY),
  ],
};

export const programs: Record<Program, { name: string; sub: string; start: string; blurb: string; /** Instead of blurb, by the option picked for "want". */ blurbs?: string[] }> = {
  rehab: {
    name: "Back to Action",
    sub: "Fix pain or an injury and get back to training",
    blurb: "Step-by-step rehab for {areas}, with testing before you go back to full training.",
    start: "You get your rehab program, and Zack updates it as you progress.",
  },
  "fight-camp": {
    name: "Fighter Performance",
    sub: "Make weight, rehydrate and be ready on fight day",
    blurb: "Make weight without losing your performance, with support through fight day.",
    blurbs: [
      "A weight cut planned across your whole camp, so you make weight without losing your performance.",
      "A rehydration plan made for you, for the time between weigh-ins and your fight.",
      "Meal prep guidance for your hard training days in camp.",
      "Support on fight day, and one-on-one consults during camp.",
    ],
    start: "You get a weight strategy for your camp and a rehydration plan for after weigh-ins.",
  },
  nutrition: {
    name: "Strength & Transformation",
    sub: "Lose weight, gain muscle or get stronger",
    blurb: "Lose fat, build muscle or both, without a crash diet.",
    start: "You get a workout program and a nutrition plan built around how you already eat.",
  },
};
export const programOrder: Program[] = ["rehab", "fight-camp", "nutrition"];

export const fieldErrors: Record<Field, string> = {
  name: "Enter your name.",
  age: "Enter your age as a number.",
  email: "Enter an email like name@example.com.",
  phone: "Enter a phone number with its area code.",
};

export const text = {
  next: "Continue",
  back: "Back",
  restart: "Restart",
  contactNote: "Zack uses this to get back to you.",
  privacy: "Privacy policy",
  front: "Front view",
  rear: "Back view",
  nothingPicked: "Nothing picked yet",
  list: "Pick from a list instead",
  alertTitle: "Please get this looked at first",
  alertLead: "Get checked today.",
  alert: "What you described can need urgent care. Go to urgent care or the emergency room. If it's an emergency, call 911.",
  alertNext: "I understand, continue",
  sending: "Sending your answers",
  failedTitle: "Your answers didn't go through",
  failed: "Check your connection and try again. Nothing you entered is lost.",
  retry: "Try again",
  yourProgram: "your program is",
  nextTitle: "What happens next",
  sent: "Zack has your answers. He reads them himself and usually replies within 24 hours.",
  questions: "Questions?",
  disclaimer: "This is general guidance, not a diagnosis. A qualified professional will assess you.",
};

/* ── Reviews on the last screen: verbatim excerpts from public Google reviews ── */

const quotes = {
  "Mark H.": "Zack helped me recover from a grade 3 ACL tear and meniscus repair. Not only is my operated leg and full body stronger than ever, I learnt how to structure my training in a way that will reduce future injuries!",
  "Hanna E.":
    "Even sports physios don't always understand what it takes to safely return to grappling and wrestling… Zack knows what he's doing as he's a martial artist himself, so he understands the sport firsthand and knows how to progressively rebuild the strength and stability your joints need.",
  "Emerick S.": "Had lower back pain for almost 2 years, and now it's gone! Clear, simple, easy exercises, and very well explained.",
  "Sarah K.": "Recently I've received the comment (from a new, much better chiro/kine therapist) that my neck feels really stable and strong and that it's night and day compared to before.",
  "Thomas C.": "Zak has been extremely helpful in my elbow surgery recovery… I have no doubt his programming is the reason my recovery has gone smoothly and I'd highly recommend him to any athlete.",
  "Olivia S.": "I pulled my quad playing soccer and Zac helped me so much to rehabilitate it. He was very thorough and knowledgeable and gave me a series of exercises to help me get my strength back.",
  "Eugénie C.": "Not only did I heal my back, but I also learned how to understand my pain, how to work through it and not letting it dictate my life… Today, I am pain free.",
  "Sagar M.":
    "I started training with him to fix hip issues from my hockey days, and in just a month, my pain was gone… With Zak's guidance, I've lost 25 pounds over the past eight months. His balanced approach lets me enjoy dinners and wine while staying on track.",
  "Charbel A.": "Zach helped me get back to full time training after a bad injury. The recovery was perfectly planned in a easy to follow method…",
  "Drew A.": "He helped me put together the best fight performance, weight cut, and diet of my fight camps to date. I will 100% be back for his expertise.",
  "Steven V.": "After 12 weeks I can say I have lost just under 30 pounds of fat while maintaining/gaining lean mass, I am stronger than I have been in years and have no pain from any of my injuries.",
  "Teri B.": "I have been able to hit many PRs that I hadn't been able to in the past. Moreover, his programs are always tailored to your goals.",
  "Dylan N.": "Working one on one to curate an optimal nutrition plan, coach Zak has helped me achieve a healthy lifestyle without making unrealistic sacrifices.",
  "Sonia S.": "I started at 175 lbs, and now, just a few months later, I'm down to 155 lbs. The combination of strength training and a tailored nutrition plan has truly transformed my body.",
  "Sheena C.":
    "I was able to put on a substantial amount of muscle mass which translated into increased strength and mobility… I have been able to get back to my passion of hiking and have, in fact, just accomplished my first high altitude climb of Mount Kilimanjaro.",
};
type Reviewer = keyof typeof quotes;
const byArea: Record<string, Reviewer> = {
  knee: "Mark H.", shoulder: "Hanna E.", lowback: "Emerick S.", upperback: "Eugénie C.", neck: "Sarah K.", elbow: "Thomas C.", quad: "Olivia S.", hip: "Sagar M.",
};
const byWant: Reviewer[] = ["Sonia S.", "Sheena C.", "Steven V.", "Teri B.", "Dylan N."];

/** A review from someone who came for the same thing. */
export function reviewFor(program: Program, areas: string[], want?: number) {
  const name: Reviewer =
    program === "fight-camp" ? "Drew A." : program === "nutrition" ? (byWant[want ?? 0] ?? "Sonia S.") : (areas.map((k) => byArea[k.split(":")[0]]).find(Boolean) ?? "Charbel A.");
  return { name, quote: quotes[name] };
}

/* ── Body map ── */

export type AreaKind = "joint" | "muscle" | "belly";
/** center: one spot in the middle, so it has no left or right. */
export const areas: Record<string, { name: string; kind: AreaKind; center?: true }> = {
  neck: { name: "Neck", kind: "joint", center: true },
  traps: { name: "Traps", kind: "muscle" },
  shoulder: { name: "Shoulder", kind: "joint" },
  chest: { name: "Chest", kind: "muscle" },
  biceps: { name: "Biceps", kind: "muscle" },
  triceps: { name: "Triceps", kind: "muscle" },
  elbow: { name: "Elbow", kind: "joint" },
  forearm: { name: "Forearm", kind: "muscle" },
  hand: { name: "Wrist & hand", kind: "joint" },
  stomach: { name: "Stomach", kind: "belly", center: true },
  waist: { name: "Waist & sides", kind: "belly" },
  upperback: { name: "Upper back", kind: "muscle", center: true },
  lats: { name: "Lats", kind: "muscle" },
  lowback: { name: "Lower back", kind: "joint", center: true },
  hip: { name: "Hip", kind: "joint" },
  glutes: { name: "Glutes", kind: "muscle" },
  quad: { name: "Quad", kind: "muscle" },
  hamstring: { name: "Hamstring", kind: "muscle" },
  knee: { name: "Knee", kind: "joint" },
  shin: { name: "Shin", kind: "muscle" },
  calf: { name: "Calf", kind: "muscle" },
  ankle: { name: "Ankle & Achilles", kind: "joint" },
  foot: { name: "Foot", kind: "joint" },
};
export const areaGroups: { kind: AreaKind; label: string }[] = [
  { kind: "joint", label: "Joints" },
  { kind: "muscle", label: "Muscles" },
  { kind: "belly", label: "Stomach and sides" },
];

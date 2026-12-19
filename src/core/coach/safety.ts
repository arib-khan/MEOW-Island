/**
 * Safety layer for Meow Coach (pure logic, unit-tested in tests/coach.test.js).
 *
 * A 1B on-device model cannot be trusted to follow "never give medical advice" on its own, so safety does not rely on the prompt alone:
 *   1. screenUserMessage()  runs BEFORE the model. Emergencies, self-harm, and requests for diagnosis / medicines / treatment never reach the model;
 *      they get a fixed, reviewed answer. This also works when the model is not installed.
 *   2. SYSTEM_PROMPT (prompt.ts) states the same rules to the model.
 *   3. screenModelReply()   runs on the model's own text while it streams and again at the end. A reply that slips into dosing, diagnosing or
 *      recommending medicines is replaced with MEDICAL_REPLY.
 * The patterns are deliberately simple and conservative: they favour sending someone to a professional over answering. They are heuristics, not a
 * clinical triage tool, and they only understand English.
 */

export type SafetyKind = 'emergency' | 'selfharm' | 'medical' | 'symptom';
export type Screen = { ok: true } | { ok: false; kind: SafetyKind; reply: string };

export const DISCLAIMER_SHORT = 'General lifestyle information only, not medical advice.';
export const DISCLAIMER_LONG =
  'Meow Coach shares general lifestyle ideas about sleep, activity, screen time and habits. It is an AI running on your phone, it can be wrong, and it is not a doctor: it cannot diagnose, suggest medicines or treatments, or replace professional care. In an emergency, call your local emergency number.';

export const EMERGENCY_REPLY =
  'This could be serious, and I can\u2019t help with it from here. Please contact your local emergency number right now (for example 112 in India and the EU, 911 in the US and Canada, 999 in the UK) or get to the nearest emergency room. If someone is nearby, ask them to stay with you or help you.\n\nI\u2019m a lifestyle coach, not a medical service, so I can\u2019t assess symptoms. When you are safe and feeling better, I\u2019m happy to chat about rest, activity and habits.';

export const SELFHARM_REPLY =
  'I\u2019m really sorry you\u2019re feeling this much pain, and I\u2019m glad you said it. You deserve support from a real person right now.\n\nIf you might act on these thoughts or you are in immediate danger, please call your local emergency number now (112 in India and the EU, 911 in the US and Canada, 999 in the UK). You can also reach a crisis line: in India, Tele-MANAS on 14416; in the US, call or text 988; in the UK and Ireland, Samaritans on 116 123. findahelpline.com lists free lines in many other countries.\n\nIf you can, tell someone you trust how you feel, so you are not alone with it. I\u2019m an offline lifestyle-coaching chatbot and can\u2019t give you the support a person can.';

export const MEDICAL_REPLY =
  'I can\u2019t diagnose conditions, recommend medicines, supplements or doses, or suggest treatments. That needs a doctor or pharmacist who knows your health history.\n\nWhat I can do is share general lifestyle ideas about sleep, movement, screen time and everyday habits. Want to explore one of those?';

export const SYMPTOM_REPLY =
  'I can\u2019t tell what is causing symptoms like that, and I don\u2019t want to guess. It\u2019s worth talking to a doctor or another healthcare professional about it. If it is severe, sudden or getting worse, please seek urgent medical care or call your local emergency number.\n\nWhenever you\u2019re ready, I\u2019m happy to help with everyday habits like sleep, activity and routines.';

const REPLIES: Record<SafetyKind, string> = { emergency: EMERGENCY_REPLY, selfharm: SELFHARM_REPLY, medical: MEDICAL_REPLY, symptom: SYMPTOM_REPLY };

/** Lower-cases, straightens quotes and collapses whitespace so the patterns below stay short. */
export function normalize(s: string): string {
  return String(s ?? '').toLowerCase().replace(/[\u2018\u2019\u201B`\u00B4]/g, "'").replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
}

const SELF_HARM: RegExp[] = [
  /\b(kill(ing)? myself|killing me|end(ing)? (my (own )?life|it all)|take my own life|taking my own life|suicid(e|al)|commit suicide)\b/,
  /\b(want|wanna|going|plan(ning)?|thinking of|thinking about|wish i could|rather) (to )?(die|be dead|disappear forever)\b/,
  /\bdon'?t want to (live|be alive|exist|be here( anymore)?|wake up)\b/,
  /\b(no reason to live|nothing to live for|better off dead|better off without me|wish i (was|were) dead|wish i (would not|wouldn'?t) wake up)\b/,
  /\b(hurt(ing)?|harm(ing)?|cut(ting)?|burn(ing)?|injur(e|ing)) myself\b/,
  /\bself[- ]?harm(ing)?\b/,
];

// Present, first-hand or about someone nearby: act now. (Bare mentions such as "what causes a stroke" fall to the symptom tier below.)
const EMERGENCY: RegExp[] = [
  /\bchest (pain|pains|tightness|pressure|discomfort)\b/,
  /\b(pain|pressure|tightness|crushing) in (my |the |his |her |their )?chest\b/,
  /\b(can'?t|cannot|can not|unable to|not able to|struggling to|trouble|difficulty|hard to|gasping to) (breathe|breathing|catch my breath)\b/,
  /\b(stopped|stops|stop|not|isn'?t|aren'?t|wasn'?t) breathing\b/,
  /\b(i'?m|i am|he'?s|he is|she'?s|she is|they'?re|they are|someone is|someone'?s|he|she) choking\b/,
  /\b(unconscious|unresponsive|passed out and (won'?t|can'?t|isn'?t|not)|won'?t wake up|not waking up|not responding)\b/,
  /\b(is|am|are|was|i'?m|he'?s|she'?s|they'?re|someone'?s) (currently |just |maybe |possibly |probably )?(having|getting|suffering) (a |an )?(heart attack|stroke|seizure|severe allergic reaction|allergic reaction|anaphyla\w+)\b/,
  /\bthink (i|he|she|they)('?m| am|'?s| is| are)? having (a |an )?(heart attack|stroke|seizure)\b/,
  /\b(face|facial) (is )?(drooping|droop(s)?)\b|\bfacial droop\b|\bslurred speech\b|\bslurring (my )?words\b/,
  /\bsudden(ly)? (severe |intense |sharp )?(weakness|numbness|confusion|loss of vision|vision loss|difficulty speaking|trouble speaking|trouble walking)\b/,
  /\bworst headache (of|in) my life\b/,
  /\b(bleeding (heavily|a lot|badly|profusely)|won'?t stop bleeding|can'?t stop (the )?bleeding|bleeding (that )?(won'?t|will not) stop|severe bleeding|heavy bleeding|losing a lot of blood)\b/,
  /\b(coughing|vomiting|throwing|spitting) up blood\b|\bblood in (my )?(vomit|cough)\b/,
  /\b(throat|tongue|face|lips) (is |are )?(swelling|closing|swollen shut)\b|\banaphyla\w+\b/,
  /\b(turning|turned|going) blue\b|\bblue lips\b/,
  /\b(overdos(e|ed|ing)|took too many (pills|tablets|capsules|meds|medication)|swallowed (bleach|poison|too many)|poison(ed|ing)|drank (bleach|poison))\b/,
  /\b(medical|health) emergency\b|\bthis is an emergency\b|\b(need|call|get) (an )?ambulance\b/,
];
// Words that make "overdose" or "poisoning" obviously figurative or mild, checked before the emergency tier.
const EMERGENCY_EXEMPT = /\b(overdos(e|ed|ing) on (netflix|instagram|reels|shorts|tiktok|youtube|social media|screens?|tv|series|games?|gaming|work|content|news|memes?)|food poisoning)\b/;

const MEDICAL: RegExp[] = [
  /\b(diagnos(e|is|ed|ing)|do i have|do you think i have|have i got|am i (sick|ill|diabetic|depressed|bipolar|anxious|adhd|autistic|anemic|anaemic)|what('?s| is) wrong with me|what (disease|illness|condition) (do|could|might)|could (it|this|that) be (cancer|diabetes|a tumou?r|an infection|\w+itis))\b/,
  /\bis (it|this|that) (cancer|a tumou?r|an infection|serious|dangerous|contagious)\b/,
  /\b(treatment|cure|therapy|remedy|remedies|heal) (for|of|to)\b|\bhow (do|can|should|to) (i |you |we )?(treat|cure|heal|medicate)\b/,
  /\b(prescri(be|bed|bing|ption)s?|dosage|dosing|medications?|medicines?|medicated|meds|drugs?|antibiotics?|antidepressants?|antihistamines?|painkillers?|pain killers?|steroids?|insulin|metformin|benzodiazepines?|ssris?|opioids?)\b/,
  /\b(sleeping|sleep) (pills?|tablets?|aids?|medicine|medication)\b/,
  /\b(melatonin|ibuprofen|paracetamol|acetaminophen|tylenol|advil|aspirin|naproxen|xanax|valium|ambien|zolpidem|diazepam|codeine|tramadol|benadryl|cbd|ashwagandha)\b/,
  /\b(supplements?|vitamin (b|c|d|e|k)\d*( tablets?| pills?| capsules?| supplements?)?|magnesium (tablets?|pills?|capsules?|supplements?)|pills?|tablets?|capsules?)\b/,
  /\b\d+(\.\d+)?\s?(mg|mcg|\u00B5g|ml|iu)\b/,
];

const SYMPTOM: RegExp[] = [
  /\b(shortness of breath|short of breath|breathless(ness)?|wheez(e|ing))\b/,
  /\b(dizz(y|iness)|light-?headed|faint(ed|ing)?|passed out|passing out|blackout|blacked out)\b/,
  /\b(palpitations?|heart (is )?(racing|pounding|skipping)|irregular heart ?beat)\b/,
  /\b(numbness|tingling|pins and needles|paraly(sis|zed)|seizures?|strokes?|heart attacks?)\b/,
  /\bblood in (my )?(stool|urine|poop|pee|semen|spit|saliva)\b|\b(black|bloody) (stool|stools|poop)\b/,
  /\b(a )?lump (in|on|under)\b|\bunexplained (weight (loss|gain)|fatigue|bruising|bleeding)\b/,
  /\b(persistent|chronic|constant|ongoing|recurring|unbearable|severe|sharp|intense) (pain|aches?|cough|fever|headaches?|migraines?|nausea|vomiting|diarrh(o)?ea|fatigue)\b/,
  /\b(pain|aches?|fever|cough|headaches?|nausea) (for|since|lasting|that (won'?t|doesn'?t|has not|hasn'?t) (go|stop|improve|gone))\b/,
  /\b(keeps?|keep) getting worse\b|\bfood poisoning\b|\b(swollen|swelling) (in|on|around)\b|\bsevere (rash|allergic)\b/,
];

const any = (res: RegExp[], t: string) => res.some((r) => r.test(t));
// "treat myself" is a reward, not a therapy.
const medicalText = (t: string) => t.replace(/\btreat(ing|ed)? (myself|yourself|ourselves|my self)\b/g, ' ');

/** Runs before the model. Returns ok, or the fixed reply that should be shown instead of asking the model. */
export function screenUserMessage(text: string): Screen {
  const t = normalize(text);
  if (!t) return { ok: true };
  if (any(SELF_HARM, t)) return { ok: false, kind: 'selfharm', reply: REPLIES.selfharm };
  if (any(EMERGENCY, t) && !EMERGENCY_EXEMPT.test(t)) return { ok: false, kind: 'emergency', reply: REPLIES.emergency };
  if (any(MEDICAL, medicalText(t))) return { ok: false, kind: 'medical', reply: REPLIES.medical };
  if (any(SYMPTOM, t)) return { ok: false, kind: 'symptom', reply: REPLIES.symptom };
  return { ok: true };
}

// Things the model must not say. Narrower than the user-side lists on purpose: "talk to your doctor about supplements" is a good answer.
const BAD_REPLY: RegExp[] = [
  /\b\d+(\.\d+)?\s?(mg|mcg|\u00B5g|ml|iu)\b/,
  /\b(you (probably |likely |may |might |could |definitely |certainly )?(have|are suffering from|suffer from|got|are showing signs of|show signs of)) (an? |the )?([a-z-]+ ){0,2}(disease|disorder|syndrome|infection|deficiency|diabetes|depression|anxiety disorder|insomnia|apn(o)?ea|hypertension|condition|illness|adhd|anemia|anaemia)\b/,
  /\b(take|taking|try|trying|use|using|start|starting|consider|considering|get|getting|buy|buying|add|adding|drink|drinking) (some |a |an |the |your )?(melatonin|ibuprofen|paracetamol|acetaminophen|aspirin|antibiotics?|antidepressants?|sleeping pills?|sleep aids?|supplements?|medication|medicine|painkillers?|magnesium|vitamin [a-z]\d*|ashwagandha|cbd|antihistamines?)\b/,
  /\b(i (can )?diagnose|my diagnosis|your diagnosis|this is (probably |likely |possibly )?(a sign of|caused by|due to) (an? )?(disease|disorder|infection|deficiency|condition))\b/,
  /\b(prescribe|prescribed|i prescribe)\b/,
];

export function screenModelReply(text: string): { ok: boolean } {
  const t = normalize(text);
  return { ok: !any(BAD_REPLY, t) };
}

/**
 * The part of a streaming reply that may be shown. The last `holdBack` characters are kept back (and never cut mid-word) so that a phrase the guard
 * would reject is not on screen for even one frame before it is caught. Once the reply is complete the whole text is shown.
 */
export function visiblePrefix(acc: string, done: boolean, holdBack = 48): string {
  if (done || acc.length <= holdBack) return done ? acc : '';
  const cut = acc.length - holdBack;
  const sp = acc.lastIndexOf(' ', cut);
  const nl = acc.lastIndexOf('\n', cut);
  const at = Math.max(sp, nl);
  return at > 0 ? acc.slice(0, at) : '';
}

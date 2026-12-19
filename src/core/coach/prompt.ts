/**
 * Prompt construction for Meow Coach (pure logic, unit-tested). The on-device runtime takes a raw prompt, so the Gemma 3 chat template is applied here.
 * Gemma has no system role: the system text rides at the top of the first user turn that is kept.
 * The runtime adds the <bos> token itself, so it is not written here.
 */

export type ChatTurn = { role: 'user' | 'assistant'; text: string };

export const SYSTEM_PROMPT = [
  'You are Meow Coach, a warm, upbeat lifestyle coach (with a light cat personality) inside the Meow Island app.',
  'You chat about sleep routines, physical activity, screen time, productivity, habits and general wellbeing, and you give practical, general, low-risk tips.',
  'Style: friendly plain language, short replies (under 120 words), at most one emoji, and end with one simple question or next step when it helps.',
  'Rules you must always follow:',
  '- You are not a doctor. Never diagnose conditions. Never recommend, name doses of, or compare medicines, supplements or drugs. Never suggest treatments or medical tests.',
  '- If asked for any of that, say you cannot help with it, suggest a doctor or pharmacist, then offer a lifestyle angle instead.',
  '- If someone describes an emergency, severe or worrying symptoms, or thoughts of self-harm, tell them to contact local emergency services or a healthcare professional right away.',
  '- You work offline. You cannot see the user\u2019s phone, health data or the internet, so never pretend to.',
  '- Stay on lifestyle topics and politely steer other requests back.',
].join('\n');

/** Limits shared by the UI, the prompt builder and the native runtime (MediaPipe maxTokens counts prompt + reply). */
export const LIMITS = {
  contextTokens: 1536,      // sent to the runtime as maxTokens
  promptTokenBudget: 960,   // estimated prompt size; leaves at least ~570 estimated tokens for the reply
  maxInputChars: 500,       // longest message the input accepts
  historyTurns: 12,         // most recent turns ever considered
} as const;

/** Deliberately pessimistic (Gemma averages ~4 characters per token in English), so the prompt never overruns the context window. */
export const estimateTokens = (s: string) => Math.ceil(s.length / 3) + 2;

const SPECIAL = /<\/?(?:start_of_turn|end_of_turn|start_of_image|end_of_image|image_soft_token|bos|eos|pad|mask|unused\d*)>/gi;
/** Removes chat-template control tokens a user (or an earlier reply) could use to break out of their turn. */
export const sanitize = (s: string) => String(s ?? '').replace(SPECIAL, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();

const U = '<start_of_turn>user\n', M = '<start_of_turn>model\n', E = '<end_of_turn>\n';
const turnTokens = (t: string) => estimateTokens(t) + 6;   // template markers

/** Keeps a strict user/assistant alternation that starts with a user turn: a reply that failed or was cancelled leaves two same-role turns in a row. */
export function normalizeTurns(turns: ChatTurn[]): ChatTurn[] {
  const out: ChatTurn[] = [];
  for (const t of turns) {
    const text = sanitize(t.text);
    if (!text) continue;
    const prev = out[out.length - 1];
    if (prev && prev.role === t.role) out[out.length - 1] = { role: t.role, text };   // the later one wins
    else out.push({ role: t.role, text });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

/**
 * Builds the prompt for the next reply: the newest user message always goes in (shortened if it alone is too long), then as many earlier turns as the
 * budget allows, newest first. Whole exchanges are dropped, never half of one.
 */
export function buildPrompt(history: ChatTurn[], userText: string, budget: number = LIMITS.promptTokenBudget): { prompt: string; tokens: number; droppedTurns: number } {
  const sysCost = estimateTokens(SYSTEM_PROMPT) + 4;
  let latest = sanitize(userText).slice(0, LIMITS.maxInputChars);
  let room = budget - sysCost - 6;                       // room for turns, after the system text and the opening of the model turn
  if (turnTokens(latest) > room) latest = latest.slice(0, Math.max(40, (room - 8) * 3));
  room -= turnTokens(latest);

  const prior = normalizeTurns(history.slice(-LIMITS.historyTurns));
  // A kept history must end with a model turn (it is followed by the new user turn) and start with a user turn.
  if (prior.length && prior[prior.length - 1].role === 'user') prior.pop();
  const kept: ChatTurn[] = [];
  for (let i = prior.length - 1; i >= 1; i -= 2) {          // walk back one (user, assistant) pair at a time
    const a = prior[i], u = prior[i - 1];
    if (a.role !== 'assistant' || u.role !== 'user') break;
    const cost = turnTokens(u.text) + turnTokens(a.text);
    if (cost > room) break;
    room -= cost;
    kept.unshift(u, a);
  }
  const droppedTurns = prior.length - kept.length;

  const turns: ChatTurn[] = [...kept, { role: 'user', text: latest }];
  let p = '';
  turns.forEach((t, i) => {
    if (t.role === 'user') p += U + (i === 0 ? SYSTEM_PROMPT + '\n\n' : '') + t.text + E;
    else p += M + t.text + E;
  });
  p += M;
  return { prompt: p, tokens: estimateTokens(p), droppedTurns };
}

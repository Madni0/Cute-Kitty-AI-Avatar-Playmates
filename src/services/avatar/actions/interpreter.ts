// =============================================================
// src/services/avatar/actions/interpreter.ts
// Spoken-command interpretation (Phase 08).
//
// Deterministic, rule-based, no LLM and no code execution. User speech can ONLY
// ever resolve to an action id from the registry plus candidate params, which are
// validated afterwards. Anything not recognised is ordinary conversation.
//
// Natural-language handling:
//   * sentence/clause splitting ("wave hello and tell me a funny story")
//   * polite/filler prefixes ("hey, could you please ...", "I'd like you to ...")
//   * indirect requests ("can you introduce yourself?")
//   * negation ("don't smile") and non-commands ("he waved at me", "what is a wave?")
//   * context: "again", "another one", relative pace, game-mode guard
// =============================================================

import type { InteractionMode } from './registry';

export interface ActionRequest {
  actionId: string;
  params: Record<string, unknown>;
  source: 'speech' | 'ui';
  /** Informational 0..1. */
  confidence: number;
  /** Short phrase that matched (max 100 chars). */
  matched: string;
}

export interface InterpretContext {
  mode: InteractionMode;
  characterName?: string;
  last?: { actionId: string; params: Record<string, unknown> };
}

export interface Interpretation {
  requests: ActionRequest[];
  /** Conversational text left over after removing recognised commands. */
  residual: string;
  /** The user explicitly refused an action ("don't wave"). */
  negated: boolean;
  /** More commands were present than the per-utterance cap. */
  truncated: boolean;
}

export const MAX_UTTERANCE_CHARS = 600;
export const MAX_REQUESTS_PER_UTTERANCE = 3;
const MAX_CLAUSES = 6;

// ---------- normalisation ----------

function normalize(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u00b4`]/g, "'")
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const VERBS =
  'wave|smile|tell|let\'?s|lets|speak|talk|change|be|act|introduce|say|play|give|nod|shake|tilt|stop|zoom|switch|pretend|show|look|clap|slow|teach|go|come|move|start|do|make|read|share';

const CLAUSE_SPLIT = new RegExp(
  `\\s*,\\s*(?:(?:and then|and also|and|then|also)\\s+)?(?=(?:please\\s+)?(?:${VERBS})\\b)` +
    `|\\s+(?:and then|and also|and|then|also|after that)\\s+(?=(?:please\\s+)?(?:${VERBS})\\b)`,
  'i'
);

function splitClauses(raw: string): string[] {
  const sentences = raw
    .split(/[.!?;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const s of sentences) {
    for (const part of s.split(CLAUSE_SPLIT)) {
      if (part && part.trim()) out.push(part.trim());
    }
  }
  return out.slice(0, MAX_CLAUSES);
}

const ENDEARMENTS = ['darling', 'honey', 'babe', 'baby', 'sweetie', 'sweetheart'];

function stripFraming(clause: string, characterName?: string): { text: string; explicit: boolean } {
  let c = normalize(clause);
  let explicit = false;
  const nameNorm = characterName ? normalize(characterName) : '';
  // People address a character by the full name or by one word of it ("Cute Kitty" / "Kitty").
  const nameWords = nameNorm.split(' ').filter((w) => w.length >= 3);

  for (let i = 0; i < 5; i++) {
    const before = c;
    c = c.replace(/^(?:um+|uh+|hmm+|well|so|okay|ok|alright|all right|hey|hi|oh|now|and|but)\b\s*/, '');
    // vocative: "kitty, smile" / "darling wave"
    for (const v of [nameNorm, ...nameWords, ...ENDEARMENTS]) {
      if (v && c.startsWith(v + ' ') && c.length > v.length + 3) {
        c = c.slice(v.length + 1);
        break;
      }
    }
    c = c.replace(
      /^(?:(?:can|could|would|will) you (?:please )?(?:just )?|please |i(?:'d| would) (?:like|love) you to |i want you to |i need you to |you should |you could |why don't you |why dont you |how about you |go ahead and |just |kindly )/,
      () => {
        explicit = true;
        return '';
      }
    );
    c = c.replace(/\s+(?:please|for me|right now|now|thanks|thank you|okay|ok)$/, '');
    if (c === before) break;
  }
  return { text: c.trim(), explicit };
}

// ---------- vocab ----------

const MODE_WORDS: Record<string, InteractionMode> = {
  normal: 'normal',
  regular: 'normal',
  chat: 'normal',
  'normal conversation': 'normal',
  'regular conversation': 'normal',
  storytelling: 'storytelling',
  story: 'storytelling',
  'story time': 'storytelling',
  roleplay: 'roleplay',
  'role play': 'roleplay',
  'role-play': 'roleplay',
  games: 'games',
  game: 'games',
  'game time': 'games',
  learning: 'learning',
  questions: 'learning',
  'question and answer': 'learning',
  entertainment: 'entertainment',
  fun: 'entertainment',
};

const MOOD_SYNONYMS: Record<string, string> = {
  cheerful: 'cheerful', happy: 'cheerful', upbeat: 'cheerful', cheery: 'cheerful', joyful: 'cheerful', bubbly: 'cheerful',
  calm: 'calm', relaxed: 'calm', chill: 'calm', mellow: 'calm', soothing: 'calm',
  playful: 'playful', silly: 'playful',
  serious: 'serious', focused: 'serious',
  gentle: 'gentle', soft: 'gentle', sweet: 'gentle',
  excited: 'excited', energetic: 'excited', lively: 'excited',
  thoughtful: 'thoughtful',
};

const EXPRESSION_WORDS: Record<string, string> = {
  happy: 'happy', happiness: 'happy',
  curious: 'curious', curiosity: 'curious',
  surprised: 'surprised', surprise: 'surprised',
  calm: 'calm',
  excited: 'excited', excitement: 'excited',
  thoughtful: 'thoughtful', pensive: 'thoughtful', thinking: 'thoughtful',
  empathetic: 'empathetic', sympathetic: 'empathetic', understanding: 'empathetic', empathy: 'empathetic',
};

const GAME_WORDS: Record<string, string> = {
  guessing: 'guessing_game',
  'twenty questions': 'twenty_questions',
  '20 questions': 'twenty_questions',
  trivia: 'trivia',
  quiz: 'trivia',
  'word association': 'word_association',
  word: 'word_association',
  'would you rather': 'would_you_rather',
};

// ---------- rules ----------

type Built = { actionId: string; params: Record<string, unknown> }[] | null;

interface Rule {
  name: string;
  re: RegExp;
  /** Group of rules where a bare single word is ambiguous inside games mode. */
  physicalLike?: boolean;
  build: (m: RegExpMatchArray, ctx: InterpretContext) => Built;
}

const one = (actionId: string, params: Record<string, unknown> = {}): Built => [{ actionId, params }];

const RULES: Rule[] = [
  // ----- control: stop speaking (checked before negation so "stop talking" is a command) -----
  {
    name: 'stop',
    re: /^(?:stop|stop it|stop talking|stop speaking|stop that|stop right there|be quiet|quiet|hush|shush|silence|pause|hold on|hold up|wait|wait a second|wait a moment|enough|that's enough|thats enough|that is enough|shut up|cut it out)$/,
    build: () => one('control.stop_speaking'),
  },

  // ----- context: repeat -----
  {
    name: 'repeat',
    re: /^(?:do (?:that|it) again|again|one more time|once more|repeat that|do that one more time)$/,
    build: (_m, ctx) => (ctx.last ? [{ actionId: ctx.last.actionId, params: ctx.last.params }] : null),
  },
  {
    name: 'another',
    re: /^(?:another one|(?:tell|give) (?:me )?(?:another|one more)(?: one)?|one more|another)$/,
    build: (_m, ctx) =>
      ctx.last && ['activity.story', 'activity.joke', 'activity.fun_fact'].includes(ctx.last.actionId)
        ? [{ actionId: ctx.last.actionId, params: ctx.last.params }]
        : null,
  },

  // ----- conversation mode -----
  {
    name: 'mode-back-to-normal',
    re: /^(?:back to (?:normal|regular)(?: mode| conversation| chat)?|go back to (?:normal|regular)(?: mode| conversation| chat)?|normal mode|(?:let's|lets|let us) (?:go back to|get back to|return to) (?:a |our )?(?:normal|regular)(?: mode| conversation| chat)?|(?:stop|end|quit|finish) (?:the |this )?(?:game|story|roleplay|role play|pretending|pretend)|(?:let's|lets|let us) (?:stop|end) (?:the |this )?(?:game|story|roleplay|role play|pretending))$/,
    build: () => one('mode.set', { mode: 'normal' }),
  },
  {
    name: 'mode-switch',
    re: /^(?:switch|change|go|move|get|set)(?: back)? (?:to|into|over to) (?:the |a |an )?([a-z' -]{3,30}?)(?: mode| time| conversation)?$/,
    build: (m) => {
      const mode = MODE_WORDS[m[1].trim()];
      return mode ? one('mode.set', { mode }) : null;
    },
  },
  {
    name: 'mode-enter',
    re: /^(?:enter|start|begin|activate|use|turn on|switch on) (?:the |a |an )?(storytelling|story|roleplay|role play|role-play|learning|games?|entertainment|normal|regular) mode$/,
    build: (m) => {
      const mode = MODE_WORDS[m[1]];
      return mode ? one('mode.set', { mode }) : null;
    },
  },
  {
    name: 'mode-learning',
    re: /^(?:teach me|let's learn|lets learn|i want to learn|i'd like to learn|i would like to learn|i wanna learn)(?: something| about .{3,60}| how .{3,60})?$/,
    build: () => one('mode.set', { mode: 'learning' }),
  },

  // ----- pace -----
  {
    name: 'pace-verb',
    re: /^(?:speak|talk|say it|say that|go|read|move)(?: (?:a bit|a little bit|a little|a lot|much|way|even|much more|more))* (slower|slowly|faster|quicker|quickly)$/,
    build: (m) => one('voice.pace', { pace: /slow/.test(m[1]) ? 'slower' : 'faster' }),
  },
  {
    name: 'pace-phrase',
    re: /^(?:(slow down|slow it down|slow down a bit)|(speed up|speed it up|hurry up))$/,
    build: (m) => one('voice.pace', { pace: m[1] ? 'slower' : 'faster' }),
  },
  {
    name: 'pace-bare',
    re: /^(?:a (?:bit|little|touch) |even |much |way )?(slower|faster)$/,
    build: (m) => one('voice.pace', { pace: m[1] }),
  },
  {
    name: 'pace-normal',
    re: /^(?:(?:use|speak at|talk at|go at|go back to|return to|revert to|back to) (?:a )?(?:normal|regular|usual) (?:speed|pace)|speak normally|talk normally)$/,
    build: () => one('voice.pace', { pace: 'normal' }),
  },

  // ----- mood -----
  {
    name: 'mood-explicit',
    re: /^(?:change|switch|set|shift|adjust)(?: your| the)? (?:mood|tone|vibe|attitude)(?: to| into| so it is| so it's)? (?:be )?(?:a bit |a little |more |much more |really |very )?([a-z]+)$/,
    // Unknown words are passed through on purpose: validation rejects them visibly.
    build: (m) => one('mood.set', { mood: MOOD_SYNONYMS[m[1]] ?? m[1] }),
  },
  {
    name: 'mood-implicit',
    re: /^(?:be|act|sound|get|become|feel|stay|remain|try to be|try being)(?: a bit| a little| more| much more| really| so| very)* (cheerful|calm|playful|serious|gentle|excited|thoughtful|happy|relaxed|upbeat|chill|cheery|silly|soft|sweet|energetic|lively|mellow|soothing|focused|joyful|bubbly)$/,
    build: (m) => one('mood.set', { mood: MOOD_SYNONYMS[m[1]] }),
  },
  {
    name: 'mood-phrase',
    re: /^(?:(cheer up)|(calm down)|(lighten up))$/,
    build: (m) => one('mood.set', { mood: m[1] ? 'cheerful' : m[2] ? 'calm' : 'playful' }),
  },

  // ----- expression -----
  {
    name: 'smile',
    physicalLike: true,
    re: /^(?:smile(?: at me| a little| a bit| more| bigger| wider| for the camera| for us)*|(?:give|show|flash|make)(?: me| us)? (?:a |your )?(?:big |nice |warm |little |small |bright )?smile|put on a smile|let me see (?:you |your )?(?:a )?smile(?:ing)?)$/,
    build: () => one('expression.set', { expression: 'smiling' }),
  },
  {
    name: 'look-expression',
    physicalLike: true,
    re: /^(?:look|seem|appear) (?:a bit |a little |more |very |really |so )?(happy|curious|surprised|calm|excited|thoughtful|empathetic|sympathetic|understanding|pensive|thinking)$/,
    build: (m) => one('expression.set', { expression: EXPRESSION_WORDS[m[1]] }),
  },
  {
    name: 'make-face',
    physicalLike: true,
    re: /^(?:make|pull|do) (?:a |an )(happy|curious|surprised|excited|thoughtful|empathetic|calm) (?:face|expression|look)$/,
    build: (m) => one('expression.set', { expression: EXPRESSION_WORDS[m[1]] }),
  },
  {
    name: 'show-feeling',
    physicalLike: true,
    re: /^show (?:me )?(?:some |a bit of )?(surprise|curiosity|excitement|happiness|empathy)$/,
    build: (m) => one('expression.set', { expression: EXPRESSION_WORDS[m[1]] }),
  },

  // ----- gestures -----
  {
    name: 'wave',
    physicalLike: true,
    re: /^(?:wave(?: at me| to me| at us| back)?(?: (?:hello|hi|hey|goodbye|bye|good bye|farewell))?|(?:give|do)(?: me| us)? (?:a |your )?(?:little |quick |big |friendly )?wave(?: hello| hi| goodbye| bye)?|say (?:hello|hi|hey|goodbye|bye) and wave|wave and say (?:hello|hi|hey|goodbye|bye))$/,
    build: (m) => {
      const t = m[0];
      const out: { actionId: string; params: Record<string, unknown> }[] = [{ actionId: 'gesture.wave', params: {} }];
      if (/goodbye|bye|good bye|farewell/.test(t)) out.push({ actionId: 'greeting.goodbye', params: {} });
      else if (/hello|\bhi\b|hey/.test(t)) out.push({ actionId: 'greeting.hello', params: {} });
      return out;
    },
  },
  {
    name: 'thumbs-up',
    physicalLike: true,
    re: /^(?:give(?: me| us)? a thumbs up|thumbs up|show(?: me)? a thumbs up|put your thumb up)$/,
    build: () => one('gesture.thumbs_up'),
  },
  {
    name: 'clap',
    physicalLike: true,
    re: /^(?:clap(?: your hands| for me| for us)?|give(?: me| us)? a(?: round of)? (?:clap|applause)|applaud(?: me)?)$/,
    build: () => one('gesture.clap'),
  },

  // ----- head -----
  {
    name: 'nod',
    physicalLike: true,
    re: /^(?:nod(?: your head)?(?: yes| for me)?(?: if .{3,40})?|say yes with your head)$/,
    build: () => one('head.move', { movement: 'nod' }),
  },
  {
    name: 'shake-head',
    physicalLike: true,
    re: /^(?:shake your head(?: no)?|shake head|shake no)$/,
    build: () => one('head.move', { movement: 'shake' }),
  },
  {
    name: 'tilt-head',
    physicalLike: true,
    re: /^(?:tilt your head(?: a bit| a little| to the side)?|tilt head|cock your head)$/,
    build: () => one('head.move', { movement: 'tilt' }),
  },

  // ----- greetings -----
  {
    name: 'say-hello',
    re: /^(?:say (?:hello|hi|hey)(?: to me| again| to us)?|greet me|give me a greeting|welcome me)$/,
    build: () => one('greeting.hello'),
  },
  {
    name: 'say-goodbye',
    re: /^(?:say (?:goodbye|bye|good bye|farewell)(?: to me| to us)?|bid me farewell|give me a goodbye)$/,
    build: () => one('greeting.goodbye'),
  },

  // ----- activities -----
  {
    name: 'introduce',
    re: /^(?:introduce yourself(?: to me)?|tell me about yourself|tell me something about yourself|who are you|what is your name|what's your name|tell me who you are|describe yourself|say something about yourself)$/,
    build: () => one('activity.introduce'),
  },
  {
    name: 'story',
    re: /^(?:(?:tell|read|narrate|share|give|spin)(?: me| us)? (?:a|an|another|one more|a new) (?:[a-z]+ ){0,3}?(?:story|tale|bedtime story|fairy tale)|(?:i want|i'd like|i would like) to hear (?:a|an) (?:[a-z]+ ){0,3}?(?:story|tale)|story time)(?: about (.{3,80}))?$/,
    build: (m) => one('activity.story', m[1] ? { topic: m[1] } : {}),
  },
  {
    name: 'joke',
    re: /^(?:(?:tell|give|crack|share)(?: me| us)? (?:a|another|one more|some) (?:[a-z]+ ){0,2}?jokes?|make me laugh|say something funny|tell me something funny|cheer me up|(?:i want|i'd like|i would like) to hear a joke)$/,
    build: () => one('activity.joke'),
  },
  {
    name: 'fun-fact',
    re: /^(?:tell|teach|share|show)(?: me| us)? (?:something|a fact|a fun fact|an interesting fact|a random fact|one fun fact)(?: (?:interesting|cool|fun|new|amazing|surprising|neat|fascinating|random))?$/,
    build: () => one('activity.fun_fact'),
  },
  {
    name: 'game-named',
    re: /^(?:(?:let's|lets|let us|can we|shall we|we should|how about we|do you want to|wanna|want to|i want to|i'd like to) )?(?:play|do|have) (twenty questions|20 questions|trivia|word association|would you rather)$/,
    build: (m) => one('activity.game', { game: GAME_WORDS[m[1]] }),
  },
  {
    name: 'game',
    re: /^(?:(?:let's|lets|let us|can we|shall we|we should|how about we|do you want to|wanna|want to|i want to|i'd like to) )?(?:play|start|have|do)(?: a| an| another| some| the)?(?: (?:fun|quick|little|new|simple|cool|good))* (?:(guessing|word association|word|would you rather|trivia|quiz|twenty questions|20 questions) )?(?:game|games|quiz)$/,
    build: (m) => one('activity.game', m[1] && GAME_WORDS[m[1]] ? { game: GAME_WORDS[m[1]] } : {}),
  },
  {
    name: 'roleplay',
    re: /^(?:(?:(?:let's|lets|let us|can we|shall we|how about we|i want us to|i'd like us to|we should|why don't we|why dont we) )?(?:pretend|roleplay|role play|role-play|act out|act like)(?: that)?(?: (?:we are in|we are|we're in|we're|we were|we'd be|you are|you're|i am|i'm in|i'm|it's|it is))?|(?:(?:let's|lets|let us|can we|shall we|how about we) )?imagine(?: that)? (?:we are in|we are|we're in|we're|you are|you're))(?: (.{3,120}))?$/,
    build: (m) => one('activity.roleplay', m[1] ? { scenario: m[1] } : {}),
  },

  // ----- camera view -----
  {
    name: 'zoom-in',
    physicalLike: true,
    re: /^(?:zoom in(?: a bit| a little)?|come closer|move closer|get closer|closer|step closer)$/,
    build: () => one('view.camera', { zoom: 'in' }),
  },
  {
    name: 'zoom-out',
    physicalLike: true,
    re: /^(?:zoom out(?: a bit| a little)?|move back|step back|go back a bit|further away|back up|get further away)$/,
    build: () => one('view.camera', { zoom: 'out' }),
  },
  {
    name: 'zoom-reset',
    physicalLike: true,
    re: /^(?:reset (?:the |your )?(?:view|camera|zoom|framing)|normal view|default view|back to normal view)$/,
    build: () => one('view.camera', { zoom: 'reset' }),
  },
];

// Negation: "don't smile", "no more jokes", "stop smiling". Never a command.
const NEGATION =
  /^(?:(?:do not|don't|dont|never|no need to|quit|stop)\s+(?:you\s+)?(?:from\s+)?(?:the\s+)?(?:waving|wave|smiling|smile|nodding|nod|clapping|clap|laughing|joking|telling|pretending|playing|changing|being)\b|no (?:more )?(?:jokes|stories|games|waving|smiling|nodding|clapping|pretending))/;

const ORDERED_RULES: Rule[] = [
  RULES[0], // stop
  { name: '__neg', re: NEGATION, build: () => null },
  ...RULES.slice(1),
];

// ---------- main ----------

export function interpretUtterance(text: string, ctx: InterpretContext): Interpretation {
  const empty: Interpretation = { requests: [], residual: '', negated: false, truncated: false };
  if (typeof text !== 'string') return empty;
  // eslint-disable-next-line no-control-regex
  const raw = text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (!raw) return empty;
  // Long free text is conversation, not a command (also bounds regex work).
  if (raw.length > MAX_UTTERANCE_CHARS) return { ...empty, residual: raw.slice(0, MAX_UTTERANCE_CHARS) };

  const requests: ActionRequest[] = [];
  const residual: string[] = [];
  let negated = false;
  let truncated = false;

  for (const clause of splitClauses(raw)) {
    const { text: c, explicit } = stripFraming(clause, ctx.characterName);
    if (!c) {
      residual.push(clause);
      continue;
    }
    const wordCount = c.split(' ').length;
    const bare = wordCount === 1 && !explicit;

    let handled = false;
    let isNegated = false;

    // Order matters: "stop" first (so "stop talking" is a command), then negation
    // (so "stop smiling" / "don't wave" is a refusal), then everything else.
    for (const rule of ORDERED_RULES) {
      const m = c.match(rule.re);
      if (!m) continue;
      if (rule.name === '__neg') {
        isNegated = true;
        handled = true;
        break;
      }
      // Context guard: during a game a one-word utterance ("smile", "closer", "nod") is far more likely
      // a guess than a command. Require an explicit request frame ("please smile", "can you nod").
      if (rule.physicalLike && ctx.mode === 'games' && bare) continue;

      const built = rule.build(m, ctx);
      if (!built) continue;

      const confidence = rule.name === 'repeat' || rule.name === 'another' ? 0.7 : bare ? 0.8 : explicit ? 0.95 : 0.9;
      for (const b of built) {
        const dup = requests.some((r) => r.actionId === b.actionId && JSON.stringify(r.params) === JSON.stringify(b.params));
        if (dup) continue;
        if (requests.length >= MAX_REQUESTS_PER_UTTERANCE) {
          truncated = true;
          continue;
        }
        requests.push({ actionId: b.actionId, params: b.params, source: 'speech', confidence, matched: c.slice(0, 100) });
      }
      handled = true;
      break;
    }

    if (isNegated) negated = true;
    if (!handled) residual.push(clause);
  }

  return { requests, residual: residual.join(' ').trim(), negated, truncated };
}

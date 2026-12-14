// Leaderboard name check. Names are shown to every player (kids included), so this errs on blocking.
// Steps: allowed characters only, then undo look-alike spellings (f.u.c.k, sh1t, fuuuck, b!tch) and look
// for blocked words. Words that hide inside ordinary ones (ass in "Assault", tit in "Titan") only count
// as a whole word. Anything that slips through can be hidden with POST /v1/leaderboard/hide.

export const NAME_MIN = 3;
export const NAME_MAX = 16;

// Blocked anywhere in the name, even inside other letters or with spaces and dots between them.
const ANYWHERE = [
  'fuck', 'fuk', 'fck', 'fuq', 'phuk', 'phuck', 'motherf', 'shit', 'cunt', 'bitch', 'biatch', 'btch', 'nigg',
  'niga', 'nigr', 'negro', 'fag', 'slut', 'whore', 'cock', 'dick', 'pussy', 'penis', 'vagin', 'rape', 'rapist',
  'nazi', 'hitler', 'heil', 'kkk', 'retard', 'tranny', 'dyke', 'kike', 'chink', 'gook', 'wetback', 'beaner',
  'wank', 'twat', 'porn', 'jizz', 'jiz', 'dildo', 'boob', 'molest', 'pedo', 'killyourself', 'kys', 'suicide',
  'bastard', 'bollock', 'bugger', 'douche', 'semen', 'orgasm', 'horny', 'nude', 'naked', 'sexy', 'blowjob',
  'handjob', 'testicle', 'scrotum', 'clit', 'anus', 'butthole', 'asshole', 'ashole', 'arsehole', 'dumbass',
  'jackass', 'fatass', 'badass', 'smartass', 'stupid', 'idiot', 'moron', 'loser', 'ugly', 'kill', 'murder',
  'terrorist', 'isis', 'jihad', 'gay', 'lesbo', 'homo', 'queer', 'spaz', 'cripple', 'midget', 'gypsy', 'coon',
  'darkie', 'paki', 'raghead', 'towelhead', 'jap', 'injun', 'redskin', 'squaw', 'hooker', 'pimp', 'stfu', 'gtfo',
  'wtf', 'milf', 'thot', 'simp', 'poop', 'piss', 'weed', 'cocaine', 'drunk',
];
// Blocked only as a whole word, because they sit inside ordinary words (Assault, Titan, Shoe, Speed, Farther).
const WHOLE_WORD = [
  'ass', 'arse', 'tit', 'tits', 'titty', 'hoe', 'hoes', 'sex', 'cum', 'anal', 'spic', 'spick', 'butt', 'nut',
  'nuts', 'balls', 'die', 'dumb', 'fat', 'sus', 'cuck', 'nob', 'knob', 'pee', 'fart', 'crap', 'hell', 'damn',
  'meth', 'lmao', 'lmfao', 'omfg',
];
// Real words that contain a blocked word; removed before checking.
const ALLOWED_WORDS = [
  'peacock', 'hancock', 'hitchcock', 'cockpit', 'cockatoo', 'cockatiel', 'shuttlecock', 'dickens', 'dickson',
  'scunthorpe', 'shitake', 'skill', 'killian', 'japan', 'raccoon', 'cocoon', 'tycoon', 'torpedo', 'grape',
  'drape', 'scrape', 'trapeze', 'therapist', 'montenegro', 'simpson', 'uranus', 'janus', 'homer', 'homework', 'basement',
];

const LEET = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', '$': 's', '!': 'i', '|': 'l', '+': 't', '€': 'e' };
// 1 and | can stand for i or l, so a name is checked both ways.
const deleet = (s, one = 'i') => s.toLowerCase().replace(/[0-9@$!|+€]/g, c => (c === '1' || c === '|') ? one : LEET[c] ?? c);
const stripAllowed = s => ALLOWED_WORDS.reduce((out, w) => out.split(w).join('_'), s);
// A word as a pattern that also matches stretched spellings: "fuck" matches "fuuuck", "boob" needs two o's.
const stretch = w => w.match(/(.)\1*/g).map(run => run.length > 1 ? `${run[0]}{${run.length},}` : `${run}+`).join('');
const ANYWHERE_RE = new RegExp(ANYWHERE.map(stretch).join('|'));
const WHOLE_RE = new RegExp(`^(?:${WHOLE_WORD.map(stretch).join('|')})$`);

/** Trims and tidies a typed name. Returns the cleaned name or {error} (shown to the player). */
export function checkName(raw) {
  if (typeof raw !== 'string') return { error: 'Type a name.' };
  const name = raw.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (name.length < NAME_MIN) return { error: `Use at least ${NAME_MIN} characters.` };
  if (name.length > NAME_MAX) return { error: `Use ${NAME_MAX} characters or fewer.` };
  if (!/^[A-Za-z0-9 ._-]+$/.test(name)) return { error: 'Use letters, numbers, spaces, dots, dashes or underscores.' };
  if (!/[A-Za-z]/.test(name)) return { error: 'Use at least one letter.' };
  if (blocked(name)) return { error: 'Pick a different name.' };
  return { name };
}

export function blocked(name) {
  return blockedAs(name, 'i') || blockedAs(name, 'l');
}

function blockedAs(name, one) {
  // Words as typed, split at spaces, dots, dashes, underscores and lower-to-upper case changes (BigAss).
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[\s._-]+/).map(w => deleet(w, one).replace(/[^a-z]/g, ''));
  if (words.some(w => WHOLE_RE.test(w))) return true;
  // The whole name run together, so "f u c k" and "f.u.c.k" match too.
  return ANYWHERE_RE.test(stripAllowed(deleet(name, one).replace(/[^a-z]/g, '')));
}

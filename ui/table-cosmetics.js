// Purely visual. No game object, deck, card, event or engine RNG belongs here.
const PREF = 'optcg.table-kit.v1';
const LAST = 'optcg.table-kit.last-mat.v1';
const LAST_OPP = 'optcg.table-kit.last-opponent.v1';
const MATS = ['hancock', 'sanji', 'nami', 'luffy', 'zoro', 'robin', 'ace'];
const ART_SLEEVES = ['luffy', 'manga', 'crew', 'zoro', 'law', 'ace', 'chopper'];
const SLEEVES = [...ART_SLEEVES, 'classic']; // Classic is opt-in by a human, never auto-assigned.
let previousMat, previousOpponent;

export function normalizeKitPreference(raw) {
  return {mat: MATS.includes(raw?.mat) ? raw.mat : 'random', sleeve: SLEEVES.includes(raw?.sleeve) ? raw.sleeve : 'luffy'};
}
function localStore() { try { return globalThis.localStorage; } catch { return null; } }
function read(store, key) { try { return store?.getItem(key); } catch { return null; } }
function write(store, key, value) { try { store?.setItem(key, value); } catch { /* private browsing */ } }
function parse(value) { try { return JSON.parse(value); } catch { return null; } }
export function readTableKit(storage = localStore()) { return normalizeKitPreference(parse(read(storage, PREF))); }

function pick(ids, ...except) {
  const pool = ids.filter(id => !except.includes(id));
  // Use a separate source of randomness, not a shuffle or seed from the game.
  const entropy = new Uint32Array(1);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(entropy);
  else entropy[0] = Date.now();
  return pool[entropy[0] % pool.length];
}
// Safe for a Node server or a Peer host. Send this result, never 'random', to both seats.
export function resolvePublicKit(raw, previous) {
  const {mat, sleeve} = normalizeKitPreference(raw);
  return Object.freeze({mat: mat === 'random' ? pick(MATS, previous) : mat, sleeve});
}
function resolved(raw) { return MATS.includes(raw?.mat) && SLEEVES.includes(raw?.sleeve); }

// Capture once at Board construction. Never use a redraw, seat swap or preference edit to reroll.
export function mountTableKit(element, {me = 0, kits, mode, preview = false} = {}) {
  let pair, source;
  if (Array.isArray(kits) && kits.length === 2 && resolved(kits[0]) && resolved(kits[1])) {
    pair = [resolvePublicKit(kits[0]), resolvePublicKit(kits[1])];
    source = 'public';
  } else {
    const storage = localStore();
    const last = read(storage, LAST);
    const local = resolvePublicKit(readTableKit(storage), MATS.includes(last) ? last : previousMat);
    const prior = parse(read(storage, LAST_OPP));
    const other = resolved(prior) ? prior : previousOpponent;
    const opponent = Object.freeze({mat: pick(MATS, local.mat, other?.mat), sleeve: pick(ART_SLEEVES, local.sleeve, other?.sleeve)});
    pair = me === 1 ? [opponent, local] : [local, opponent];
    source = mode === 'online' ? 'local-fallback' : 'local';
    if (!preview) {
      previousMat = local.mat; previousOpponent = opponent;
      write(storage, LAST, local.mat); write(storage, LAST_OPP, JSON.stringify(opponent));
    }
  }
  Object.assign(element.dataset, pair[me], {kitSource: source});
  return Object.freeze(pair);
}

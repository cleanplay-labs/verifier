// CleanPlay Labs Independent Verifier — Pure Game Verification Engines (All 12 Games)
// Bit-for-bit aligned with CleanPlay Labs production server specifications.
// Zero DOM / zero network side effects inside verification functions.

import { sha256Bytes, sha256Hex, hmacSha256Hex, bytesToHex, hexToBytes } from './crypto.js';

export const DRAND_CHAIN_HASH = '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971';
export const DRAND_GENESIS_SEC = 1692803367;
export const DRAND_PERIOD_SEC = 3;
export const DRAND_RELAYS = Object.freeze([
  'api.drand.sh',
  'api2.drand.sh',
  'api3.drand.sh',
  'drand.cloudflare.com',
]);

export const HEX64 = /^[0-9a-f]{64}$/;
export const SUITS = Object.freeze(['S', 'H', 'D', 'C']);
export const RANKS = Object.freeze(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']);
export const SUIT_GLYPH = Object.freeze({ S: '♠', H: '♥', D: '♦', C: '♣' });

/** 주소는 4곳 목록에서만 만든다. 대조에 답한 곳이 없으면 지난 라운드가 빨리 열리는 cloudflare. */
export function drandPublicUrl(drandRound, relay) {
  const host = DRAND_RELAYS.includes(relay) ? relay : 'drand.cloudflare.com';
  return `https://${host}/${DRAND_CHAIN_HASH}/public/${drandRound}`;
}

export function mutateOneHexChar(hex, index) {
  const s = String(hex);
  if (!s.length) return { value: '', index: 0, from: '', to: '' };
  const at = Number.isInteger(index) ? ((index % s.length) + s.length) % s.length : Math.floor(s.length / 2);
  const from = s[at];
  const to = from.toLowerCase() === 'a' ? 'b' : 'a';
  return { value: s.slice(0, at) + to + s.slice(at + 1), index: at, from, to };
}

export async function verifyDrandBeaconSignature(randomness, signatureHex, opts = {}) {
  if (!HEX64.test(String(randomness)) || !/^[0-9a-f]{96}$/.test(String(signatureHex))) return false;
  const { bytes } = await sha256Bytes(hexToBytes(signatureHex), opts);
  return bytesToHex(bytes) === randomness;
}

/* ============================================================================
 * 1. BACCARAT (60s drand)
 * URL: #game=baccarat&round=YYYYMMDDHHMM&drand=<int>&randomness=<hex64>
 * ============================================================================ */

function isRealMinute(year, month, day, hour, minute) {
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return month >= 1 && month <= 12 && day >= 1 && day <= days && hour <= 23 && minute <= 59;
}

function daysSinceEpoch(year, month, day) {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  return era * 146097 + yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear - 719468;
}

export function baccaratDrandRoundOf(roundId) {
  const match = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(String(roundId || '').trim());
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  if (!isRealMinute(year, month, day, hour, minute)) return null;
  const settleSec = daysSinceEpoch(year, month, day) * 86400 + hour * 3600 + minute * 60;
  // 게임의 약속 라운드 = 확정 6초 전(그 회차의 54초)에 발행되는 drand. 2026.12.24 03:27 게임 재기동부터(그 전 회차는 3초 전).
  const round = (settleSec - 6 - DRAND_GENESIS_SEC) / DRAND_PERIOD_SEC + 1;
  return Number.isInteger(round) && round >= 1 ? round : null;
}

function baccaratCardValue(card) {
  const rank = card.slice(1);
  if (rank === 'A') return 1;
  if (rank === '10' || rank === 'J' || rank === 'Q' || rank === 'K') return 0;
  return Number(rank);
}

function baccaratCardOrderNumber(card) {
  const rank = card.slice(1);
  const idx = RANKS.indexOf(rank);
  return idx >= 0 ? idx + 1 : 0;
}

function baccaratHandTotal(cards) {
  return cards.reduce((s, c) => s + baccaratCardValue(c), 0) % 10;
}

function baccaratBankerDraws(bankerTotal, playerThirdValue) {
  if (playerThirdValue === null) return bankerTotal <= 5;
  const t = playerThirdValue;
  if (bankerTotal <= 2) return true;
  if (bankerTotal === 3) return t !== 8;
  if (bankerTotal === 4) return t >= 2 && t <= 7;
  if (bankerTotal === 5) return t >= 4 && t <= 7;
  if (bankerTotal === 6) return t >= 6 && t <= 7;
  return false;
}

export function playBaccaratSixCards(sixCards) {
  const [p1, b1, p2, b2, p3, b3] = sixCards;
  const playerCards = [p1, p2];
  const bankerCards = [b1, b2];
  const playerTotal = baccaratHandTotal(playerCards);
  const bankerTotal = baccaratHandTotal(bankerCards);
  const natural = playerTotal >= 8 || bankerTotal >= 8;
  const playerDrew = !natural && playerTotal <= 5;
  if (playerDrew) playerCards.push(p3);
  const thirdValue = playerDrew ? baccaratCardValue(p3) : null;
  const bankerDrew = !natural && baccaratBankerDraws(bankerTotal, thirdValue);
  if (bankerDrew) bankerCards.push(b3);
  const playerScore = baccaratHandTotal(playerCards);
  const bankerScore = baccaratHandTotal(bankerCards);
  let winner = 'T';
  if (playerScore > bankerScore) winner = 'P';
  if (bankerScore > playerScore) winner = 'B';
  const winnerLabel = winner === 'P' ? '플레이어 승 (Player)' : winner === 'B' ? '뱅커 승 (Banker)' : '타이 무승부 (Tie)';
  const parity = (card) => (baccaratCardOrderNumber(card) % 2 === 1 ? '홀' : '짝');
  return {
    playerCards,
    bankerCards,
    playerScore,
    bankerScore,
    natural,
    playerDrew,
    bankerDrew,
    winner,
    winnerLabel,
    cardParity: { P1: parity(p1), B1: parity(b1), P2: parity(p2), B2: parity(b2) },
  };
}

export async function verifyBaccarat({ round, drand, randomness }, opts = {}) {
  const roundId = String(round ?? '').trim();
  const drandRound = Number(String(drand ?? '').trim());
  const rand = String(randomness ?? '').trim().toLowerCase();
  const promisedDrand = baccaratDrandRoundOf(roundId);
  if (promisedDrand === null) return { ok: false, error: '회차 번호(round)는 12자리 YYYYMMDDHHMM 형식이어야 합니다.' };
  if (!Number.isSafeInteger(drandRound) || drandRound < 1) return { ok: false, error: 'drand 번호는 1 이상의 정수여야 합니다.' };
  if (!HEX64.test(rand)) return { ok: false, error: '난수(randomness)는 64자리 16진수여야 합니다.' };

  const drandRoundMatches = drandRound === promisedDrand;
  const seed = `ROUND:${roundId}|DRAND:${drandRound}|RANDOMNESS:${rand}`;
  const { hex: hash, method } = await sha256Hex(seed, opts);
  const deck = SUITS.flatMap((s) => RANKS.map((r) => s + r));
  const slots = ['P1', 'B1', 'P2', 'B2', 'P3', 'B3'];
  const steps = slots.map((slot, i) => {
    const hexChunk = hash.slice(8 * i, 8 * i + 8);
    const uint32 = parseInt(hexChunk, 16);
    const remaining = 52 - i;
    const pickIndex = uint32 % remaining;
    const [card] = deck.splice(pickIndex, 1);
    return { slot, hexChunk, uint32, remaining, pickIndex, card };
  });
  const sixCards = steps.map((s) => s.card);
  const outcome = playBaccaratSixCards(sixCards);
  return {
    ok: drandRoundMatches,
    game: 'baccarat',
    method,
    roundId,
    drandRound,
    promisedDrand,
    drandRoundMatches,
    randomness: rand,
    drandUrl: drandPublicUrl(drandRound),
    seed,
    hash,
    steps,
    sixCards,
    outcome,
    warning: drandRoundMatches ? null : `약속된 drand 번호는 #${promisedDrand}이지만 입력값은 #${drandRound}입니다.`,
  };
}

/* ============================================================================
 * 2. LADDER (60s drand)
 * URL: #game=ladder&round=<int>&drand=<int>&randomness=<hex64>
 * ============================================================================ */

export function ladderDrandRoundFor(roundNo) {
  return Math.floor((roundNo * 60 + 54 - DRAND_GENESIS_SEC) / DRAND_PERIOD_SEC) + 1;
}

const LADDER_COMBO_LABEL = Object.freeze({
  L3E: '좌출 · 3줄 · 짝',
  L4O: '좌출 · 4줄 · 홀',
  R3O: '우출 · 3줄 · 홀',
  R4E: '우출 · 4줄 · 짝',
});

export async function verifyLadder({ round, drand, randomness }, opts = {}) {
  const roundNo = Number(String(round ?? '').trim());
  const drandRound = Number(String(drand ?? '').trim());
  const rand = String(randomness ?? '').trim().toLowerCase();
  if (!Number.isSafeInteger(roundNo) || roundNo < 0) return { ok: false, error: '회차 번호(round)는 0 이상의 정수여야 합니다.' };
  if (!Number.isSafeInteger(drandRound)) return { ok: false, error: 'drand 번호는 정수여야 합니다.' };
  if (!HEX64.test(rand)) return { ok: false, error: '난수(randomness)는 64자리 16진수여야 합니다.' };

  const promisedDrand = ladderDrandRoundFor(roundNo);
  const drandRoundMatches = drandRound === promisedDrand;
  const seed = `LADDER-V1:${roundNo}:${drandRound}:${rand}`;
  const { hex: digestHex, method } = await sha256Hex(seed, opts);
  const b0 = parseInt(digestHex.slice(0, 2), 16);
  const b1 = parseInt(digestHex.slice(2, 4), 16);
  const start = b0 % 2 === 0 ? 'LEFT' : 'RIGHT';
  const lines = b1 % 2 === 0 ? 3 : 4;
  const result = (start === 'LEFT') === (lines === 4) ? 'ODD' : 'EVEN';
  const comboCode = `${start === 'LEFT' ? 'L' : 'R'}${lines}${result === 'ODD' ? 'O' : 'E'}`;
  const seg = 64 / lines;
  const rungPositions = [];
  for (let i = 0; i < lines; i += 1) {
    const byte = parseInt(digestHex.slice(4 + 2 * i, 6 + 2 * i), 16);
    rungPositions.push(Math.round((18 + seg * i + seg * (0.15 + (0.7 * byte) / 255)) * 100) / 100);
  }
  return {
    ok: drandRoundMatches,
    game: 'ladder',
    method,
    roundNo,
    drandRound,
    promisedDrand,
    drandRoundMatches,
    randomness: rand,
    drandUrl: drandPublicUrl(drandRound),
    seed,
    digestHex,
    b0,
    b1,
    start,
    startLabel: start === 'LEFT' ? '좌출발' : '우출발',
    lines,
    result,
    resultLabel: result === 'ODD' ? '홀' : '짝',
    comboCode,
    comboLabel: LADDER_COMBO_LABEL[comboCode],
    rungPositions,
    warning: drandRoundMatches ? null : `약속된 drand 번호는 #${promisedDrand}이지만 입력값은 #${drandRound}입니다.`,
  };
}

/* ============================================================================
 * 3. SEOTDA (20-card Commit-Reveal)
 * URL: #game=seotda&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>
 * ============================================================================ */

export const SEOTDA_DECK = Object.freeze([
  '1G', '1R', '2Y', '2R', '3G', '3R', '4Y', '4R', '5Y', '5R',
  '6Y', '6R', '7Y', '7R', '8G', '8Y', '9Y', '9R', '10Y', '10R',
]);

const SEOTDA_KIND_LABEL = { G: '광', Y: '열끗', R: '띠' };

export function seotdaCardLabel(code) {
  return `${parseInt(code, 10)}${SEOTDA_KIND_LABEL[code.slice(-1)]}`;
}

function evaluateSeotdaHand(a, b) {
  const ma = parseInt(a, 10);
  const mb = parseInt(b, 10);
  const ka = a.slice(-1);
  const kb = b.slice(-1);
  const lo = Math.min(ma, mb);
  const hi = Math.max(ma, mb);
  const has = (x, y) => (a === x && b === y) || (a === y && b === x);

  if (ka === 'G' && kb === 'G') {
    if (lo === 3 && hi === 8) return { code: 'GWANG_38', name: '38광땡', category: 'GWANG', special: null, power: 1000 };
    if (lo === 1 && hi === 8) return { code: 'GWANG_18', name: '18광땡', category: 'GWANG', special: null, power: 900 };
    if (lo === 1 && hi === 3) return { code: 'GWANG_13', name: '13광땡', category: 'GWANG', special: null, power: 900 };
  }
  if (ma === mb) {
    const name = ma === 10 ? '장땡' : ma === 1 ? '삥땡' : `${ma}땡`;
    return { code: `DDAENG_${ma}`, name, category: 'DDAENG', special: null, power: 800 + ma };
  }
  if (has('4Y', '7Y')) return { code: 'KKUT_1', name: '암행어사', category: 'KKUT', special: 'AMHAENG', power: 101 };
  if (has('3G', '7Y')) return { code: 'KKUT_0', name: '땡잡이', category: 'KKUT', special: 'DDAENGJABI', power: 100 };
  if (has('4Y', '9Y')) return { code: 'KKUT_3', name: '멍텅구리 구사', category: 'KKUT', special: 'MUNGGUSA', power: 103 };
  if (lo === 4 && hi === 9) return { code: 'KKUT_3', name: '구사', category: 'KKUT', special: 'GUSA', power: 103 };
  const combos = [
    [1, 2, 'ALI', '알리', 706],
    [1, 4, 'DOKSA', '독사', 705],
    [1, 9, 'GUPPING', '구삥', 704],
    [1, 10, 'JANGPPING', '장삥', 703],
    [4, 10, 'JANGSA', '장사', 702],
    [4, 6, 'SERYUK', '세륙', 701],
  ];
  for (const [m1, m2, code, name, power] of combos) {
    if (lo === m1 && hi === m2) return { code, name, category: 'COMBO', special: null, power };
  }
  const k = (ma + mb) % 10;
  const name = k === 9 ? '갑오' : k === 0 ? '망통' : `${k}끗`;
  return { code: `KKUT_${k}`, name, category: 'KKUT', special: null, power: 100 + k };
}

export function judgeSeotda(playerCards, dealerCards) {
  const ra = evaluateSeotdaHand(playerCards[0], playerCards[1]);
  const rb = evaluateSeotdaHand(dealerCards[0], dealerCards[1]);
  const isHalfGwang = (r) => r.code === 'GWANG_13' || r.code === 'GWANG_18';
  const isLowDdaeng = (r) => r.category === 'DDAENG' && r.code !== 'DDAENG_10';
  let winner = 'PUSH';
  let reason = 'TIE';
  if (ra.special === 'AMHAENG' && isHalfGwang(rb)) { winner = 'PLAYER'; reason = 'AMHAENG'; }
  else if (rb.special === 'AMHAENG' && isHalfGwang(ra)) { winner = 'DEALER'; reason = 'AMHAENG'; }
  else if (ra.special === 'DDAENGJABI' && isLowDdaeng(rb)) { winner = 'PLAYER'; reason = 'DDAENGJABI'; }
  else if (rb.special === 'DDAENGJABI' && isLowDdaeng(ra)) { winner = 'DEALER'; reason = 'DDAENGJABI'; }
  else {
    const pushBy = (self, other) =>
      (self.special === 'MUNGGUSA' && other.category !== 'GWANG' && other.code !== 'DDAENG_10') ||
      (self.special === 'GUSA' && other.category !== 'GWANG' && other.category !== 'DDAENG');
    const pA = pushBy(ra, rb);
    const pB = pushBy(rb, ra);
    if (pA || pB) {
      winner = 'PUSH';
      reason = (pA && ra.special === 'MUNGGUSA') || (pB && rb.special === 'MUNGGUSA') ? 'MUNGGUSA' : 'GUSA';
    } else if (ra.power > rb.power) {
      winner = 'PLAYER';
      reason = 'RANK';
    } else if (ra.power < rb.power) {
      winner = 'DEALER';
      reason = 'RANK';
    }
  }
  const outcomeLabel = winner === 'PLAYER' ? '플레이어 승' : winner === 'DEALER' ? '딜러 승' : '무승부 (재경기)';
  return { outcome: winner, outcomeLabel, reason, playerRank: ra, dealerRank: rb };
}

export async function verifySeotda({ commit, seed, client, nonce }, opts = {}) {
  const cmt = String(commit ?? '').trim().toLowerCase();
  const srv = String(seed ?? '').trim();
  const cli = String(client ?? '').trim();
  const n = Number(String(nonce ?? '').trim());
  if (!HEX64.test(cmt)) return { ok: false, error: '잠금 지문(commit)은 64자리 16진수여야 합니다.' };
  if (!srv) return { ok: false, error: '공개 원문(seed)을 입력해 주세요.' };
  if (!cli) return { ok: false, error: '내 섞기 단어(client)를 입력해 주세요.' };
  if (!Number.isSafeInteger(n) || n < 1) return { ok: false, error: '판 번호(nonce)는 1 이상의 정수여야 합니다.' };

  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const { hex: macHex } = await hmacSha256Hex(srv, `${cli}:${n}`, opts);
  const deck = [...SEOTDA_DECK];
  const slots = ['P1', 'D1', 'P2', 'D2'];
  const steps = slots.map((slot, i) => {
    const hexChunk = macHex.slice(8 * i, 8 * i + 8);
    const uint32 = parseInt(hexChunk, 16);
    const remaining = deck.length;
    const pickIndex = uint32 % remaining;
    const [card] = deck.splice(pickIndex, 1);
    return { slot, hexChunk, uint32, remaining, pickIndex, card, label: seotdaCardLabel(card) };
  });
  const playerCards = [steps[0].card, steps[2].card];
  const dealerCards = [steps[1].card, steps[3].card];
  const evaluation = judgeSeotda(playerCards, dealerCards);
  return {
    ok: commitMatches,
    game: 'seotda',
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    macHex,
    steps,
    playerCards,
    dealerCards,
    evaluation,
  };
}

/* ============================================================================
 * 4. BLACKJACK (6-deck 312-card H17 Commit-Reveal + optional actions replay)
 * URL: #game=blackjack&commit=<hex64>&seed=<str>&client=<str>&nonce=<int>[&actions=...]
 * ============================================================================ */

function bjCardValue(card) {
  if (card.rank === 'A') return 1;
  if (card.rank === '10' || card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') return 10;
  return Number(card.rank);
}

export function bjScoreCards(cards) {
  let sum = 0;
  let aces = 0;
  for (const c of cards) {
    sum += bjCardValue(c);
    if (c.rank === 'A') aces += 1;
  }
  if (aces > 0 && sum + 10 <= 21) return { total: sum + 10, soft: true };
  return { total: sum, soft: false };
}

function replayBlackjackActions(cards, actions) {
  let idx = 0;
  const draw = () => {
    if (idx >= cards.length) throw new Error('카드가 부족합니다.');
    return cards[idx++];
  };
  try {
    const p1 = draw();
    const d1 = draw();
    const p2 = draw();
    const d2 = draw();
    const queue = [...actions];
    const isNat = (cs) => cs.length === 2 && bjScoreCards(cs).total === 21;
    const dealerNatural = isNat([d1, d2]);
    const hands = [{ cards: [p1, p2], status: 'ACTIVE', doubled: false, fromSplit: false }];
    let ended = false;
    let insurance = null;

    if (isNat(hands[0].cards)) {
      hands[0].status = 'BLACKJACK';
      ended = true;
    } else if (d1.rank === 'A') {
      const a = queue.shift();
      if (a !== 'INSURANCE_ACCEPT' && a !== 'INSURANCE_DECLINE') {
        return { ok: false, error: '딜러 오픈 카드가 A일 때는 보험 선택(INSURANCE_ACCEPT/DECLINE)이 먼저 필요합니다.' };
      }
      insurance = a;
      if (dealerNatural) ended = true;
    } else if (bjCardValue(d1) === 10 && dealerNatural) {
      ended = true;
    }

    if (!ended) {
      let cur = 0;
      while (cur < hands.length) {
        const h = hands[cur];
        if (h.status !== 'ACTIVE') { cur += 1; continue; }
        const a = queue.shift();
        if (a === undefined) return { ok: false, error: '액션 기록이 부족해 판이 끝나지 않았습니다.' };
        if (a === 'HIT') {
          h.cards.push(draw());
          const s = bjScoreCards(h.cards);
          if (s.total > 21) h.status = 'BUST';
          else if (s.total === 21) h.status = 'STOOD';
        } else if (a === 'STAND') {
          h.status = 'STOOD';
        } else if (a === 'DOUBLE') {
          if (h.cards.length !== 2) return { ok: false, error: '2장이 아닌 핸드에서 DOUBLE 액션이 들어왔습니다.' };
          h.doubled = true;
          h.cards.push(draw());
          h.status = bjScoreCards(h.cards).total > 21 ? 'BUST' : 'STOOD';
        } else if (a === 'SPLIT') {
          if (hands.length !== 1 || h.cards.length !== 2 || bjCardValue(h.cards[0]) !== bjCardValue(h.cards[1])) {
            return { ok: false, error: '스플릿할 수 없는 패에서 SPLIT 액션이 들어왔습니다.' };
          }
          const [c0, c1] = h.cards;
          const aces = c0.rank === 'A';
          const a0 = { cards: [c0, draw()], status: 'ACTIVE', doubled: false, fromSplit: true };
          const a1 = { cards: [c1, draw()], status: 'ACTIVE', doubled: false, fromSplit: true };
          for (const x of [a0, a1]) {
            if (aces || bjScoreCards(x.cards).total === 21) x.status = 'STOOD';
          }
          hands.splice(0, 1, a0, a1);
          cur = 0;
          continue;
        } else {
          return { ok: false, error: `알 수 없는 액션: ${a}` };
        }
      }
      if (queue.length) return { ok: false, error: '판 종료 후 남은 액션이 있습니다.' };
    } else if (queue.length) {
      return { ok: false, error: '즉시 종료된 판에 추가 액션이 있습니다.' };
    }

    const dealerCards = [d1, d2];
    const survivors = hands.some((h) => h.status !== 'BUST');
    if (!ended && survivors) {
      while (true) {
        const s = bjScoreCards(dealerCards);
        if (s.total < 17 || (s.total === 17 && s.soft)) dealerCards.push(draw());
        else break;
      }
    }
    const dealerScore = bjScoreCards(dealerCards);
    const dealerBust = dealerScore.total > 21;
    const outHands = hands.map((h) => {
      const score = bjScoreCards(h.cards);
      let outcome;
      if (h.status === 'BUST') outcome = 'BUST';
      else if (h.status === 'BLACKJACK') outcome = dealerNatural ? 'PUSH' : 'BLACKJACK';
      else if (dealerNatural) outcome = 'LOSE';
      else if (dealerBust || score.total > dealerScore.total) outcome = 'WIN';
      else if (score.total === dealerScore.total) outcome = 'PUSH';
      else outcome = 'LOSE';
      return { ...h, score, outcome };
    });
    return { ok: true, hands: outHands, dealerCards, dealerScore, dealerNatural, dealerBust, insurance, usedCards: cards.slice(0, idx) };
  } catch (err) {
    return { ok: false, error: err?.message || '블랙잭 재생 오류' };
  }
}

export async function verifyBlackjack({ commit, seed, client, nonce, actions = '' }, opts = {}) {
  const cmt = String(commit ?? '').trim().toLowerCase();
  const srv = String(seed ?? '').trim();
  const cli = String(client ?? '').trim();
  const n = Number(String(nonce ?? '').trim());
  if (!HEX64.test(cmt)) return { ok: false, error: '잠금 지문(commit)은 64자리 16진수여야 합니다.' };
  if (!srv) return { ok: false, error: '공개 원문(seed)을 입력해 주세요.' };
  if (!cli) return { ok: false, error: '내 섞기 단어(client)를 입력해 주세요.' };
  if (!Number.isSafeInteger(n) || n < 1) return { ok: false, error: '판 번호(nonce)는 1 이상의 정수여야 합니다.' };

  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const actionList = Array.isArray(actions)
    ? actions.map((a) => String(a).trim().toUpperCase()).filter(Boolean)
    : String(actions ?? '').split(',').map((a) => a.trim().toUpperCase()).filter(Boolean);

  const count = Math.min(312, Math.max(24, actionList.length + 20));
  const shoe = [];
  for (let c = 0; c < 6; c += 1) {
    for (const suit of SUITS) {
      for (const rank of RANKS) shoe.push({ rank, suit, code: `${suit}${rank}` });
    }
  }
  const macs = new Map();
  const cards = [];
  const steps = [];
  for (let i = 0; i < count; i += 1) {
    const block = Math.floor(i / 8);
    if (!macs.has(block)) {
      const { hex } = await hmacSha256Hex(srv, `${cli}:${n}:${block}`, opts);
      macs.set(block, hex);
    }
    const mac = macs.get(block);
    const hexChunk = mac.slice(8 * (i % 8), 8 * (i % 8) + 8);
    const uint32 = parseInt(hexChunk, 16);
    const remaining = 312 - i;
    const pickIndex = uint32 % remaining;
    const [card] = shoe.splice(pickIndex, 1);
    cards.push(card);
    steps.push({ index: i, block, hexChunk, uint32, remaining, pickIndex, card });
  }

  const initialDeal = { p1: cards[0], d1: cards[1], p2: cards[2], d2: cards[3] };
  const isNaturalInit =
    bjScoreCards([cards[0], cards[2]]).total === 21 ||
    (bjCardValue(cards[1]) === 10 && bjScoreCards([cards[1], cards[3]]).total === 21);
  const replay = actionList.length > 0 || isNaturalInit ? replayBlackjackActions(cards, actionList) : null;

  return {
    ok: commitMatches,
    game: 'blackjack',
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    actions: actionList,
    initialDeal,
    replay,
    cards,
    steps,
  };
}

/* ============================================================================
 * 5. INDIAN POKER (20-card 1..10 × G/S Commit-Reveal)
 * URL: #game=indian_poker&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>
 * ============================================================================ */

export function indianPokerCardLabel(card) {
  return `${card.rank} (${card.suit === 'G' ? '골드' : '실버'})`;
}

export async function verifyIndianPoker({ commit, seed, client, nonce }, opts = {}) {
  const cmt = String(commit ?? '').trim().toLowerCase();
  const srv = String(seed ?? '').trim();
  const cli = String(client ?? '').trim();
  const n = Number(String(nonce ?? '').trim());
  if (!HEX64.test(cmt)) return { ok: false, error: '잠금 지문(commit)은 64자리 16진수여야 합니다.' };
  if (!srv) return { ok: false, error: '공개 원문(seed)을 입력해 주세요.' };
  if (!cli) return { ok: false, error: '내 섞기 단어(client)를 입력해 주세요.' };
  if (!Number.isSafeInteger(n) || n < 1) return { ok: false, error: '판 번호(nonce)는 1 이상의 정수여야 합니다.' };

  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const { hex: macHex } = await hmacSha256Hex(srv, `${cli}:${n}`, opts);
  const deck = [];
  for (let rank = 1; rank <= 10; rank += 1) {
    deck.push({ rank, suit: 'G', code: `${rank}G` });
    deck.push({ rank, suit: 'S', code: `${rank}S` });
  }
  const slots = ['playerCard', 'dealerCard'];
  const steps = slots.map((slot, i) => {
    const hexChunk = macHex.slice(8 * i, 8 * i + 8);
    const uint32 = parseInt(hexChunk, 16);
    const remaining = 20 - i;
    const pickIndex = uint32 % remaining;
    const [card] = deck.splice(pickIndex, 1);
    return { slot, hexChunk, uint32, remaining, pickIndex, card };
  });
  const playerCard = steps[0].card;
  const dealerCard = steps[1].card;
  const winner = playerCard.rank > dealerCard.rank ? 'player' : playerCard.rank < dealerCard.rank ? 'dealer' : 'tie';
  const winnerLabel = winner === 'player' ? '내 카드 우세 (쇼다운 시 승)' : winner === 'dealer' ? '딜러 카드 우세 (쇼다운 시 패)' : '같은 숫자 (쇼다운 시 무승부)';
  // 선공: 카드와 다른 문자열의 도장 첫 바이트 마지막 비트(0 = 나, 1 = 딜러). 2026.12.24부터 판마다 무작위.
  const { hex: firstActorMacHex } = await hmacSha256Hex(srv, `first-actor:${cli}:${n}`, opts);
  const firstActorByte = parseInt(firstActorMacHex.slice(0, 2), 16);
  const firstActor = (firstActorByte & 1) === 0 ? 'player' : 'dealer';
  return {
    ok: commitMatches,
    game: 'indian_poker',
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    macHex,
    steps,
    playerCard,
    dealerCard,
    winner,
    winnerLabel,
    firstActor,
    firstActorByte,
    firstActorMacHex,
  };
}

/* ============================================================================
 * 6. HI-LO (52-card full deterministic shuffle Commit-Reveal)
 * URL: #game=hi_lo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>
 * ============================================================================ */

export function hiLoRankLabel(rank) {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

export async function verifyHiLo({ commit, seed, client, nonce }, opts = {}) {
  const cmt = String(commit ?? '').trim().toLowerCase();
  const srv = String(seed ?? '').trim();
  const cli = String(client ?? '').trim();
  const n = Number(String(nonce ?? '').trim());
  if (!HEX64.test(cmt)) return { ok: false, error: '잠금 지문(commit)은 64자리 16진수여야 합니다.' };
  if (!srv) return { ok: false, error: '공개 원문(seed)을 입력해 주세요.' };
  if (!cli) return { ok: false, error: '내 섞기 단어(client)를 입력해 주세요.' };
  if (!Number.isSafeInteger(n) || n < 1) return { ok: false, error: '판 번호(nonce)는 1 이상의 정수여야 합니다.' };

  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const pool = SUITS.flatMap((suit) =>
    Array.from({ length: 13 }, (_, i) => ({ id: `${suit}${i + 1}`, suit, rank: i + 1, label: `${SUIT_GLYPH[suit]}${hiLoRankLabel(i + 1)}` })),
  );
  const deck = new Array(52);
  const steps = new Array(51);
  const macs = new Map();
  for (let i = 0; i < 51; i += 1) {
    const b = i >> 3;
    if (!macs.has(b)) {
      const { hex } = await hmacSha256Hex(srv, `${cli}:${n}:${b}`, opts);
      macs.set(b, hex);
    }
    const mac = macs.get(b);
    const hexChunk = mac.slice(8 * (i & 7), 8 * (i & 7) + 8);
    const uint32 = parseInt(hexChunk, 16);
    const remaining = 52 - i;
    const pickIndex = uint32 % remaining;
    const [card] = pool.splice(pickIndex, 1);
    deck[i] = card;
    steps[i] = { index: i, block: b, hexChunk, uint32, remaining, pickIndex, card };
  }
  deck[51] = pool[0];
  return {
    ok: commitMatches,
    game: 'hi_lo',
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    fullDeck: deck,
    steps,
  };
}

/* ============================================================================
 * 7. JACKPOT (3 reels × 32 stops · 5 paylines · Commit-Reveal)
 * URL: #game=jackpot&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>
 * stop[i] = uint32(macHex[8i..8i+8]) % 32, mac = HMAC_SHA256(seed, "client:nonce")
 * ============================================================================ */

export const JACKPOT_REEL_SIZE = 32;
export const JACKPOT_WILD = 'D7';
export const JACKPOT_REELS = Object.freeze([
  Object.freeze(['CH', 'CH', 'CH', 'CR', 'ST', 'D7', 'CH', 'ST', 'ST', 'ST', 'CH', 'ST', 'CH', 'BL', 'BL', 'CH', 'BL', 'ST', 'G7', 'CH', 'ST', 'ST', 'BL', 'ST', 'ST', 'ST', 'BL', 'ST', 'BL', 'CH', 'BR', 'ST']),
  Object.freeze(['BL', 'G7', 'BR', 'CR', 'ST', 'ST', 'ST', 'ST', 'BL', 'CH', 'ST', 'ST', 'CR', 'BR', 'BR', 'ST', 'D7', 'CH', 'CH', 'BL', 'CH', 'CH', 'BL', 'CR', 'CH', 'CH', 'G7', 'BL', 'ST', 'BL', 'CH', 'BR']),
  Object.freeze(['BR', 'BL', 'CH', 'BL', 'CR', 'G7', 'BL', 'ST', 'CH', 'CH', 'ST', 'CR', 'ST', 'BR', 'D7', 'BR', 'CH', 'ST', 'BR', 'ST', 'CH', 'CH', 'BL', 'BL', 'CH', 'ST', 'ST', 'G7', 'CH', 'ST', 'CR', 'BL']),
]);
export const JACKPOT_LINES = Object.freeze([
  Object.freeze({ line: 1, name: '가운데 줄', rows: Object.freeze([1, 1, 1]) }),
  Object.freeze({ line: 2, name: '윗줄', rows: Object.freeze([0, 0, 0]) }),
  Object.freeze({ line: 3, name: '아랫줄', rows: Object.freeze([2, 2, 2]) }),
  Object.freeze({ line: 4, name: '대각선 ↘', rows: Object.freeze([0, 1, 2]) }),
  Object.freeze({ line: 5, name: '대각선 ↗', rows: Object.freeze([2, 1, 0]) }),
]);
export const JACKPOT_PAYTABLE = Object.freeze({ D7: 500, G7: 25, CR: 15, BR: 10, BL: 5, CH: 2, ST: 1 });
/**
 * 환수율 프리셋(운영 설정, 다음 스핀부터 적용). 릴 배열·정지 공식은 같고 배당표만 다르다.
 * 링크에 preset이 없으면 기본 96.76 — 예전 링크는 그대로 같은 결과.
 * 전수(32,768가지) RTP: 94.0 = 30805/32768, 96.76 = 31705/32768, 98.0 = 32115/32768.
 */
export const JACKPOT_DEFAULT_PRESET = '96.76';
export const JACKPOT_PRESETS = Object.freeze({
  '94.0': Object.freeze({ D7: 500, G7: 22, CR: 14, BR: 8, BL: 5, CH: 2, ST: 1 }),
  '96.76': JACKPOT_PAYTABLE,
  '98.0': Object.freeze({ D7: 500, G7: 28, CR: 16, BR: 10, BL: 5, CH: 2, ST: 1 }),
});
export const JACKPOT_SPIN_CAP_X = 1000;
export const JACKPOT_SYMBOL_NAME = Object.freeze({
  D7: '다이아 7', G7: '골드 7', CR: '로열 크라운', BR: '에메랄드 BAR', BL: '골드 벨', CH: '루비 체리', ST: '실버 스타',
});

function jackpotLineSymbol(a, b, c) {
  if (a === JACKPOT_WILD && b === JACKPOT_WILD && c === JACKPOT_WILD) return JACKPOT_WILD;
  let target = null;
  for (const cell of [a, b, c]) {
    if (cell === JACKPOT_WILD) continue;
    if (target === null) target = cell;
    else if (cell !== target) return null;
  }
  return target;
}

/** 정지 인덱스 3개 → grid[행][릴] (위 = stop-1, 가운데 = stop, 아래 = stop+1, 32칸 감김) */
export function jackpotGridFromStops(stops) {
  const grid = [new Array(3), new Array(3), new Array(3)];
  for (let reel = 0; reel < 3; reel += 1) {
    const strip = JACKPOT_REELS[reel];
    const stop = stops[reel];
    grid[0][reel] = strip[(stop - 1 + JACKPOT_REEL_SIZE) % JACKPOT_REEL_SIZE];
    grid[1][reel] = strip[stop];
    grid[2][reel] = strip[(stop + 1) % JACKPOT_REEL_SIZE];
  }
  return grid;
}

/** 격자 판정 (베팅 1 기준 배수). 라인별 배수 합산 후 ×1000 상한. paytable = 프리셋 배당표(기본 96.76) */
export function judgeJackpotGrid(grid, paytable = JACKPOT_PAYTABLE) {
  const lines = [];
  let rawMultiplier = 0;
  for (const def of JACKPOT_LINES) {
    const [r0, r1, r2] = def.rows;
    const symbol = jackpotLineSymbol(grid[r0][0], grid[r1][1], grid[r2][2]);
    if (symbol === null) continue;
    const multiplier = paytable[symbol];
    rawMultiplier += multiplier;
    lines.push({ line: def.line, name: def.name, rows: [...def.rows], symbol, multiplier });
  }
  const capped = rawMultiplier > JACKPOT_SPIN_CAP_X;
  return {
    lines,
    rawMultiplier,
    multiplier: capped ? JACKPOT_SPIN_CAP_X : rawMultiplier,
    capped,
    jackpot: lines.some((l) => l.symbol === JACKPOT_WILD),
  };
}

export async function verifyJackpot({ commit, seed, client, nonce, preset }, opts = {}) {
  const cmt = String(commit ?? '').trim().toLowerCase();
  const srv = String(seed ?? '').trim();
  const cli = String(client ?? '').trim();
  const nonceText = String(nonce ?? '').trim();
  const n = Number(nonceText);
  if (!HEX64.test(cmt)) return { ok: false, error: '잠금 지문(commit)은 64자리 16진수여야 합니다.' };
  if (!srv) return { ok: false, error: '공개 원문(seed)을 입력해 주세요.' };
  if (!cli) return { ok: false, error: '내 섞기 단어(client)를 입력해 주세요.' };
  if (!/^\d+$/.test(nonceText) || !Number.isSafeInteger(n)) return { ok: false, error: '판 번호(nonce)는 0 이상의 정수여야 합니다.' };
  const presetText = String(preset ?? '').trim();
  const presetId = presetText === '' ? JACKPOT_DEFAULT_PRESET : presetText;
  if (!Object.hasOwn(JACKPOT_PRESETS, presetId)) return { ok: false, error: `환수율 프리셋(preset)은 ${Object.keys(JACKPOT_PRESETS).join(' · ')} 중 하나여야 합니다.` };

  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const { hex: macHex } = await hmacSha256Hex(srv, `${cli}:${n}`, opts);
  const steps = [0, 1, 2].map((i) => {
    const hexChunk = macHex.slice(8 * i, 8 * i + 8);
    const uint32 = parseInt(hexChunk, 16);
    const pickIndex = uint32 % JACKPOT_REEL_SIZE;
    const center = JACKPOT_REELS[i][pickIndex];
    return {
      slot: `릴 ${i + 1} 정지 칸`,
      hexChunk,
      uint32,
      remaining: JACKPOT_REEL_SIZE,
      pickIndex,
      card: `${pickIndex}번 칸 · 가운데 ${JACKPOT_SYMBOL_NAME[center]}`,
    };
  });
  const stops = steps.map((s) => s.pickIndex);
  const grid = jackpotGridFromStops(stops);
  const evaluation = judgeJackpotGrid(grid, JACKPOT_PRESETS[presetId]);
  return {
    ok: commitMatches,
    game: 'jackpot',
    preset: presetId,
    presetIsDefault: presetId === JACKPOT_DEFAULT_PRESET,
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    macHex,
    steps,
    stops,
    grid,
    evaluation,
  };
}

/* ============================================================================
 * 8. DORIJITGO (40-card hwatu · 10 cards P1,D1,…,P5,D5 · Commit-Reveal)
 * URL: #game=dorijitgo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>
 * block = floor(i/8), mac = HMAC_SHA256(seed, "client:nonce:block"), pick = uint32 % (40 - i)
 * ============================================================================ */

const DORI_SPECIALS = Object.freeze({
  1: ['G', 'R'], 2: ['Y', 'R'], 3: ['G', 'R'], 4: ['Y', 'R'], 5: ['Y', 'R'],
  6: ['Y', 'R'], 7: ['Y', 'R'], 8: ['G', 'Y'], 9: ['Y', 'R'], 10: ['Y', 'R'],
});
const DORI_KIND_NAME = Object.freeze({ G: '광', Y: '열끗', R: '띠', P1: '피', P2: '피' });

/** 인덱스 0~39 카드 순서: (월-1)*4 + [특수1, 특수2, 피1, 피2] */
export const DORIJITGO_DECK = Object.freeze(
  Array.from({ length: 10 }, (_, m) => {
    const month = m + 1;
    return [`${month}${DORI_SPECIALS[month][0]}`, `${month}${DORI_SPECIALS[month][1]}`, `${month}P1`, `${month}P2`];
  }).flat(),
);

export function dorijitgoCardLabel(code) {
  const month = parseInt(code, 10);
  const kind = String(code).slice(String(month).length);
  return `${month}월 ${DORI_KIND_NAME[kind] || kind}`;
}

function doriMonth(code) {
  return parseInt(code, 10);
}

/** 두 장 족보 값: 38광땡 300 · 18/13광땡 290 · 장땡 210 · m땡 200+m · 끗 100+k */
export function dorijitgoPairRank(a, b) {
  const has = (x, y) => (a === x && b === y) || (a === y && b === x);
  if (has('3G', '8G')) return 300;
  if (has('1G', '8G') || has('1G', '3G')) return 290;
  const ma = doriMonth(a);
  const mb = doriMonth(b);
  if (ma === mb) return ma === 10 ? 210 : 200 + ma;
  return 100 + ((ma + mb) % 10);
}

export function dorijitgoRankName(rank, pair = []) {
  if (rank === 300) return '38광땡';
  if (rank === 290) return pair.includes('3G') ? '13광땡' : '18광땡';
  if (rank === 210) return '장땡';
  if (rank > 200 && rank < 210) return rank === 201 ? '삥땡' : `${rank - 200}땡`;
  if (rank >= 100 && rank < 110) {
    const k = rank - 100;
    return k === 9 ? '갑오' : k === 0 ? '망통' : `${k}끗`;
  }
  return '노메이드';
}

/** 5장 최고 조합: 3장 월 합 10 또는 20 = 메이드(30 제외), 남은 2장 족보. 같은 족보면 받은 순서 사전순 첫 조합 */
export function dorijitgoBestOfFive(cards) {
  let best = null;
  for (let i = 0; i < 5; i += 1) {
    for (let j = i + 1; j < 5; j += 1) {
      for (let k = j + 1; k < 5; k += 1) {
        const sum = doriMonth(cards[i]) + doriMonth(cards[j]) + doriMonth(cards[k]);
        if (sum !== 10 && sum !== 20) continue;
        const rest = [0, 1, 2, 3, 4].filter((x) => x !== i && x !== j && x !== k);
        const pair = [cards[rest[0]], cards[rest[1]]];
        const rank = dorijitgoPairRank(pair[0], pair[1]);
        if (!best || rank > best.rank) {
          best = { made: true, madeIdx: [i, j, k], pairIdx: rest, madeSum: sum, rank, rankName: dorijitgoRankName(rank, pair) };
        }
      }
    }
  }
  return best || { made: false, madeIdx: [], pairIdx: [], madeSum: null, rank: 0, rankName: '노메이드' };
}

export async function verifyDorijitgo({ commit, seed, client, nonce }, opts = {}) {
  const cmt = String(commit ?? '').trim().toLowerCase();
  const srv = String(seed ?? '').trim();
  const cli = String(client ?? '').trim();
  const nonceText = String(nonce ?? '').trim();
  const n = Number(nonceText);
  if (!HEX64.test(cmt)) return { ok: false, error: '잠금 지문(commit)은 64자리 16진수여야 합니다.' };
  if (!srv) return { ok: false, error: '공개 원문(seed)을 입력해 주세요.' };
  if (!cli) return { ok: false, error: '내 섞기 단어(client)를 입력해 주세요.' };
  if (!/^\d+$/.test(nonceText) || !Number.isSafeInteger(n)) return { ok: false, error: '판 번호(nonce)는 0 이상의 정수여야 합니다.' };

  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const deck = [...DORIJITGO_DECK];
  const macs = new Map();
  const steps = [];
  for (let i = 0; i < 10; i += 1) {
    const block = Math.floor(i / 8);
    if (!macs.has(block)) {
      const { hex } = await hmacSha256Hex(srv, `${cli}:${n}:${block}`, opts);
      macs.set(block, hex);
    }
    const mac = macs.get(block);
    const hexChunk = mac.slice(8 * (i % 8), 8 * (i % 8) + 8);
    const uint32 = parseInt(hexChunk, 16);
    const remaining = 40 - i;
    const pickIndex = uint32 % remaining;
    const [code] = deck.splice(pickIndex, 1);
    const slot = `${i % 2 === 0 ? 'P' : 'D'}${Math.floor(i / 2) + 1}`;
    steps.push({
      index: i,
      block,
      slot: `${slot} (block ${block})`,
      hexChunk,
      uint32,
      remaining,
      pickIndex,
      card: { code, label: `${dorijitgoCardLabel(code)} · ${code}` },
    });
  }
  const cards = steps.map((s) => s.card.code);
  const userCards = cards.filter((_, i) => i % 2 === 0);
  const dealerCards = cards.filter((_, i) => i % 2 === 1);
  const userBest = dorijitgoBestOfFive(userCards);
  const dealerBest = dorijitgoBestOfFive(dealerCards);
  const winner = userBest.rank > dealerBest.rank ? 'user' : userBest.rank < dealerBest.rank ? 'dealer' : 'tie';
  const winnerLabel = winner === 'user'
    ? '내 패 우세 (쇼다운 시 승)'
    : winner === 'dealer'
      ? '딜러 패 우세 (쇼다운 시 패)'
      : '같은 족보 (쇼다운 시 무승부 · 판돈 환급)';
  return {
    ok: commitMatches,
    game: 'dorijitgo',
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    blockMacs: [...macs.values()],
    steps,
    cards,
    userCards,
    dealerCards,
    userBest,
    dealerBest,
    winner,
    winnerLabel,
  };
}

/* ============================================================================
 * 9. CRASH GRAPH (reverse SHA-256 hash chain + 체인마다 새로 정해 공개하는 솔트)
 * URL: #game=crash&round=<int>&hash=<H[k]>&prev=<H[k-1]>&salt=<chainSalt>[&rtp=<1~99>][&max=<2~1000>]
 * ① SHA256(H[k]) === H[k-1]   ② mac = HMAC_SHA256(H[k], salt), h = mac[0..13] (52 bit)
 *    rawCents = floor(rtp·2^52 / (2^52 − h)), crash = raw < 101 ? 1.00× : min(max×, raw/100)
 *    rtp·max는 그 체인을 봉인할 때 정해 공개한 값(운영 설정). 링크에 없으면 기본 97 · 1000 — 예전 링크는 그대로 같은 결과.
 * ============================================================================ */

export const CRASH_E = 4503599627370496n; // 2^52
export const CRASH_MAX_CENTS = 100000;
export const CRASH_SALT_RE = /^CLEANPLAY-CRASH-V1:drand-quicknet:(\d+):([0-9a-f]{64})$/;

/** HMAC hex → 크래시 배수(센트). BigInt 정수 연산만 쓰고, 결과에는 BigInt 를 남기지 않는다(JSON 비교용). */
export const CRASH_DEFAULT_RTP = 97;
export const CRASH_DEFAULT_MAX = CRASH_MAX_CENTS / 100;
export function crashCentsFromMac(macHex, rtpPct = CRASH_DEFAULT_RTP, maxMultiplier = CRASH_DEFAULT_MAX) {
  const h = BigInt(`0x${macHex.slice(0, 13)}`);
  const maxCents = maxMultiplier * 100;
  const rawCents = (BigInt(rtpPct) * CRASH_E) / (CRASH_E - h);
  const instant = rawCents < 101n;
  const capped = rawCents > BigInt(maxCents);
  const crashCents = instant ? 100 : capped ? maxCents : Number(rawCents);
  return { h: h.toString(), rawCents: rawCents.toString(), crashCents, instant, capped };
}

export async function verifyCrash({ round, hash, prev, salt, rtp, max }, opts = {}) {
  const roundText = String(round ?? '').trim();
  const roundNo = Number(roundText);
  const cur = String(hash ?? '').trim().toLowerCase();
  const prevHash = String(prev ?? '').trim().toLowerCase();
  const chainSalt = String(salt ?? '').trim();
  if (!/^\d+$/.test(roundText) || !Number.isSafeInteger(roundNo) || roundNo < 1) return { ok: false, error: '회차 번호(round)는 1 이상의 정수여야 합니다.' };
  if (!HEX64.test(cur)) return { ok: false, error: '이번 회차 해시(hash)는 64자리 16진수여야 합니다.' };
  if (!HEX64.test(prevHash)) return { ok: false, error: '직전 회차 해시(prev)는 64자리 16진수여야 합니다.' };
  if (!chainSalt || chainSalt.length > 200) return { ok: false, error: '체인 솔트(salt)를 1~200자로 입력해 주세요.' };
  const rtpText = String(rtp ?? '').trim();
  const maxText = String(max ?? '').trim();
  const rtpPct = rtpText === '' ? CRASH_DEFAULT_RTP : Number(rtpText);
  const maxMultiplier = maxText === '' ? CRASH_DEFAULT_MAX : Number(maxText);
  if (!/^\d*$/.test(rtpText) || !Number.isSafeInteger(rtpPct) || rtpPct < 1 || rtpPct > 99) return { ok: false, error: '목표 RTP(rtp)는 1~99 사이의 정수여야 합니다(비우면 97).' };
  if (!/^\d*$/.test(maxText) || !Number.isSafeInteger(maxMultiplier) || maxMultiplier < 2 || maxMultiplier > CRASH_DEFAULT_MAX) return { ok: false, error: `최대 배수(max)는 2~${CRASH_DEFAULT_MAX} 사이의 정수여야 합니다(비우면 ${CRASH_DEFAULT_MAX}).` };

  const { hex: computedPrev, method } = await sha256Hex(cur, opts);
  const sealMatches = computedPrev === prevHash;
  const { hex: macHex } = await hmacSha256Hex(cur, chainSalt, opts);
  const calc = crashCentsFromMac(macHex, rtpPct, maxMultiplier);
  const m = CRASH_SALT_RE.exec(chainSalt);
  const saltDrand = m ? { round: Number(m[1]), randomness: m[2], url: drandPublicUrl(Number(m[1])) } : null;
  return {
    ok: sealMatches,
    game: 'crash',
    method,
    roundNo,
    hash: cur,
    prev: prevHash,
    computedPrev,
    sealMatches,
    salt: chainSalt,
    saltDrand,
    macHex,
    ...calc,
    rtpPct,
    maxMultiplier,
    paramsAreDefault: rtpPct === CRASH_DEFAULT_RTP && maxMultiplier === CRASH_DEFAULT_MAX,
    crashLabel: `${(calc.crashCents / 100).toFixed(2)}×`,
    warning: sealMatches ? null : '이번 회차 해시(hash)의 SHA-256 값이 직전 회차 해시(prev)와 다릅니다. 판 시작 전 해시 체인 봉인과 맞지 않습니다.',
  };
}

/* ============================================================================
 * 10. 공통 — 블록 난수열 + 리젝션 균등 (텍사스 홀덤 · 미시시피 스터드 · 파워볼 · 지뢰찾기)
 * 블록 b(0부터)의 32바이트를 4바이트 빅엔디언 uint32 8개로 차례로 쓴다.
 * uniform(n): x ≥ floor(2^32 / n) × n 이면 버리고 다음 값, 아니면 x % n (편향 0).
 * ============================================================================ */
function blockStream(blockHex) {
  const blocks = [];
  let hex = '';
  let off = 64;
  async function next32() {
    if (off >= 64) {
      hex = await blockHex(blocks.length);
      blocks.push(hex);
      off = 0;
    }
    const chunk = hex.slice(off, off + 8);
    off += 8;
    return { chunk, value: parseInt(chunk, 16) };
  }
  async function uniform(n) {
    const limit = Math.floor(2 ** 32 / n) * n;
    let rejected = 0;
    for (;;) {
      const { chunk, value } = await next32();
      if (value < limit) return { pick: value % n, chunk, uint32: value, rejected, block: blocks.length - 1 };
      rejected += 1;
    }
  }
  return { uniform, blocks };
}

function parseCommitInputs({ commit, seed, client, nonce }, { rawClient = false } = {}) {
  const cmt = String(commit ?? '').trim().toLowerCase();
  const srv = String(seed ?? '').trim();
  const cli = rawClient ? String(client ?? '') : String(client ?? '').trim();
  const nonceText = String(nonce ?? '').trim();
  const n = Number(nonceText);
  if (!HEX64.test(cmt)) return { error: '잠금 지문(commit)은 64자리 16진수여야 합니다.' };
  if (!srv) return { error: '공개 원문(seed)을 입력해 주세요.' };
  if (!cli) return { error: '내 섞기 단어(client)를 입력해 주세요.' };
  if (!/^\d+$/.test(nonceText) || !Number.isSafeInteger(n)) return { error: '판 번호(nonce)는 0 이상의 정수여야 합니다.' };
  return { cmt, srv, cli, n };
}

/* ============================================================================
 * 11. JACKPOT5 (5릴 × 3행 · 20라인 · WILD · SCATTER 프리스핀 · Commit-Reveal)
 * URL: #game=jackpot5&preset=<low|std|high>&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>
 * 기본: mac = HMAC_SHA256(seed, "client:nonce:base"), 프리스핀 f(1부터): "client:nonce:fs:f"
 * stop[i] = uint32BE(mac, 4i) % 32 (i = 0..4), 행 = stop-1 · stop · stop+1 (32칸 감김)
 * 배당 단위: 그 스핀 총 베팅의 배수 × 100(센트). 지급 = floor(베팅 × 합계 센트 / 100)
 * ============================================================================ */

export const JACKPOT5_REEL_SIZE = 32;
export const JACKPOT5_REELS = Object.freeze([
  Object.freeze(['WILD', 'SAPPHIRE', 'A', 'Q', 'K', 'J', 'SCATTER', 'GOLD', 'EMERALD', 'RUBY', 'Q', 'J', 'A', 'K', 'SAPPHIRE', 'Q', 'J', 'EMERALD', 'A', 'Q', 'K', 'J', 'GOLD', 'RUBY', 'SAPPHIRE', 'Q', 'J', 'A', 'EMERALD', 'K', 'Q', 'J']),
  Object.freeze(['EMERALD', 'J', 'WILD', 'SAPPHIRE', 'A', 'K', 'Q', 'GOLD', 'J', 'SCATTER', 'RUBY', 'Q', 'A', 'K', 'EMERALD', 'J', 'SAPPHIRE', 'Q', 'J', 'WILD', 'A', 'K', 'GOLD', 'EMERALD', 'J', 'Q', 'RUBY', 'SAPPHIRE', 'A', 'K', 'J', 'Q']),
  Object.freeze(['Q', 'J', 'EMERALD', 'SAPPHIRE', 'WILD', 'A', 'K', 'GOLD', 'J', 'Q', 'RUBY', 'SCATTER', 'A', 'K', 'J', 'EMERALD', 'SAPPHIRE', 'Q', 'J', 'WILD', 'A', 'K', 'Q', 'GOLD', 'J', 'EMERALD', 'SAPPHIRE', 'RUBY', 'Q', 'A', 'K', 'J']),
  Object.freeze(['K', 'Q', 'RUBY', 'J', 'EMERALD', 'SAPPHIRE', 'A', 'WILD', 'J', 'Q', 'GOLD', 'K', 'SCATTER', 'A', 'J', 'EMERALD', 'Q', 'SAPPHIRE', 'K', 'RUBY', 'J', 'A', 'WILD', 'Q', 'J', 'EMERALD', 'GOLD', 'K', 'SAPPHIRE', 'Q', 'A', 'J']),
  Object.freeze(['GOLD', 'K', 'Q', 'J', 'RUBY', 'EMERALD', 'A', 'SAPPHIRE', 'Q', 'J', 'K', 'WILD', 'Q', 'A', 'J', 'EMERALD', 'SCATTER', 'SAPPHIRE', 'GOLD', 'K', 'Q', 'J', 'RUBY', 'A', 'Q', 'J', 'EMERALD', 'K', 'SAPPHIRE', 'Q', 'A', 'J']),
]);
/** 20개 고정 라인: 릴1~릴5에서 읽는 행(0=위, 1=가운데, 2=아래). 번호는 1부터 */
export const JACKPOT5_LINES = Object.freeze([
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 2, 1, 0, 1],
  [1, 0, 1, 2, 1], [0, 1, 1, 1, 0], [2, 1, 1, 1, 2], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 0, 2, 0, 0], [2, 2, 0, 2, 2], [0, 2, 2, 2, 0],
].map((rows) => Object.freeze(rows)));
const JACKPOT5_COMMON_PAYS = Object.freeze({
  WILD: Object.freeze([5000, 15000, 50000]),
  GOLD: Object.freeze([200, 750, 2500]),
  RUBY: Object.freeze([150, 500, 2000]),
  EMERALD: Object.freeze([100, 400, 1500]),
  SAPPHIRE: Object.freeze([100, 300, 1000]),
  A: Object.freeze([50, 150, 500]),
  K: Object.freeze([40, 125, 500]),
  Q: Object.freeze([25, 100, 400]),
});
/** 세 프리셋은 J 줄 배당만 다르다. 이론 RTP(프리스핀과 한 판 최대 ×1,000 포함): low 94.0392% · std 96.6652% · high 98.1030% */
export const JACKPOT5_PAYTABLES = Object.freeze({
  low: Object.freeze({ ...JACKPOT5_COMMON_PAYS, J: Object.freeze([10, 50, 300]) }),
  std: Object.freeze({ ...JACKPOT5_COMMON_PAYS, J: Object.freeze([15, 75, 300]) }),
  high: Object.freeze({ ...JACKPOT5_COMMON_PAYS, J: Object.freeze([20, 80, 300]) }),
});
export const JACKPOT5_PRESET_RTP = Object.freeze({ low: '94.0392', std: '96.6652', high: '98.1030' });
export const JACKPOT5_DEFAULT_PRESET = 'std';
export const JACKPOT5_SCATTER_PAYS = Object.freeze({ 3: 200, 4: 1000, 5: 5000 });
export const JACKPOT5_FREE_SPIN_AWARDS = Object.freeze({ 3: 8, 4: 10, 5: 12 });
export const JACKPOT5_FREE_SPIN_MULT = 2;
export const JACKPOT5_FREE_SPIN_CAP = 30;
export const JACKPOT5_SPIN_CAP_CENTS = 100000; // ×1,000 (기본 + 프리스핀 합계)
const JACKPOT5_TIERS = Object.freeze({ 3: 'MINOR', 4: 'MAJOR', 5: 'GRAND' });
const JACKPOT5_TIER_RANK = Object.freeze({ MINOR: 1, MAJOR: 2, GRAND: 3 });
export const JACKPOT5_SYMBOL_NAME = Object.freeze({
  WILD: '다이아 7 WILD', SCATTER: '황금 왕관 SCATTER', GOLD: '골드바', RUBY: '루비', EMERALD: '에메랄드',
  SAPPHIRE: '사파이어', A: 'A', K: 'K', Q: 'Q', J: 'J',
});

export function jackpot5GridFromStops(stops) {
  const grid = [new Array(5), new Array(5), new Array(5)];
  for (let reel = 0; reel < 5; reel += 1) {
    const strip = JACKPOT5_REELS[reel];
    const stop = stops[reel];
    grid[0][reel] = strip[(stop - 1 + JACKPOT5_REEL_SIZE) % JACKPOT5_REEL_SIZE];
    grid[1][reel] = strip[stop];
    grid[2][reel] = strip[(stop + 1) % JACKPOT5_REEL_SIZE];
  }
  return grid;
}

/** 한 라인: 왼쪽 1번 릴부터 연속 3·4·5개. WILD는 SCATTER를 뺀 모든 심볼을 대신한다. WILD만 3개 이상이면 WILD 후보. 큰 쪽 1개(같으면 WILD) */
function jackpot5LineHit(cells, paytable) {
  let w = 0;
  while (w < 5 && cells[w] === 'WILD') w += 1;
  const wildCents = w >= 3 ? paytable.WILD[w - 3] : 0;
  let symbol = null;
  let count = 0;
  let cents = 0;
  if (w < 5 && cells[w] !== 'SCATTER') {
    const first = cells[w];
    let k = w;
    while (k < 5 && (cells[k] === first || cells[k] === 'WILD')) k += 1;
    if (k >= 3) {
      symbol = first;
      count = k;
      cents = paytable[first][k - 3];
    }
  }
  if (wildCents > 0 && wildCents >= cents) return { symbol: 'WILD', count: w, cents: wildCents };
  return cents > 0 ? { symbol, count, cents } : null;
}

export function judgeJackpot5Grid(grid, paytable) {
  const lines = [];
  let lineCents = 0;
  let tier = null;
  JACKPOT5_LINES.forEach((rows, i) => {
    const hit = jackpot5LineHit(rows.map((row, reel) => grid[row][reel]), paytable);
    if (!hit) return;
    lineCents += hit.cents;
    if (hit.symbol === 'WILD') {
      const t = JACKPOT5_TIERS[hit.count];
      if (!tier || JACKPOT5_TIER_RANK[t] > JACKPOT5_TIER_RANK[tier]) tier = t;
    }
    lines.push({ line: i + 1, rows: [...rows], symbol: hit.symbol, count: hit.count, cents: hit.cents });
  });
  const positions = [];
  for (let row = 0; row < 3; row += 1) for (let reel = 0; reel < 5; reel += 1) if (grid[row][reel] === 'SCATTER') positions.push([row, reel]);
  const count = positions.length;
  const scatter = { count, positions, cents: JACKPOT5_SCATTER_PAYS[count] ?? 0, award: JACKPOT5_FREE_SPIN_AWARDS[count] ?? 0 };
  return { lines, lineCents, scatter, cents: lineCents + scatter.cents, tier };
}

export async function verifyJackpot5({ preset, commit, seed, client, nonce }, opts = {}) {
  const p = parseCommitInputs({ commit, seed, client, nonce });
  if (p.error) return { ok: false, error: p.error };
  const presetText = String(preset ?? '').trim().toLowerCase();
  const presetId = presetText === '' ? JACKPOT5_DEFAULT_PRESET : presetText;
  if (!Object.hasOwn(JACKPOT5_PAYTABLES, presetId)) return { ok: false, error: '환수율 프리셋(preset)은 low · std · high 중 하나여야 합니다.' };
  const paytable = JACKPOT5_PAYTABLES[presetId];
  const { cmt, srv, cli, n } = p;

  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const steps = [];
  const stopsFor = async (tag, label) => {
    const { hex } = await hmacSha256Hex(srv, `${cli}:${n}:${tag}`, opts);
    const stops = [0, 1, 2, 3, 4].map((i) => {
      const hexChunk = hex.slice(8 * i, 8 * i + 8);
      const uint32 = parseInt(hexChunk, 16);
      const stop = uint32 % JACKPOT5_REEL_SIZE;
      steps.push({ slot: `${label} 릴 ${i + 1}`, hexChunk, uint32, remaining: JACKPOT5_REEL_SIZE, pickIndex: stop, card: `${stop}번 칸 · 가운데 ${JACKPOT5_SYMBOL_NAME[JACKPOT5_REELS[i][stop]]}` });
      return stop;
    });
    return { hex, stops };
  };

  const base = await stopsFor('base', '기본');
  const baseGrid = jackpot5GridFromStops(base.stops);
  const baseEval = judgeJackpot5Grid(baseGrid, paytable);
  let tier = baseEval.tier;
  let granted = Math.min(baseEval.scatter.award, JACKPOT5_FREE_SPIN_CAP);
  let remaining = granted;
  let freeCents = 0;
  const freeSpins = [];
  for (let f = 1; remaining > 0; f += 1) {
    const fs = await stopsFor(`fs:${f}`, `프리스핀 ${f}`);
    const grid = jackpot5GridFromStops(fs.stops);
    const ev = judgeJackpot5Grid(grid, paytable);
    const retrigger = Math.min(ev.scatter.award, JACKPOT5_FREE_SPIN_CAP - granted);
    granted += retrigger;
    remaining += retrigger - 1;
    const paidCents = ev.cents * JACKPOT5_FREE_SPIN_MULT;
    freeCents += paidCents;
    if (ev.tier && (!tier || JACKPOT5_TIER_RANK[ev.tier] > JACKPOT5_TIER_RANK[tier])) tier = ev.tier;
    freeSpins.push({ index: f, stops: fs.stops, grid, lines: ev.lines.length, scatterCount: ev.scatter.count, cents: ev.cents, paidCents, retrigger });
  }
  const rawCents = baseEval.cents + freeCents;
  const capped = rawCents > JACKPOT5_SPIN_CAP_CENTS;
  const totalCents = capped ? JACKPOT5_SPIN_CAP_CENTS : rawCents;
  return {
    ok: commitMatches,
    game: 'jackpot5',
    preset: presetId,
    presetRtp: JACKPOT5_PRESET_RTP[presetId],
    presetIsDefault: presetId === JACKPOT5_DEFAULT_PRESET,
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    macHex: base.hex,
    macMsg: `${cli}:${n}:base`,
    steps,
    stops: base.stops,
    grid: baseGrid,
    base: baseEval,
    freeSpins,
    freeSpinsAwarded: granted,
    baseCents: baseEval.cents,
    freeCents,
    totalCents,
    multiplier: totalCents / 100,
    capped,
    tier,
    winLevel: totalCents >= 5000 ? 'MEGA' : totalCents >= 1500 ? 'BIG' : null,
  };
}

/* ============================================================================
 * 12. 52장 포커 공통 (텍사스 홀덤 · 미시시피 스터드 · 52장 Commit-Reveal)
 * 난수열: HMAC_SHA256(seed, "client:nonce:b") 블록, uniform 리젝션(10절)
 * 카드 번호: 무늬 S·H·D·C × 숫자 2..A → 0..51. 셔플 i = 51..1, j = uniform(i+1), deck[i] ↔ deck[j]
 * 텍사스 홀덤 URL: #game=texas_holdem&commit=&seed=&client=&nonce= · 배분: 내 0·1, 딜러 2·3, 플랍 4~6, 턴 7, 리버 8
 *   딜러 혼합 전략 난수: HMAC_SHA256(seed, "client:nonce:ai:street:step") 4바이트 묶음 8개 중 x < ⌊2^32/10000⌋×10000인 첫 값 → r = x % 10000
 * 미시시피 스터드 URL: #game=mississippi_stud&commit=&seed=&client=&nonce= · 배분: 내 0·1, 보드 2·3·4(공개 순서)
 * ============================================================================ */

const HOLDEM_RANK_TEXT = Object.freeze(['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']);
export const HOLDEM_CATEGORY_NAME = Object.freeze(['하이카드', '원페어', '투페어', '쓰리카드', '스트레이트', '플러시', '풀하우스', '포카드', '스트레이트 플러시', '로열 플러시']);
export function holdemCard(code) {
  const suit = SUITS[Math.floor(code / 13)];
  const rank = HOLDEM_RANK_TEXT[code % 13];
  return { code, suit, rank, label: `${SUIT_GLYPH[suit]}${rank}` };
}

/** 5장 점수: 범주(0 하이카드 … 8 스트레이트 플러시) × 16^5 + 비교 숫자 5개. 클수록 강함 */
function holdemScore5(cards) {
  const ranks = cards.map((c) => c % 13).sort((a, b) => b - a);
  const flush = cards.every((c) => Math.floor(c / 13) === Math.floor(cards[0] / 13));
  const uniq = [...new Set(ranks)];
  let straightTop = -1;
  if (uniq.length === 5) {
    if (uniq[0] - uniq[4] === 4) straightTop = uniq[0];
    else if (uniq[0] === 12 && uniq[1] === 3 && uniq[4] === 0) straightTop = 3; // A-2-3-4-5
  }
  const counts = new Map();
  for (const r of ranks) counts.set(r, (counts.get(r) || 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const enc = (cat, ks) => ks.concat([0, 0, 0, 0, 0]).slice(0, 5).reduce((v, k) => v * 16 + k, cat);
  if (straightTop >= 0 && flush) return enc(8, [straightTop]);
  if (groups[0][1] === 4) return enc(7, [groups[0][0], groups[1][0]]);
  if (groups[0][1] === 3 && groups[1][1] === 2) return enc(6, [groups[0][0], groups[1][0]]);
  if (flush) return enc(5, ranks);
  if (straightTop >= 0) return enc(4, [straightTop]);
  if (groups[0][1] === 3) return enc(3, [groups[0][0], groups[1][0], groups[2][0]]);
  if (groups[0][1] === 2 && groups[1][1] === 2) return enc(2, [groups[0][0], groups[1][0], groups[2][0]]);
  if (groups[0][1] === 2) return enc(1, [groups[0][0], groups[1][0], groups[2][0], groups[3][0]]);
  return enc(0, ranks);
}

/** 7장 중 최고 5장(21가지 조합을 모두 비교) */
export function holdemBestOfSeven(cards7) {
  let best = null;
  for (let a = 0; a < 7; a += 1) {
    for (let b = a + 1; b < 7; b += 1) {
      const five = cards7.filter((_, i) => i !== a && i !== b);
      const score = holdemScore5(five);
      if (!best || score > best.score) best = { score, cards: five };
    }
  }
  const category = Math.floor(best.score / 16 ** 5);
  const royal = category === 8 && Math.floor(best.score / 16 ** 4) % 16 === 12;
  return { score: best.score, cards: best.cards, category, royal, name: HOLDEM_CATEGORY_NAME[royal ? 9 : category] };
}

/** 52장 셔플(공통): 섞은 덱과 계산 과정 */
async function shuffle52(srv, cli, n, opts) {
  const stream = blockStream(async (b) => (await hmacSha256Hex(srv, `${cli}:${n}:${b}`, opts)).hex);
  const deck = Array.from({ length: 52 }, (_, i) => i);
  const steps = [];
  for (let i = 51; i >= 1; i -= 1) {
    const u = await stream.uniform(i + 1);
    const j = u.pick;
    [deck[i], deck[j]] = [deck[j], deck[i]];
    steps.push({ slot: `${52 - i}번째 섞기 · 자리 ${i + 1} ↔ ${j + 1}${u.rejected ? ` (버린 값 ${u.rejected}개)` : ''}`, hexChunk: u.chunk, uint32: u.uint32, remaining: i + 1, pickIndex: j, card: `자리 ${i + 1} = ${holdemCard(deck[i]).label}` });
  }
  return { deck, steps, streamMacs: stream.blocks.map((hex, b) => ({ msg: `${cli}:${n}:${b}`, hex })) };
}

export const TEXAS_AI_STREETS = Object.freeze(['preflop', 'flop', 'turn', 'river']);
export const TEXAS_AI_STREET_NAME = Object.freeze({ preflop: '프리플랍', flop: '플랍', turn: '턴', river: '리버' });
export const TEXAS_AI_STEPS = 4; // 리밋 규칙상 한 스트리트에서 딜러 결정은 많아야 3~4번
const AI_LIMIT = Math.floor(2 ** 32 / 10000) * 10000;

/** 딜러 결정 난수 r(0~9999): mac의 4바이트 묶음 8개 중 리젝션을 통과한 첫 값 */
export function texasAiR(macHex) {
  let x = 0;
  let rejected = 0;
  for (let k = 0; k < 8; k += 1) {
    x = parseInt(macHex.slice(k * 8, k * 8 + 8), 16);
    if (x < AI_LIMIT) return { r: x % 10000, uint32: x, chunkIndex: k, rejected };
    rejected += 1;
  }
  return { r: x % 10000, uint32: x, chunkIndex: 7, rejected, allRejected: true };
}

export async function verifyTexasHoldem({ commit, seed, client, nonce }, opts = {}) {
  const p = parseCommitInputs({ commit, seed, client, nonce });
  if (p.error) return { ok: false, error: p.error };
  const { cmt, srv, cli, n } = p;
  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const { deck, steps, streamMacs } = await shuffle52(srv, cli, n, opts);
  const player = [deck[0], deck[1]];
  const dealer = [deck[2], deck[3]];
  const board = [deck[4], deck[5], deck[6], deck[7], deck[8]];
  const playerBest = holdemBestOfSeven([...player, ...board]);
  const dealerBest = holdemBestOfSeven([...dealer, ...board]);
  const cmp = playerBest.score > dealerBest.score ? 1 : playerBest.score < dealerBest.score ? -1 : 0;
  const outcome = cmp > 0 ? 'PLAYER' : cmp < 0 ? 'DEALER' : 'TIE';
  const aiR = [];
  for (const street of TEXAS_AI_STREETS) {
    for (let step = 0; step < TEXAS_AI_STEPS; step += 1) {
      const msg = `${cli}:${n}:ai:${street}:${step}`;
      const { hex } = await hmacSha256Hex(srv, msg, opts);
      aiR.push({ street, streetName: TEXAS_AI_STREET_NAME[street], step, msg, hex, ...texasAiR(hex) });
    }
  }
  return {
    ok: commitMatches,
    game: 'texas_holdem',
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    streamMacs,
    steps,
    deckTop9: deck.slice(0, 9),
    player: player.map(holdemCard),
    dealer: dealer.map(holdemCard),
    board: board.map(holdemCard),
    playerBest: { ...playerBest, cards: playerBest.cards.map(holdemCard) },
    dealerBest: { ...dealerBest, cards: dealerBest.cards.map(holdemCard) },
    outcome,
    outcomeLabel: outcome === 'PLAYER' ? '내 패 승' : outcome === 'DEALER' ? '딜러 승' : '무승부(칩 반환)',
    aiR,
  };
}

/** 미시시피 스터드 배당(순이익 배수, 총 베팅 T 기준). null = 원금 반환, -1 = 패배 */
export function mississippiPay(cards5) {
  const score = holdemScore5(cards5);
  const category = Math.floor(score / 16 ** 5);
  const top = Math.floor(score / 16 ** 4) % 16;
  const royal = category === 8 && top === 12;
  let name = HOLDEM_CATEGORY_NAME[royal ? 9 : category];
  let net;
  if (royal) net = 500;
  else net = { 8: 100, 7: 40, 6: 10, 5: 6, 4: 4, 3: 3, 2: 2 }[category];
  if (category === 1) {
    const pairRank = HOLDEM_RANK_TEXT[top];
    name = `${pairRank} 원페어`;
    net = top >= 9 ? 1 : top >= 4 ? 0 : -1; // J~A 1:1 · 6~10 반환 · 2~5 패배
  }
  if (category === 0) net = -1;
  const label = net === -1 ? '패배(총 베팅 몰수)' : net === 0 ? '원금 반환(총 베팅 그대로 돌려받음)' : `${net}:1 — 총 베팅의 ${net + 1}배 돌려받음`;
  return { score, category, royal, name, net, label };
}

export async function verifyMississippiStud({ commit, seed, client, nonce }, opts = {}) {
  const p = parseCommitInputs({ commit, seed, client, nonce });
  if (p.error) return { ok: false, error: p.error };
  const { cmt, srv, cli, n } = p;
  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const { deck, steps, streamMacs } = await shuffle52(srv, cli, n, opts);
  const player = [deck[0], deck[1]];
  const board = [deck[2], deck[3], deck[4]];
  const pay = mississippiPay([...player, ...board]);
  return {
    ok: commitMatches,
    game: 'mississippi_stud',
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    streamMacs,
    steps,
    deckTop5: deck.slice(0, 5),
    player: player.map(holdemCard),
    board: board.map(holdemCard),
    hand: pay,
  };
}

/* ============================================================================
 * 13. POWERBALL (60초 drand · 일반볼 5개 1~28 + 파워볼 0~9)
 * URL: #game=powerball&round=<int>&drand=<int>&randomness=<hex64>
 * drand = floor((round×60 + 54 − 1692803367) / 3) + 1  (매 회차 :54 발행, 베팅 마감 :45 뒤)
 * 난수열: SHA256("POWERBALL-V1:round:drand:randomness:b") 블록, uniform 리젝션(10절)
 * 일반볼: pool [1..28], i = 0..4에서 j = i + uniform(28 − i), pool[i] ↔ pool[j], 공 = pool[0..4](뽑힌 순서)
 * 파워볼: uniform(10). 합계 홀짝 · 언더(≤72)/오버(≥73) · 소(≤64)/중(65~80)/대(≥81) · 파워볼 홀짝 · 언더(≤4)/오버(≥5)
 * ============================================================================ */

export async function verifyPowerball({ round, drand, randomness }, opts = {}) {
  const roundNo = Number(String(round ?? '').trim());
  const drandRound = Number(String(drand ?? '').trim());
  const rand = String(randomness ?? '').trim().toLowerCase();
  if (!Number.isSafeInteger(roundNo) || roundNo < 0) return { ok: false, error: '회차 번호(round)는 0 이상의 정수여야 합니다.' };
  if (!Number.isSafeInteger(drandRound)) return { ok: false, error: 'drand 번호는 정수여야 합니다.' };
  if (!HEX64.test(rand)) return { ok: false, error: '난수(randomness)는 64자리 16진수여야 합니다.' };

  const promisedDrand = ladderDrandRoundFor(roundNo);
  const drandRoundMatches = drandRound === promisedDrand;
  const base = `POWERBALL-V1:${roundNo}:${drandRound}:${rand}`;
  let method = null;
  const stream = blockStream(async (b) => {
    const r = await sha256Hex(`${base}:${b}`, opts);
    method = method ?? r.method;
    return r.hex;
  });
  const pool = Array.from({ length: 28 }, (_, i) => i + 1);
  const steps = [];
  for (let i = 0; i < 5; i += 1) {
    const u = await stream.uniform(28 - i);
    const j = i + u.pick;
    [pool[i], pool[j]] = [pool[j], pool[i]];
    steps.push({ slot: `일반볼 ${i + 1}${u.rejected ? ` (버린 값 ${u.rejected}개)` : ''}`, hexChunk: u.chunk, uint32: u.uint32, remaining: 28 - i, pickIndex: u.pick, card: `${pool[i]}번 공` });
  }
  const pu = await stream.uniform(10);
  steps.push({ slot: `파워볼${pu.rejected ? ` (버린 값 ${pu.rejected}개)` : ''}`, hexChunk: pu.chunk, uint32: pu.uint32, remaining: 10, pickIndex: pu.pick, card: `파워볼 ${pu.pick}` });
  const balls = pool.slice(0, 5);
  const powerball = pu.pick;
  const sum = balls.reduce((a, c) => a + c, 0);
  return {
    ok: drandRoundMatches,
    game: 'powerball',
    method,
    roundNo,
    drandRound,
    promisedDrand,
    drandRoundMatches,
    randomness: rand,
    drandUrl: drandPublicUrl(drandRound),
    seed: `${base}:0`,
    digestHex: stream.blocks[0],
    blockCount: stream.blocks.length,
    steps,
    balls,
    powerball,
    sum,
    sumOddEven: sum % 2 ? '홀' : '짝',
    sumUnderOver: sum <= 72 ? '언더' : '오버',
    sumSize: sum <= 64 ? '소' : sum <= 80 ? '중' : '대',
    pbOddEven: powerball % 2 ? '홀' : '짝',
    pbUnderOver: powerball <= 4 ? '언더' : '오버',
    warning: drandRoundMatches ? null : `약속된 drand 번호는 #${promisedDrand}이지만 입력값은 #${drandRound}입니다.`,
  };
}

/* ============================================================================
 * 14. MINES (5×5 · 지뢰 1~24개 · Commit-Reveal)
 * URL: #game=mines&mines=<1..24>&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>
 * 난수열: HMAC_SHA256(seed, "client:nonce:<지뢰 수>:b") 블록(예: "abc:7:3:0"), uniform 리젝션(10절)
 * 칸 0..24(행 = ⌊칸/5⌋+1, 열 = 칸%5+1). i = 24..1, j = uniform(i+1), cells[i] ↔ cells[j]. 지뢰 = cells[0..mines-1]
 * ============================================================================ */

export const minesCellName = (cell) => `${Math.floor(cell / 5) + 1}행 ${(cell % 5) + 1}열`;

export async function verifyMines({ mines, commit, seed, client, nonce }, opts = {}) {
  const p = parseCommitInputs({ commit, seed, client, nonce });
  if (p.error) return { ok: false, error: p.error };
  const minesText = String(mines ?? '').trim();
  const M = Number(minesText);
  if (!/^\d+$/.test(minesText) || M < 1 || M > 24) return { ok: false, error: '지뢰 수(mines)는 1~24 사이의 정수여야 합니다.' };
  const { cmt, srv, cli, n } = p;
  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const stream = blockStream(async (b) => (await hmacSha256Hex(srv, `${cli}:${n}:${M}:${b}`, opts)).hex);
  const cells = Array.from({ length: 25 }, (_, i) => i);
  const steps = [];
  for (let i = 24; i >= 1; i -= 1) {
    const u = await stream.uniform(i + 1);
    const j = u.pick;
    [cells[i], cells[j]] = [cells[j], cells[i]];
    steps.push({ slot: `${25 - i}번째 섞기 · 자리 ${i + 1} ↔ ${j + 1}${u.rejected ? ` (버린 값 ${u.rejected}개)` : ''}`, hexChunk: u.chunk, uint32: u.uint32, remaining: i + 1, pickIndex: j, card: `자리 ${i + 1} = ${minesCellName(cells[i])}` });
  }
  const mineOrder = cells.slice(0, M);
  const mineSet = new Set(mineOrder);
  return {
    ok: commitMatches,
    game: 'mines',
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    mines: M,
    streamMacs: stream.blocks.map((hex, b) => ({ msg: `${cli}:${n}:${M}:${b}`, hex })),
    steps,
    mineOrder,
    mineCells: [...mineOrder].sort((a, b) => a - b),
    board: Array.from({ length: 25 }, (_, c) => mineSet.has(c)),
  };
}

/* ============================================================================
 * 15. 공통 — 게임이 보여 준 카드(cards, 선택)와 대조 (맞고 · 3장 섯다 · 로우 바둑이)
 * 비우면 잠금 번호만 대조하고, 넣으면 다시 계산한 카드와 자리마다 맞춘다.
 * ============================================================================ */

function compareShownCards(text, computed, toCode, example) {
  const raw = String(text ?? '').trim();
  if (!raw) return { shownCards: null, cardsDiffer: 0 };
  const shownCards = raw.split(raw.includes(',') ? ',' : /\s+/).map((t) => toCode(t.trim()));
  if (shownCards.length !== computed.length || shownCards.includes(null)) {
    return { error: `게임이 보여 준 카드(cards)는 ${computed.length}장을 순서대로 쉼표로 나눠 넣어 주세요(예: ${example}). 비워 두어도 됩니다.` };
  }
  return { shownCards, cardsDiffer: shownCards.filter((c, i) => c !== computed[i]).length };
}

const cardsWarning = (n) => (n ? `잠금 번호는 맞지만, 게임이 보여 준 카드 가운데 ${n}장이 다시 계산한 카드와 다릅니다.` : null);

/* ============================================================================
 * 16. MATGO (맞고 · 화투 48장 + 보너스 쌍피 2장 = 50장 · Commit-Reveal)
 * URL: #game=matgo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&redeal=<int>][&cards=<0~49 숫자 50개, 쉼표>]
 * block = floor(i/8), mac = HMAC_SHA256(seed, "matgo:deck:client:nonce:redeal:block"), pick = uint32(mac[8(i%8)..]) % (50 - i)
 * 배분: 먼저 치는 쪽 0~9, 상대 10~19, 바닥 20~27, 더미 28~49(앞이 맨 위). 바닥의 보너스는 더미 맨 위 장으로 채운다.
 * 채운 바닥 8장에 같은 월 4장이 있으면 redeal 을 1 올려 다시 섞는다(redeal 은 0부터).
 * ============================================================================ */

const MATGO_KINDS = ['GRPP', 'YRPP', 'GRPP', 'YRPP', 'YRPP', 'YRPP', 'YRPP', 'GYPP', 'YRPP', 'YRPP', 'GSPP', 'GYRS'].join('');
const MATGO_KIND_NAME = Object.freeze({ G: '광', Y: '열끗', R: '띠', P: '피', S: '쌍피' });

/** 카드 번호 0~47 = (월-1)*4 + 자리, 48·49 = 보너스 쌍피 */
export function matgoCardLabel(code) {
  return code >= 48 ? '보너스 쌍피' : `${Math.floor(code / 4) + 1}월 ${MATGO_KIND_NAME[MATGO_KINDS[code]]}`;
}

/** 바닥 8장에 같은 월 4장이 깔렸으면 그 월, 아니면 0 */
function matgoRedealMonth(deck) {
  const stock = deck.slice(28);
  const count = new Array(13).fill(0);
  for (let c of deck.slice(20, 28)) {
    while (c >= 48) c = stock.shift();
    count[Math.floor(c / 4) + 1] += 1;
  }
  return Math.max(0, count.indexOf(4));
}

async function shuffleMatgo(srv, cli, n, redeal, opts) {
  const remaining = Array.from({ length: 50 }, (_, i) => i);
  const deck = [];
  const steps = [];
  const streamMacs = [];
  for (let i = 0; i < 50; i += 1) {
    if (i % 8 === 0) {
      const msg = `matgo:deck:${cli}:${n}:${redeal}:${i / 8}`;
      streamMacs.push({ msg, hex: (await hmacSha256Hex(srv, msg, opts)).hex });
    }
    const hexChunk = streamMacs.at(-1).hex.slice(8 * (i % 8), 8 * (i % 8) + 8);
    const uint32 = parseInt(hexChunk, 16);
    const pickIndex = uint32 % (50 - i);
    const [code] = remaining.splice(pickIndex, 1);
    deck.push(code);
    steps.push({ slot: `${i + 1}번째 장`, hexChunk, uint32, remaining: 50 - i, pickIndex, card: `${matgoCardLabel(code)} (${code}번)` });
  }
  return { deck, steps, streamMacs };
}

export async function verifyMatgo({ commit, seed, client, nonce, redeal, cards }, opts = {}) {
  // 이 게임은 섞기 단어의 앞뒤 빈칸도 계산에 그대로 쓴다
  const p = parseCommitInputs({ commit, seed, client, nonce }, { rawClient: true });
  if (p.error) return { ok: false, error: p.error };
  const { cmt, srv, cli, n } = p;
  const redealText = String(redeal ?? '').trim();
  if (!/^\d{0,3}$/.test(redealText)) return { ok: false, error: '다시 섞기(redeal)는 0 이상의 정수여야 합니다(비워 두면 직접 셉니다).' };
  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const redealMonths = [];
  let dealt = null;
  while (!dealt) {
    const tried = await shuffleMatgo(srv, cli, n, redealMonths.length, opts);
    const month = matgoRedealMonth(tried.deck);
    if (month) redealMonths.push(month);
    else dealt = tried;
  }
  const redealCount = redealMonths.length;
  const redealMatches = redealText === '' || Number(redealText) === redealCount;
  const shown = compareShownCards(cards, dealt.deck, (t) => (/^\d{1,2}$/.test(t) && Number(t) < 50 ? Number(t) : null), '12, 48, 3, …');
  if (shown.error) return { ok: false, error: shown.error };
  return {
    ok: commitMatches && redealMatches && shown.cardsDiffer === 0,
    game: 'matgo',
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    ...dealt,
    redeal: redealCount,
    redealMonths,
    redealMatches,
    ...shown,
    warning: !commitMatches ? null : !redealMatches ? `다시 섞은 횟수가 다릅니다. 넣은 값은 ${Number(redealText)}번, 다시 계산한 값은 ${redealCount}번입니다.` : cardsWarning(shown.cardsDiffer),
  };
}

/* ============================================================================
 * 17. SEOTDA3 (3장 섯다 · 섯다와 같은 20장 · 6장 · Commit-Reveal)
 * URL: #game=seotda3&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&cards=<6장, 쉼표: 8G,3R,…>]
 * mac = HMAC_SHA256(seed, "client:nonce"), pick = uint32(mac[8i..]) % (20 - i), 순서 = 내 1·2, 딜러 1·2, 내 3, 딜러 3
 * ============================================================================ */

export const SEOTDA3_SLOTS = Object.freeze(['내 첫째', '내 둘째', '딜러 첫째', '딜러 둘째', '내 셋째', '딜러 셋째']);
const SEOTDA_KIND_CODE = Object.freeze({ 광: 'G', 열끗: 'Y', 띠: 'R' });

/** 「8G」 · 「8광」 · 「8월 공산 광」 → 8G. 덱에 없는 카드면 null */
function seotdaCardCode(text) {
  const m = /^(10|[1-9])(?:월.*)?(광|열끗|띠|[GYR])$/.exec(text.replace(/\s+/g, ''));
  const code = m ? `${m[1]}${SEOTDA_KIND_CODE[m[2]] || m[2]}` : null;
  return SEOTDA_DECK.includes(code) ? code : null;
}

export async function verifySeotda3({ commit, seed, client, nonce, cards }, opts = {}) {
  const p = parseCommitInputs({ commit, seed, client, nonce });
  if (p.error) return { ok: false, error: p.error };
  const { cmt, srv, cli, n } = p;
  if (n < 1) return { ok: false, error: '판 번호(nonce)는 1 이상의 정수여야 합니다.' };
  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const { hex: macHex } = await hmacSha256Hex(srv, `${cli}:${n}`, opts);
  const remainingDeck = [...SEOTDA_DECK];
  const deck = [];
  const steps = SEOTDA3_SLOTS.map((slot, i) => {
    const hexChunk = macHex.slice(8 * i, 8 * i + 8);
    const uint32 = parseInt(hexChunk, 16);
    const remaining = 20 - i;
    const pickIndex = uint32 % remaining;
    const [code] = remainingDeck.splice(pickIndex, 1);
    deck.push(code);
    return { slot, hexChunk, uint32, remaining, pickIndex, card: { code, label: `${seotdaCardLabel(code)} · ${code}` } };
  });
  const shown = compareShownCards(cards, deck, seotdaCardCode, '8광, 3띠, 10열끗, …');
  if (shown.error) return { ok: false, error: shown.error };
  return {
    ok: commitMatches && shown.cardsDiffer === 0,
    game: 'seotda3',
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    macHex,
    steps,
    deck,
    firstActor: n % 2 === 1 ? 'player' : 'dealer',
    ...shown,
    warning: commitMatches ? cardsWarning(shown.cardsDiffer) : null,
  };
}

/* ============================================================================
 * 18. BADUGI (로우 바둑이 · 52장 전체 순서 · Commit-Reveal)
 * URL: #game=badugi&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&cards=<52장, 쉼표: AS,TD,…>]
 * N = HMAC_SHA256(seed, "client:nonce") 256비트를 큰 수 하나로 읽은 값.
 * 남은 카드(S·H·D·C × A..K 순서) r장 가운데 (N % r)번째를 뽑고 N = floor(N / r). 52번 반복한다.
 * 배분: 내 처음 네 장 0~3, 딜러 처음 네 장 4~7, 커트는 8부터. 판 번호가 홀수면 내가, 짝수면 딜러가 선공.
 * ============================================================================ */

export const BADUGI_DECK = Object.freeze(SUITS.flatMap((s) => [...'A23456789TJQK'].map((r) => r + s)));

export function badugiCardLabel(code) {
  return `${SUIT_GLYPH[code[1]]}${code[0] === 'T' ? '10' : code[0]}`;
}

export async function verifyBadugi({ commit, seed, client, nonce, cards }, opts = {}) {
  const p = parseCommitInputs({ commit, seed, client, nonce });
  if (p.error) return { ok: false, error: p.error };
  const { cmt, srv, cli, n } = p;
  if (n < 1) return { ok: false, error: '판 번호(nonce)는 1 이상의 정수여야 합니다.' };
  const { hex: computedCommit, method } = await sha256Hex(srv, opts);
  const commitMatches = computedCommit === cmt;
  const { hex: macHex } = await hmacSha256Hex(srv, `${cli}:${n}`, opts);
  const left = [...BADUGI_DECK];
  const deck = [];
  const steps = [];
  let big = BigInt(`0x${macHex}`);
  while (left.length > 0) {
    const remaining = left.length;
    const pickIndex = Number(big % BigInt(remaining));
    const [code] = left.splice(pickIndex, 1);
    deck.push(code);
    // 결과에 BigInt 를 남기지 않는다(JSON 비교용): 그때의 N 은 16진수 글자로 둔다
    steps.push({ slot: `${deck.length}번째 장`, hexChunk: big.toString(16), uint32: 'N', remaining, pickIndex, card: badugiCardLabel(code) });
    big /= BigInt(remaining);
  }
  const toCode = (t) => {
    const code = t.toUpperCase().replace(/^10/, 'T');
    return BADUGI_DECK.includes(code) ? code : null;
  };
  const shown = compareShownCards(cards, deck, toCode, 'AS, TD, 7C, …');
  if (shown.error) return { ok: false, error: shown.error };
  return {
    ok: commitMatches && shown.cardsDiffer === 0,
    game: 'badugi',
    method,
    commit: cmt,
    computedCommit,
    commitMatches,
    seed: srv,
    client: cli,
    nonce: n,
    macHex,
    steps,
    deck,
    firstActor: n % 2 === 1 ? 'player' : 'dealer',
    ...shown,
    warning: commitMatches ? cardsWarning(shown.cardsDiffer) : null,
  };
}

// CleanPlay Labs Independent Verifier — Browser UI Controller
// 100% client-side, zero innerHTML with untrusted text, zero server tracking.

import {
  DRAND_CHAIN_HASH,
  DRAND_RELAYS,
  drandPublicUrl,
  SUIT_GLYPH,
  verifyBaccarat,
  verifyLadder,
  verifySeotda,
  verifyBlackjack,
  verifyIndianPoker,
  verifyHiLo,
  verifyJackpot,
  verifyDorijitgo,
  verifyCrash,
  verifyJackpot5,
  verifyTexasHoldem,
  verifyMississippiStud,
  verifyPowerball,
  verifyMines,
  verifyMatgo,
  verifySeotda3,
  verifyBadugi,
  verifyDrandBeaconSignature,
  mutateOneHexChar,
  seotdaCardLabel,
  indianPokerCardLabel,
  dorijitgoCardLabel,
  minesCellName,
  matgoCardLabel,
  badugiCardLabel,
  SEOTDA3_SLOTS,
  JACKPOT_SYMBOL_NAME,
  JACKPOT5_SYMBOL_NAME,
  JACKPOT5_SPIN_CAP_CENTS,
} from './engines.js';
import { sha256Hex, hasWebCrypto } from './crypto.js';

// legacy: 탭에는 숨기고, 예전에 발급된 #game=… 링크로 들어왔을 때만 보인다
// window: 값이 나오는 게임 안 확인 창 이름. 카드(cards)까지 넣어 견줄 수 있는 게임에만 있다
const GAMES = [
  { id: 'baccarat', name: '바카라', mode: 'drand 60초', type: 'drand' },
  { id: 'ladder', name: '사다리', mode: 'drand 60초', type: 'drand' },
  { id: 'seotda', name: '섯다', mode: '사전 봉인', type: 'commit' },
  { id: 'blackjack', name: '블랙잭', mode: '사전 봉인', type: 'commit' },
  { id: 'indian_poker', name: '인디언 포커', mode: '사전 봉인', type: 'commit' },
  { id: 'hi_lo', name: '하이로우', mode: '사전 봉인', type: 'commit' },
  { id: 'jackpot5', name: '잭팟', mode: '사전 봉인 · 5×3', type: 'commit', nonceFrom: 0 },
  { id: 'jackpot', name: '잭팟 (이전 3×3)', mode: '사전 봉인', type: 'commit', nonceFrom: 0, legacy: true },
  { id: 'dorijitgo', name: '도리짓고땡', mode: '사전 봉인', type: 'commit', nonceFrom: 0 },
  { id: 'crash', name: '그래프', mode: '해시 체인', type: 'chain' },
  { id: 'texas_holdem', name: '텍사스 홀덤', mode: '사전 봉인 · 1:1', type: 'commit' },
  { id: 'powerball', name: '파워볼', mode: 'drand 60초', type: 'drand' },
  { id: 'mines', name: '지뢰찾기', mode: '사전 봉인', type: 'commit' },
  { id: 'mississippi_stud', name: '미시시피 스터드', mode: '사전 봉인', type: 'commit' },
  { id: 'matgo', name: '맞고', mode: '사전 봉인', type: 'commit', nonceFrom: 0, window: '이 판 확인' },
  { id: 'seotda3', name: '3장 섯다', mode: '사전 봉인', type: 'commit', window: '공정성' },
  { id: 'badugi', name: '로우 바둑이', mode: '사전 봉인', type: 'commit', window: '이 판 확인하기' },
];

// 1글자 조작 체험에서 바꾸는 입력칸: drand 난수 · 사전 봉인 원문 · 해시 체인 이번 회차 해시
const TAMPER_FIELD = { drand: 'randomness', commit: 'seed', chain: 'hash' };

const GAME_MAP = new Map(GAMES.map((g) => [g.id, g]));

// Deterministic public sample vectors for visitors without a #hash link
const SAMPLES = {
  baccarat: {
    round: '202612211200',
    drand: '35017010',
    randomness: '077d6bca9f5fa234f194e533fdb20ac55af4b6d351fec552be17b397664eb5c8',
  },
  ladder: {
    round: '29964000',
    drand: '35012230',
    randomness: '4010b80e53c8a73b68594ec0a913b146efa12053bb77a02128dfb21e4ae74824',
  },
  seotda: {
    seed: '1111111111111111111111111111111111111111111111111111111111111111',
    client: 'cleanplay-demo-seed',
    nonce: '1',
  },
  blackjack: {
    seed: '2222222222222222222222222222222222222222222222222222222222222222',
    client: 'cleanplay-bj-demo',
    nonce: '1',
    actions: 'STAND',
  },
  indian_poker: {
    seed: '3333333333333333333333333333333333333333333333333333333333333333',
    client: 'cleanplay-ip-demo',
    nonce: '1',
  },
  hi_lo: {
    seed: '4444444444444444444444444444444444444444444444444444444444444444',
    client: 'cleanplay-hl-demo',
    nonce: '1',
  },
  jackpot: {
    seed: '5555555555555555555555555555555555555555555555555555555555555555',
    client: 'cleanplay-jp-demo',
    nonce: '2',
  },
  dorijitgo: {
    seed: '6666666666666666666666666666666666666666666666666666666666666666',
    client: 'cleanplay-dj-demo',
    nonce: '0',
  },
  crash: {
    round: '1',
    hash: '7777777777777777777777777777777777777777777777777777777777777777',
    salt: 'CLEANPLAY-CRASH-V1:drand-quicknet:35025396:8b184dd4152ea592f07d02acd0ed85d210639cee0332445359574f0bed9ecfdc',
  },
  jackpot5: {
    seed: '8888888888888888888888888888888888888888888888888888888888888888',
    client: 'cleanplay-jp5-demo',
    nonce: '94',
    preset: 'std',
  },
  texas_holdem: {
    seed: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    client: 'cleanplay-th-demo',
    nonce: '49',
  },
  mississippi_stud: {
    seed: 'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    client: 'cleanplay-ms-demo',
    nonce: '59',
  },
  // 실제 지난 회차(drand 공식 서버 실시간 대조가 되는 값)
  powerball: {
    round: '29965881',
    drand: '35049850',
    randomness: 'a98170069f6c17aa4f99ca026b578139652770b6983b7997371a7aef956f9e1e',
  },
  mines: {
    seed: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    client: 'cleanplay-mines-demo',
    nonce: '1',
    mines: '3',
  },
  matgo: {
    seed: 'dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd',
    client: 'cleanplay-mg-demo',
    nonce: '0',
    redeal: '0',
    cards: '35,48,42,9,3,24,28,0,47,4,33,13,14,5,40,22,45,49,7,44,37,11,34,16,43,32,26,17,30,1,15,6,27,46,31,25,38,20,10,21,29,41,8,12,18,39,23,2,36,19',
  },
  seotda3: {
    seed: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',
    client: 'cleanplay-s3-demo',
    nonce: '1',
    cards: '10R,3R,3G,8G,4Y,9Y',
  },
  badugi: {
    seed: 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
    client: 'cleanplay-bd-demo',
    nonce: '1',
    cards: 'KD JS AD AC 9H 6S TH TS 7S KH 7H 9S 6D QC 9D JC 8C 6C 7D KC 3C 2C 5D 4H 8H 6H 7C 8D TD TC QD 2S JH 5H 2D 4D QH KS 4S AS 5C AH 5S 3D 3S 4C QS 3H 8S 9C 2H JD',
  },
};

const state = {
  game: 'baccarat',
  values: {},
  tamper: null,
  originalResult: null,
  lastResult: null,
  drandLive: null,
  drandRelay: new Map(), // 라운드 → 실시간 대조에서 서명이 맞게 답한 주소
  runId: 0,
};

const $ = (id) => document.getElementById(id);

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function diffText(str, compareTo, highlightIndex = null) {
  const wrap = el('span');
  const s = String(str);
  const c = compareTo !== null && compareTo !== undefined ? String(compareTo) : null;
  for (let i = 0; i < s.length; i += 1) {
    const isDiff = (highlightIndex !== null && i === highlightIndex) || (c !== null && s[i] !== c[i]);
    wrap.append(isDiff ? el('mark', { class: 'diff', text: s[i] }) : document.createTextNode(s[i]));
  }
  return wrap;
}

function formatStandardCard(cardOrCode, tag = '') {
  const suit = typeof cardOrCode === 'string' ? cardOrCode[0] : cardOrCode.suit;
  const rank = typeof cardOrCode === 'string' ? cardOrCode.slice(1) : cardOrCode.rank;
  const isRed = suit === 'H' || suit === 'D';
  const glyph = SUIT_GLYPH[suit] || suit;
  return el(
    'div',
    { class: `card-chip${isRed ? ' is-red' : ''}` },
    el('span', { text: `${glyph}${rank}` }),
    tag ? el('small', { text: tag }) : null,
  );
}

function renderTabs() {
  const nav = $('game-tabs');
  nav.replaceChildren(
    ...GAMES.filter((g) => !g.legacy || state.game === g.id).map((g) =>
      el(
        'button',
        {
          type: 'button',
          class: 'tab-btn',
          role: 'tab',
          'aria-selected': state.game === g.id ? 'true' : 'false',
          onclick: () => switchGame(g.id),
        },
        el('span', { text: g.name }),
        el('span', { class: 'tab-mode', text: g.mode }),
      ),
    ),
  );
}

function fieldsForGame(gameId) {
  const meta = GAME_MAP.get(gameId);
  if (meta.type === 'drand') {
    return [
      { key: 'round', label: gameId === 'baccarat' ? '회차 번호 (round, YYYYMMDDHHMM)' : gameId === 'powerball' ? '회차 번호 (round · 1분 1회차)' : '회차 번호 (round)', placeholder: SAMPLES[gameId].round },
      { key: 'drand', label: 'drand 공개 라운드 번호 (drand)', placeholder: SAMPLES[gameId].drand },
      { key: 'randomness', label: '공개 난수 64자 (randomness)', placeholder: '64자리 소문자 16진수', full: true },
    ];
  }
  if (meta.type === 'chain') {
    return [
      { key: 'round', label: '회차 번호 (round)', placeholder: '1 이상의 정수' },
      { key: 'hash', label: '이번 회차 값 (hash · H[k], 크래시 후 공개)', placeholder: '64자리 소문자 16진수', full: true },
      { key: 'prev', label: '직전 회차 값 (prev · H[k-1], 이미 공개됨)', placeholder: '64자리 소문자 16진수', full: true },
      { key: 'salt', label: '이번 체인의 솔트 (salt)', placeholder: 'CLEANPLAY-CRASH-V1:drand-quicknet:<drand 회차>:<난수 64자>', full: true },
      { key: 'rtp', label: '목표 RTP (선택 · rtp, 정수 %)', placeholder: '비워두면 기본 97' },
      { key: 'max', label: '최대 배수 (선택 · max, 정수 ×)', placeholder: '비워두면 기본 1000' },
    ];
  }
  // 칸 이름과 순서는 각 게임의 확인 창에 나오는 그대로다. raw: 앞뒤 빈칸도 값의 일부라 지우지 않는다
  if (gameId === 'matgo') {
    return [
      { key: 'commit', label: '잠금 번호 64자 (commit)', placeholder: '64자리 소문자 16진수', full: true },
      { key: 'seed', label: '비밀 값 (seed)', placeholder: '64자리 16진수', full: true },
      { key: 'client', label: '섞기 단어 (client)', placeholder: '예: my-seed-123', raw: true },
      { key: 'nonce', label: '판 번호 (nonce)', placeholder: '0 이상의 정수 (첫 판은 0)' },
      { key: 'redeal', label: '다시 섞기 (선택 · redeal)', placeholder: '비워두면 직접 셉니다' },
      { key: 'cards', label: '화투 50장의 순서 (선택 · cards)', placeholder: '카드 번호 0~49를 쉼표로 (비워두면 아래 그림으로 견주기)', full: true },
    ];
  }
  if (gameId === 'seotda3') {
    return [
      { key: 'commit', label: '잠금 번호 64자 (commit)', placeholder: '64자리 소문자 16진수', full: true },
      { key: 'seed', label: '상자 속 원문 (seed)', placeholder: '64자리 16진수', full: true },
      { key: 'client', label: '내 섞기 단어 (client · 뒤에 붙은 8글자까지)', placeholder: '예: 보름달-1a2b3c4d' },
      { key: 'nonce', label: '판 번호 (nonce)', placeholder: '1 이상의 정수' },
      { key: 'cards', label: '여섯 장: 내 첫째, 내 둘째, 딜러 첫째, 딜러 둘째, 내 셋째, 딜러 셋째 (선택 · cards)', placeholder: '예: 8광, 3띠, 10열끗, 1광, 4띠, 9열끗', full: true },
    ];
  }
  if (gameId === 'badugi') {
    return [
      { key: 'commit', label: '잠금 번호 64자 (commit)', placeholder: '64자리 소문자 16진수', full: true },
      { key: 'client', label: '섞기 단어 (client)', placeholder: '예: my-seed-123' },
      { key: 'nonce', label: '판 번호 (nonce)', placeholder: '1 이상의 정수' },
      { key: 'seed', label: '서버 시드 (seed · 판이 끝나서 공개된 값)', placeholder: '64자리 16진수', full: true },
      { key: 'cards', label: '다시 섞은 52장 (선택 · cards)', placeholder: '확인 창의 52장을 그대로 붙여 넣기 (예: AS TD 7C …)', full: true },
    ];
  }
  const base = [
    { key: 'commit', label: '잠금 번호 64자 (commit)', placeholder: '64자리 소문자 16진수', full: true },
    { key: 'seed', label: '공개된 값 (seed · serverSeed)', placeholder: '64자리 16진수', full: true },
    { key: 'client', label: '내 섞기 단어 (client · clientSeed)', placeholder: '예: my-seed-123' },
    { key: 'nonce', label: '판 번호 (nonce)', placeholder: meta.nonceFrom === 0 ? '0 이상의 정수' : '1 이상의 정수' },
  ];
  if (gameId === 'jackpot') {
    base.push({ key: 'preset', label: '환수율 프리셋 (선택 · preset)', placeholder: '비워두면 기본 96.76 · 94.0 · 98.0' });
  }
  if (gameId === 'jackpot5') {
    base.push({ key: 'preset', label: '배당표 프리셋 (preset)', placeholder: 'low · std · high (비워두면 std)' });
  }
  if (gameId === 'mines') {
    base.push({ key: 'mines', label: '지뢰 수 (mines · 1~24)', placeholder: '예: 3' });
  }
  if (gameId === 'blackjack') {
    base.push({ key: 'actions', label: '내 행동 순서 (선택 · actions, 쉼표 구분)', placeholder: '예: HIT,STAND 또는 DOUBLE (비워두면 24장 슈 순서만 확인)', full: true });
  }
  return base;
}

function renderForm() {
  const form = $('input-grid');
  const fields = fieldsForGame(state.game);
  form.replaceChildren(
    ...fields.map((f) =>
      el(
        'div',
        { class: `field${f.full ? ' full' : ''}` },
        el('label', { for: `fld-${f.key}`, text: f.label }),
        el('input', {
          id: `fld-${f.key}`,
          name: f.key,
          type: 'text',
          autocomplete: 'off',
          spellcheck: 'false',
          placeholder: f.placeholder,
          value: state.values[f.key] ?? '',
          oninput: (ev) => {
            state.values[f.key] = ev.target.value;
          },
        }),
      ),
    ),
  );
}

function readFormValues() {
  const out = {};
  for (const f of fieldsForGame(state.game)) {
    const input = $(`fld-${f.key}`);
    out[f.key] = !input ? '' : f.raw ? input.value : input.value.trim();
  }
  state.values = out;
  return out;
}

async function runGameEngine(gameId, values, opts = {}) {
  switch (gameId) {
    case 'baccarat': return verifyBaccarat(values, opts);
    case 'ladder': return verifyLadder(values, opts);
    case 'seotda': return verifySeotda(values, opts);
    case 'blackjack': return verifyBlackjack(values, opts);
    case 'indian_poker': return verifyIndianPoker(values, opts);
    case 'hi_lo': return verifyHiLo(values, opts);
    case 'jackpot': return verifyJackpot(values, opts);
    case 'dorijitgo': return verifyDorijitgo(values, opts);
    case 'crash': return verifyCrash(values, opts);
    case 'jackpot5': return verifyJackpot5(values, opts);
    case 'texas_holdem': return verifyTexasHoldem(values, opts);
    case 'mississippi_stud': return verifyMississippiStud(values, opts);
    case 'powerball': return verifyPowerball(values, opts);
    case 'mines': return verifyMines(values, opts);
    case 'matgo': return verifyMatgo(values, opts);
    case 'seotda3': return verifySeotda3(values, opts);
    case 'badugi': return verifyBadugi(values, opts);
    default: return { ok: false, error: '지원하지 않는 게임입니다.' };
  }
}

async function checkDrandLive(drandRound, expectedRandomness) {
  const myRun = state.runId;
  const target = state.lastResult;
  const stale = () => myRun !== state.runId || state.lastResult !== target;
  const show = (status, text) => {
    state.drandLive = { status, text, round: drandRound, randomness: expectedRandomness };
    renderVerdict();
  };
  show('loading', 'drand에서 공개 난수를 받는 중…');

  for (const relay of DRAND_RELAYS) {
    const url = `https://${relay}/${DRAND_CHAIN_HASH}/public/${drandRound}`;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const body = await res.json();
      if (body.round !== drandRound || typeof body.randomness !== 'string' || typeof body.signature !== 'string') continue;
      const consistent = await verifyDrandBeaconSignature(body.randomness, body.signature);
      if (stale()) return;
      if (!consistent) return show('wait', '지금은 drand 응답이 이상해 비교하지 못했습니다.');
      state.drandRelay.set(drandRound, relay);
      if (body.randomness === expectedRandomness) {
        return show('ok', `drand 서버(${relay})의 #${drandRound} 난수와 같습니다.`);
      }
      return show('bad', `drand #${drandRound} 난수는 ${body.randomness.slice(0, 12)}… 이고 입력한 난수는 ${expectedRandomness.slice(0, 12)}… 입니다.`);
    } catch {
      /* try next relay */
    }
  }
  if (stale()) return;
  show('wait', '지금은 drand에 닿지 않아 비교하지 못했습니다.');
}

function renderVerdict() {
  const box = $('verdict-box');
  const res = state.lastResult;
  const orig = state.originalResult;
  const tamper = state.tamper;
  const meta = GAME_MAP.get(state.game);

  if (!res) {
    box.className = 'verdict is-idle';
    box.replaceChildren(
      el('h2', { class: 'verdict-title', text: `${meta.name} 독립 검증 준비 완료` }),
      el('p', {
        class: 'verdict-sub',
        text: meta.window
          ? `게임의 「${meta.window}」 창에 나온 값을 아래 입력칸에 붙여 넣거나 [샘플 데이터로 체험]을 눌러 바로 시험해 보세요. 검증 링크로 들어오면 값이 자동으로 채워집니다.`
          : '게임 화면의 [GitHub에서 1초 확인 ↗] 버튼으로 들어오면 값이 자동으로 채워져 1초 만에 검증됩니다. 아래 입력칸에 값을 붙여 넣거나 [샘플 데이터로 체험]을 눌러 바로 시험해 보세요.',
      }),
    );
    return;
  }

  if (res.error) {
    box.className = 'verdict is-idle';
    box.replaceChildren(
      el('h2', { class: 'verdict-title', text: '입력값을 확인해 주세요' }),
      el('p', { class: 'verdict-sub', text: res.error }),
    );
    return;
  }

  let tone = 'is-part'; // is-ok: 공개 난수까지 맞춰 봄 · is-part: 계산은 맞고 확인 1가지 남음 · is-warn: 행동 재생 실패 · is-bad: 어긋남
  let title = '';
  let todo = '';
  let sub = '';
  let key = null; // { big: 크게 보여 줄 값, full: 전체, open: 접힘 제목 }
  // 지금 보이는 값으로 받은 대조 결과만 쓴다
  const live = state.drandLive;
  const liveOf = (round, randomness) => (live && live.round === round && live.randomness === randomness ? live.status : null);
  const lockKey = () => ({ big: `잠금 #${res.commit.slice(0, 8)}`, full: res.commit, open: '64자 전체 보기' });

  if (tamper) {
    tone = 'is-bad';
    title = '체험 · 한 글자를 바꿨습니다';
    if (meta.type === 'drand') {
      sub = '난수를 한 글자만 바꿔도 결과가 완전히 달라집니다. 진짜 난수인지는 [공개 난수와 비교]로 확인합니다.';
    } else if (meta.type === 'chain') {
      const multNote = orig && orig.crashLabel ? ` 배수도 ${orig.crashLabel} → ${res.crashLabel}로 바뀝니다.` : '';
      sub = `이번 회차 값을 한 글자만 바꿔도 직전 회차 값과 이어지지 않습니다.${multNote}`;
    } else {
      sub = '공개된 값을 한 글자만 바꿔도 잠금 번호가 달라져 맞지 않습니다. 베팅 전에 잠금 번호를 봐 두면 바뀐 것을 알 수 있습니다.';
    }
  } else if (!res.ok) {
    tone = 'is-bad';
    title = '값이 맞지 않습니다';
    todo = '게임 화면에서 링크를 다시 열어 주세요.';
    sub = res.warning || '공개된 값으로 다시 계산한 잠금 번호가 링크의 번호와 다릅니다.';
    if (meta.window) {
      todo = `게임의 「${meta.window}」 창에 나온 값과 같은지 다시 보세요.`;
      sub = res.warning || '넣은 값으로 다시 계산한 잠금 번호가 넣은 잠금 번호와 다릅니다.';
    }
  } else if (meta.type === 'drand') {
    const status = liveOf(res.drandRound, res.randomness);
    if (status === 'ok') {
      tone = 'is-ok';
      title = '✅ 공개 난수와 같습니다';
      sub = '아래 결과가 게임 화면과 같은지 보세요.';
    } else if (status === 'bad') {
      tone = 'is-bad';
      title = '공개 난수와 다릅니다';
      todo = '게임 화면에서 링크를 다시 열어 주세요.';
      sub = `입력된 난수가 drand가 공개한 #${res.drandRound} 난수와 다릅니다.`;
    } else {
      title = '계산은 맞습니다';
      todo = status === 'wait' ? '잠시 뒤 다시 눌러 주세요.' : '아래 [공개 난수와 비교]를 눌러 주세요.';
      sub = `회차 번호에 맞는 공개 난수 번호(drand #${res.promisedDrand})로 다시 계산했습니다. 난수가 진짜인지는 아직 보지 않았습니다.`;
    }
  } else if (meta.type === 'chain') {
    if (res.saltDrand && liveOf(res.saltDrand.round, res.saltDrand.randomness) === 'bad') {
      tone = 'is-bad';
      title = '공개 난수와 다릅니다';
      todo = '게임 화면에서 링크를 다시 열어 주세요.';
      sub = `솔트에 적힌 난수가 drand가 공개한 #${res.saltDrand.round} 난수와 다릅니다.`;
    } else {
      title = '계산은 맞습니다';
      // 솔트 앞머리는 모든 체인이 같아서 끝 8자를 보여 준다
      key = { big: `솔트 끝 …${res.salt.slice(-8)}`, full: res.salt, open: '솔트 전체 보기' };
      todo = '「이번 체인의 솔트」 끝과 같으면 확인 끝입니다.';
      sub = '이번 회차 값이 직전 회차 값과 체인으로 이어집니다. 배수는 솔트에 따라 달라집니다.';
    }
  } else {
    title = '계산은 맞습니다';
    key = lockKey();
    todo = '베팅 전에 본 잠금 번호와 같으면 확인 끝입니다.';
    sub = '이 판에 공개된 값으로 다시 계산한 잠금 번호가 링크의 번호와 같습니다.';
    if (res.replay && res.replay.error) {
      tone = 'is-warn';
      title = '행동 기록이 맞지 않습니다';
      todo = '게임 화면에서 링크를 다시 열어 주세요.';
      sub = '카드 순서는 다시 계산했지만, 이 행동 순서로는 판이 끝까지 진행되지 않습니다.';
    }
    if (meta.window) {
      todo = res.shownCards
        ? '판 시작 전에 본 잠금 번호와 같으면, 카드 순서가 바뀌지 않았어요.'
        : '판 시작 전에 본 잠금 번호와 같고 아래 카드가 게임에서 본 카드와 같으면, 카드 순서가 바뀌지 않았어요.';
      sub = `넣은 값으로 다시 계산한 잠금 번호가 넣은 잠금 번호와 같습니다.${res.shownCards ? ` 넣은 카드 ${res.deck.length}장도 순서까지 같습니다.` : ''}`;
    }
  }

  box.className = `verdict ${tone}`;
  const actions = [];

  if (tamper) {
    actions.push(
      el('button', {
        type: 'button',
        class: 'btn btn-primary',
        text: '원래 값으로 돌리기',
        onclick: () => {
          state.tamper = null;
          runVerify(false);
        },
      }),
    );
  } else {
    actions.push(
      el('button', {
        type: 'button',
        class: 'btn btn-danger',
        text: '🧪 내가 직접 1글자 조작해보기',
        onclick: () => triggerTamper(),
      }),
    );
  }

  if (meta.type === 'drand') {
    const activeRand = tamper ? tamper.value : res.randomness;
    actions.unshift(
      el('button', {
        type: 'button',
        class: 'btn btn-gold',
        text: '공개 난수와 비교',
        onclick: () => checkDrandLive(res.drandRound, activeRand),
      }),
    );
    actions.push(
      el('a', {
        class: 'btn',
        href: drandPublicUrl(res.drandRound, state.drandRelay.get(res.drandRound)),
        target: '_blank',
        rel: 'noopener noreferrer',
        text: 'drand 원문 JSON 열기 ↗',
      }),
    );
  }

  if (meta.type === 'chain' && res.saltDrand) {
    actions.unshift(
      el('button', {
        type: 'button',
        class: 'btn btn-gold',
        text: '솔트를 공개 난수와 비교',
        onclick: () => checkDrandLive(res.saltDrand.round, res.saltDrand.randomness),
      }),
    );
    actions.push(
      el('a', {
        class: 'btn',
        href: drandPublicUrl(res.saltDrand.round, state.drandRelay.get(res.saltDrand.round)),
        target: '_blank',
        rel: 'noopener noreferrer',
        text: '솔트 drand 원문 JSON 열기 ↗',
      }),
    );
  }

  actions.push(
    el('button', {
      type: 'button',
      class: 'btn',
      text: '⚙️ 내장 암호 ↔ 순수 JS 교차 확인',
      onclick: () => compareEngines(),
    }),
  );

  const children = [
    el('h2', { class: 'verdict-title', text: title }),
    ...(key ? [el('div', { class: 'verdict-key', text: key.big })] : []),
    ...(todo ? [el('p', { class: 'verdict-todo', text: todo })] : []),
    el('p', { class: 'verdict-sub', text: sub }),
    ...(key ? [el('details', { class: 'verdict-full' }, [el('summary', { text: key.open }), el('code', { text: key.full })])] : []),
    el('div', { class: 'verdict-actions' }, actions),
  ];

  if (state.drandLive) {
    children.push(
      el('div', {
        // 솔트 난수 대조는 「일치」여도 판 전체 확인이 아니므로 초록을 쓰지 않는다
        class: `drand-live${state.drandLive.status === 'ok' && meta.type === 'drand' ? ' ok' : state.drandLive.status === 'bad' ? ' bad' : ''}`,
        text: state.drandLive.text,
      }),
    );
  }

  children.push(el('div', { id: 'engine-compare-note', class: 'panel-note', style: 'margin-top:10px' }));
  box.replaceChildren(...children);
}

function renderResultVisual() {
  const panel = $('result-panel');
  const res = state.lastResult;
  if (!res || res.error) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  const body = $('result-body');
  const note = $('result-method-note');
  note.textContent = `계산 엔진: ${res.method === 'WebCrypto' ? '브라우저 내장 Web Crypto' : '순수 JS FIPS 180-4 폴백'}`;

  if (res.game === 'baccarat') {
    const o = res.outcome;
    body.replaceChildren(
      el(
        'div',
        { class: 'result-summary' },
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '플레이어 (Player)' }), el('span', { class: 'score-pill', text: `${o.playerScore}점${o.playerDrew ? ' · P3 O' : ' · P3 X'}` })),
          el('div', { class: 'cards-row' }, o.playerCards.map((c, idx) => formatStandardCard(c, `P${idx + 1}`))),
        ),
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '뱅커 (Banker)' }), el('span', { class: 'score-pill', text: `${o.bankerScore}점${o.bankerDrew ? ' · B3 O' : ' · B3 X'}` })),
          el('div', { class: 'cards-row' }, o.bankerCards.map((c, idx) => formatStandardCard(c, `B${idx + 1}`))),
        ),
      ),
      el('div', {
        class: 'outcome-bar',
        text: `공식 결과: ${o.winnerLabel} · 홀짝(P1 ${o.cardParity.P1} / B1 ${o.cardParity.B1} / P2 ${o.cardParity.P2} / B2 ${o.cardParity.B2}) · 3번째 카드(P3 ${o.playerDrew ? 'O' : 'X'} / B3 ${o.bankerDrew ? 'O' : 'X'})`,
      }),
    );
    return;
  }

  if (res.game === 'ladder') {
    body.replaceChildren(
      el(
        'div',
        { class: 'ladder-badges' },
        el('div', { class: 'l-badge' }, el('span', { text: '출발' }), res.startLabel),
        el('div', { class: 'l-badge' }, el('span', { text: '가로줄 수' }), `${res.lines}줄`),
        el('div', { class: 'l-badge' }, el('span', { text: '도착 결과' }), res.resultLabel),
        el('div', { class: 'l-badge accent' }, el('span', { text: '최종 조합' }), `${res.comboLabel} (${res.comboCode})`),
      ),
      el('div', {
        class: 'outcome-bar',
        text: `#${res.roundNo} 회차 공식 사다리 결과: ${res.comboLabel} · 가로줄 위치(${res.rungPositions.map((p) => `${p}%`).join(', ')})`,
      }),
    );
    return;
  }

  if (res.game === 'seotda') {
    const ev = res.evaluation;
    const hwatu = (code, slot) =>
      el('div', { class: 'card-chip is-hwatu' }, el('span', { text: seotdaCardLabel(code) }), el('small', { text: `${slot} · ${code}` }));
    body.replaceChildren(
      el(
        'div',
        { class: 'result-summary' },
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '내 패 (Player)' }), el('span', { class: 'score-pill', text: ev.playerRank.name })),
          el('div', { class: 'cards-row' }, hwatu(res.playerCards[0], 'P1'), hwatu(res.playerCards[1], 'P2')),
        ),
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '딜러 패 (Dealer)' }), el('span', { class: 'score-pill', text: ev.dealerRank.name })),
          el('div', { class: 'cards-row' }, hwatu(res.dealerCards[0], 'D1'), hwatu(res.dealerCards[1], 'D2')),
        ),
      ),
      el('div', { class: 'outcome-bar', text: `쇼다운 판정: ${ev.outcomeLabel} (내 패 ${ev.playerRank.name} vs 딜러 ${ev.dealerRank.name})` }),
    );
    return;
  }

  if (res.game === 'blackjack') {
    const boxes = [];
    if (res.replay && res.replay.ok) {
      const rp = res.replay;
      rp.hands.forEach((h, i) => {
        const tag = rp.hands.length > 1 ? `내 핸드 #${i + 1}` : '내 패 (Player)';
        boxes.push(
          el(
            'div',
            { class: 'hand-box' },
            el('div', { class: 'hand-label' }, el('span', { text: tag }), el('span', { class: 'score-pill', text: `${h.score.total}${h.score.soft ? ' 소프트' : ''} · ${h.outcome}` })),
            el('div', { class: 'cards-row' }, h.cards.map((c) => formatStandardCard(c))),
          ),
        );
      });
      boxes.push(
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '딜러 (H17)' }), el('span', { class: 'score-pill', text: `${rp.dealerScore.total}${rp.dealerBust ? ' BUST' : ''}` })),
          el('div', { class: 'cards-row' }, rp.dealerCards.map((c) => formatStandardCard(c))),
        ),
      );
    } else {
      const d = res.initialDeal;
      boxes.push(
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '초기 내 패 (P1, P2)' })),
          el('div', { class: 'cards-row' }, formatStandardCard(d.p1, 'P1'), formatStandardCard(d.p2, 'P2')),
        ),
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '초기 딜러 패 (D1, D2)' })),
          el('div', { class: 'cards-row' }, formatStandardCard(d.d1, 'D1'), formatStandardCard(d.d2, 'D2')),
        ),
      );
    }
    const shoeRow = el(
      'div',
      { class: 'hand-box', style: 'margin-top:12px' },
      el('div', { class: 'hand-label' }, el('span', { text: `6덱 슈 결정 순서 (앞 ${res.cards.length}장)` }), res.actions.length ? el('span', { class: 'score-pill', text: `액션: ${res.actions.join(' → ')}` }) : null),
      el(
        'div',
        { class: 'cards-row' },
        res.cards.map((c, idx) => {
          const chip = formatStandardCard(c, `#${idx + 1}`);
          chip.classList.add('is-mini');
          return chip;
        }),
      ),
    );
    const barMsg = res.replay && res.replay.ok
      ? `액션 재생 완료 (총 ${res.replay.usedCards.length}장 소비 · 딜러 ${res.replay.dealerScore.total}점)`
      : res.replay && res.replay.error
        ? `초기 패 및 24장 슈 계산 완료 (액션 재생 참고: ${res.replay.error})`
        : '6덱 슈 24장 순서가 확정되었습니다. 액션(예: HIT,STAND)을 입력하면 전체 판을 재생합니다.';
    body.replaceChildren(el('div', { class: 'result-summary' }, boxes), el('div', { class: 'outcome-bar', text: barMsg }), shoeRow);
    return;
  }

  if (res.game === 'indian_poker') {
    const ipCard = (card, who) =>
      el(
        'div',
        { class: `card-chip ${card.suit === 'G' ? 'is-gold' : 'is-silver'}` },
        el('span', { text: String(card.rank) }),
        el('small', { text: `${who} · ${card.suit === 'G' ? '골드' : '실버'}` }),
      );
    body.replaceChildren(
      el(
        'div',
        { class: 'result-summary' },
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '내 카드 (이마에 붙은 카드)' }), el('span', { class: 'score-pill', text: indianPokerCardLabel(res.playerCard) })),
          el('div', { class: 'cards-row' }, ipCard(res.playerCard, '내 패')),
        ),
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '딜러 카드' }), el('span', { class: 'score-pill', text: indianPokerCardLabel(res.dealerCard) })),
          el('div', { class: 'cards-row' }, ipCard(res.dealerCard, '딜러')),
        ),
      ),
      el('div', { class: 'outcome-bar', text: `카드 대조 결과: ${res.winnerLabel}` }),
      el('div', { class: 'outcome-bar', text: `이 판의 선공: ${res.firstActor === 'player' ? '나' : '딜러'} (first-actor 도장 첫 바이트 ${res.firstActorByte} → ${res.firstActor === 'player' ? '짝수 = 나' : '홀수 = 딜러'})` }),
    );
    return;
  }

  if (res.game === 'hi_lo') {
    body.replaceChildren(
      el(
        'div',
        { class: 'hand-box', style: 'margin-bottom:12px' },
        el('div', { class: 'hand-label' }, el('span', { text: '52장 덱 결정 순서 (#1 시작 카드 → #52)' }), el('span', { class: 'score-pill', text: `첫 카드 ${res.fullDeck[0].label}` })),
        el(
          'div',
          { class: 'cards-row' },
          res.fullDeck.map((c, idx) => {
            const isRed = c.suit === 'H' || c.suit === 'D';
            return el(
              'div',
              { class: `card-chip is-mini${isRed ? ' is-red' : ''}` },
              el('span', { text: c.label }),
              el('small', { text: `#${idx + 1}` }),
            );
          }),
        ),
      ),
      el('div', { class: 'outcome-bar', text: `공개된 값으로 계산한 카드 순서입니다. (시작 카드: ${res.fullDeck[0].label})` }),
    );
    return;
  }

  if (res.game === 'jackpot') {
    const ev = res.evaluation;
    const winCells = new Set();
    ev.lines.forEach((l) => l.rows.forEach((row, reel) => winCells.add(`${row}-${reel}`)));
    const rowName = ['위', '가운데', '아래'];
    const grid = el(
      'div',
      { class: 'slot-grid' },
      res.grid.flatMap((rowCells, row) =>
        rowCells.map((sym, reel) =>
          el(
            'div',
            { class: `slot-cell${winCells.has(`${row}-${reel}`) ? ' is-win' : ''}${sym === 'D7' ? ' is-wild' : ''}` },
            el('span', { text: JACKPOT_SYMBOL_NAME[sym] || sym }),
            el('small', { text: `릴 ${reel + 1} · ${rowName[row]}` }),
          ),
        ),
      ),
    );
    const lineBox = ev.lines.length
      ? el('ul', { class: 'line-list' }, ev.lines.map((l) => el('li', { text: `${l.line}번 ${l.name} · ${JACKPOT_SYMBOL_NAME[l.symbol]} 3칸 → ×${l.multiplier}` })))
      : el('p', { class: 'panel-note', style: 'margin:0', text: '5줄 모두 같은 심볼 3칸이 맞지 않았습니다.' });
    const total = ev.multiplier > 0
      ? `공식 결과: 베팅액의 ×${ev.multiplier.toLocaleString('ko-KR')} 지급${ev.jackpot ? ' · 다이아 7 잭팟' : ''}${ev.capped ? ' (한 번 스핀 상한 ×1,000 적용)' : ''} · 환수율 프리셋 ${res.preset}%${res.presetIsDefault ? '(기본)' : ''}`
      : `공식 결과: 적중 없음 (지급 ×0) · 환수율 프리셋 ${res.preset}%${res.presetIsDefault ? '(기본)' : ''}`;
    body.replaceChildren(
      el(
        'div',
        { class: 'result-summary' },
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '릴 3개 결과 (위 · 가운데 · 아래)' }), el('span', { class: 'score-pill', text: `정지 칸 ${res.stops.join(' · ')}` })),
          grid,
        ),
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '적중 라인 (5줄 중)' }), el('span', { class: 'score-pill', text: ev.lines.length ? `${ev.lines.length}줄 적중` : '없음' })),
          lineBox,
        ),
      ),
      el('div', { class: 'outcome-bar', text: total }),
    );
    return;
  }

  if (res.game === 'dorijitgo') {
    const hand = (cards, best, who, prefix) =>
      el(
        'div',
        { class: 'hand-box' },
        el('div', { class: 'hand-label' }, el('span', { text: who }), el('span', { class: 'score-pill', text: best.made ? `${best.rankName} · 메이드 합 ${best.madeSum}` : '노메이드' })),
        el(
          'div',
          { class: 'cards-row' },
          cards.map((code, i) => {
            const inMade = best.made && best.madeIdx.includes(i);
            const inPair = best.made && best.pairIdx.includes(i);
            return el(
              'div',
              { class: `card-chip is-hwatu${inMade ? ' is-made' : ''}${inPair ? ' is-pair' : ''}` },
              el('span', { text: dorijitgoCardLabel(code) }),
              el('small', { text: `${prefix}${i + 1}${i === 4 ? ' · 2구' : ''}${inMade ? ' · 메이드' : inPair ? ' · 족보' : ''}` }),
            );
          }),
        ),
      );
    body.replaceChildren(
      el('div', { class: 'result-summary' }, hand(res.userCards, res.userBest, '내 패 (P1~P5)', 'P'), hand(res.dealerCards, res.dealerBest, '딜러 패 (D1~D5)', 'D')),
      el('div', { class: 'outcome-bar', text: `쇼다운 판정: ${res.winnerLabel} (내 패 ${res.userBest.rankName} vs 딜러 ${res.dealerBest.rankName})` }),
      el('p', {
        class: 'panel-note',
        style: 'margin:10px 0 0',
        text: '1구에는 각자 앞 4장, 2구에 5번째 장을 받습니다. 다이(포기)로 끝난 판은 포기한 쪽이 지며, 베팅 전에 본 잠금 번호와 같다면, 받지 않은 5번째 장도 판 시작 전에 정해져 있던 것입니다.',
      }),
    );
    return;
  }

  if (res.game === 'jackpot5') {
    const xs = (cents) => `×${(cents / 100).toLocaleString('ko-KR', { maximumFractionDigits: 2 })}`;
    const SHORT = { WILD: 'WILD', SCATTER: '왕관', GOLD: '골드바', RUBY: '루비', EMERALD: '에메랄드', SAPPHIRE: '사파이어' };
    const rowName = ['위', '가운데', '아래'];
    const winCells = new Set();
    res.base.lines.forEach((l) => l.rows.slice(0, l.count).forEach((row, reel) => winCells.add(`${row}-${reel}`)));
    if (res.base.scatter.count >= 3) res.base.scatter.positions.forEach(([row, reel]) => winCells.add(`${row}-${reel}`));
    const grid = el(
      'div',
      { class: 'slot-grid is-5' },
      res.grid.flatMap((rowCells, row) =>
        rowCells.map((sym, reel) =>
          el(
            'div',
            {
              class: `slot-cell${winCells.has(`${row}-${reel}`) ? ' is-win' : ''}${sym === 'WILD' ? ' is-wild' : ''}${sym === 'SCATTER' ? ' is-scatter' : ''}`,
              title: `릴 ${reel + 1} · ${rowName[row]} · ${JACKPOT5_SYMBOL_NAME[sym] || sym}`,
            },
            el('span', { text: SHORT[sym] || sym }),
          ),
        ),
      ),
    );
    const hits = res.base.lines.map((l) => el('li', { text: `${l.line}번 줄 · ${JACKPOT5_SYMBOL_NAME[l.symbol]} ${l.count}개 → ${xs(l.cents)}` }));
    if (res.base.scatter.count >= 3) {
      hits.push(el('li', { text: `황금 왕관 SCATTER ${res.base.scatter.count}개 (자리 무관) → ${xs(res.base.scatter.cents)} + 프리스핀 ${res.base.scatter.award}회` }));
    }
    const lineBox = hits.length
      ? el('ul', { class: 'line-list' }, hits)
      : el('p', { class: 'panel-note', style: 'margin:0', text: '20줄 모두 왼쪽부터 같은 심볼 3개 이상이 이어지지 않았고, 왕관도 3개 미만입니다.' });
    const children = [
      el(
        'div',
        { class: 'result-summary' },
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '기본 스핀 5릴 × 3행' }), el('span', { class: 'score-pill', text: `정지 칸 ${res.stops.join(' · ')}` })),
          grid,
        ),
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '적중 (20줄 + 왕관)' }), el('span', { class: 'score-pill', text: hits.length ? `${xs(res.baseCents)}` : '없음' })),
          lineBox,
        ),
      ),
    ];
    if (res.freeSpins.length) {
      children.push(
        el(
          'div',
          { class: 'hand-box', style: 'margin-bottom:14px' },
          el('div', { class: 'hand-label' }, el('span', { text: `프리스핀 ${res.freeSpins.length}회 (각 회 배당 ×2 · 합계 30회 상한)` }), el('span', { class: 'score-pill', text: `합계 ${xs(res.freeCents)}` })),
          el(
            'ol',
            { class: 'line-list fs-list' },
            res.freeSpins.map((f) =>
              el('li', {
                text: `정지 ${f.stops.join('·')} · ${f.lines ? `${f.lines}줄 적중` : '적중 없음'}${f.scatterCount >= 3 ? ` · 왕관 ${f.scatterCount}개 → 추가 ${f.retrigger}회${f.retrigger === 0 ? '(30회 상한)' : ''}` : ''} · ${xs(f.cents)} × 2 = ${xs(f.paidCents)}`,
              }),
            ),
          ),
        ),
      );
    }
    children.push(
      el('div', {
        class: 'outcome-bar',
        text: res.totalCents > 0
          ? `공식 결과: 총 베팅의 ${xs(res.totalCents)} 지급 (기본 ${xs(res.baseCents)}${res.freeSpins.length ? ` + 프리스핀 ${xs(res.freeCents)}` : ''})${res.tier ? ` · ${res.tier} 잭팟` : ''}${res.capped ? ` (한 판 최대 ${xs(JACKPOT5_SPIN_CAP_CENTS)} 적용)` : ''} · 배당표 ${res.preset}(이론 RTP ${res.presetRtp}%)`
          : `공식 결과: 적중 없음 (지급 ×0) · 배당표 ${res.preset}(이론 RTP ${res.presetRtp}%)`,
      }),
      ...(res.capped
        ? [el('p', { class: 'panel-note', style: 'margin:10px 0 0', text: `맞은 줄과 프리스핀을 모두 더하면 ${xs(res.baseCents + res.freeCents)}이지만, 한 판 최대인 ${xs(JACKPOT5_SPIN_CAP_CENTS)}까지만 드립니다.` })]
        : []),
      el('p', { class: 'panel-note', style: 'margin:10px 0 0', text: '지급 칩 = ⌊베팅 칩 × 배수⌋(소수점 아래 버림). WILD는 왕관을 뺀 모든 심볼을 대신하고, 한 줄에서는 가장 큰 배당 1개만 줍니다.' }),
    );
    body.replaceChildren(...children);
    return;
  }

  if (res.game === 'texas_holdem') {
    const pBest = new Set(res.playerBest.cards.map((c) => c.code));
    const dBest = new Set(res.dealerBest.cards.map((c) => c.code));
    const chip = (c, tag, best) => {
      const node = formatStandardCard(c, tag);
      if (best) node.classList.add('is-best');
      return node;
    };
    const boardTags = ['플랍 1', '플랍 2', '플랍 3', '턴', '리버'];
    const streets = ['preflop', 'flop', 'turn', 'river'];
    body.replaceChildren(
      el(
        'div',
        { class: 'result-summary' },
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '내 패 (1·2번째 장)' }), el('span', { class: 'score-pill', text: res.playerBest.name })),
          el('div', { class: 'cards-row' }, res.player.map((c, i) => chip(c, `내 ${i + 1}`, pBest.has(c.code)))),
        ),
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '딜러 패 (3·4번째 장)' }), el('span', { class: 'score-pill', text: res.dealerBest.name })),
          el('div', { class: 'cards-row' }, res.dealer.map((c, i) => chip(c, `딜러 ${i + 1}`, dBest.has(c.code)))),
        ),
      ),
      el(
        'div',
        { class: 'hand-box', style: 'margin-bottom:14px' },
        el('div', { class: 'hand-label' }, el('span', { text: '공용 카드 (5~9번째 장)' }), el('span', { class: 'score-pill', text: '금색 테두리 = 최고 5장에 쓰인 카드' })),
        el('div', { class: 'cards-row' }, res.board.map((c, i) => chip(c, boardTags[i], pBest.has(c.code)))),
      ),
      el('div', {
        class: 'outcome-bar',
        text: `쇼다운까지 갔다면: ${res.outcomeLabel} (내 패 ${res.playerBest.name} vs 딜러 ${res.dealerBest.name})`,
      }),
      el(
        'table',
        { class: 'pay-table ai-table' },
        el('caption', { text: '딜러 결정 난수 r (0~9999) — 게임의 판 기록에 적힌 r과 같아야 합니다' }),
        el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: '스트리트' }), ...[0, 1, 2, 3].map((k) => el('th', { scope: 'col', text: `${k + 1}번째 결정` })))),
        el(
          'tbody',
          {},
          streets.map((st) => el('tr', {}, el('th', { scope: 'row', text: res.aiR.find((x) => x.street === st).streetName }), ...res.aiR.filter((x) => x.street === st).map((x) => el('td', { class: 'mono-val', text: String(x.r) })))),
        ),
      ),
      el('p', {
        class: 'panel-note',
        style: 'margin:10px 0 0',
        text: '검증 링크에는 베팅 금액과 내 선택(체크·콜·베팅·레이즈·폴드)이 들어 있지 않습니다. 누군가 폴드했으면 쇼다운 없이 끝납니다. 베팅 전에 본 잠금 번호와 같다면, 받지 않은 카드까지 9장과 딜러가 쓸 난수 r은 판 시작 전에 정해져 있던 것입니다. 딜러는 정해진 전략표의 가중치(합 10000)를 FOLD → CALL(CHECK) → RAISE(BET) 순서로 더해, 처음으로 r보다 커지는 행동을 고릅니다. 판 기록에 없는 칸(쓰이지 않은 결정)은 무시하세요.',
      }),
    );
    return;
  }

  if (res.game === 'mississippi_stud') {
    const tags = ['내 1', '내 2', '보드 1 (3rd 뒤)', '보드 2 (4th 뒤)', '보드 3 (5th 뒤)'];
    const cls = res.hand.net > 0 ? 'outcome-bar' : 'outcome-bar';
    body.replaceChildren(
      el(
        'div',
        { class: 'hand-box', style: 'margin-bottom:14px' },
        el('div', { class: 'hand-label' }, el('span', { text: '내 카드 2장 + 보드 3장 (공개 순서 그대로)' }), el('span', { class: 'score-pill', text: res.hand.name })),
        el('div', { class: 'cards-row' }, [...res.player, ...res.board].map((c, i) => formatStandardCard(c, tags[i]))),
      ),
      el('div', { class: cls, text: `끝까지 갔다면(폴드하지 않았다면): ${res.hand.name} → ${res.hand.label}` }),
      el(
        'table',
        { class: 'pay-table' },
        el('caption', { text: '배당표 (총 베팅 T = 앤티 + 3rd + 4th + 5th 전체에 적용)' }),
        el(
          'tbody',
          {},
          [
            ['로열 플러시', '500:1'], ['스트레이트 플러시', '100:1'], ['포카드', '40:1'], ['풀하우스', '10:1'], ['플러시', '6:1'], ['스트레이트', '4:1'],
            ['쓰리카드', '3:1'], ['투페어', '2:1'], ['J·Q·K·A 원페어', '1:1'], ['6·7·8·9·10 원페어', '원금 반환'], ['그 밖(2~5 원페어·하이카드)', '패배'],
          ].map(([k, v]) => el('tr', {}, el('th', { scope: 'row', text: k }), el('td', { text: v }))),
        ),
      ),
      el('p', {
        class: 'panel-note',
        style: 'margin:10px 0 0',
        text: '검증 링크에는 앤티·단계별 베팅(×1·×2·×3)과 폴드 여부가 들어 있지 않습니다. 폴드한 판은 그때까지 낸 칩을 잃습니다. 베팅 전에 본 잠금 번호와 같다면, 보드 3장은 판 시작 전에 정해져 있었고 내가 몇 배를 걸든 바뀌지 않습니다.',
      }),
    );
    return;
  }

  if (res.game === 'powerball') {
    body.replaceChildren(
      el(
        'div',
        { class: 'pb-balls' },
        res.balls.map((b, i) => el('div', { class: 'pb-ball' }, el('span', { text: String(b) }), el('small', { text: `${i + 1}번째` }))),
        el('div', { class: 'pb-ball is-power' }, el('span', { text: String(res.powerball) }), el('small', { text: '파워볼' })),
      ),
      el(
        'div',
        { class: 'ladder-badges' },
        el('div', { class: 'l-badge accent' }, el('span', { text: '일반볼 합계' }), String(res.sum)),
        el('div', { class: 'l-badge' }, el('span', { text: '합계 홀짝' }), res.sumOddEven),
        el('div', { class: 'l-badge' }, el('span', { text: '합계 언더(≤72)/오버' }), res.sumUnderOver),
        el('div', { class: 'l-badge' }, el('span', { text: '합계 소(≤64)/중/대(≥81)' }), res.sumSize),
        el('div', { class: 'l-badge' }, el('span', { text: '파워볼 홀짝' }), res.pbOddEven),
        el('div', { class: 'l-badge' }, el('span', { text: '파워볼 언더(≤4)/오버' }), res.pbUnderOver),
      ),
      el('div', {
        class: 'outcome-bar',
        text: `#${res.roundNo} 회차 공식 결과: 일반볼 ${res.balls.join(' · ')} (합 ${res.sum}) + 파워볼 ${res.powerball} · drand #${res.drandRound}`,
      }),
      el('p', {
        class: 'panel-note',
        style: 'margin:10px 0 0',
        text: '공은 뽑힌 순서 그대로입니다. 일반볼은 1~28 중 서로 다른 5개, 파워볼은 0~9 중 1개입니다. 베팅이 :45에 마감된 뒤 :54에 발행되는 drand 공개 난수로 정해지므로 게임 서버도 미리 알 수 없습니다.',
      }),
    );
    return;
  }

  if (res.game === 'mines') {
    const order = new Map(res.mineOrder.map((c, i) => [c, i + 1]));
    body.replaceChildren(
      el(
        'div',
        { class: 'result-summary' },
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '25칸 배치 (공개된 값으로 계산)' }), el('span', { class: 'score-pill', text: `지뢰 ${res.mines} · 보석 ${25 - res.mines}` })),
          el(
            'div',
            { class: 'mines-board' },
            res.board.map((isMine, cell) =>
              el(
                'div',
                { class: `mine-cell${isMine ? ' is-mine' : ''}`, title: `${minesCellName(cell)} · ${isMine ? '지뢰' : '보석'}` },
                el('span', { text: isMine ? '✸' : '◆' }),
                el('small', { text: isMine ? `지뢰 ${order.get(cell)}` : minesCellName(cell) }),
              ),
            ),
          ),
        ),
        el(
          'div',
          { class: 'hand-box' },
          el('div', { class: 'hand-label' }, el('span', { text: '지뢰 위치 (행 · 열)' }), el('span', { class: 'score-pill', text: `${res.mines}개` })),
          el('ul', { class: 'line-list' }, res.mineCells.map((c) => el('li', { text: `${minesCellName(c)} (칸 번호 ${c})` }))),
        ),
      ),
      el('div', {
        class: 'outcome-bar',
        text: `공식 결과: 지뢰 ${res.mines}개 = ${res.mineCells.map(minesCellName).join(' · ')} · 공개된 지뢰 위치와 같고 잠금 번호도 베팅 전에 본 것과 같다면, 어느 칸을 열든 판 시작 전부터 정해져 있던 것입니다.`,
      }),
    );
    return;
  }

  if (res.game === 'matgo' || res.game === 'seotda3' || res.game === 'badugi') {
    const label = { matgo: matgoCardLabel, seotda3: seotdaCardLabel, badugi: badugiCardLabel }[res.game];
    // i: 섞은 순서의 자리(0부터). 넣은 카드(cards)가 다르면 그 카드도 함께 적는다
    const chip = (i, tag) => {
      const code = res.deck[i];
      const differs = res.shownCards && res.shownCards[i] !== code;
      const look = res.game === 'badugi' ? (code[1] === 'H' || code[1] === 'D' ? ' is-red' : '') : ' is-hwatu';
      return el(
        'div',
        { class: `card-chip${look}${res.game === 'seotda3' ? '' : ' is-mini'}${differs ? ' is-differ' : ''}` },
        el('span', { text: label(code) }),
        el('small', { text: tag }),
        differs ? el('small', { text: `넣은 값 ${label(res.shownCards[i])}` }) : null,
      );
    };
    const box = (title, places, tagOf = (i) => `#${i + 1}`, pill = null) =>
      el(
        'div',
        { class: 'hand-box' },
        el('div', { class: 'hand-label' }, el('span', { text: title }), pill ? el('span', { class: 'score-pill', text: pill }) : null),
        el('div', { class: 'cards-row' }, places.map((i) => chip(i, tagOf(i)))),
      );
    const span = (from, to) => Array.from({ length: to - from }, (_, k) => from + k);
    const rest = (...args) => {
      const node = box(...args);
      node.style.marginBottom = '14px';
      return node;
    };
    const first = `${res.firstActor === 'player' ? '나' : '딜러'} (판 번호 ${res.nonce} = ${res.nonce % 2 ? '홀수' : '짝수'})`;
    let children;
    let limits;
    if (res.game === 'matgo') {
      const order = (i) => `#${i + 1} · ${res.deck[i]}번`;
      children = [
        el('div', { class: 'result-summary' }, box('먼저 치는 쪽이 받은 10장', span(0, 10), order), box('상대가 받은 10장', span(10, 20), order)),
        rest('바닥 8장', span(20, 28), order, `다시 섞기 ${res.redeal}번`),
        rest('더미 22장 (위에서부터)', span(28, 50), order),
        res.redeal ? el('div', { class: 'outcome-bar', text: `바닥에 같은 월 4장이 깔려 ${res.redeal}번 다시 섞었습니다 (${res.redealMonths.map((m) => `${m}월`).join(' → ')}).` }) : null,
        res.client !== res.client.trim() ? el('div', { class: 'outcome-bar', text: '섞기 단어의 앞이나 뒤에 빈칸이 있습니다. 카드가 게임과 다르면 게임의 섞기 단어에도 빈칸이 있는지 먼저 보세요.' }) : null,
      ];
      limits = '바닥에 깔린 보너스 쌍피는 먼저 치는 쪽이 가져가고 더미 맨 위 장으로 채웁니다. 누가 먼저 쳤는지와 둔 순서는 값에 들어 있지 않아 점수는 계산하지 않습니다.';
    } else if (res.game === 'seotda3') {
      const slot = (i) => SEOTDA3_SLOTS[i];
      children = [
        el('div', { class: 'result-summary' }, box('내 카드 석 장', [0, 1, 4], slot), box('딜러 카드 석 장', [2, 3, 5], slot)),
        el('div', { class: 'outcome-bar', text: `첫 베팅의 선공: ${first}` }),
      ];
      limits = '첫 베팅에서 끝난 판은 셋째 장을 나누지 않습니다. 공개한 카드, 베팅, 고른 두 장은 값에 들어 있지 않아 승패는 계산하지 않습니다.';
    } else {
      children = [
        el('div', { class: 'result-summary' }, box('내 처음 네 장', span(0, 4)), box('딜러의 처음 네 장', span(4, 8))),
        rest('커트로 받는 순서 (9번째 장부터)', span(8, 52)),
        el('div', { class: 'outcome-bar', text: `이 판의 선공: ${first}` }),
      ];
      limits = '커트는 선공부터, 왼쪽 자리부터 9번째 장 다음을 차례로 받습니다. 몇 장을 바꿨는지는 값에 들어 있지 않아 마지막 손패와 승패는 계산하지 않습니다.';
    }
    body.replaceChildren(
      ...children.filter(Boolean),
      el('p', { class: 'panel-note', style: 'margin:10px 0 0', text: `${limits} 딜러가 무엇을 보고 쳤는지도 이 계산으로는 알 수 없습니다.` }),
    );
    return;
  }

  if (res.game === 'crash') {
    body.replaceChildren(
      el(
        'div',
        { class: 'ladder-badges' },
        el('div', { class: 'l-badge' }, el('span', { text: '회차' }), `#${res.roundNo}`),
        el('div', { class: `l-badge${res.sealMatches ? ' accent' : ' is-bad'}` }, el('span', { text: '해시 체인 봉인' }), res.sealMatches ? '일치' : '불일치'),
        el('div', { class: 'l-badge accent' }, el('span', { text: '크래시 배수' }), res.crashLabel),
        res.saltDrand ? el('div', { class: 'l-badge' }, el('span', { text: '솔트 drand 회차' }), `#${res.saltDrand.round}`) : null,
      ),
      el('div', {
        class: 'outcome-bar',
        text: res.instant
          ? `#${res.roundNo} 회차 공식 결과: 1.00× 즉시 크래시 · 이 회차는 모든 익절 목표(1.01× 이상)가 실패합니다.`
          : `#${res.roundNo} 회차 공식 결과: ${res.crashLabel}${res.capped ? ` (최대 상한 ${res.maxMultiplier.toLocaleString('ko-KR')}×)` : ''}까지 오른 뒤 크래시 · 이 배수 이하에서 익절했다면 성공, 더 높은 목표는 실패입니다.${res.paramsAreDefault ? '' : ` (이 체인 설정: 목표 RTP ${res.rtpPct}% · 최대 ${res.maxMultiplier.toLocaleString('ko-KR')}×)`}`,
      }),
    );
  }
}

function renderMathDetails() {
  const wrap = $('math-box');
  const out = $('math-content');
  const res = state.lastResult;
  const orig = state.originalResult;
  const tamper = state.tamper;

  if (!res || res.error) {
    wrap.hidden = true;
    return;
  }
  wrap.hidden = false;
  const items = [];
  const meta = GAME_MAP.get(res.game);

  if (meta.type === 'drand') {
    const activeHash = res.hash || res.digestHex;
    const origHash = orig ? (orig.hash || orig.digestHex) : null;
    items.push(
      el('div', { class: 'kv-box' }, el('div', { class: 'kv-label', text: '① 시드 문자열 (UTF-8)' }), el('div', { class: 'mono-val' }, res.seed)),
      el(
        'div',
        { class: 'kv-box' },
        el('div', { class: 'kv-label', text: tamper ? '② SHA-256 해시 (조작 후 — 원래 해시와 달라진 글자 강조)' : '② SHA-256 해시 결과' }),
        el('div', { class: `mono-val ${tamper ? 'bad' : 'good'}` }, tamper && origHash ? diffText(activeHash, origHash) : activeHash),
      ),
    );
    if (res.game === 'baccarat') {
      items.push(
        el(
          'ol',
          { class: 'step-list' },
          res.steps.map((s) =>
            el('li', {}, `${s.slot}: `, el('code', { text: s.hexChunk }), ` → ${s.uint32} % ${s.remaining} = ${s.pickIndex} → `, el('strong', { text: s.card })),
          ),
        ),
      );
    } else if (res.game === 'powerball') {
      items.push(
        el('div', {
          class: 'panel-note',
          text: `난수 블록 b = SHA-256("POWERBALL-V1:${res.roundNo}:${res.drandRound}:<난수>:b") (이번 회차 블록 ${res.blockCount}개 사용, ②는 b=0). 4바이트씩 읽은 값 x가 ⌊2³²÷n⌋×n 이상이면 버리고(편향 0), 아니면 x % n을 씁니다. 일반볼 i번째는 아직 안 뽑힌 공 중 그 순번의 공입니다.`,
        }),
        el(
          'ol',
          { class: 'step-list' },
          res.steps.map((s) =>
            el('li', {}, `${s.slot}: `, el('code', { text: s.hexChunk }), ` → ${s.uint32} % ${s.remaining} = ${s.pickIndex} → `, el('strong', { text: s.card })),
          ),
        ),
      );
    } else {
      items.push(
        el(
          'ol',
          { class: 'step-list' },
          el('li', {}, `앞 2글자 `, el('code', { text: res.digestHex.slice(0, 2) }), ` = ${res.b0} → ${res.b0 % 2 === 0 ? '짝수(좌출)' : '홀수(우출)'}`),
          el('li', {}, `다음 2글자 `, el('code', { text: res.digestHex.slice(2, 4) }), ` = ${res.b1} → ${res.b1 % 2 === 0 ? '짝수(3줄)' : '홀수(4줄)'}`),
          el('li', {}, `기하학 규칙: ${res.startLabel} + ${res.lines}줄 → `, el('strong', { text: `${res.resultLabel} (${res.comboCode})` })),
        ),
      );
    }
  } else if (meta.type === 'chain') {
    items.push(
      el(
        'div',
        { class: 'kv-box' },
        el('div', { class: 'kv-label', text: tamper ? '① 이번 회차 해시 H[k] (1글자 변조됨)' : '① 이번 회차 해시 H[k] (크래시 직후 공개 · hash)' }),
        el('div', { class: 'mono-val' }, tamper ? diffText(res.hash, null, tamper.index) : res.hash),
      ),
      el('div', { class: 'kv-box' }, el('div', { class: 'kv-label', text: '② 직전 회차 해시 H[k-1] (이미 공개됨 · prev)' }), el('div', { class: 'mono-val', text: res.prev })),
      el(
        'div',
        { class: 'kv-box' },
        el('div', { class: 'kv-label', text: '③ 브라우저가 직접 계산한 SHA-256(H[k]) — ②와 같아야 봉인 일치' }),
        el('div', { class: `mono-val ${res.sealMatches ? 'good' : 'bad'}` }, diffText(res.computedPrev, res.prev)),
      ),
      el('div', { class: 'kv-box' }, el('div', { class: 'kv-label', text: '④ 체인 솔트 (salt · 체인 봉인 직후의 drand 공개 난수 포함)' }), el('div', { class: 'mono-val', text: res.salt })),
      el('div', { class: 'kv-box' }, el('div', { class: 'kv-label', text: '⑤ HMAC-SHA256(key = H[k], msg = salt)' }), el('div', { class: 'mono-val', text: res.macHex })),
      el(
        'ol',
        { class: 'step-list' },
        el('li', {}, '⑤의 앞 13글자 ', el('code', { text: res.macHex.slice(0, 13) }), ` → 52비트 정수 h = ${res.h}`),
        el('li', {}, `rawCents = ⌊${res.rtpPct} × 2^52 ÷ (2^52 − h)⌋ = `, el('strong', { text: res.rawCents })),
        el(
          'li',
          {},
          res.instant ? 'rawCents < 101 → ' : `rawCents ≥ 101 → min(${res.maxMultiplier}×, rawCents ÷ 100)${res.capped ? ' (상한 적용)' : ''} = `,
          el('strong', { text: res.instant ? '1.00× 즉시 크래시' : res.crashLabel }),
        ),
      ),
    );
  } else {
    items.push(
      el(
        'div',
        { class: 'kv-box' },
        el('div', { class: 'kv-label', text: '① 잠금 번호 (commit)' }),
        el('div', { class: 'mono-val', text: res.commit }),
      ),
      el(
        'div',
        { class: 'kv-box' },
        el('div', { class: 'kv-label', text: tamper ? '② 공개 원문 (1글자 변조됨)' : '② 공개된 값 (seed)' }),
        el('div', { class: 'mono-val' }, tamper ? diffText(res.seed, null, tamper.index) : res.seed),
      ),
      el(
        'div',
        { class: 'kv-box' },
        el('div', { class: 'kv-label', text: '③ 브라우저가 직접 계산한 SHA-256(seed)' }),
        el('div', { class: `mono-val ${res.commitMatches ? 'good' : 'bad'}` }, diffText(res.computedCommit, res.commit)),
      ),
    );
    if (res.macHex) {
      items.push(
        el(
          'div',
          { class: 'kv-box' },
          el('div', { class: 'kv-label', text: `④ HMAC-SHA256(key=seed, msg="${res.macMsg || `${res.client}:${res.nonce}`}")${res.game === 'jackpot5' ? ' — 기본 스핀 정지 칸 (프리스핀 f회째는 msg 끝이 ":fs:f")' : ''}` }),
          el('div', { class: 'mono-val', text: res.macHex }),
        ),
      );
    }
    if (Array.isArray(res.blockMacs)) {
      res.blockMacs.forEach((mac, b) => {
        items.push(
          el(
            'div',
            { class: 'kv-box' },
            el('div', { class: 'kv-label', text: `④-${b + 1} HMAC-SHA256(key=seed, msg="${res.client}:${res.nonce}:${b}") — ${b === 0 ? '1~8번째 장' : '9~10번째 장'}` }),
            el('div', { class: 'mono-val', text: mac }),
          ),
        );
      });
    }
    if (Array.isArray(res.streamMacs)) {
      res.streamMacs.forEach((m, b) => {
        items.push(
          el(
            'div',
            { class: 'kv-box' },
            el('div', { class: 'kv-label', text: `④-${b + 1} 난수 블록 ${b}: HMAC-SHA256(key=seed, msg="${m.msg}")` }),
            el('div', { class: 'mono-val', text: m.hex }),
          ),
        );
      });
      items.push(
        el('div', {
          class: 'panel-note',
          text: res.game === 'matgo' ? '블록마다 4바이트(uint32) 8개를 차례로 읽습니다. 남은 패(번호 순) 가운데 (값 % 남은 장수)번째를 뽑고, 뽑은 패는 뺍니다. msg의 마지막 두 숫자는 다시 섞은 횟수와 블록 번호입니다.' : `블록을 4바이트(uint32)씩 차례로 읽습니다. 값 x가 ⌊2³²÷n⌋×n 이상이면 버리고 다음 값을 씁니다(편향 0, 아래 "버린 값"). ${res.game === 'mines' ? '칸 0~24를 뒤에서부터 섞고(자리 i ↔ j), 앞 ' + res.mines + '칸이 지뢰입니다. 칸 번호 = (행−1)×5 + (열−1).' : res.game === 'mississippi_stud' ? '카드 52장을 뒤에서부터 섞고(자리 i ↔ j), 1·2번째 장 = 내 카드, 3·4·5번째 = 보드 1·2·3번째(공개 순서)입니다.' : '카드 52장을 뒤에서부터 섞고(자리 i ↔ j), 1·2번째 장 = 내 패, 3·4번째 = 딜러, 5~9번째 = 플랍·턴·리버입니다.'}`,
        }),
      );
    }
    if (res.game === 'texas_holdem' && Array.isArray(res.aiR)) {
      res.aiR.forEach((x) => {
        items.push(
          el(
            'div',
            { class: 'kv-box' },
            el('div', { class: 'kv-label', text: `⑤ 딜러 결정 난수 · ${x.streetName} ${x.step + 1}번째: HMAC-SHA256(key=seed, msg="${x.msg}") → ${x.chunkIndex + 1}번째 4바이트 ${x.uint32}${x.rejected ? ` (앞 ${x.rejected}개 버림)` : ''} → r = ${x.uint32} mod 10000 = ${x.r}` }),
            el('div', { class: 'mono-val', text: x.hex }),
          ),
        );
      });
      items.push(el('div', { class: 'panel-note', text: '4바이트 묶음 8개를 앞에서부터 보며 x < ⌊2³²÷10000⌋×10000(= 4294960000)인 첫 값으로 r = x mod 10000을 정합니다(편향 0).' }));
    }
    if (res.game === 'badugi') {
      items.push(el('div', { class: 'panel-note', text: '④를 256비트 큰 수 N으로 읽습니다. 남은 카드(♠·♥·♦·♣, 무늬마다 A~K 순서) 가운데 (N % 남은 장수)번째를 뽑고, N은 남은 장수로 나눈 몫으로 바꿉니다. 아래 코드 칸은 그때의 N(16진수)입니다.' }));
    }
    const showSteps = res.steps.slice(0, 12);
    items.push(
      el(
        'ol',
        { class: 'step-list' },
        showSteps.map((s) => {
          const label = s.slot || `#${s.index + 1} (block ${s.block})`;
          const cardStr = typeof s.card === 'string' ? s.card : (s.card.label || s.card.code || `${s.card.suit}${s.card.rank}`);
          return el('li', {}, `${label}: `, el('code', { text: s.hexChunk }), ` → ${s.uint32} % ${s.remaining} = ${s.pickIndex} → `, el('strong', { text: cardStr }));
        }),
      ),
    );
    if (res.steps.length > 12) {
      items.push(el('div', { class: 'panel-note', text: `… 외 ${res.steps.length - 12}단계 동일 공식 적용` }));
    }
  }
  out.replaceChildren(...items);
}

async function runVerify(resetTamper = true) {
  const myRun = ++state.runId;
  if (resetTamper) state.tamper = null;
  state.drandLive = null;
  const baseValues = readFormValues();
  const activeValues = { ...baseValues };
  if (state.tamper) {
    const meta = GAME_MAP.get(state.game);
    const field = TAMPER_FIELD[meta.type];
    activeValues[field] = state.tamper.value;
  }

  const res = await runGameEngine(state.game, activeValues);
  if (myRun !== state.runId) return;
  if (!state.tamper) state.originalResult = res;
  state.lastResult = res;
  renderVerdict();
  renderResultVisual();
  renderMathDetails();
}

function triggerTamper() {
  const meta = GAME_MAP.get(state.game);
  const field = TAMPER_FIELD[meta.type];
  const raw = state.values[field];
  if (!raw) return;
  state.tamper = mutateOneHexChar(raw);
  state.drandLive = null;
  runVerify(false);
}

async function compareEngines() {
  const note = $('engine-compare-note');
  if (!note) return;
  const activeValues = { ...state.values };
  if (state.tamper) {
    const field = TAMPER_FIELD[GAME_MAP.get(state.game).type];
    activeValues[field] = state.tamper.value;
  }
  const pure = await runGameEngine(state.game, activeValues, { forcePure: true });
  if (!hasWebCrypto()) {
    note.textContent = '이 브라우저는 Web Crypto를 지원하지 않아 처음부터 순수 JS FIPS 180-4 엔진으로 계산했습니다.';
    return;
  }
  const native = await runGameEngine(state.game, activeValues, { forcePure: false });
  const same = JSON.stringify({ ...pure, method: '' }) === JSON.stringify({ ...native, method: '' });
  note.textContent = same
    ? '✅ 두 방식으로 계산한 결과가 같습니다.'
    : '🚨 두 계산 엔진의 결과가 다릅니다!';
}

function switchGame(gameId, presetValues = null) {
  state.game = GAME_MAP.has(gameId) ? gameId : 'baccarat';
  state.tamper = null;
  state.drandLive = null;
  state.originalResult = null;
  state.lastResult = null;
  state.values = presetValues ? { ...presetValues } : {};
  renderTabs();
  renderForm();
  if (presetValues) {
    runVerify(true);
  } else {
    renderVerdict();
    renderResultVisual();
    renderMathDetails();
  }
}

async function loadSample() {
  const sample = { ...SAMPLES[state.game] };
  if (GAME_MAP.get(state.game).type === 'commit') {
    const { hex } = await sha256Hex(sample.seed);
    sample.commit = hex;
  } else if (GAME_MAP.get(state.game).type === 'chain') {
    const { hex } = await sha256Hex(sample.hash);
    sample.prev = hex;
  }
  state.values = sample;
  renderForm();
  await runVerify(true);
}

function applyHashFromLocation() {
  const rawHash = window.location.hash.replace(/^#/, '');
  if (!rawHash) {
    switchGame(state.game, null);
    return;
  }
  const params = new URLSearchParams(rawHash);
  const g = params.get('game');
  if (!g || !GAME_MAP.has(g)) {
    switchGame('baccarat', null);
    return;
  }
  const vals = {};
  for (const f of fieldsForGame(g)) {
    const v = params.get(f.key);
    if (v !== null) vals[f.key] = v;
  }
  switchGame(g, vals);
}

function init() {
  $('verify-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    runVerify(true);
  });
  $('btn-sample').addEventListener('click', () => loadSample());
  $('btn-clear').addEventListener('click', () => {
    window.history.replaceState(null, '', window.location.pathname);
    switchGame(state.game, null);
  });
  window.addEventListener('hashchange', applyHashFromLocation);
  applyHashFromLocation();
}

init();

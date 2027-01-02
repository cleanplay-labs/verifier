# CleanPlay Labs — 공개 독립 공정성 검증기 (Provably Fair Independent Verifier)

**한국어** | [English](README.en.md) | [简体中文](README.zh-CN.md) | [Tiếng Việt](README.vi.md) | [ภาษาไทย](README.th.md)

- **라이브 검증기**: https://verify.cleanplaylabs.com/
- **소스 코드**: https://github.com/cleanplay-labs/verifier
- **라이선스**: MIT (누구나 코드를 열어 감사·복제·오프라인 실행 가능)

CleanPlay Labs 16개 미니게임의 결과를 **게임 서버와 완전히 분리된 환경에서, 브라우저만으로 다시 계산해 보는** 오픈소스 정적 계산기입니다.

## 핵심 보안·프라이버시 원칙

1. **게임 서버 전송 0바이트**: 모든 검증 값은 URL `#` 해시 프래그먼트로만 전달됩니다. 브라우저는 `#` 뒤의 문자열을 HTTP 서버로 보내지 않습니다. drand 비교 버튼을 누를 때만 drand 공개 서버에 drand 번호 하나를 물어봅니다.
2. **개인정보를 묻지 않음**: 유저 ID, 세션, 베팅 금액, 잔액, 업체명은 받지도 저장하지도 않습니다. 다만 이 페이지를 내주는 GitHub Pages는 보안을 위해 방문자의 IP 주소를 기록하고, drand 비교 버튼을 누르면 drand 공개 서버에도 접속한 IP 주소가 보입니다.
3. **외부 라이브러리 0개**: 순수 ES Module + 브라우저 내장 Web Crypto API(미지원 환경은 순수 JS FIPS 180-4 / RFC 2104 자동 폴백).
4. **1글자 조작 체험**: 버튼 한 번으로 난수·원문의 1글자만 변조했을 때 지문(SHA-256)이 즉시 붕괴되는 것을 직접 눈으로 확인할 수 있습니다.

## 이 검증기로 확인되는 것과 확인되지 않는 것

**확인되는 것**

- 사전 봉인 게임: 공개된 값의 SHA-256이 잠금 번호와 같은지. 그 잠금 번호가 **판 시작 전에 내가 본 번호**와 같다면, 잠근 뒤에 카드 순서(결과)가 바뀌지 않았어요.
- 그 값에서 카드 순서(결과)가 어떻게 나오는지. 게임에서 본 카드와 견주어 보세요. 맞고 · 3장 섯다 · 로우 바둑이는 `cards` 칸에 게임이 보여 준 카드를 넣으면 한 장씩 대신 견줍니다. `cards`를 비우면 잠금 번호만 견주므로, 섞기 단어나 판 번호를 잘못 넣어도 「값이 맞지 않습니다」가 나오지 않고 아래에 다른 카드가 나옵니다.
- `drand` 게임: 회차 번호에 맞는 drand 번호를 썼는지, 비교 버튼을 누르면 drand가 공개한 난수와 같은지.
- 그래프: 이번 회차 값이 직전 회차 값과 체인으로 이어지는지, 그 값과 솔트 · `rtp` · `max`로 계산한 배수.

**확인되지 않는 것**

- 딜러가 내 패나 아직 나오지 않은 카드를 보고 쳤는지. 카드 순서는 서버가 미리 알고 있고, 이 계산에는 딜러의 판단 과정이 들어 있지 않습니다.
- 서버가 비밀 값을 여러 개 만들어 보고 유리한 조합을 골라 잠갔는지. 잠금 번호를 본 **뒤에** 내 섞기 단어를 바꾸고 잠금 번호가 그대로인 채로 시작한 판이라면, 서버는 그 단어를 모르고 잠근 것입니다. 그렇지 않은 판은 이 계산으로 알 수 없습니다.
- 입력한 잠금 번호가 정말 판 시작 전에 보여 준 번호인지. 판 전에 본 번호와 직접 견주어야 합니다.
- 그래프의 체인이 솔트 난수가 나오기 전에 봉인됐는지. 링크에는 봉인 시각이 없습니다. `rtp` · `max`가 봉인할 때 공개한 값과 같은지도 게임 화면에서 따로 보아야 합니다.
- 베팅 금액 · 지급액 · 수수료 · 잔액. 맞고의 점수, 3장 섯다의 승패, 로우 바둑이의 커트 뒤 손패와 승패도 계산하지 않습니다(둔 순서와 선택이 값에 들어 있지 않습니다).
- drand 비콘의 BLS 서명. 공식 주소에서 받은 값인지와 `SHA-256(signature) === randomness`까지만 봅니다.

## 지원 게임 16종 및 `#hash` 규격

| 게임 | 방식 | URL `#hash` 파라미터 |
|---|---|---|
| **바카라** (`baccarat`) | `drand` 60초 공개 난수 | `#game=baccarat&round=YYYYMMDDHHMM&drand=<int>&randomness=<hex64>` |
| **사다리** (`ladder`) | `drand` 60초 공개 난수 | `#game=ladder&round=<int>&drand=<int>&randomness=<hex64>` |
| **섯다** (`seotda`) | 사전 봉인 (Commit-Reveal) | `#game=seotda&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **블랙잭** (`blackjack`) | 사전 봉인 (6덱 312장 H17) | `#game=blackjack&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&actions=HIT,STAND]` |
| **인디언 포커** (`indian_poker`) | 사전 봉인 (20장 1~10 G/S) | `#game=indian_poker&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **하이로우** (`hi_lo`) | 사전 봉인 (52장 전체 셔플) | `#game=hi_lo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **잭팟** (`jackpot5`) | 사전 봉인 (5릴 × 3행 · 20라인 · 프리스핀) | `#game=jackpot5&preset=<low\|std\|high>&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **도리짓고땡** (`dorijitgo`) | 사전 봉인 (40장 화투 · 10장) | `#game=dorijitgo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **그래프** (`crash`) | 역방향 SHA-256 해시 체인 + 체인마다 새로 정해 공개하는 솔트 | `#game=crash&round=<int>&hash=<H[k]>&prev=<H[k-1]>&salt=<chainSalt>[&rtp=<1..99>][&max=<2..1000>]` |
| **텍사스 홀덤** (`texas_holdem`) | 사전 봉인 (52장 · 1:1 리밋 · 딜러 혼합 전략 난수) | `#game=texas_holdem&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **파워볼** (`powerball`) | `drand` 60초 공개 난수 | `#game=powerball&round=<int>&drand=<int>&randomness=<hex64>` |
| **지뢰찾기** (`mines`) | 사전 봉인 (5×5 · 지뢰 1~24개) | `#game=mines&mines=<1..24>&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **미시시피 스터드** (`mississippi_stud`) | 사전 봉인 (52장 · 3단계 누적 베팅) | `#game=mississippi_stud&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **맞고** (`matgo`) | 사전 봉인 (화투 48장 + 보너스 2장) | `#game=matgo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&redeal=<int>][&cards=<0~49 번호 50개, 쉼표>]` |
| **3장 섯다** (`seotda3`) | 사전 봉인 (20장 · 6장) | `#game=seotda3&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&cards=<6장, 쉼표>]` |
| **로우 바둑이** (`badugi`) | 사전 봉인 (52장 전체 순서) | `#game=badugi&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&cards=<52장, 쉼표>]` |

- 예전 3×3 잭팟 링크(`#game=jackpot`)도 그대로 열립니다(탭에는 숨김).
- `client`는 `encodeURIComponent`로 인코딩합니다(한글·공백·특수문자 그대로 왕복). 맞고는 앞뒤 빈칸도 섞기 단어의 일부로 봅니다.
- 그래프의 `rtp`(정수 %) · `max`(정수 ×)는 체인을 봉인할 때 함께 공개하는 값입니다. 링크에 없으면 기본값 97 · 1000으로 계산합니다.
- `cards`(선택)는 게임이 보여 준 카드입니다. 맞고 = 카드 번호, 3장 섯다 = `8G,3R,10Y`(또는 `8광,3띠,10열끗`), 로우 바둑이 = `AS,TD,7C`(숫자 `A23456789TJQK` + 무늬 `SHDC`).

### 계산 공식

- **블록 난수열과 리젝션(편향 0 · 텍사스 홀덤 · 미시시피 스터드 · 파워볼 · 지뢰찾기)**: 블록 `b = 0, 1, 2, …`의 32바이트를 4바이트씩 빅엔디언 `uint32`로 차례로 읽고, `uniform(n)`은 `x ≥ floor(2^32 / n) × n`이면 버리고 다음 값을 쓴 뒤 `x % n`입니다.
- **잭팟 (5×3)**: 기본 스핀 `mac = HMAC_SHA256(seed, "client:nonce:base")`, 프리스핀 f회째(1부터)는 `"client:nonce:fs:f"`. 릴 `i = 0..4`의 가운데 정지 칸 `stop[i] = uint32BE(mac, 4i) % 32`(위 `stop-1`, 아래 `stop+1`, 32칸 감김). 20라인 · WILD(왕관 제외 대체) · SCATTER 3/4/5개 = 총 베팅 ×2/×10/×50 + 프리스핀 8/10/12회(배당 ×2, 최대 30회), 한 판 최대 ×1,000(기본 + 프리스핀 합계). `nonce`는 0부터.
- **도리짓고땡**: 10장 `P1, D1, P2, D2, … P5, D5`를 `block = floor(i/8)`, `mac = HMAC_SHA256(seed, "client:nonce:block")`, `pick = uint32(mac[8(i%8)..]) % (40 - i)`로 확정합니다. 5장 중 3장 월 합이 10 또는 20이면 메이드, 남은 2장으로 족보(38광땡 > 18·13광땡 > 장땡 > 9~1땡 > 갑오 ~ 망통)를 비교합니다. `nonce`는 0부터.
- **그래프**: ① 봉인 `SHA256(H[k]) === H[k-1]`, ② `mac = HMAC_SHA256(H[k], salt)`, `h = mac` 앞 13글자(52비트), `rawCents = floor(rtp × 2^52 / (2^52 − h))`, `rawCents < 101`이면 1.00× 즉시 크래시, 아니면 `min(max×, rawCents / 100)`. 솔트 `CLEANPLAY-CRASH-V1:drand-quicknet:<회차>:<난수>`는 체인마다 하나씩 새로 정하며, 한 체인의 모든 회차가 같은 솔트를 씁니다. 솔트 속 drand 난수도 **`솔트를 공개 난수와 비교`** 버튼으로 공식 비콘과 대조할 수 있습니다.
- **52장 카드(텍사스 홀덤 · 미시시피 스터드)**: 카드 번호 = 무늬 `S, H, D, C` × 숫자 `2..A` → 0..51(0 = ♠2, 12 = ♠A, 13 = ♥2). 블록 `HMAC_SHA256(seed, "client:nonce:b")`, `deck = [0..51]`, `i = 51`부터 1까지 `j = uniform(i + 1)`, `deck[i] ↔ deck[j]`.
  - 텍사스 홀덤: 내 `deck[0], deck[1]` · 딜러 `deck[2], deck[3]` · 플랍 `deck[4..6]` · 턴 `deck[7]` · 리버 `deck[8]`. 딜러 결정마다 `mac = HMAC_SHA256(seed, "client:nonce:ai:<street>:<step>")`(street = `preflop`·`flop`·`turn`·`river`, step = 그 스트리트에서 딜러의 몇 번째 결정인지, 0부터), 4바이트 묶음 8개 중 `x < 4294960000`인 첫 값으로 `r = x % 10000`. 딜러는 전략표 가중치(정수, 합 10000)를 `FOLD → CALL(CHECK) → RAISE(BET)` 순서로 더해 처음으로 `r`보다 커지는 행동을 고릅니다. 검증기는 `r`을 다시 계산해 보여 주며, 게임의 판 기록에 적힌 `r`과 같아야 합니다.
  - 미시시피 스터드: 내 `deck[0], deck[1]` · 보드 1·2·3번째 `deck[2], deck[3], deck[4]`(공개 순서). 총 베팅 `T = 앤티 + 3rd + 4th + 5th`에 배당: 로열 500:1 · 스트레이트 플러시 100:1 · 포카드 40:1 · 풀하우스 10:1 · 플러시 6:1 · 스트레이트 4:1 · 쓰리카드 3:1 · 투페어 2:1 · J~A 원페어 1:1 · 6~10 원페어 원금 반환 · 그 밖 패배.
- **파워볼**: 블록 `SHA256("POWERBALL-V1:round:drand:randomness:b")`, 일반볼 `pool = [1..28]`에서 `i = 0..4`마다 `j = i + uniform(28 − i)`, `pool[i] ↔ pool[j]`, 공 = `pool[0..4]`(뽑힌 순서). 파워볼 = `uniform(10)`. 약속 drand 라운드 = `floor((round × 60 + 54 − 1692803367) / 3) + 1`(베팅 마감 :45 뒤 :54 발행).
- **지뢰찾기**: 블록 `HMAC_SHA256(seed, "client:nonce:<지뢰 수>:b")`, 칸 `0..24`(행 = ⌊칸/5⌋+1, 열 = 칸%5+1)를 `i = 24`부터 1까지 `j = uniform(i + 1)`로 섞고 앞 `<지뢰 수>`칸이 지뢰입니다.
- **맞고**: 카드 번호 `0..47 = (월 − 1) × 4 + 자리`, `48 · 49` = 보너스 쌍피. `i = 0..49`마다 `mac = HMAC_SHA256(seed, "matgo:deck:client:nonce:redeal:floor(i/8)")`, `pick = uint32(mac[8(i%8)..]) % (50 − i)`로 남은 패(번호 순)에서 뽑습니다. 먼저 치는 쪽 `0..9`, 상대 `10..19`, 바닥 `20..27`, 더미 `28..49`(앞이 맨 위). 바닥의 보너스는 더미 맨 위 장으로 채우고, 채운 바닥 8장에 같은 월 4장이 있으면 `redeal`을 1 올려(0부터) 다시 섞습니다. `nonce`는 0부터.
- **3장 섯다**: 덱은 섯다와 같은 20장(`1G, 1R, 2Y, 2R, 3G, 3R, 4Y, 4R, … 7Y, 7R, 8G, 8Y, 9Y, 9R, 10Y, 10R`). `mac = HMAC_SHA256(seed, "client:nonce")`, `i = 0..5`마다 `pick = uint32(mac[8i..]) % (20 − i)`. 순서는 내 첫째 · 내 둘째 · 딜러 첫째 · 딜러 둘째 · 내 셋째 · 딜러 셋째. `nonce`는 1부터, 홀수면 내가 첫 베팅의 선공입니다.
- **로우 바둑이**: `N = HMAC_SHA256(seed, "client:nonce")`를 256비트 큰 수로 읽습니다. 남은 카드(무늬 `S, H, D, C` × 숫자 `A..K` 순서) `r`장 가운데 `N % r`번째를 뽑고 `N = floor(N / r)`로 바꾸기를 52번 합니다. 내 처음 네 장 `0..3`, 딜러 처음 네 장 `4..7`, 커트는 `8`부터 선공의 왼쪽 자리부터 차례로 받습니다. `nonce`는 1부터, 홀수면 내가 선공입니다.

## `drand` 공식 체인 정보 (`baccarat` · `ladder` · `powerball` · `crash` 솔트)

- **Network**: League of Entropy `quicknet`
- **Chain Hash**: `52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971`
- **Genesis**: `1692803367` (3초 주기)
- 검증기 화면의 **`공개 난수와 비교`** 버튼을 누르면 브라우저가 직접 drand 공개 주소 4곳을 차례로 물어 해당 라운드의 공식 비콘을 받아 `SHA-256(signature bytes) === randomness`까지 대조합니다.

## 오프라인 / 로컬 실행

```bash
git clone https://github.com/cleanplay-labs/verifier.git
cd verifier
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/ 열기
```

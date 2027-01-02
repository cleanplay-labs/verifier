# CleanPlay Labs — Provably Fair Independent Verifier

[한국어](README.md) | **English** | [简体中文](README.zh-CN.md) | [Tiếng Việt](README.vi.md) | [ภาษาไทย](README.th.md)

- **Live verifier**: https://verify.cleanplaylabs.com/
- **Source code**: https://github.com/cleanplay-labs/verifier
- **License**: MIT (anyone may read, audit, copy, and run the code offline)

An open-source static calculator that **recomputes the results of 16 CleanPlay Labs mini games using only your browser, in an environment completely separate from the game servers.**

> The verifier page itself is currently in Korean. Button names are quoted in Korean below, with a translation. If this file and the Korean [README.md](README.md) ever differ, the Korean version is the reference.

## Security and privacy principles

1. **0 bytes sent to the game servers**: every value to verify is passed only in the URL `#` hash fragment. Browsers do not send the text after `#` to any HTTP server. Only when you press the drand comparison button does the page ask a public drand server for a single drand round number.
2. **No personal data requested**: user ID, session, bet amount, balance, and operator name are neither received nor stored. However, GitHub Pages, which hosts this page, logs visitors' IP addresses for security purposes, and if you press the drand comparison button, the public drand server also sees the IP address you connect from.
3. **0 external libraries**: plain ES modules plus the browser's built-in Web Crypto API (with an automatic pure-JS FIPS 180-4 / RFC 2104 fallback where it is not supported).
4. **Try changing one character**: with one button you can alter a single character of the randomness or the original value and see for yourself that the fingerprint (SHA-256) no longer matches.

## What this verifier can and cannot confirm

**It can confirm**

- Commit-reveal games: whether the SHA-256 of the revealed value equals the lock number (commit). If that lock number is the same as **the number you saw before the round started**, the card order (result) was not changed after it was locked.
- How the card order (result) is derived from that value. Compare it with the cards you saw in the game. For Matgo, 3-card Seotda, and Low Badugi, you can put the cards the game showed you in the `cards` field and the verifier compares them one by one. If `cards` is empty, only the lock number is checked, so a wrong shuffle word or round number will not produce "값이 맞지 않습니다" (values do not match); different cards will simply appear below.
- `drand` games: whether the drand round that belongs to the round number was used and, when you press the comparison button, whether the randomness equals what drand published.
- Crash: whether this round's value is chained to the previous round's value, and the multiplier computed from that value with the salt, `rtp`, and `max`.

**It cannot confirm**

- Whether the dealer looked at your hand or at cards not yet dealt before acting. The server knows the card order in advance, and the dealer's decision process is not part of this calculation.
- Whether the server generated several secret values and locked the combination it preferred. If you changed your shuffle word **after** seeing the lock number and the round started with the same lock number, the server locked it without knowing that word. For any other round, this calculation cannot tell.
- Whether the lock number you entered is really the one shown before the round started. You must compare it yourself with the number you saw before the round.
- Whether the Crash chain was sealed before the salt randomness was published. The link does not contain the sealing time. Whether `rtp` and `max` equal the values published at sealing must also be checked separately on the game screen.
- Bet amounts, payouts, fees, and balances. The Matgo score, the 3-card Seotda winner, and the Low Badugi hands after drawing and their winner are not computed either (the order of play and the choices made are not contained in the values).
- The BLS signature of the drand beacon. The verifier only checks that the value came from an official address and that `SHA-256(signature) === randomness`.

## The 16 supported games and the `#hash` format

| Game | Method | URL `#hash` parameters |
|---|---|---|
| **Baccarat** (`baccarat`) | `drand` public randomness, every 60 s | `#game=baccarat&round=YYYYMMDDHHMM&drand=<int>&randomness=<hex64>` |
| **Ladder** (`ladder`) | `drand` public randomness, every 60 s | `#game=ladder&round=<int>&drand=<int>&randomness=<hex64>` |
| **Seotda** (`seotda`) | Commit-reveal | `#game=seotda&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Blackjack** (`blackjack`) | Commit-reveal (6 decks, 312 cards, H17) | `#game=blackjack&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&actions=HIT,STAND]` |
| **Indian Poker** (`indian_poker`) | Commit-reveal (20 cards, 1~10 G/S) | `#game=indian_poker&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Hi-Lo** (`hi_lo`) | Commit-reveal (full 52-card shuffle) | `#game=hi_lo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Jackpot** (`jackpot5`) | Commit-reveal (5 reels × 3 rows, 20 lines, free spins) | `#game=jackpot5&preset=<low\|std\|high>&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Dorijitgo-ttaeng** (`dorijitgo`) | Commit-reveal (40 hwatu cards, 10 dealt) | `#game=dorijitgo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Crash** (`crash`) | Reverse SHA-256 hash chain + a salt chosen and published anew for each chain | `#game=crash&round=<int>&hash=<H[k]>&prev=<H[k-1]>&salt=<chainSalt>[&rtp=<1..99>][&max=<2..1000>]` |
| **Texas Hold'em** (`texas_holdem`) | Commit-reveal (52 cards, heads-up limit, dealer mixed-strategy randomness) | `#game=texas_holdem&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Powerball** (`powerball`) | `drand` public randomness, every 60 s | `#game=powerball&round=<int>&drand=<int>&randomness=<hex64>` |
| **Mines** (`mines`) | Commit-reveal (5×5, 1~24 mines) | `#game=mines&mines=<1..24>&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Mississippi Stud** (`mississippi_stud`) | Commit-reveal (52 cards, 3 betting stages) | `#game=mississippi_stud&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Matgo** (`matgo`) | Commit-reveal (48 hwatu cards + 2 bonus cards) | `#game=matgo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&redeal=<int>][&cards=<50 card numbers 0~49, comma-separated>]` |
| **3-card Seotda** (`seotda3`) | Commit-reveal (20 cards, 6 dealt) | `#game=seotda3&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&cards=<6 cards, comma-separated>]` |
| **Low Badugi** (`badugi`) | Commit-reveal (full order of 52 cards) | `#game=badugi&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&cards=<52 cards, comma-separated>]` |

- Old 3×3 jackpot links (`#game=jackpot`) still open (hidden from the tabs).
- `client` is the shuffle word. It is encoded with `encodeURIComponent` (Korean text, spaces, and special characters survive the round trip). In Matgo, leading and trailing spaces also count as part of the shuffle word.
- For Crash, `rtp` (integer %) and `max` (integer ×) are published when the chain is sealed. If the link does not contain them, the defaults 97 and 1000 are used.
- `cards` (optional) is what the game showed you. Matgo = card numbers, 3-card Seotda = `8G,3R,10Y` (or `8광,3띠,10열끗`), Low Badugi = `AS,TD,7C` (rank `A23456789TJQK` + suit `SHDC`).

### Formulas

- **Block random stream and rejection (zero bias; Texas Hold'em, Mississippi Stud, Powerball, Mines)**: read the 32 bytes of blocks `b = 0, 1, 2, …` in order as 4-byte big-endian `uint32` values. `uniform(n)` discards `x` if `x ≥ floor(2^32 / n) × n`, takes the next value, and returns `x % n`.
- **Jackpot (5×3)**: base spin `mac = HMAC_SHA256(seed, "client:nonce:base")`; free spin number f (from 1) uses `"client:nonce:fs:f"`. The middle stop of reel `i = 0..4` is `stop[i] = uint32BE(mac, 4i) % 32` (above `stop-1`, below `stop+1`, wrapping at 32). 20 lines · WILD (substitutes for everything except the crown) · 3/4/5 SCATTER = total bet ×2/×10/×50 + 8/10/12 free spins (payout ×2, at most 30), capped at ×1,000 per round (base spin + free spins combined). `nonce` starts at 0.
- **Dorijitgo-ttaeng**: the 10 cards `P1, D1, P2, D2, … P5, D5` are fixed by `block = floor(i/8)`, `mac = HMAC_SHA256(seed, "client:nonce:block")`, `pick = uint32(mac[8(i%8)..]) % (40 - i)`. If three of the five cards have months that add up to 10 or 20, the hand is made, and the remaining two cards are compared by rank (38 Gwangttaeng > 18 · 13 Gwangttaeng > Jangttaeng (pair of 10s) > pairs of 9~1 > Gabo (9) ~ Mangtong (0)). `nonce` starts at 0.
- **Crash**: ① seal `SHA256(H[k]) === H[k-1]`; ② `mac = HMAC_SHA256(H[k], salt)`, `h = mac` first 13 characters (52 bits), `rawCents = floor(rtp × 2^52 / (2^52 − h))`; if `rawCents < 101` it crashes instantly at 1.00×, otherwise `min(max×, rawCents / 100)`. The salt `CLEANPLAY-CRASH-V1:drand-quicknet:<round>:<randomness>` is chosen anew for each chain, and every round of a chain uses the same salt. The drand randomness inside the salt can also be compared with the official beacon using the **`솔트를 공개 난수와 비교`** (compare the salt with public randomness) button.
- **52-card games (Texas Hold'em, Mississippi Stud)**: card number = suit `S, H, D, C` × rank `2..A` → 0..51 (0 = ♠2, 12 = ♠A, 13 = ♥2). Block `HMAC_SHA256(seed, "client:nonce:b")`, `deck = [0..51]`; from `i = 51` down to 1, `j = uniform(i + 1)`, `deck[i] ↔ deck[j]`.
  - Texas Hold'em: you `deck[0], deck[1]` · dealer `deck[2], deck[3]` · flop `deck[4..6]` · turn `deck[7]` · river `deck[8]`. For each dealer decision, `mac = HMAC_SHA256(seed, "client:nonce:ai:<street>:<step>")` (street = `preflop`·`flop`·`turn`·`river`; step = which dealer decision it is on that street, from 0), and the first of the eight 4-byte values with `x < 4294960000` gives `r = x % 10000`. The dealer adds the strategy-table weights (integers summing to 10000) in the order `FOLD → CALL(CHECK) → RAISE(BET)` and takes the first action whose running total exceeds `r`. The verifier recomputes and shows `r`; it must equal the `r` written in the game's round record.
  - Mississippi Stud: you `deck[0], deck[1]` · 1st, 2nd, and 3rd board cards `deck[2], deck[3], deck[4]` (in order of reveal). Payouts on the total bet `T = ante + 3rd + 4th + 5th`: royal flush 500:1 · straight flush 100:1 · four of a kind 40:1 · full house 10:1 · flush 6:1 · straight 4:1 · three of a kind 3:1 · two pair 2:1 · pair of J~A 1:1 · pair of 6~10 returns the bet · anything else loses.
- **Powerball**: block `SHA256("POWERBALL-V1:round:drand:randomness:b")`; regular balls from `pool = [1..28]`, for each `i = 0..4`: `j = i + uniform(28 − i)`, `pool[i] ↔ pool[j]`, balls = `pool[0..4]` (in drawn order). Powerball = `uniform(10)`. The promised drand round = `floor((round × 60 + 54 − 1692803367) / 3) + 1` (published at :54, after betting closes at :45).
- **Mines**: block `HMAC_SHA256(seed, "client:nonce:<mines>:b")`; cells `0..24` (row = ⌊cell/5⌋+1, column = cell%5+1) are shuffled from `i = 24` down to 1 with `j = uniform(i + 1)`, and the first `<mines>` cells are mines.
- **Matgo**: card number `0..47 = (month − 1) × 4 + position`, `48 · 49` = bonus double-junk cards. For each `i = 0..49`, `mac = HMAC_SHA256(seed, "matgo:deck:client:nonce:redeal:floor(i/8)")` and `pick = uint32(mac[8(i%8)..]) % (50 − i)` draws from the remaining cards (in number order). First player `0..9`, opponent `10..19`, floor `20..27`, draw pile `28..49` (the first is on top). Bonus cards on the floor are replaced from the top of the pile; if the filled 8-card floor contains all four cards of one month, `redeal` (from 0) goes up by 1 and the deck is shuffled again. `nonce` starts at 0.
- **3-card Seotda**: the same 20-card deck as Seotda (`1G, 1R, 2Y, 2R, 3G, 3R, 4Y, 4R, … 7Y, 7R, 8G, 8Y, 9Y, 9R, 10Y, 10R`). `mac = HMAC_SHA256(seed, "client:nonce")`; for each `i = 0..5`, `pick = uint32(mac[8i..]) % (20 − i)`. Order: my 1st · my 2nd · dealer's 1st · dealer's 2nd · my 3rd · dealer's 3rd. `nonce` starts at 1; when it is odd, I act first in the first betting round.
- **Low Badugi**: read `N = HMAC_SHA256(seed, "client:nonce")` as a 256-bit integer. Out of the `r` remaining cards (ordered suit `S, H, D, C` × rank `A..K`), take card number `N % r`, then set `N = floor(N / r)`; repeat 52 times. My first four cards `0..3`, the dealer's first four `4..7`; draws are taken from `8` onward, starting from the left position of the first player. `nonce` starts at 1; when it is odd, I act first.

## Official `drand` chain information (`baccarat` · `ladder` · `powerball` · `crash` salt)

- **Network**: League of Entropy `quicknet`
- **Chain Hash**: `52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971`
- **Genesis**: `1692803367` (every 3 seconds)
- When you press the **`공개 난수와 비교`** (compare with public randomness) button on the verifier page, your browser itself asks the 4 public drand addresses in turn, receives the official beacon of that round, and checks it down to `SHA-256(signature bytes) === randomness`.

## Running offline / locally

```bash
git clone https://github.com/cleanplay-labs/verifier.git
cd verifier
python3 -m http.server 8000
# open http://localhost:8000/ in your browser
```

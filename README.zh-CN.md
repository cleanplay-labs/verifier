# CleanPlay Labs — 公开独立公平性验证器 (Provably Fair Independent Verifier)

[한국어](README.md) | [English](README.en.md) | **简体中文** | [Tiếng Việt](README.vi.md) | [ภาษาไทย](README.th.md)

- **在线验证器**: https://verify.cleanplaylabs.com/
- **源代码**: https://github.com/cleanplay-labs/verifier
- **许可证**: MIT（任何人都可以阅读、审计、复制代码，并离线运行）

这是一个开源的静态计算器，**在与游戏服务器完全分离的环境中，只用您的浏览器重新计算 CleanPlay Labs 16 款小游戏的结果**。

> 验证器页面本身目前是韩文。下文引用按钮名称时保留韩文原文，并附上翻译。如果本文件与韩文版 [README.md](README.md) 不一致，以韩文版为准。

## 安全与隐私原则

1. **向游戏服务器发送 0 字节**: 所有待验证的值只通过 URL 的 `#` 片段传递。浏览器不会把 `#` 后面的内容发送给 HTTP 服务器。只有在您按下 drand 比对按钮时，页面才会向 drand 公共服务器查询一个 drand 轮次编号。
2. **不索取个人信息**: 不接收也不保存用户 ID、会话、下注金额、余额和运营商名称。但是，托管本页面的 GitHub Pages 会出于安全目的记录访问者的 IP 地址；如果您按下 drand 比对按钮，drand 公共服务器也会看到您连接时使用的 IP 地址。
3. **0 个外部库**: 纯 ES Module 加上浏览器内置的 Web Crypto API（在不支持的环境中自动改用纯 JS 实现的 FIPS 180-4 / RFC 2104）。
4. **亲手改动 1 个字符**: 只需按一个按钮，就能改动随机数或原文中的 1 个字符，亲眼看到指纹（SHA-256）不再一致。

## 本验证器能确认什么，不能确认什么

**能确认的**

- 事先封存（Commit-Reveal）的游戏: 公开值的 SHA-256 是否等于锁定编号（commit）。如果该锁定编号与**您在本局开始前看到的编号**相同，说明锁定之后牌序（结果）没有被更改。
- 牌序（结果）是如何从该值推导出来的。请与您在游戏中看到的牌进行比对。对于 Matgo、三张 Seotda 和 Low Badugi，把游戏显示给您的牌填入 `cards` 栏，验证器会逐张比对。如果 `cards` 留空，则只检查锁定编号，因此即使洗牌词或局号填错，也不会出现“값이 맞지 않습니다”（值不一致），只会在下方显示不同的牌。
- `drand` 游戏: 是否使用了与该期编号对应的 drand 轮次；按下比对按钮后，还能确认随机数是否与 drand 公布的一致。
- Crash（曲线）: 本期的值是否与上一期的值在哈希链上相连，以及用该值和盐值、`rtp`、`max` 计算出的倍数。

**不能确认的**

- 庄家是否看了您的手牌或尚未发出的牌再行动。服务器事先知道牌序，而庄家的决策过程不包含在此计算中。
- 服务器是否生成了多个秘密值，再挑选对自己有利的组合进行锁定。如果您在看到锁定编号**之后**更改了洗牌词，并且本局以相同的锁定编号开始，那么服务器是在不知道该词的情况下锁定的。除此之外的牌局，无法通过此计算得知。
- 您输入的锁定编号是否确实是本局开始前显示的编号。您需要自己与开局前看到的编号进行比对。
- Crash 的哈希链是否在盐值随机数公布之前就已封存。链接中不含封存时间。`rtp` 和 `max` 是否与封存时公布的值相同，也需要在游戏画面中另行查看。
- 下注金额、派彩、手续费和余额。Matgo 的得分、三张 Seotda 的胜负、Low Badugi 换牌后的手牌和胜负也不计算（出牌顺序和所做的选择不包含在这些值中）。
- drand 信标的 BLS 签名。验证器只检查该值是否来自官方地址，以及 `SHA-256(signature) === randomness`。

## 支持的 16 款游戏及 `#hash` 格式

| 游戏 | 方式 | URL `#hash` 参数 |
|---|---|---|
| **百家乐 Baccarat** (`baccarat`) | `drand` 公共随机数，每 60 秒 | `#game=baccarat&round=YYYYMMDDHHMM&drand=<int>&randomness=<hex64>` |
| **梯子 Ladder** (`ladder`) | `drand` 公共随机数，每 60 秒 | `#game=ladder&round=<int>&drand=<int>&randomness=<hex64>` |
| **Seotda** (`seotda`) | 事先封存 (Commit-Reveal) | `#game=seotda&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **二十一点 Blackjack** (`blackjack`) | 事先封存（6 副牌 312 张，H17） | `#game=blackjack&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&actions=HIT,STAND]` |
| **印第安扑克 Indian Poker** (`indian_poker`) | 事先封存（20 张，1~10 G/S） | `#game=indian_poker&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **高低 Hi-Lo** (`hi_lo`) | 事先封存（52 张全部洗牌） | `#game=hi_lo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Jackpot** (`jackpot5`) | 事先封存（5 轴 × 3 行，20 条线，免费旋转） | `#game=jackpot5&preset=<low\|std\|high>&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Dorijitgo-ttaeng** (`dorijitgo`) | 事先封存（花牌 40 张，发 10 张） | `#game=dorijitgo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Crash（曲线）** (`crash`) | 反向 SHA-256 哈希链 + 每条链重新确定并公开的盐值 | `#game=crash&round=<int>&hash=<H[k]>&prev=<H[k-1]>&salt=<chainSalt>[&rtp=<1..99>][&max=<2..1000>]` |
| **德州扑克 Texas Hold'em** (`texas_holdem`) | 事先封存（52 张，1 对 1 限注，庄家混合策略随机数） | `#game=texas_holdem&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Powerball** (`powerball`) | `drand` 公共随机数，每 60 秒 | `#game=powerball&round=<int>&drand=<int>&randomness=<hex64>` |
| **扫雷 Mines** (`mines`) | 事先封存（5×5，地雷 1~24 个） | `#game=mines&mines=<1..24>&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **密西西比梭哈 Mississippi Stud** (`mississippi_stud`) | 事先封存（52 张，3 个下注阶段） | `#game=mississippi_stud&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Matgo** (`matgo`) | 事先封存（花牌 48 张 + 奖励牌 2 张） | `#game=matgo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&redeal=<int>][&cards=<50 个 0~49 的编号，逗号分隔>]` |
| **三张 Seotda** (`seotda3`) | 事先封存（20 张，发 6 张） | `#game=seotda3&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&cards=<6 张，逗号分隔>]` |
| **Low Badugi** (`badugi`) | 事先封存（52 张的完整顺序） | `#game=badugi&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&cards=<52 张，逗号分隔>]` |

- 旧的 3×3 Jackpot 链接（`#game=jackpot`）仍然可以打开（不在标签页中显示）。
- `client` 是洗牌词，用 `encodeURIComponent` 编码（韩文、空格和特殊字符都能原样往返）。在 Matgo 中，首尾空格也算作洗牌词的一部分。
- Crash 的 `rtp`（整数 %）和 `max`（整数 ×）是封存哈希链时一并公布的值。如果链接中没有，则使用默认值 97 和 1000。
- `cards`（可选）是游戏显示给您的牌。Matgo = 牌的编号；三张 Seotda = `8G,3R,10Y`（或 `8광,3띠,10열끗`）；Low Badugi = `AS,TD,7C`（点数 `A23456789TJQK` + 花色 `SHDC`）。

### 计算公式

- **区块随机流与拒绝采样（偏差为 0；德州扑克、密西西比梭哈、Powerball、扫雷）**: 将区块 `b = 0, 1, 2, …` 的 32 字节按每 4 字节一个大端序 `uint32` 依次读取。`uniform(n)` 在 `x ≥ floor(2^32 / n) × n` 时舍弃该值并取下一个值，然后返回 `x % n`。
- **Jackpot (5×3)**: 基本旋转 `mac = HMAC_SHA256(seed, "client:nonce:base")`，第 f 次（从 1 开始）免费旋转为 `"client:nonce:fs:f"`。转轴 `i = 0..4` 的中间停止格为 `stop[i] = uint32BE(mac, 4i) % 32`（上方 `stop-1`，下方 `stop+1`，32 格循环）。20 条线 · WILD（可替代除皇冠外的所有符号）· SCATTER 3/4/5 个 = 总下注 ×2/×10/×50 + 免费旋转 8/10/12 次（派彩 ×2，最多 30 次），每局最高 ×1,000（基本旋转与免费旋转合计）。`nonce` 从 0 开始。
- **Dorijitgo-ttaeng**: 10 张牌 `P1, D1, P2, D2, … P5, D5` 由 `block = floor(i/8)`、`mac = HMAC_SHA256(seed, "client:nonce:block")`、`pick = uint32(mac[8(i%8)..]) % (40 - i)` 确定。5 张牌中若有 3 张的月份之和为 10 或 20，则成牌，再用剩下的 2 张比较牌型（38 光对 > 18·13 光对 > 十对 > 9~1 对 > 9 点 (Gabo) ~ 0 点 (Mangtong)）。`nonce` 从 0 开始。
- **Crash**: ① 封存 `SHA256(H[k]) === H[k-1]`；② `mac = HMAC_SHA256(H[k], salt)`，`h = mac` 的前 13 个字符（52 位），`rawCents = floor(rtp × 2^52 / (2^52 − h))`；若 `rawCents < 101`，则在 1.00× 立即崩盘，否则为 `min(max×, rawCents / 100)`。盐值 `CLEANPLAY-CRASH-V1:drand-quicknet:<期号>:<随机数>` 每条链重新确定一个，同一条链的所有期都使用相同的盐值。盐值中的 drand 随机数也可以用 **`솔트를 공개 난수와 비교`**（将盐值与公共随机数比对）按钮与官方信标比对。
- **52 张牌的游戏（德州扑克、密西西比梭哈）**: 牌的编号 = 花色 `S, H, D, C` × 点数 `2..A` → 0..51（0 = ♠2，12 = ♠A，13 = ♥2）。区块 `HMAC_SHA256(seed, "client:nonce:b")`，`deck = [0..51]`，从 `i = 51` 到 1，`j = uniform(i + 1)`，`deck[i] ↔ deck[j]`。
  - 德州扑克: 您 `deck[0], deck[1]` · 庄家 `deck[2], deck[3]` · 翻牌 `deck[4..6]` · 转牌 `deck[7]` · 河牌 `deck[8]`。庄家每次决策时，`mac = HMAC_SHA256(seed, "client:nonce:ai:<street>:<step>")`（street = `preflop`·`flop`·`turn`·`river`，step = 庄家在该轮的第几次决策，从 0 开始），在 8 个 4 字节值中取第一个满足 `x < 4294960000` 的值，得到 `r = x % 10000`。庄家按 `FOLD → CALL(CHECK) → RAISE(BET)` 的顺序累加策略表权重（整数，总和 10000），选择累加值首次大于 `r` 的行动。验证器会重新计算并显示 `r`，它必须与游戏牌局记录中的 `r` 相同。
  - 密西西比梭哈: 您 `deck[0], deck[1]` · 第 1、2、3 张公共牌 `deck[2], deck[3], deck[4]`（按公开顺序）。按总下注 `T = 底注 + 3rd + 4th + 5th` 派彩: 皇家同花顺 500:1 · 同花顺 100:1 · 四条 40:1 · 葫芦 10:1 · 同花 6:1 · 顺子 4:1 · 三条 3:1 · 两对 2:1 · J~A 一对 1:1 · 6~10 一对退还本金 · 其他为输。
- **Powerball**: 区块 `SHA256("POWERBALL-V1:round:drand:randomness:b")`；普通球从 `pool = [1..28]` 中抽取，对每个 `i = 0..4`，`j = i + uniform(28 − i)`，`pool[i] ↔ pool[j]`，球 = `pool[0..4]`（按抽出顺序）。Powerball 球 = `uniform(10)`。约定的 drand 轮次 = `floor((round × 60 + 54 − 1692803367) / 3) + 1`（:45 停止下注后，于 :54 发布）。
- **扫雷**: 区块 `HMAC_SHA256(seed, "client:nonce:<地雷数>:b")`，将格子 `0..24`（行 = ⌊格/5⌋+1，列 = 格%5+1）从 `i = 24` 到 1 以 `j = uniform(i + 1)` 洗牌，前 `<地雷数>` 个格子是地雷。
- **Matgo**: 牌的编号 `0..47 = (月 − 1) × 4 + 位置`，`48 · 49` = 奖励双皮牌。对每个 `i = 0..49`，用 `mac = HMAC_SHA256(seed, "matgo:deck:client:nonce:redeal:floor(i/8)")`、`pick = uint32(mac[8(i%8)..]) % (50 − i)` 从剩余的牌（按编号排序）中抽取。先手 `0..9`，对手 `10..19`，场牌 `20..27`，牌堆 `28..49`（最前面的在最上方）。场上的奖励牌由牌堆最上方的牌补上；如果补满后的 8 张场牌中有同月的 4 张，则 `redeal`（从 0 开始）加 1 并重新洗牌。`nonce` 从 0 开始。
- **三张 Seotda**: 牌组与 Seotda 相同，共 20 张（`1G, 1R, 2Y, 2R, 3G, 3R, 4Y, 4R, … 7Y, 7R, 8G, 8Y, 9Y, 9R, 10Y, 10R`）。`mac = HMAC_SHA256(seed, "client:nonce")`，对每个 `i = 0..5`，`pick = uint32(mac[8i..]) % (20 − i)`。顺序为: 我的第 1 张 · 我的第 2 张 · 庄家第 1 张 · 庄家第 2 张 · 我的第 3 张 · 庄家第 3 张。`nonce` 从 1 开始，为奇数时由我在第一轮下注中先行动。
- **Low Badugi**: 将 `N = HMAC_SHA256(seed, "client:nonce")` 读作 256 位大整数。在剩余的 `r` 张牌（顺序为花色 `S, H, D, C` × 点数 `A..K`）中取第 `N % r` 张，然后令 `N = floor(N / r)`，重复 52 次。我的前四张 `0..3`，庄家的前四张 `4..7`；换牌从 `8` 开始，由先手的左侧位置起依次领取。`nonce` 从 1 开始，为奇数时由我先行动。

## `drand` 官方链信息（`baccarat` · `ladder` · `powerball` · `crash` 盐值）

- **Network**: League of Entropy `quicknet`
- **Chain Hash**: `52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971`
- **Genesis**: `1692803367`（每 3 秒一轮）
- 在验证器页面按下 **`공개 난수와 비교`**（与公共随机数比对）按钮后，您的浏览器会直接依次查询 4 个 drand 公共地址，取得该轮次的官方信标，并核对到 `SHA-256(signature bytes) === randomness` 为止。

## 离线 / 本地运行

```bash
git clone https://github.com/cleanplay-labs/verifier.git
cd verifier
python3 -m http.server 8000
# 在浏览器中打开 http://localhost:8000/
```

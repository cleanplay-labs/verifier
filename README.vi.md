# CleanPlay Labs — Trình kiểm chứng công bằng độc lập, công khai (Provably Fair Independent Verifier)

[한국어](README.md) | [English](README.en.md) | [简体中文](README.zh-CN.md) | **Tiếng Việt** | [ภาษาไทย](README.th.md)

- **Trình kiểm chứng trực tuyến**: https://verify.cleanplaylabs.com/
- **Mã nguồn**: https://github.com/cleanplay-labs/verifier
- **Giấy phép**: MIT (bất kỳ ai cũng có thể đọc, kiểm tra, sao chép mã và chạy ngoại tuyến)

Đây là một máy tính tĩnh mã nguồn mở, **tính lại kết quả của 16 trò chơi nhỏ của CleanPlay Labs chỉ bằng trình duyệt của bạn, trong môi trường hoàn toàn tách biệt với máy chủ trò chơi**.

> Bản thân trang kiểm chứng hiện chỉ có tiếng Hàn. Tên các nút bên dưới được giữ nguyên tiếng Hàn kèm bản dịch. Nếu tệp này khác với bản tiếng Hàn [README.md](README.md), bản tiếng Hàn là bản chuẩn.

## Nguyên tắc bảo mật và quyền riêng tư

1. **Gửi 0 byte đến máy chủ trò chơi**: mọi giá trị cần kiểm chứng chỉ được truyền qua phần `#` của URL. Trình duyệt không gửi nội dung sau dấu `#` đến máy chủ HTTP. Chỉ khi bạn nhấn nút so sánh drand, trang mới hỏi máy chủ công khai của drand về một số vòng drand duy nhất.
2. **Không hỏi thông tin cá nhân**: không nhận và không lưu ID người dùng, phiên đăng nhập, số tiền cược, số dư hay tên nhà điều hành. Tuy nhiên, GitHub Pages, nơi lưu trữ trang này, ghi lại địa chỉ IP của người truy cập vì mục đích bảo mật; và nếu bạn nhấn nút so sánh drand, máy chủ công khai của drand cũng thấy địa chỉ IP bạn dùng để kết nối.
3. **0 thư viện bên ngoài**: chỉ dùng ES Module thuần và Web Crypto API có sẵn trong trình duyệt (nơi không hỗ trợ sẽ tự động dùng bản JS thuần theo FIPS 180-4 / RFC 2104).
4. **Thử đổi 1 ký tự**: chỉ với một nút, bạn có thể đổi đúng 1 ký tự của số ngẫu nhiên hoặc giá trị gốc và tự mình thấy dấu vân tay (SHA-256) không còn khớp.

## Trình kiểm chứng này xác nhận được gì và không xác nhận được gì

**Xác nhận được**

- Trò chơi niêm phong trước (Commit-Reveal): SHA-256 của giá trị được công bố có bằng số khóa (commit) hay không. Nếu số khóa đó giống với **số bạn đã thấy trước khi ván bắt đầu**, thứ tự bài (kết quả) đã không bị thay đổi sau khi khóa.
- Thứ tự bài (kết quả) được tạo ra từ giá trị đó như thế nào. Hãy so với những lá bài bạn thấy trong trò chơi. Với Matgo, Seotda 3 lá và Low Badugi, bạn có thể nhập các lá bài trò chơi đã hiển thị vào ô `cards` để trình kiểm chứng so từng lá. Nếu để trống `cards`, chỉ số khóa được kiểm tra; vì vậy nếu nhập sai từ xáo bài hoặc số ván, thông báo “값이 맞지 않습니다” (giá trị không khớp) sẽ không hiện ra mà chỉ hiện các lá bài khác ở bên dưới.
- Trò chơi `drand`: có dùng đúng vòng drand ứng với số kỳ hay không, và khi nhấn nút so sánh, số ngẫu nhiên có giống số mà drand đã công bố hay không.
- Crash (đồ thị): giá trị của kỳ này có nối với giá trị của kỳ trước trong chuỗi băm hay không, và hệ số nhân tính từ giá trị đó cùng với salt, `rtp` và `max`.

**Không xác nhận được**

- Nhà cái có nhìn bài của bạn hoặc những lá chưa chia rồi mới hành động hay không. Máy chủ biết trước thứ tự bài, và quá trình ra quyết định của nhà cái không nằm trong phép tính này.
- Máy chủ có tạo nhiều giá trị bí mật rồi chọn khóa tổ hợp có lợi hay không. Nếu bạn đổi từ xáo bài **sau khi** thấy số khóa và ván bắt đầu với số khóa không đổi, thì máy chủ đã khóa khi chưa biết từ đó. Với các ván khác, phép tính này không thể cho biết.
- Số khóa bạn nhập có thật sự là số được hiển thị trước khi ván bắt đầu hay không. Bạn phải tự so với số đã thấy trước ván.
- Chuỗi của Crash có được niêm phong trước khi số ngẫu nhiên của salt được công bố hay không. Liên kết không chứa thời điểm niêm phong. Việc `rtp` và `max` có giống giá trị công bố lúc niêm phong hay không cũng phải xem riêng trên màn hình trò chơi.
- Số tiền cược, tiền trả, phí và số dư. Điểm của Matgo, thắng thua của Seotda 3 lá, bài sau khi đổi và thắng thua của Low Badugi cũng không được tính (thứ tự đánh và các lựa chọn không có trong những giá trị này).
- Chữ ký BLS của beacon drand. Trình kiểm chứng chỉ kiểm tra giá trị có đến từ địa chỉ chính thức hay không và `SHA-256(signature) === randomness`.

## 16 trò chơi được hỗ trợ và định dạng `#hash`

| Trò chơi | Phương thức | Tham số URL `#hash` |
|---|---|---|
| **Baccarat** (`baccarat`) | Số ngẫu nhiên công khai `drand`, mỗi 60 giây | `#game=baccarat&round=YYYYMMDDHHMM&drand=<int>&randomness=<hex64>` |
| **Ladder (Thang)** (`ladder`) | Số ngẫu nhiên công khai `drand`, mỗi 60 giây | `#game=ladder&round=<int>&drand=<int>&randomness=<hex64>` |
| **Seotda** (`seotda`) | Niêm phong trước (Commit-Reveal) | `#game=seotda&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Blackjack** (`blackjack`) | Niêm phong trước (6 bộ bài, 312 lá, H17) | `#game=blackjack&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&actions=HIT,STAND]` |
| **Indian Poker** (`indian_poker`) | Niêm phong trước (20 lá, 1~10 G/S) | `#game=indian_poker&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Hi-Lo** (`hi_lo`) | Niêm phong trước (xáo toàn bộ 52 lá) | `#game=hi_lo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Jackpot** (`jackpot5`) | Niêm phong trước (5 cuộn × 3 hàng, 20 dòng, vòng quay miễn phí) | `#game=jackpot5&preset=<low\|std\|high>&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Dorijitgo-ttaeng** (`dorijitgo`) | Niêm phong trước (40 lá hwatu, chia 10 lá) | `#game=dorijitgo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Crash (Đồ thị)** (`crash`) | Chuỗi băm SHA-256 ngược + salt được chọn mới và công bố cho từng chuỗi | `#game=crash&round=<int>&hash=<H[k]>&prev=<H[k-1]>&salt=<chainSalt>[&rtp=<1..99>][&max=<2..1000>]` |
| **Texas Hold'em** (`texas_holdem`) | Niêm phong trước (52 lá, 1 đấu 1 giới hạn cược, số ngẫu nhiên cho chiến lược hỗn hợp của nhà cái) | `#game=texas_holdem&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Powerball** (`powerball`) | Số ngẫu nhiên công khai `drand`, mỗi 60 giây | `#game=powerball&round=<int>&drand=<int>&randomness=<hex64>` |
| **Dò mìn (Mines)** (`mines`) | Niêm phong trước (5×5, 1~24 quả mìn) | `#game=mines&mines=<1..24>&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Mississippi Stud** (`mississippi_stud`) | Niêm phong trước (52 lá, 3 giai đoạn cược) | `#game=mississippi_stud&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>` |
| **Matgo** (`matgo`) | Niêm phong trước (48 lá hwatu + 2 lá thưởng) | `#game=matgo&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&redeal=<int>][&cards=<50 số từ 0~49, cách nhau bằng dấu phẩy>]` |
| **Seotda 3 lá** (`seotda3`) | Niêm phong trước (20 lá, chia 6 lá) | `#game=seotda3&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&cards=<6 lá, cách nhau bằng dấu phẩy>]` |
| **Low Badugi** (`badugi`) | Niêm phong trước (thứ tự đầy đủ của 52 lá) | `#game=badugi&commit=<hex64>&seed=<hex64>&client=<str>&nonce=<int>[&cards=<52 lá, cách nhau bằng dấu phẩy>]` |

- Các liên kết Jackpot 3×3 cũ (`#game=jackpot`) vẫn mở được (ẩn khỏi các thẻ).
- `client` là từ xáo bài, được mã hóa bằng `encodeURIComponent` (chữ Hàn, dấu cách và ký tự đặc biệt được giữ nguyên). Với Matgo, dấu cách ở đầu và cuối cũng là một phần của từ xáo bài.
- Với Crash, `rtp` (số nguyên %) và `max` (số nguyên ×) là các giá trị được công bố cùng lúc niêm phong chuỗi. Nếu liên kết không có, giá trị mặc định 97 và 1000 được dùng.
- `cards` (không bắt buộc) là các lá bài trò chơi đã hiển thị cho bạn. Matgo = số của lá bài, Seotda 3 lá = `8G,3R,10Y` (hoặc `8광,3띠,10열끗`), Low Badugi = `AS,TD,7C` (số `A23456789TJQK` + chất `SHDC`).

### Công thức tính

- **Dòng số ngẫu nhiên theo khối và loại bỏ (độ lệch bằng 0; Texas Hold'em, Mississippi Stud, Powerball, Dò mìn)**: đọc lần lượt 32 byte của các khối `b = 0, 1, 2, …` thành các giá trị `uint32` big-endian 4 byte. `uniform(n)` bỏ giá trị nếu `x ≥ floor(2^32 / n) × n`, lấy giá trị kế tiếp rồi trả về `x % n`.
- **Jackpot (5×3)**: vòng quay cơ bản `mac = HMAC_SHA256(seed, "client:nonce:base")`, vòng quay miễn phí thứ f (từ 1) dùng `"client:nonce:fs:f"`. Ô dừng ở giữa của cuộn `i = 0..4` là `stop[i] = uint32BE(mac, 4i) % 32` (phía trên `stop-1`, phía dưới `stop+1`, quay vòng 32 ô). 20 dòng · WILD (thay cho mọi biểu tượng trừ vương miện) · 3/4/5 SCATTER = tổng cược ×2/×10/×50 + 8/10/12 vòng quay miễn phí (tiền trả ×2, tối đa 30 vòng), tối đa ×1,000 mỗi ván (tổng của vòng quay cơ bản và các vòng quay miễn phí). `nonce` bắt đầu từ 0.
- **Dorijitgo-ttaeng**: 10 lá `P1, D1, P2, D2, … P5, D5` được xác định bằng `block = floor(i/8)`, `mac = HMAC_SHA256(seed, "client:nonce:block")`, `pick = uint32(mac[8(i%8)..]) % (40 - i)`. Nếu 3 trong 5 lá có tổng số tháng bằng 10 hoặc 20 thì bài thành, và 2 lá còn lại được so theo hạng (38 Gwangttaeng > 18 · 13 Gwangttaeng > Jangttaeng (đôi 10) > đôi 9~1 > Gabo (9 điểm) ~ Mangtong (0 điểm)). `nonce` bắt đầu từ 0.
- **Crash**: ① niêm phong `SHA256(H[k]) === H[k-1]`; ② `mac = HMAC_SHA256(H[k], salt)`, `h = mac` 13 ký tự đầu (52 bit), `rawCents = floor(rtp × 2^52 / (2^52 − h))`; nếu `rawCents < 101` thì dừng ngay ở 1.00×, ngược lại là `min(max×, rawCents / 100)`. Salt `CLEANPLAY-CRASH-V1:drand-quicknet:<số vòng>:<số ngẫu nhiên>` được chọn mới cho từng chuỗi, và mọi kỳ trong một chuỗi dùng cùng một salt. Số ngẫu nhiên drand trong salt cũng có thể được so với beacon chính thức bằng nút **`솔트를 공개 난수와 비교`** (so salt với số ngẫu nhiên công khai).
- **Trò chơi 52 lá (Texas Hold'em, Mississippi Stud)**: số của lá bài = chất `S, H, D, C` × số `2..A` → 0..51 (0 = ♠2, 12 = ♠A, 13 = ♥2). Khối `HMAC_SHA256(seed, "client:nonce:b")`, `deck = [0..51]`; từ `i = 51` xuống 1, `j = uniform(i + 1)`, `deck[i] ↔ deck[j]`.
  - Texas Hold'em: bạn `deck[0], deck[1]` · nhà cái `deck[2], deck[3]` · flop `deck[4..6]` · turn `deck[7]` · river `deck[8]`. Ở mỗi quyết định của nhà cái, `mac = HMAC_SHA256(seed, "client:nonce:ai:<street>:<step>")` (street = `preflop`·`flop`·`turn`·`river`, step = quyết định thứ mấy của nhà cái ở vòng đó, từ 0); trong 8 nhóm 4 byte, giá trị đầu tiên thỏa `x < 4294960000` cho `r = x % 10000`. Nhà cái cộng dồn trọng số trong bảng chiến lược (số nguyên, tổng 10000) theo thứ tự `FOLD → CALL(CHECK) → RAISE(BET)` và chọn hành động đầu tiên có tổng lớn hơn `r`. Trình kiểm chứng tính lại và hiển thị `r`; giá trị này phải bằng `r` ghi trong lịch sử ván của trò chơi.
  - Mississippi Stud: bạn `deck[0], deck[1]` · lá chung thứ 1, 2, 3 `deck[2], deck[3], deck[4]` (theo thứ tự mở). Tiền trả tính trên tổng cược `T = ante + 3rd + 4th + 5th`: royal flush 500:1 · thùng phá sảnh 100:1 · tứ quý 40:1 · cù lũ 10:1 · thùng 6:1 · sảnh 4:1 · bộ ba 3:1 · hai đôi 2:1 · đôi J~A 1:1 · đôi 6~10 hoàn lại tiền cược · còn lại thua.
- **Powerball**: khối `SHA256("POWERBALL-V1:round:drand:randomness:b")`; bóng thường lấy từ `pool = [1..28]`, với mỗi `i = 0..4`: `j = i + uniform(28 − i)`, `pool[i] ↔ pool[j]`, bóng = `pool[0..4]` (theo thứ tự rút). Bóng Powerball = `uniform(10)`. Vòng drand đã hẹn trước = `floor((round × 60 + 54 − 1692803367) / 3) + 1` (công bố lúc :54, sau khi ngừng nhận cược lúc :45).
- **Dò mìn**: khối `HMAC_SHA256(seed, "client:nonce:<số mìn>:b")`; các ô `0..24` (hàng = ⌊ô/5⌋+1, cột = ô%5+1) được xáo từ `i = 24` xuống 1 bằng `j = uniform(i + 1)`, và `<số mìn>` ô đầu tiên là mìn.
- **Matgo**: số của lá bài `0..47 = (tháng − 1) × 4 + vị trí`, `48 · 49` = lá thưởng tính là hai lá rác. Với mỗi `i = 0..49`, `mac = HMAC_SHA256(seed, "matgo:deck:client:nonce:redeal:floor(i/8)")`, `pick = uint32(mac[8(i%8)..]) % (50 − i)` rút từ các lá còn lại (theo thứ tự số). Người đi trước `0..9`, đối thủ `10..19`, bài trên sàn `20..27`, chồng bài rút `28..49` (lá đầu ở trên cùng). Lá thưởng trên sàn được thay bằng lá trên cùng của chồng bài; nếu 8 lá trên sàn sau khi bù có đủ 4 lá cùng tháng, `redeal` (từ 0) tăng 1 và bài được xáo lại. `nonce` bắt đầu từ 0.
- **Seotda 3 lá**: cùng bộ 20 lá như Seotda (`1G, 1R, 2Y, 2R, 3G, 3R, 4Y, 4R, … 7Y, 7R, 8G, 8Y, 9Y, 9R, 10Y, 10R`). `mac = HMAC_SHA256(seed, "client:nonce")`; với mỗi `i = 0..5`, `pick = uint32(mac[8i..]) % (20 − i)`. Thứ tự: lá 1 của tôi · lá 2 của tôi · lá 1 của nhà cái · lá 2 của nhà cái · lá 3 của tôi · lá 3 của nhà cái. `nonce` bắt đầu từ 1; nếu là số lẻ, tôi hành động trước ở vòng cược đầu.
- **Low Badugi**: đọc `N = HMAC_SHA256(seed, "client:nonce")` như một số nguyên 256 bit. Trong `r` lá còn lại (thứ tự chất `S, H, D, C` × số `A..K`), lấy lá thứ `N % r` rồi đặt `N = floor(N / r)`, lặp lại 52 lần. Bốn lá đầu của tôi `0..3`, bốn lá đầu của nhà cái `4..7`; bài đổi được nhận lần lượt từ `8`, bắt đầu từ vị trí bên trái của người đi trước. `nonce` bắt đầu từ 1; nếu là số lẻ, tôi đi trước.

## Thông tin chuỗi chính thức của `drand` (`baccarat` · `ladder` · `powerball` · salt của `crash`)

- **Network**: League of Entropy `quicknet`
- **Chain Hash**: `52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971`
- **Genesis**: `1692803367` (chu kỳ 3 giây)
- Khi bạn nhấn nút **`공개 난수와 비교`** (so với số ngẫu nhiên công khai) trên trang kiểm chứng, chính trình duyệt của bạn lần lượt hỏi 4 địa chỉ công khai của drand, nhận beacon chính thức của vòng đó và đối chiếu đến tận `SHA-256(signature bytes) === randomness`.

## Chạy ngoại tuyến / trên máy của bạn

```bash
git clone https://github.com/cleanplay-labs/verifier.git
cd verifier
python3 -m http.server 8000
# mở http://localhost:8000/ trong trình duyệt
```

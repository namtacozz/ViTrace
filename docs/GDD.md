# Tranh Tâm — Game Design Document (MVP v0.2)

> **Nguồn chân lý duy nhất (Single Source of Truth):** Tài liệu `docs/GDD.md` này là bản đặc tả chính thức của dự án ViTrace, thay thế mọi bản nháp bên ngoài hoặc bản Claude Docs cũ.

*Game chiến thuật theo lượt, 2–4 người, chạy đua về ô trung tâm bằng cây Bút.*

## 1. Tổng quan

**Tóm tắt một câu:** Bốn góc bản đồ, một ô trung tâm. Mỗi lượt, mọi người chơi đồng thời chọn **Đi** hoặc **Vẽ**. Ai đứng trên ô tâm trước sẽ thắng.

**Ba trụ cột thiết kế**

1. **Đi hay Vẽ?** Vẽ không tiến thêm bước nào, nên mỗi lần Vẽ là một canh bạc.
2. **Đọc ý đối thủ.** Hành động được chọn đồng thời và ẩn, còn Bút của mọi người là thông tin công khai.
3. **Một lá bài ngẫu nhiên nhưng có kiểm soát.** Bút mới được bốc từ Bộ 12 Bút của chính mình, với số lượng mỗi độ hiếm cố định.

**Phạm vi MVP**

| Có trong MVP | Chưa làm |
| --- | --- |
| Tạo phòng và chơi với bạn bè (2–4 người) | Rank, ghép trận ngẫu nhiên |
| Kiếm Mực sau trận, dùng Mực để Roll Bút | Clan, bạn bè nâng cao, UGC |
| Hộp Bút (xây Bộ 12 Bút) | Mua bằng tiền thật, Battle Pass |
| 18 Bút, bản đồ 9×9 | Nhiều bản đồ, nhiều chế độ |

**Nền tảng đề xuất:** web mobile-first (chơi qua đường dẫn, không cần cài đặt) để thử nghiệm nhanh với bạn bè.

## 2. Vòng lặp trò chơi

- **Vòng trận (3–5 phút):** vào phòng → chọn Bộ Bút → chơi 10–14 lượt → nhận Mực.
- **Vòng sưu tầm (giữa các trận):** dùng Mực → Roll Bút → chỉnh Hộp Bút → vào trận tiếp theo.
- **Động lực quay lại:** muốn có Bút hiếm, muốn thử Hộp Bút mới, muốn gỡ thua với bạn bè (nút Chơi lại ngay trong phòng).

## 3. Luật chơi

### 3.1 Bản đồ và vị trí xuất phát

- Lưới **9×9**, ô tâm ở giữa là `(4,4)` theo hệ tọa độ 0-indexed trong engine (tương ứng `(5,5)` khi hiển thị 1-indexed). Bốn góc là điểm xuất phát: `(0,0)`, `(8,8)`, `(8,0)`, `(0,8)`.
- 2 người: hai góc đối diện. 3 người: 3 góc ngẫu nhiên. 4 người: đủ 4 góc.
- Khoảng cách từ góc tới tâm là 8 bước. Nếu chỉ Đi liên tục thì mất 8 lượt.
- Ô có thể mang **nét vẽ** (Keo, Băng, Sáp, Cổng, Bẫy…), còn **Vạch** (tường) nằm ở khe giữa hai ô kề nhau, hiển thị bằng màu mực của người vẽ.

### 3.2 Cấu trúc một lượt

1. **Chọn hành động (10 giây, khóa đồng thời).**
   - **Đi:** chọn một trong 4 hướng.
   - **Vẽ:** dùng Bút đang cầm, chọn mục tiêu nếu Bút yêu cầu.
2. **Giải quyết Vẽ** (toàn bộ người chọn Vẽ). Ngay sau đó, mỗi người đã Vẽ **bốc Bút mới** (xem mục 4.3).
3. **Giải quyết Đi** (toàn bộ người chọn Đi, đồng thời).
4. **Dọn nét hết hạn** và kiểm tra điều kiện thắng.

**Thông tin công khai/ẩn**

- Công khai: vị trí, Bút đang cầm của mọi người, các nét vẽ trên bản đồ.
- Ẩn: hành động đang chọn của đối thủ, và các nét ẩn (Keo, Bẫy) với người không phải chủ nét.

**Hết giờ:** nếu chưa chọn xong (kể cả chọn Vẽ nhưng chưa chọn mục tiêu), hệ thống tự động **Đi theo hướng thuộc đường ngắn nhất tới tâm** (tính cả Vạch hiện có). Nếu có nhiều đường bằng nhau, chọn ngẫu nhiên theo seed của trận.

### 3.3 Thứ tự giải quyết Vẽ

Các Bút được xử lý theo tầng, từ trên xuống:

| Tầng | Loại hiệu ứng | Bút |
| --- | --- | --- |
| 1 | Xóa / đẩy nét | Tẩy, Gôm |
| 2 | Tạo nét | Chì, Mực, Keo, Than, Kẻ, Sáp, Băng, Cổng, Bẫy |
| 3 | Dịch chuyển tức thì | Thước, Lò Xo, Cầu Vồng, Hoán Vị |
| 4 | Trạng thái | Giấy Can, Phong Ấn, Hóa Ảo |

Trong cùng một tầng, các hiệu ứng độc lập chạy đồng thời. Nếu hai hiệu ứng tranh cùng một ô hay một mục tiêu, thứ tự được quyết định ngẫu nhiên theo seed của trận.

### 3.4 Luật Đi

| Tình huống | Kết quả |
| --- | --- |
| Đi xuyên qua Vạch (tường ở khe) hoặc ra ngoài bản đồ | Đứng yên (không mất Bút) |
| Đi vào ô có người đứng yên | Bị chặn, đứng yên |
| Hai người Đi vào cùng một ô | Cả hai bật lại, đứng yên |
| Hai người đổi chỗ cho nhau | Cả hai bật lại, đứng yên |
| Bước vào ô Keo | Lượt kế tiếp không Đi được (Vẽ vẫn được) |
| Bước vào ô Băng | Trượt hết vệt Băng, dừng trước Vạch hoặc vật cản |
| Bước vào ô Sáp | Trượt thêm 1 ô cùng hướng nếu ô đó trống và không bị Vạch chặn |
| Bước vào ô Bẫy | Bị đẩy lùi 3 ô về phía góc xuất phát theo đường ngắn nhất tránh Vạch (dừng khi chạm biên hoặc vật cản) |
| Bước vào Cổng | Ra ở Cổng còn lại; nếu ô đó bị chiếm thì đứng yên |

### 3.5 Luật Lối Thoát

Không Vạch nào được làm **chặn kín mọi đường đi qua khe tới tâm của bất kỳ người chơi nào**. Giao diện làm mờ các cạnh mục tiêu vi phạm. Nếu hai Vạch được vẽ cùng lượt cùng gây vi phạm, nét giải quyết sau bị hủy hiệu lực (Bút vẫn bị tiêu thụ).

**Thuật ngữ bổ sung — Vạch:** Nét tường đặt tại **khe (cạnh chung)** giữa hai ô kề nhau trên lưới 9×9 (ngang hoặc dọc), mang màu mực của người vẽ và mờ dần khi sắp hết hạn. Vạch chặn bước Đi, trượt Băng/Sáp và Thước, nhưng có thể bị nhảy qua bằng Lò Xo hoặc đi xuyên bằng Hóa Ảo.

### 3.6 Điều kiện thắng

- Cuối bước Đi, ai đứng trên **ô tâm** thì thắng.
- Nhiều người cùng vào tâm trong một lượt → **Giằng Co (2–4 người)**: mỗi người chọn một nét trong 5 giây, **Vòng thắng Chấm, Chấm thắng Gạch, Gạch thắng Vòng**.
  - Nếu cả 3 lựa chọn cùng xuất hiện hoặc mọi người chọn giống nhau → hòa, đấu lại vòng mới (tối đa 3 vòng, sau đó chọn ngẫu nhiên theo seed).
  - Nếu chỉ có đúng 2 lựa chọn khác nhau → loại những người chọn nét thua; nếu chỉ còn 1 người → thắng ngay; nếu còn từ 2 người trở lên (cùng chọn nét thắng) → tiếp tục Giằng Co giữa những người còn lại.
- Hết **20 lượt** mà chưa ai vào tâm: người gần tâm nhất theo **khoảng cách đường đi ngắn nhất (BFS tránh Vạch)** thắng (chỉ dùng Manhattan nếu bị kẹt). Hòa thì Giằng Co.
- Người chơi bỏ trận hoặc 3 lượt liên tiếp hết giờ: tính là bỏ cuộc, bị xử thua và đứng yên trên bản đồ như một vật cản. **Nếu chỉ còn 1 người chơi chưa bị loại, người đó thắng ngay lập tức.**
- **Thời lượng "2 lượt kế" (`Giấy Can`, `Hóa Ảo`, `Phong Ấn`):** hiệu lực bắt đầu từ lượt kế tiếp sau lượt Vẽ (không bị trừ thời lượng ngay tại cuối lượt vừa Vẽ).

## 4. Hệ thống Bút

### 4.1 Độ hiếm và Bộ 12 Bút

Bốn độ hiếm: **Thường**, **Hiếm**, **Sử thi**, **Huyền thoại**.

Mỗi người chơi mang vào trận một **Bộ 12 Bút** đúng cơ cấu cố định:

| Độ hiếm | Số bút trong bộ |
| --- | --- |
| Thường | 6 |
| Hiếm | 3 |
| Sử thi | 2 |
| Huyền thoại | 1 |

**Ràng buộc:** 12 Bút phải khác nhau hoàn toàn, không trùng bút.

### 4.2 Bút khởi đầu

Mọi người chơi đều bắt đầu trận với **Bút Chì**, bất kể Bộ Bút nào. Bút Chì luôn nằm trong bộ như một bút Thường.

### 4.3 Bốc Bút mới trong trận

Sau mỗi lần Vẽ, người chơi bốc Bút mới theo quy tắc:

1. Bốc từ **11 Bút còn lại** của Bộ 12 (loại bút vừa dùng, nên không bao giờ bốc trùng liền kề).
2. Mỗi Bút có **trọng số theo độ hiếm**: Thường 10, Hiếm 6, Sử thi 5, Huyền thoại 4.
3. Tỉ lệ được **chuẩn hóa lại** sau khi loại Bút vừa dùng.

**Tỉ lệ tham chiếu** (khi Bút vừa dùng là Thường, tổng trọng số còn 82):

| Độ hiếm | Tỉ lệ cả nhóm | Tỉ lệ mỗi bút |
| --- | --- | --- |
| Thường (5 bút còn lại) | ~61,0% | ~12,2% |
| Hiếm (3 bút) | ~22,0% | ~7,3% |
| Sử thi (2 bút) | ~12,2% | ~6,1% |
| Huyền thoại (1 bút) | ~4,9% | ~4,9% |

Các trọng số là thông số cấu hình để chỉnh khi thử nghiệm.

Đi không đổi Bút. Chỉ Vẽ mới đổi Bút.

### 4.4 Danh sách 30 Bút (4 Bậc)

Tầm tính theo khoảng cách Manhattan (`Toàn bản đồ` = không giới hạn ô/khe hợp lệ). Số liệu đã đồng bộ với `src/config/pens.ts`.

**Thường (10)**

| Bút | Hiệu ứng | Tầm | Thời lượng |
| --- | --- | --- | --- |
| Chì | 1 Vạch tường ở khe | Toàn bản đồ | 2 lượt |
| Mực | 3 Vạch tường thẳng hàng ở khe | Toàn bản đồ | 1 lượt |
| Keo | 1 ô Keo ẩn | Toàn bản đồ | 4 lượt |
| Tẩy | Xóa mọi nét vẽ và Vạch trong vùng 3×3 | Toàn bản đồ | Tức thì |
| Than | 2 Vạch tường tạo góc ở khe | Toàn bản đồ | 3 lượt |
| Kẻ | 1 Vạch tường ở khe từ xa | Toàn bản đồ | 1 lượt |
| Sáp | 1 ô Trơn (người bước vào trượt thêm 1 ô) | Toàn bản đồ | 3 lượt |
| Gôm | Đẩy mọi nét và Vạch trong vùng 3×3 đi 1 ô theo hướng chọn | Toàn bản đồ | Tức thì |
| Dạ Quang | Làm lộ toàn bộ bẫy/nét ẩn (`keo`, `bay`, `ho_muc`) trên bản đồ | Toàn bản đồ | 2 lượt |
| Bút Bi | 1 Vạch tường ở khe gần | 1 | 4 lượt |

**Hiếm (9)**

| Bút | Hiệu ứng | Tầm | Thời lượng |
| --- | --- | --- | --- |
| Băng | Vệt Băng 4 ô theo hướng chọn | Toàn bản đồ | 3 lượt |
| Giấy Can | Miễn nhiễm hiệu ứng ô (Keo, Băng, Sáp, Bẫy, Mũi Tên, Hố Mực) và chặn Phong Ấn | Bản thân | 2 lượt kế |
| Cổng | 2 Cổng: một ở ô kề bạn, một ở ô chọn | Toàn bản đồ | 3 lượt |
| Lò Xo | Nhảy sang ô cách 2 ô theo hướng chọn, vượt được 1 Vạch/người | Bản thân | Tức thì |
| Bẫy | 1 ô Bẫy ẩn (đẩy lùi nạn nhân 4 ô về góc xuất phát) | Toàn bản đồ | 5 lượt |
| Compa | Đặt 3 Vạch bao quanh 1 ô, chừa 1 hướng mở | Toàn bản đồ | 2 lượt |
| Mũi Tên | Đặt ô Mũi Tên đẩy người bước vào thêm 1 ô theo hướng vẽ | Toàn bản đồ | 4 lượt |
| Đồng Hồ Cát | Cộng thêm 2 lượt tồn tại cho mọi Vạch và nét của bạn trên bản đồ | Bản thân | Tức thì |
| Bút Xóa | Xóa sạch mọi Vạch thuộc về 1 đối thủ | Toàn bản đồ | Tức thì |

**Sử thi (7)**

| Bút | Hiệu ứng | Tầm | Thời lượng |
| --- | --- | --- | --- |
| Thước | Lao thẳng tối đa 3 ô theo hướng chọn, dừng trước Vạch/người | Bản thân | Tức thì |
| Hoán Vị | Đổi chỗ với 1 người chơi tùy chọn | Toàn bản đồ | Tức thì |
| Phong Ấn | 1 đối thủ không Đi được (2 lượt ở 2 người; 1 lượt ở 3–4 người) | Toàn bản đồ | 1–2 lượt |
| Hóa Ảo | Đi xuyên Vạch và miễn nhiễm hiệu ứng ô | Bản thân | 2 lượt kế |
| Gương | Phản lại bùa nhắm vào bạn (`phong_an`, `hoan_vi`) về người dùng | Bản thân | 2 lượt kế |
| Đại Tẩy | Xóa toàn bộ Vạch và nét trên cả bản đồ (kể cả của bạn) | Bản thân | Tức thì |
| Hố Mực | 1 ô Hố Mực ẩn (cấm đặt ở Tâm), đẩy nạn nhân thẳng về góc xuất phát | Toàn bản đồ | 4 lượt |

**Huyền thoại (4)**

| Bút | Hiệu ứng | Tầm | Thời lượng |
| --- | --- | --- | --- |
| Cầu Vồng | Bay tới ô trống bất kỳ trong tầm, bỏ qua Vạch (không đáp trực tiếp Tâm) | 4 | Tức thì |
| Mã Lương | Lượt sau cho phép vừa Đi vừa Vẽ trong cùng 1 lượt | Bản thân | 1 lượt kế |
| Sao Chép | Chọn 1 đối thủ và sao chép cây Bút họ đang cầm | Toàn bản đồ | Tức thì |
| Mực Tràn | Phủ 1 hàng hoặc cột bằng nét Keo hiện (trừ Tâm và ô có người) | Toàn bản đồ | 3 lượt |

**Nguyên tắc cân bằng:** mỗi Bút phải đáng giá khoảng 1,5–2 bước đi cho người dùng (hoặc làm đối thủ mất tương đương), vì Vẽ tốn một nhịp. Bút Sử thi và Huyền thoại tạo đột biến chiến thuật cao hơn, đổi lại cơ cấu bộ hạn chế (2 Sử thi, 1 Huyền thoại). Không có Bút vô dụng: mọi Bút đều phải có ít nhất một tình huống dùng hợp lý.

### 4.5 Hộp Bút và Bộ Bút khởi đầu

- **Bộ Bút khởi đầu** (mọi tài khoản mới có sẵn, 12 Bút đúng cơ cấu 6/3/2/1): Thường (6): Chì, Mực, Keo, Tẩy, Than, Kẻ. Hiếm (3): Băng, Giấy Can, Cổng. Sử thi (2): Thước, Hoán Vị. Huyền thoại (1): Cầu Vồng.
- **18 Bút còn lại** phải tìm bằng Gacha.
- **Hộp Bút:** người chơi chọn 12 Bút từ bộ sưu tập của mình, phải đúng cơ cấu 6 Thường / 3 Hiếm / 2 Sử thi / 1 Huyền thoại. Giao diện chặn lưu nếu sai cơ cấu. Bộ Bút bị khóa khi người chơi bấm Sẵn sàng.

## 5. Kinh tế và Roll Bút

MVP chỉ có một đơn vị tiền tệ mềm: **Mực**, kiếm được từ việc chơi. Chưa có mua bằng tiền thật.

### 5.1 Nguồn Mực

| Sự kiện | Mực |
| --- | --- |
| Thắng trận PvP (Online / Pass & Play, từ 5 lượt trở lên) | 50 |
| Thua trận PvP (Online / Pass & Play, từ 5 lượt trở lên) | 25 |
| Thắng trận đấu Bot (từ 5 lượt trở lên) | 15 |
| Thua trận đấu Bot (từ 5 lượt trở lên) | 8 |
| Bỏ cuộc | 0 |

**Chống cày & Chế độ cục bộ:** Các trận Online, đấu với Bot và Chơi cục bộ (từ 5 lượt trở lên) đều nhận Mực, với trần nhận thưởng đầy đủ tối đa **12 trận/ngày**, các trận sau nhận 20%.

### 5.2 Gacha (Roll Bút)

- **Giá:** 100 Mực/lần Roll (hoặc 1.000 Mực / Roll 10 lần).
- **Tỉ lệ ra:** Thường 58%, Hiếm 28%, Sử thi 11%, Huyền thoại 3%. Sau khi chọn độ hiếm, bốc ngẫu nhiên đều trong các bút cùng độ hiếm của toàn bộ danh sách 30 Bút.
- **Bảo hiểm (pity):** tối đa 10 lần Roll phải có ít nhất 1 Bút Hiếm trở lên; tối đa 25 lần Roll phải có ít nhất 1 Bút Sử thi trở lên; tối đa 60 lần Roll phải có 1 Bút Huyền thoại. Bộ đếm reset khi trúng.
- **Bút trùng** (đã sở hữu): đổi thành Mực hoàn lại: Thường 20, Hiếm 50, Sử thi 100, Huyền thoại 200.

**Mục tiêu cảm giác:** người chơi nhận được Bút mới đầu tiên sau khoảng 8–10 trận. Với tỉ lệ ra Bút mới khoảng 28% mỗi lần Roll khi mới có 12 Bút khởi đầu, đây là con số tham chiếu để chỉnh giá và thưởng.

## 6. Phòng chơi

1. **Tạo phòng:** người tạo (host) chọn 2, 3 hoặc 4 chỗ. Hệ thống sinh **mã phòng 5 ký tự** và đường dẫn mời.
2. **Vào phòng:** nhập mã hoặc mở đường dẫn. Khách chơi được ngay bằng tài khoản khách.
3. **Sảnh:** thấy danh sách người, chọn Bộ Bút, bấm **Sẵn sàng**. Host bấm **Bắt đầu** khi đủ người sẵn sàng.
4. **Đếm ngược 3 giây**, vào trận.
5. **Kết thúc:** hiện kết quả, Mực nhận được, nút **Chơi lại** để cả phòng đấu tiếp.
6. **Mất kết nối:** có 30 giây để vào lại. Trong thời gian đó, hệ thống tự Đi cho người chơi.

## 7. Giao diện, Chế độ và Tính năng đã triển khai

**Luồng:** Onboarding (lần đầu: đặt tên + chọn 1 trong 6 avatar) → Trang chủ → Phòng/Sảnh (hoặc Đấu Bot / Chơi cục bộ Pass & Play) → Trận → Kết quả → (Roll / Hộp Bút / Chơi lại)

**Tính năng giao diện & trải nghiệm:**

- **2 theme Cozy Monoline Doodle:** `Kem Sữa` / `Milk Cream` (sáng) và `Đá Đen` / `Obsidian Graphite` (tối), song ngữ Việt – Anh.
- **Hướng dẫn tương tác 60 giây:** 4 bước trực quan ngay từ Trang chủ.
- **Màn Trận:** Bản đồ 9×9 luôn hiển thị 100% ở giữa (2 bên là khung người chơi trên desktop); Vạch ở khe có màu mực từng người và mờ/nhấp nháy khi sắp hết hạn; thanh `[Đi]` / `[Vẽ]` đặt gọn ở đáy; hoạt ảnh giải quyết lượt 2–3 giây.
- **Màn Roll & Hộp Bút:** hoạt ảnh rung lắc mở hộp + bung thẻ theo độ hiếm, Bút trùng hoàn Mực, Hộp Bút hai cột kèm mini-grid minh họa tầm ảnh hưởng của từng cây Bút.

## 8. Kỹ thuật

- **Kiến trúc MVP (ADR-002):** **Firebase Host-authoritative** (chủ phòng chạy bộ giải luật tất định và commit kết quả lên Firestore bằng transaction; client chỉ gửi ý định qua mô hình Commit-Reveal), kèm chế độ **Offline / Bot AI / Pass & Play** chạy trực tiếp trên trình duyệt khi chưa cấu hình Firebase. *Kiến trúc đích: máy chủ quyết định (Server-authoritative).*
- **Bộ giải luật tất định (deterministic resolver):** cùng trạng thái và cùng seed phải ra cùng kết quả. Từ đó có **nhật ký trận** (replay) và kiểm thử tự động.
- **Tài khoản & Khôi phục:** tài khoản khách kèm mã khôi phục 16 ký tự (lưu dưới dạng băm SHA-256 trên `recoveryIndex`).
- **Dữ liệu:** người chơi, bộ sưu tầm, Hộp Bút, số lần Roll tích lũy (cho pity), lịch sử Mực và 5 trận gần nhất.
- **Cấu hình ngoài mã:** toàn bộ thông số Bút, trọng số, giá, thưởng nằm trong `src/config/`.
- **Bot AI & Mô phỏng cân bằng:** 3 nguyên mẫu Bot (`rusher`, `blocker`, `leader_hunter`) phục vụ cả chế độ đấu với Bot lẫn mô phỏng 60.000 trận đo cân bằng.

## 9. Chỉ số và kế hoạch thử nghiệm

| Chỉ số | Mục tiêu tham khảo |
| --- | --- |
| Tỉ lệ lượt Vẽ trên tổng lượt | 30–40% |
| Độ dài trận | 10–14 lượt |
| Tỉ lệ thắng theo góc xuất phát | Lệch dưới vài điểm phần trăm |
| Tỉ lệ thắng theo từng Bút (mô phỏng bot) | Không Bút nào vượt trội rõ rệt |
| Tỉ lệ chơi tiếp (bấm Chơi lại) | Theo dõi, ưu tiên cao |
| Số trận để có Bút mới đầu tiên | 8–10 trận |
| Tỉ lệ rời phòng trước khi trận kết thúc | Thấp, theo dõi theo độ dài trận |

**Câu hỏi cần kiểm chứng bằng người thật**

- 10 giây chọn có đủ, hay áp lực quá?
- Bút Huyền thoại ở mức 7,5% (mỗi lần bốc) có tạo cảm giác phấn khích, hay quá hiếm?
- Giằng Co có gây ức chế khi quyết định thắng thua bằng may rủi?

## 10. Lộ trình MVP (6 tuần, đội nhỏ)

| Tuần | Mục tiêu |
| --- | --- |
| 1 | Nguyên mẫu luật chơi (2 người cùng máy), bộ giải luật tất định |
| 2 | Máy chủ trận, phòng chơi, đồng bộ qua WebSocket |
| 3 | Giao diện trận trên mobile, hoạt cảnh giải quyết lượt |
| 4 | Hộp Bút, Roll, kinh tế Mực, tài khoản khách |
| 5 | Bot mô phỏng cân bằng, chỉnh số liệu Bút, đánh bóng giao diện |
| 6 | Thử nghiệm kín với nhóm bạn, thu chỉ số, vá lỗi |

## 11. Giả định và rủi ro

**Giả định cần Ngài xác nhận**

1. "Kiếm tiền ra Roll" được hiểu là **kiếm Mực trong game bằng cách chơi**, không phải tiền thật.
2. Bốc Bút trong trận **có trọng số theo độ hiếm** (Thường 10, Hiếm 6, Huyền thoại 3), và bốc từ 11 Bút còn lại.
3. Bộ Bút khởi đầu cố định đúng cơ cấu 6/4/2 để người mới chơi được ngay.
4. Dùng Vẽ mà nét bị hủy (vi phạm Luật Lối Thoát) vẫn tính là đã dùng Bút.

**Rủi ro**

- **Phòng riêng dễ cày Mực** bằng cách bạn bè cho nhau thắng. Giảm nhẹ bằng trần thưởng mỗi ngày và điều kiện trận từ 5 lượt trở lên.
- **Kingmaker ở trận 3–4 người** (kéo người này thì người kia thắng). Chưa có cơ chế bù trong MVP, cần theo dõi qua thử nghiệm.
- **Độ phức tạp thứ tự giải quyết** gây khó hiểu cho người mới. Cần hoạt cảnh rõ ràng và màn hướng dẫn ngắn.
- **Hai Bút Huyền thoại Phong Ấn và Hoán Vị** có thể quá mạnh khi 3–4 người. Cần ưu tiên mô phỏng cân bằng.

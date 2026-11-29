# Tranh Tâm — Game Design Document (MVP v0.1)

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

- Lưới **9×9**, ô tâm ở giữa (5,5). Bốn góc là điểm xuất phát.
- 2 người: hai góc đối diện. 3 người: 3 góc ngẫu nhiên. 4 người: đủ 4 góc.
- Khoảng cách từ góc tới tâm là 8 bước. Nếu chỉ Đi liên tục thì mất 8 lượt.
- Ô có thể mang **nét vẽ** (Tường, Keo, Băng…), hiển thị bằng màu mực của người vẽ.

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

**Hết giờ:** nếu chưa chọn xong (kể cả chọn Vẽ nhưng chưa chọn mục tiêu), hệ thống tự động **Đi theo hướng thuộc đường ngắn nhất tới tâm** (tính cả Tường hiện có). Nếu có nhiều đường bằng nhau, chọn ngẫu nhiên theo seed của trận.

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
| Đi vào Tường hoặc ra ngoài bản đồ | Đứng yên (không mất Bút) |
| Đi vào ô có người đứng yên | Bị chặn, đứng yên |
| Hai người Đi vào cùng một ô | Cả hai bật lại, đứng yên |
| Hai người đổi chỗ cho nhau | Cả hai bật lại, đứng yên |
| Bước vào ô Keo | Lượt kế tiếp không Đi được (Vẽ vẫn được) |
| Bước vào ô Băng | Trượt hết vệt Băng, dừng trước vật cản |
| Bước vào ô Sáp | Trượt thêm 1 ô cùng hướng nếu ô đó trống |
| Bước vào ô Bẫy | Bị đẩy lùi 3 ô về phía góc xuất phát (dừng khi chạm biên hoặc vật cản) |
| Bước vào Cổng | Ra ở Cổng còn lại; nếu ô đó bị chiếm thì đứng yên |

### 3.5 Luật Lối Thoát

Không nét vẽ nào được làm **chặn kín mọi đường tới tâm của bất kỳ người chơi nào**. Giao diện làm mờ các mục tiêu vi phạm. Nếu hai nét được vẽ cùng lượt cùng gây vi phạm, nét giải quyết sau bị hủy hiệu lực (Bút vẫn bị tiêu thụ).

### 3.6 Điều kiện thắng

- Cuối bước Đi, ai đứng trên **ô tâm** thì thắng.
- Nhiều người cùng vào tâm trong một lượt → **Giằng Co**: mỗi người chọn một nét trong 5 giây, **Vòng thắng Chấm, Chấm thắng Gạch, Gạch thắng Vòng**. Nếu hòa thì chọn lại (tối đa 3 vòng, sau đó ngẫu nhiên).
- Hết **20 lượt** mà chưa ai vào tâm: người gần tâm nhất thắng. Hòa thì Giằng Co.
- Người chơi bỏ trận hoặc 3 lượt liên tiếp hết giờ: tính là bỏ cuộc, bị xử thua và đứng yên trên bản đồ như một vật cản.

## 4. Hệ thống Bút

### 4.1 Độ hiếm và Bộ 12 Bút

Ba độ hiếm: **Thường**, **Hiếm**, **Huyền thoại**.

Mỗi người chơi mang vào trận một **Bộ 12 Bút** đúng cơ cấu cố định:

| Độ hiếm | Số bút trong bộ |
| --- | --- |
| Thường | 6 |
| Hiếm | 4 |
| Huyền thoại | 2 |

**Ràng buộc:** 12 Bút phải khác nhau hoàn toàn, không trùng bút.

### 4.2 Bút khởi đầu

Mọi người chơi đều bắt đầu trận với **Bút Chì**, bất kể Bộ Bút nào. Bút Chì luôn nằm trong bộ như một bút Thường.

### 4.3 Bốc Bút mới trong trận

Sau mỗi lần Vẽ, người chơi bốc Bút mới theo quy tắc:

1. Bốc từ **11 Bút còn lại** của Bộ 12 (loại bút vừa dùng, nên không bao giờ bốc trùng liền kề).
2. Mỗi Bút có **trọng số theo độ hiếm**: Thường 10, Hiếm 6, Huyền thoại 3.
3. Tỉ lệ được **chuẩn hóa lại** sau khi loại Bút vừa dùng.

**Tỉ lệ tham chiếu** (khi Bút vừa dùng là Thường, tổng trọng số còn 80):

| Độ hiếm | Tỉ lệ cả nhóm | Tỉ lệ mỗi bút |
| --- | --- | --- |
| Thường (5 bút còn lại) | 62,5% | 12,5% |
| Hiếm (4 bút) | 30% | 7,5% |
| Huyền thoại (2 bút) | 7,5% | 3,75% |

Bút Huyền thoại có tỉ lệ ra thấp nhất. Các trọng số là thông số cấu hình để chỉnh khi thử nghiệm.

Đi không đổi Bút. Chỉ Vẽ mới đổi Bút.

### 4.4 Danh sách 18 Bút của MVP

Tầm tính theo khoảng cách Manhattan. Số liệu là giá trị khởi điểm để cân bằng.

**Thường (8)**

| Bút | Hiệu ứng | Tầm | Thời lượng |
| --- | --- | --- | --- |
| Chì | 1 ô Tường | 2 | 2 lượt |
| Mực | 3 ô Tường thẳng hàng | 2 | 1 lượt |
| Keo | 1 ô Keo ẩn | 3 | 4 lượt |
| Tẩy | Xóa mọi nét vẽ trong vùng 3×3 | 2 | Tức thì |
| Than | 2 ô Tường chéo liền kề | 2 | 2 lượt |
| Kẻ | 1 ô Tường ở xa | 4 | 1 lượt |
| Sáp | 1 ô Trơn (người bước vào trượt thêm 1 ô) | 2 | 3 lượt |
| Gôm | Đẩy mọi nét trong vùng 3×3 đi 1 ô theo hướng chọn | 2 | Tức thì |

**Hiếm (6)**

| Bút | Hiệu ứng | Tầm | Thời lượng |
| --- | --- | --- | --- |
| Băng | Vệt Băng 3 ô theo hướng chọn | 2 | 3 lượt |
| Giấy Can | Miễn nhiễm hiệu ứng ô (Keo, Băng, Sáp, Bẫy) | Bản thân | 2 lượt kế |
| Cổng | 2 Cổng: một ở ô kề bạn, một trong tầm | 4 | 3 lượt |
| Thước | Lao thẳng tối đa 3 ô theo hướng chọn, dừng trước Tường/người | Bản thân | Tức thì |
| Lò Xo | Nhảy sang ô cách 2 ô theo hướng chọn, vượt được 1 Tường/người | Bản thân | Tức thì |
| Bẫy | 1 ô Bẫy ẩn | 3 | 5 lượt |

**Huyền thoại (4)**

| Bút | Hiệu ứng | Tầm | Thời lượng |
| --- | --- | --- | --- |
| Cầu Vồng | Bay tới ô trống bất kỳ, bỏ qua Tường | 4 | Tức thì |
| Hoán Vị | Đổi chỗ với 1 người chơi tùy chọn | Toàn bản đồ | Tức thì |
| Phong Ấn | 1 đối thủ không Đi được trong 2 lượt kế (Vẽ vẫn được) | Toàn bản đồ | 2 lượt |
| Hóa Ảo | Đi xuyên Tường và miễn nhiễm hiệu ứng ô | Bản thân | 2 lượt kế |

**Nguyên tắc cân bằng:** mỗi Bút phải đáng giá khoảng 1,5–2 bước đi cho người dùng (hoặc làm đối thủ mất tương đương), vì Vẽ tốn một nhịp. Bút Huyền thoại có thể đạt 2–3 bước, đổi lại tỉ lệ bốc rất thấp. Không có Bút vô dụng: mọi Bút đều phải có ít nhất một tình huống dùng hợp lý.

### 4.5 Hộp Bút và Bộ Bút khởi đầu

- **Bộ Bút khởi đầu** (mọi tài khoản mới có sẵn, 12 Bút đúng cơ cấu): Thường — Chì, Mực, Keo, Tẩy, Than, Kẻ. Hiếm — Băng, Giấy Can, Cổng, Thước. Huyền thoại — Cầu Vồng, Hoán Vị.
- **6 Bút còn lại** (Sáp, Gôm, Lò Xo, Bẫy, Phong Ấn, Hóa Ảo) phải tìm bằng Roll.
- **Hộp Bút:** người chơi chọn 12 Bút từ bộ sưu tập của mình, phải đúng cơ cấu 6 Thường / 4 Hiếm / 2 Huyền thoại. Giao diện chặn lưu nếu sai cơ cấu. Bộ Bút bị khóa khi người chơi bấm Sẵn sàng.

## 5. Kinh tế và Roll Bút

MVP chỉ có một đơn vị tiền tệ mềm: **Mực**, kiếm được từ việc chơi. Chưa có mua bằng tiền thật.

### 5.1 Nguồn Mực

| Sự kiện | Mực |
| --- | --- |
| Thắng trận (trận từ 5 lượt trở lên) | 50 |
| Thua trận (trận từ 5 lượt trở lên) | 25 |
| Bỏ cuộc | 0 |

**Chống cày:** trận trong phòng riêng nhận thưởng đầy đủ tối đa **12 trận/ngày**, các trận sau nhận 20%.

### 5.2 Roll

- **Giá:** 100 Mực/lần Roll.
- **Tỉ lệ ra:** Thường 70%, Hiếm 25%, Huyền thoại 5%. Sau khi chọn độ hiếm, bốc ngẫu nhiên đều trong các bút cùng độ hiếm của toàn bộ danh sách 18 Bút.
- **Bảo hiểm (pity):** tối đa 10 lần Roll phải có ít nhất 1 Bút Hiếm trở lên. Tối đa 40 lần Roll phải có 1 Bút Huyền thoại. Bộ đếm reset khi trúng.
- **Bút trùng** (đã sở hữu): đổi thành Mực hoàn lại — Thường 20, Hiếm 50, Huyền thoại 120.

**Mục tiêu cảm giác:** người chơi nhận được Bút mới đầu tiên sau khoảng 8–10 trận. Với tỉ lệ ra Bút mới khoảng 28% mỗi lần Roll khi mới có 12 Bút khởi đầu, đây là con số tham chiếu để chỉnh giá và thưởng.

## 6. Phòng chơi

1. **Tạo phòng:** người tạo (host) chọn 2, 3 hoặc 4 chỗ. Hệ thống sinh **mã phòng 5 ký tự** và đường dẫn mời.
2. **Vào phòng:** nhập mã hoặc mở đường dẫn. Khách chơi được ngay bằng tài khoản khách.
3. **Sảnh:** thấy danh sách người, chọn Bộ Bút, bấm **Sẵn sàng**. Host bấm **Bắt đầu** khi đủ người sẵn sàng.
4. **Đếm ngược 3 giây**, vào trận.
5. **Kết thúc:** hiện kết quả, Mực nhận được, nút **Chơi lại** để cả phòng đấu tiếp.
6. **Mất kết nối:** có 30 giây để vào lại. Trong thời gian đó, hệ thống tự Đi cho người chơi.

## 7. Giao diện và luồng màn hình

**Luồng:** Trang chủ → Phòng/Sảnh → Trận → Kết quả → (Roll / Hộp Bút / Chơi lại)

**Màn Trận gồm:**

- Bản đồ 9×9 ở giữa, nét vẽ có màu mực từng người.
- Thanh trên: đồng hồ 10 giây, số lượt.
- Dải người chơi: tên, Bút đang cầm (công khai), trạng thái Keo/Phong Ấn.
- Thanh dưới: nút **Đi** (kèm 4 hướng) và nút **Vẽ** (kèm tầm hiển thị bằng các ô sáng khi chọn).
- Ô mục tiêu vi phạm Luật Lối Thoát được làm mờ.
- Xem lại hoạt cảnh giải quyết sau mỗi lượt (khoảng 2–3 giây): các nét vẽ hiện ra trước, rồi mọi người di chuyển.

**Màn Roll:** hoạt ảnh mở hộp, hiển thị độ hiếm, xử lý Bút trùng bằng hiệu ứng đổi thành Mực.

**Màn Hộp Bút:** hai cột (bộ sưu tập / bộ đang chọn), đếm cơ cấu 6/4/2 theo thời gian thực.

## 8. Kỹ thuật

- **Máy chủ quyết định (server-authoritative):** client chỉ gửi ý định (Đi, Vẽ, mục tiêu). Mọi giải quyết luật và bốc Bút nằm ở máy chủ, tránh gian lận và lệch trạng thái.
- **Bộ giải luật tất định (deterministic resolver):** cùng trạng thái và cùng seed phải ra cùng kết quả. Từ đó có **nhật ký trận** (replay) và kiểm thử tự động.
- **Giao thức:** WebSocket cho trận; REST cho tài khoản, Roll, Hộp Bút.
- **Tài khoản:** tài khoản khách (ID thiết bị) cộng mã khôi phục. Chưa cần đăng ký.
- **Dữ liệu:** người chơi, bộ sưu tầm, Hộp Bút, số lần Roll tích lũy (cho pity), lịch sử Mực.
- **Cấu hình ngoài mã:** toàn bộ thông số Bút, trọng số, giá, thưởng nằm trong tệp cấu hình để chỉnh không cần phát hành lại.
- **Bot kiểm thử:** bot đơn giản (đi ngắn nhất, vẽ ngẫu nhiên hợp lệ) để chạy hàng chục nghìn trận mô phỏng đo cân bằng.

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
- Bút Huyền thoại ở mức 6,7% (mỗi lần bốc) có tạo cảm giác phấn khích, hay quá hiếm?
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

# Hướng dẫn Thiết lập Firebase cho ViTrace

Tài liệu này hướng dẫn Ngài Vịt thiết lập đầy đủ Firebase cho **ViTrace** để kích hoạt:
- Đăng nhập / Đăng ký bằng **Tên đăng nhập & Mật khẩu** (Email/Password) và **Google (Gmail)**
- Đồng bộ hồ sơ người chơi (`users/{uid}`), Hộp Bút 52 cây, Mực và đặt chỗ tên đăng nhập (`usernames/{username}`)
- Chơi **PvP trực tuyến 2 đến 4 người** theo thời gian thực qua Cloud Firestore

---

## Bước 1: Tạo Firebase Project

1. Truy cập [Firebase Console](https://console.firebase.google.com/) và đăng nhập bằng tài khoản Google.
2. Nhấn **Create a project** (hoặc **Add project**).
3. Nhập tên dự án, ví dụ: `vitrace-game`.
4. Có thể tắt Google Analytics nếu chưa cần, sau đó nhấn **Create project** và chờ hoàn tất.

---

## Bước 2: Bật Authentication (Email/Password + Google)

ViTrace sử dụng **Email/Password** cho chế độ đăng nhập bằng Tên đăng nhập (tự ánh xạ `username` sang `username@vitrace.app`) và **Google** cho đăng nhập Gmail.

1. Trong menu bên trái Firebase Console, chọn **Build > Authentication** > nhấn **Get started**.
2. Chuyển sang tab **Sign-in method**:
   - **Email/Password**:
     - Nhấn vào **Email/Password**.
     - Bật công tắc **Enable** (chỉ cần bật Email/Password, không cần bật Email link).
     - Nhấn **Save**.
   - **Google**:
     - Nhấn **Add new provider** > chọn **Google**.
     - Bật công tắc **Enable**.
     - Chọn **Support email for project** (chính là email Gmail của Ngài Vịt).
     - Nhấn **Save**.
   - *(Tùy chọn)* **Anonymous**: Nếu muốn cho phép khách tạo/vào phòng PvP nhanh mà chưa đăng ký tài khoản, bật thêm **Anonymous** > **Save**.

---

## Bước 3: Tạo Cloud Firestore Database (`asia-southeast1`)

1. Trong menu bên trái, chọn **Build > Firestore Database** > nhấn **Create database**.
2. Chọn **Standard edition** (nếu được hỏi) > chọn vị trí máy chủ (**Location**):
   - Chọn **`asia-southeast1` (Singapore)** để có độ trễ thấp nhất tại Việt Nam.
3. Ở bước Security Rules khởi tạo, chọn **Start in production mode** > nhấn **Create**.

---

## Bước 4: Đăng ký Web App & Cấu hình file `.env`

1. Vào **Project settings** (biểu tượng bánh răng cạnh *Project Overview*).
2. Cuộn xuống mục **Your apps** > nhấn biểu tượng Web **`</>`**.
3. Đặt tên ứng dụng (ví dụ `vitrace-web`) > nhấn **Register app**.
4. Sao chép các giá trị trong `firebaseConfig` và tạo file `.env` ở thư mục gốc của dự án `ViTrace` (cùng cấp với `package.json`):

```env
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=vitrace-game.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=vitrace-game
VITE_FIREBASE_STORAGE_BUCKET=vitrace-game.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abcdef123456
# Tùy chọn: Nếu bật Firebase App Check với reCAPTCHA v3
# VITE_FIREBASE_RECAPTCHA_SITE_KEY=6Lc...
```

> **Lưu ý:** File `.env` chỉ chứa cấu hình phía client và không nên commit lên kho mã nguồn công khai nếu muốn tách riêng môi trường dev/prod. Sau khi tạo hoặc sửa `.env`, hãy khởi động lại `npm run dev`.

---

## Bước 5: Deploy `firestore.rules`

Dự án đã có sẵn file [firestore.rules](../firestore.rules) bảo vệ đầy đủ:
- Danh sách 52 cây Bút hợp lệ (`validPenIds()`), giới hạn bộ sưu tập `<= 52`
- Hồ sơ người chơi mới (`users/{userId}`) khởi tạo tối đa `500` Mực, hỗ trợ `username`, `authProvider`, `email`
- Bảng giữ chỗ tên đăng nhập duy nhất (`usernames/{username}`)
- Luật bảo mật phòng PvP (`rooms/{roomCode}`, `players`, `intents`, `tugChoices`, `messages`)

### Cách 1: Deploy bằng Firebase CLI (khuyên dùng)

```bash
npm install -g firebase-tools
firebase login
firebase use --add
# Chọn đúng project vừa tạo (vd: vitrace-game)
firebase deploy --only firestore:rules
```

### Cách 2: Dán trực tiếp trên Firebase Console

1. Mở **Build > Firestore Database** > chuyển sang tab **Rules**.
2. Xóa toàn bộ nội dung mặc định, sao chép toàn bộ nội dung file `firestore.rules` trong dự án và dán vào.
3. Nhấn **Publish**.

---

## Bước 6: Cấu hình Authorized Domains

Để đăng nhập **Google (Gmail)** hoạt động trên cả máy cục bộ và bản deploy thật (Vercel, Netlify, Firebase Hosting...):

1. Mở **Build > Authentication** > tab **Settings** > mục **Authorized domains**.
2. Kiểm tra `localhost` đã có sẵn trong danh sách (mặc định Firebase đã thêm `localhost` và `<project-id>.firebaseapp.com`).
3. Khi deploy lên tên miền riêng (ví dụ `vitrace.vercel.app` hoặc `vitrace.vn`), nhấn **Add domain** và thêm tên miền đó vào danh sách.

---

## Bước 7: Kiểm tra nhanh sau khi thiết lập

1. Chạy lại server phát triển:
   ```bash
   npm run dev
   ```
2. Nhấn nút **Đăng nhập** trên thanh TopBar:
   - Thử **Đăng ký** một tài khoản bằng tên đăng nhập (3 đến 20 ký tự, ví dụ `vit_test`) và mật khẩu `>= 6` ký tự.
   - Kiểm tra trong Firestore Console đã xuất hiện 2 collection: `users/{uid}` (với `ink: 500`) và `usernames/vit_test`.
   - Thử **Đăng xuất** trong Cài đặt hoặc hộp thoại Tài khoản, sau đó thử **Tiếp tục với Google (Gmail)**.
3. Trên Trang chủ, nhấn **Tạo phòng PvP (2P)**, sao chép mã phòng 5 ký tự hoặc link mời và mở bằng một cửa sổ ẩn danh (hoặc thiết bị khác) để vào phòng và bắt đầu trận PvP.

# BACK2U v4 – ULIS Functional Lost & Found (Chạy thật với Firebase Miễn phí 100%)

## 1. Firebase gói Spark có miễn phí mãi mãi không?
**Có, miễn phí 100% mãi mãi và KHÔNG cần thẻ ngân hàng:**
- **Authentication (Đăng ký / Đăng nhập Email):** Miễn phí tới 50.000 người dùng/tháng.
- **Firestore Database (Lưu tin đăng, ảnh nén, xác minh):** Miễn phí 50.000 lượt đọc/ngày, 20.000 lượt ghi/ngày, 1 GB lưu trữ.
- Ảnh người dùng tải lên được tự động nén gọn (< 90KB) ngay trên trình duyệt rồi lưu thẳng vào Firestore nên **không cần bật Firebase Storage** (không cần nâng cấp gói Blaze).

---

## 2. Hướng dẫn bật Firebase trong 3 phút

### Bước 1: Tạo Project
1. Truy cập [https://console.firebase.google.com/](https://console.firebase.google.com/) và đăng nhập bằng tài khoản Google.
2. Bấm **Create a project** → đặt tên `back2u-ulis` → tắt Google Analytics (cho nhanh) → bấm **Create project**.

### Bước 2: Bật Đăng ký / Đăng nhập (Authentication)
1. Ở menu bên trái chọn **Build → Authentication** → bấm **Get started**.
2. Chọn **Email/Password** → gạt bật **Enable** → bấm **Save**.

### Bước 3: Bật Cơ sở dữ liệu (Firestore Database)
1. Ở menu bên trái chọn **Build → Firestore Database** → bấm **Create database**.
2. Chọn vùng gần Việt Nam (ví dụ `asia-southeast1` – Singapore) → bấm **Next**.
3. Chọn **Start in test mode** → bấm **Create**.

### Bước 4: Lấy mã cấu hình dán vào `firebase-config.js`
1. Bấm biểu tượng bánh răng ⚙️ (**Project settings**) ở góc trên bên trái.
2. Kéo xuống mục **Your apps**, bấm biểu tượng **Web (`</>`)** → đặt tên `back2u-web` → bấm **Register app**.
3. Copy 6 dòng bên trong `const firebaseConfig = { ... }` dán đè vào file **`firebase-config.js`** của thư mục `back2u-ulis-v4/`.
4. Up toàn bộ các file trong `back2u-ulis-v4/` lên GitHub Pages là xong!

---

## 3. Lưu ý thêm Domain GitHub Pages vào Firebase Auth
Sau khi bật GitHub Pages (ví dụ link là `https://mintmint-yeu.github.io/back2u-ulis/`):
- Vào **Firebase Console → Authentication → Settings → Authorized domains** → bấm **Add domain** → thêm `mintmint-yeu.github.io` (chỉ tên miền, không cần `https://`).

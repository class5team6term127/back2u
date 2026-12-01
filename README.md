# BACK2U – ULIS Functional Lost & Found Website

**Thông điệp dự án:** *"Lost something? Found a connection!"*  
**Nhóm thực hiện:** Nhóm 122 – Học phần CNTT & Truyền thông (FLF1007), Trường Đại học Ngoại ngữ – ĐHQGHN (ULIS).

---

## 1. Cấu trúc thư mục
```text
back2u-ulis-v3/
├── index.html       # Giao diện chính (Home Landing Page + Tìm đồ + Bản đồ + Đăng tin + Tài khoản + Về dự án)
├── style.css        # Thiết kế responsive cho cả điện thoại và máy tính
├── data.js          # Dữ liệu mẫu (10 tin Lost/Found tại ULIS + 3 tài khoản demo)
├── app.js           # Xử lý tìm kiếm, lọc, bản đồ, gợi ý trùng khớp (Potential Match), xác minh & lưu localStorage
├── assets/
│   └── logo.svg     # Logo vector chính thức của BACK2U
└── README.md        # Hướng dẫn triển khai GitHub Pages & kịch bản demo
```

---

## 2. Cách đưa website lên GitHub Pages (chỉ mất 2 phút)

1. Giải nén file `BACK2U_ULIS_Website-v3.zip`.
2. Truy cập [github.com](https://github.com), tạo một **Repository mới** (ví dụ đặt tên `back2u-ulis`), chọn chế độ **Public**.
3. Chọn **Add file → Upload files**, sau đó kéo thả **toàn bộ các file và thư mục `assets` bên trong thư mục `back2u-ulis-v3/`** lên repository (đảm bảo `index.html` nằm ngay ở thư mục gốc của repo).
4. Bấm **Commit changes**.
5. Vào tab **Settings** của repository → chọn mục **Pages** ở thanh bên trái.
6. Ở mục **Branch**, chọn `main` (hoặc `master`) và thư mục `/ (root)` → bấm **Save**.
7. Chờ khoảng 1–2 phút, GitHub sẽ cấp đường dẫn trang web dạng:  
   `https://<ten-github-cua-ban>.github.io/back2u-ulis-v3/`

---

## 3. Cách chỉnh sửa nhanh thông tin nhóm trước khi nộp
- Mở file `index.html`, tìm chuỗi `back2u.ulis.nhom122@gmail.com` và `@ulis.back2u` để thay bằng email và link fanpage chính thức của nhóm bạn.
- Nếu muốn thay đổi danh sách khu vực ULIS hoặc thêm bài đăng mẫu, mở file `data.js`.

---

## 4. Kịch bản Demo End-to-End khi thuyết trình (60 giây)
Website có sẵn thanh điều khiển Demo ở trên cùng giúp chuyển nhanh giữa **Nguyễn Minh Anh (người mất đồ)** và **Trần Quốc Bảo (người nhặt đồ)**:
1. Ở tài khoản **Nguyễn Minh Anh**, tìm từ khóa `AirPods` tại khu vực `Nhà B2`.
2. Mở tin **FOUND – Tai nghe không dây AirPods Pro** do Quốc Bảo đăng.
3. Bấm **"Tôi nghĩ đây là đồ của mình"** → điền đặc điểm bí mật (`Có sticker hình con mèo nhỏ bên trong nắp hộp, trầy nhẹ góc trái`) → gửi yêu cầu.
4. Đổi tài khoản trên thanh trên cùng sang **Trần Quốc Bảo** → bấm **Tài khoản** → tab **Yêu cầu nhận đồ gửi tới tôi**.
5. Đối chiếu câu trả lời với đặc điểm bí mật → bấm **Chấp nhận xác minh** → bấm **Xác nhận đã trao trả (RETURNED)**.
6. Bấm nút **Đặt lại dữ liệu** ở góc trên bên phải bất cứ lúc nào để đưa web về trạng thái demo ban đầu.

/* =========================================================
   BACK2U v3 - Dữ liệu mẫu & Sơ đồ khu vực ULIS (Xoay ngang)
   Hướng bản đồ: Trần Quốc Hoàn (Trái) · Xuân Thủy (Phải) · Phạm Văn Đồng (Dưới)
   ========================================================= */

const ULIS_AREAS = [
  { id: "nha-a1", name: "Nhà A1", x: 260, y: 42, desc: "Khu giảng đường & điều hành Nhà A1" },
  { id: "nha-a2", name: "Nhà A2", x: 356, y: 66, desc: "Khu giảng đường Nhà A2 (gần ĐH SPHN)" },
  { id: "nha-a3", name: "Nhà A3", x: 427, y: 152, desc: "Khu giảng đường Nhà A3 & khu ăn uống nhỏ" },
  { id: "nha-a5", name: "Nhà A5", x: 236, y: 120, desc: "Khu vực Nhà A5 (cạnh THPT CNN)" },
  { id: "nha-a6", name: "Nhà A6", x: 378, y: 430, desc: "Khu vực Nhà A6 (gần cổng Phạm Văn Đồng)" },
  { id: "nha-b2", name: "Nhà B2", x: 834, y: 150, desc: "Khu giảng đường Nhà B2 (gần cổng Xuân Thủy)" },
  { id: "nha-b3", name: "Nhà B3", x: 617, y: 362, desc: "Khu giảng đường Nhà B3" },
  { id: "sunwah", name: "Tòa nhà Sunwah", x: 885, y: 268, desc: "Tòa nhà Sunwah (gần Nhà B2 & cổng Xuân Thủy)" },
  { id: "khu-c", name: "Khu nhà C (C1 – C5)", x: 489, y: 380, desc: "Khu Công trình Khoa Pháp: C1, C2, C3, C4, C5" },
  { id: "ht-vdl", name: "HT Vũ Đình Liên (HT VĐL)", x: 486, y: 468, desc: "Hội trường Vũ Đình Liên (gần đường Phạm Văn Đồng)" },
  { id: "ht-nvd", name: "HT Nguyễn Văn Đạo (HT NVĐ)", x: 857, y: 472, desc: "Hội trường Nguyễn Văn Đạo & khu VNU" },
  { id: "cang-tin", name: "Căng tin trung tâm", x: 702, y: 360, desc: "Khu ăn uống & nghỉ trưa trung tâm ULIS" },
  { id: "ktx", name: "Ký túc xá Ngoại ngữ", x: 146, y: 318, desc: "Khu Ký túc xá sinh viên (gần đường Trần Quốc Hoàn)" },
  { id: "nha-the-chat", name: "Nhà thể chất & Sân bóng", x: 232, y: 360, desc: "Nhà thể chất và 2 sân bóng đá mini" },
  { id: "thpt-cnn", name: "THPT CNN & Nhà ăn SV", x: 174, y: 102, desc: "Khu THPT Chuyên Ngoại ngữ & Nhà ăn sinh viên" }
];

const CATEGORIES = [
  "Thiết bị điện tử",
  "Giấy tờ / Thẻ",
  "Ví / Túi",
  "Chìa khóa",
  "Đồ dùng học tập",
  "Vật dụng khác"
];

const STATUS_META = {
  LOST: { label: "Đang tìm (Lost)", badgeClass: "badge-lost" },
  FOUND: { label: "Đã nhặt được (Found)", badgeClass: "badge-found" },
  CLAIM_REQUESTED: { label: "Có yêu cầu nhận", badgeClass: "badge-claim" },
  MATCHED: { label: "Đang kết nối", badgeClass: "badge-matched" },
  RETURNED: { label: "Đã trao trả", badgeClass: "badge-returned" }
};

const DEMO_USERS = [
  {
    id: "user_a",
    name: "Nguyễn Minh Anh",
    shortName: "Minh Anh",
    initials: "MA",
    role: "Sinh viên K58 (Demo Người mất đồ)",
    faculty: "Khoa Sư phạm Tiếng Anh",
    email: "minhanh.demo@ulis.edu.vn"
  },
  {
    id: "user_b",
    name: "Trần Quốc Bảo",
    shortName: "Quốc Bảo",
    initials: "QB",
    role: "Sinh viên K57 (Demo Người nhặt đồ)",
    faculty: "Khoa Ngôn ngữ & Văn hóa Trung Quốc",
    email: "quocbao.demo@ulis.edu.vn"
  },
  {
    id: "user_guest",
    name: "Khách trải nghiệm",
    shortName: "Bạn (Khách)",
    initials: "KH",
    role: "Tài khoản dùng thử tự do",
    faculty: "Cộng đồng ULIS",
    email: "guest.demo@ulis.edu.vn"
  }
];

function getDaysAgoISO(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split("T")[0];
}

const INITIAL_ITEMS = [
  {
    id: "item-101",
    type: "FOUND",
    title: "Tai nghe không dây AirPods Pro (hộp sạc trắng)",
    category: "Thiết bị điện tử",
    areaId: "nha-b2",
    areaName: "Nhà B2",
    date: getDaysAgoISO(0),
    timeText: "Khoảng 11:20 hôm nay",
    publicDesc: "Nhặt được một hộp tai nghe AirPods màu trắng trên bàn học gần cửa sổ tại khu vực Nhà B2. Bên ngoài có ốp silicon trong suốt.",
    secretDetail: "Bên trong nắp hộp có dán sticker hình con mèo nhỏ và trầy nhẹ ở góc trái hộp sạc.",
    handoverNote: "Đang giữ an toàn, có thể hẹn trao trả trực tiếp tại sảnh tầng 1 Nhà B2 vào giờ ra chơi.",
    status: "FOUND",
    authorId: "user_b",
    authorName: "Trần Quốc Bảo",
    imageData: "",
    isDemo: true,
    createdAt: Date.now() - 1000 * 60 * 45
  },
  {
    id: "item-102",
    type: "LOST",
    title: "Mất tai nghe AirPods Pro màu trắng",
    category: "Thiết bị điện tử",
    areaId: "nha-b2",
    areaName: "Nhà B2",
    date: getDaysAgoISO(0),
    timeText: "Khoảng 10:45 hôm nay",
    publicDesc: "Mình để quên tai nghe AirPods Pro có vỏ ốp silicon trong suốt sau tiết học sáng tại Nhà B2. Rất mong bạn nào nhặt được hỗ trợ kết nối ạ.",
    secretDetail: "Sticker con mèo nhỏ dán bên trong nắp hộp, góc trái vỏ sạc hơi xước nhẹ.",
    handoverNote: "Có thể gặp trực tiếp tại sảnh Nhà B2 hoặc khu Sunwah để đối chiếu kết nối Bluetooth.",
    status: "LOST",
    authorId: "user_a",
    authorName: "Nguyễn Minh Anh",
    imageData: "",
    isDemo: true,
    createdAt: Date.now() - 1000 * 60 * 90
  },
  {
    id: "item-103",
    type: "FOUND",
    title: "Thẻ sinh viên ULIS (đã ẩn mã số sinh viên)",
    category: "Giấy tờ / Thẻ",
    areaId: "sunwah",
    areaName: "Tòa nhà Sunwah",
    date: getDaysAgoISO(1),
    timeText: "Chiều hôm qua (~15:30)",
    publicDesc: "Nhặt được thẻ sinh viên ULIS kèm dây đeo màu xanh dương tại khu vực sảnh Tòa nhà Sunwah. Không công khai họ tên đầy đủ và mã SV để bảo mật.",
    secretDetail: "Họ tên trên thẻ bắt đầu bằng chữ L.H.T, sinh viên Khoa Tiếng Hàn, mặt sau có dán tem gửi xe.",
    handoverNote: "Đã gửi tạm tại quầy lễ tân Sunwah; chủ thẻ vui lòng xác minh thông tin để nhận lại.",
    status: "FOUND",
    authorId: "user_b",
    authorName: "Trần Quốc Bảo",
    imageData: "",
    isDemo: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 18
  },
  {
    id: "item-104",
    type: "LOST",
    title: "Bình giữ nhiệt Lock&Lock màu xanh pastel",
    category: "Vật dụng khác",
    areaId: "nha-a2",
    areaName: "Nhà A2",
    date: getDaysAgoISO(1),
    timeText: "Sáng hôm qua (~09:30)",
    publicDesc: "Bình giữ nhiệt dung tích 500ml màu xanh mint pastel, nắp vặn có quai xách silicon. Bị quên ở khu vực hành lang hoặc phòng học Nhà A2.",
    secretDetail: "Đáy bình hơi móp nhẹ một vết nhỏ và có dán chữ cái viết tắt dưới đáy.",
    handoverNote: "Liên hệ qua hệ thống BACK2U để hẹn nhận tại sảnh Nhà A2.",
    status: "LOST",
    authorId: "user_a",
    authorName: "Nguyễn Minh Anh",
    imageData: "",
    isDemo: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 26
  },
  {
    id: "item-105",
    type: "FOUND",
    title: "Chùm chìa khóa xe máy kèm móc len hình gấu",
    category: "Chìa khóa",
    areaId: "khu-c",
    areaName: "Khu nhà C (C1 – C5)",
    date: getDaysAgoISO(2),
    timeText: "2 ngày trước (~17:15)",
    publicDesc: "Nhặt được chùm chìa khóa gồm chìa xe máy và 2 chìa khóa phòng nhỏ, gắn móc khóa len màu kem ở gần nhà C3 khu Công trình Khoa Pháp.",
    secretDetail: "Chìa xe hãng Honda, trên móc len có nơ màu xanh dương nhỏ và 1 thẻ từ thang máy màu xám.",
    handoverNote: "Hiện đã có 1 bạn gửi yêu cầu xác minh, đang chờ đối chiếu chi tiết.",
    status: "CLAIM_REQUESTED",
    authorId: "user_b",
    authorName: "Trần Quốc Bảo",
    imageData: "",
    isDemo: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 44
  },
  {
    id: "item-106",
    type: "LOST",
    title: "Ví da gập nhỏ màu nâu caramel",
    category: "Ví / Túi",
    areaId: "cang-tin",
    areaName: "Căng tin trung tâm",
    date: getDaysAgoISO(2),
    timeText: "2 ngày trước (~12:30)",
    publicDesc: "Ví da nữ dạng gập đôi nhỏ màu nâu nhạt, làm rơi quanh khu vực bàn ăn Căng tin trung tâm buổi trưa. Bên trong có một số thẻ học tập quan trọng.",
    secretDetail: "Ngăn trong có ảnh thẻ 3x4 và phiếu tích điểm quán trà sữa gần trường.",
    handoverNote: "Mong nhận lại tại khu vực Căng tin trung tâm hoặc sảnh B3 vào ban ngày.",
    status: "LOST",
    authorId: "user_guest",
    authorName: "Khách trải nghiệm",
    imageData: "",
    isDemo: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 52
  },
  {
    id: "item-107",
    type: "FOUND",
    title: "Củ sạc laptop Type-C 65W màu đen",
    category: "Thiết bị điện tử",
    areaId: "nha-b3",
    areaName: "Nhà B3",
    date: getDaysAgoISO(3),
    timeText: "3 ngày trước (~16:10)",
    publicDesc: "Tìm thấy bộ sạc Type-C màu đen cắm gần ổ điện cuối phòng học khu Nhà B3 sau ca chiều.",
    secretDetail: "Dây sạc được buộc bằng dây nhám màu cam có in tên thương hiệu phụ kiện.",
    handoverNote: "Hẹn trao trả tại sảnh Nhà B3 sau khi xác nhận đúng đặc điểm dây buộc.",
    status: "FOUND",
    authorId: "user_b",
    authorName: "Trần Quốc Bảo",
    imageData: "",
    isDemo: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 70
  },
  {
    id: "item-108",
    type: "LOST",
    title: "Kính cận gọng kim loại tròn màu bạc",
    category: "Vật dụng khác",
    areaId: "nha-the-chat",
    areaName: "Nhà thể chất & Sân bóng",
    date: getDaysAgoISO(4),
    timeText: "4 ngày trước (~14:00)",
    publicDesc: "Kính cận gọng tròn mảnh màu bạc để trong hộp vải màu xám, để quên ở khu ghế ngồi gần Sân bóng & Nhà thể chất.",
    secretDetail: "Bên trong hộp kính có khăn lau màu xanh rêu của cửa hàng kính mắt Cầu Giấy.",
    handoverNote: "Hai bên đã kết nối qua hệ thống và đang hẹn lịch trao trả.",
    status: "MATCHED",
    authorId: "user_a",
    authorName: "Nguyễn Minh Anh",
    imageData: "",
    isDemo: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 96
  },
  {
    id: "item-109",
    type: "FOUND",
    title: "Sổ tay ghi chép bìa vải màu be + bút highlight",
    category: "Đồ dùng học tập",
    areaId: "nha-a1",
    areaName: "Nhà A1",
    date: getDaysAgoISO(5),
    timeText: "5 ngày trước (~11:00)",
    publicDesc: "Sổ tay khổ A5 bìa vải màu be có kẹp 2 cây bút highlight pastel, nhặt được tại sảnh tầng 1 Nhà A1.",
    secretDetail: "Trang đầu có ghi thời khóa biểu môn FLF1007 bằng bút mực xanh.",
    handoverNote: "Đã xác minh đúng chủ nhân và hoàn tất trao trả an toàn tại sảnh Nhà A1.",
    status: "RETURNED",
    authorId: "user_b",
    authorName: "Trần Quốc Bảo",
    imageData: "",
    isDemo: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 120
  },
  {
    id: "item-110",
    type: "LOST",
    title: "Ô gấp gọn màu xanh navy",
    category: "Vật dụng khác",
    areaId: "ht-vdl",
    areaName: "HT Vũ Đình Liên (HT VĐL)",
    date: getDaysAgoISO(6),
    timeText: "6 ngày trước (~17:00)",
    publicDesc: "Ô gấp 3 màu xanh navy có bao vải cùng màu, bỏ quên ở khu vực cửa Hội trường Vũ Đình Liên chiều hôm trời mưa.",
    secretDetail: "Tay cầm gỗ có buộc thêm dây dù màu trắng đứt một đầu.",
    handoverNote: "Nhắn qua hệ thống BACK2U để hẹn nhận tại khuôn viên trường.",
    status: "LOST",
    authorId: "user_guest",
    authorName: "Khách trải nghiệm",
    imageData: "",
    isDemo: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 145
  }
];

const INITIAL_CLAIMS = [
  {
    id: "claim-901",
    itemId: "item-105",
    itemTitle: "Chùm chìa khóa xe máy kèm móc len hình gấu",
    itemOwnerId: "user_b",
    claimantId: "user_a",
    claimantName: "Nguyễn Minh Anh",
    answer: "Chìa xe Honda của mình, móc gấu len có chiếc nơ nhỏ màu xanh dương và kèm thẻ từ màu xám ạ!",
    meetingNote: "Mình có thể gặp bạn ở sảnh Nhà B2 lúc 11h30 trưa nay.",
    status: "PENDING",
    createdAt: Date.now() - 1000 * 60 * 60 * 4
  }
];

const INITIAL_NOTIFICATIONS = [
  {
    id: "notif-1",
    userId: "user_a",
    text: "Gợi ý khớp tin (Minh họa): Có 1 tin Found AirPods Pro tại Nhà B2 có thể trùng với tin mất đồ của bạn.",
    itemId: "item-101",
    time: "35 phút trước"
  },
  {
    id: "notif-2",
    userId: "user_b",
    text: "Nguyễn Minh Anh đã gửi yêu cầu xác minh cho tin 'Chùm chìa khóa xe máy kèm móc len hình gấu'.",
    itemId: "item-105",
    time: "4 giờ trước"
  }
];

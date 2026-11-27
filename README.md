# Xây Dựng Trợ Lý Ảo Chatbot Hỗ Trợ Mượn Phòng Học
**Ứng dụng kiến trúc lai Rasa Framework và Local LLM (Ollama) cho hệ thống quản lý giảng đường**

## 1. Giới thiệu đề tài
Hệ thống tích hợp trợ lý ảo hội thoại thông minh vào website quản lý và đăng ký mượn phòng học, giúp sinh viên và giảng viên tương tác bằng ngôn ngữ tự nhiên để tra cứu phòng trống, đổi phòng gấp, báo cáo sự cố thiết bị và giải đáp nội quy giảng đường.

### Điểm nổi bật của kiến trúc lai (Hybrid Architecture)
* **Định tuyến hai nhánh theo ngưỡng tự tin (`Confidence = 0.7`):**
  * **Nhánh 1 (`Confidence >= 0.7`):** Xử lý xác định qua **Rasa Rules / Forms** và Python Custom Actions (`actions.py`) để phản hồi tức thì các kịch bản chuẩn hóa (tra cứu phòng, biểu mẫu đổi phòng, báo hỏng thiết bị).
  * **Nhánh 2 (`Confidence < 0.7`):** Kích hoạt `ActionHoiLLM`, trích xuất 8 lượt hội thoại gần nhất kết hợp tri thức chuẩn (`SYSTEM_DATA`) và gọi **Local LLM (`qwen3.5:4b`)** qua Ollama API để suy luận các câu hỏi phức tạp, đa điều kiện.
* **Chống ảo giác (Anti-Hallucination):** Áp dụng kỹ thuật *In-Context Knowledge Injection* với `Temperature = 0.1`, ràng buộc mô hình chỉ trả lời dựa trên dữ liệu phòng học và quy định được cung cấp.
* **Kiến trúc tách biệt (Decoupled Architecture):** Giao diện Web (`HTML/CSS/JS`) giao tiếp với Backend (`Rasa + Ollama`) qua chuẩn RESTful API, hỗ trợ cả chế độ Demo offline.

---

## 2. Cấu trúc thư mục dự án

```text
ChatBot-muon-phong-hoc-rasa-ollama/
├── Chatbot/                  # Mã nguồn Backend xử lý hội thoại (Rasa Framework)
│   ├── actions/
│   │   └── actions.py        # Xử lý nghiệp vụ Python (đổi phòng, báo lỗi thiết bị, gọi Ollama)
│   ├── data/
│   │   ├── nlu.yml           # Dữ liệu huấn luyện Intent & Entity
│   │   ├── rules.yml         # Các luật phản xạ cố định
│   │   └── stories.yml       # Kịch bản hội thoại mẫu
│   ├── tests/
│   │   └── test_stories.yml  # Kịch bản kiểm thử hội thoại
│   ├── config.yml            # Cấu hình Pipeline NLU (DIETClassifier, FallbackClassifier)
│   ├── domain.yml            # Định nghĩa Intents, Entities, Slots, Forms & Responses
│   ├── endpoints.yml         # Cấu hình kết nối Action Server (cổng 5055)
│   └── credentials.yml       # Cấu hình kênh giao tiếp REST API
│
└── Classroom web/            # Mã nguồn giao diện Web quản lý giảng đường
    ├── index.html            # Trang giao diện chính tích hợp khung chat
    ├── css/
    │   ├── style.css         # Giao diện tổng thể hệ thống
    │   └── chatbot.css       # Giao diện cửa sổ Chatbot & Quick Replies
    └── js/
        ├── data.js           # Dữ liệu mẫu phòng học, lịch giảng đường
        ├── booking.js        # Nghiệp vụ đặt/quản lý phòng trên Web
        └── chatbot.js        # Logic gửi/nhận tin nhắn qua REST API & chế độ Offline

const RASA_API_URL = "http://localhost:5005/webhooks/rest/webhook";
let isDemoMode = false; // Mặc định gọi API Rasa thật

// DOM Elements
const chatFab = document.getElementById("chatFab");
const chatWindow = document.getElementById("chatWindow");
const chatCloseBtn = document.getElementById("chatCloseBtn");
const chatMessages = document.getElementById("chatMessages");
const chatInput = document.getElementById("chatInput");
const chatSendBtn = document.getElementById("chatSendBtn");
const modeToggleBtn = document.getElementById("modeToggleBtn");
const chatModeLabel = document.getElementById("chatModeLabel");

// Mở / Đóng khung chat
chatFab.addEventListener("click", () => chatWindow.classList.toggle("open"));
chatCloseBtn.addEventListener("click", () => chatWindow.classList.remove("open"));

// Chuyển đổi chế độ Rasa / Demo
modeToggleBtn.addEventListener("click", () => {
    isDemoMode = !isDemoMode;
    modeToggleBtn.textContent = isDemoMode ? "Demo" : "Rasa";
    chatModeLabel.textContent = isDemoMode ? "Chế độ Demo (Offline)" : "Đang kết nối: Rasa API";
});

// Thêm tin nhắn lên giao diện
function appendMessage(text, sender) {
    const div = document.createElement("div");
    div.className = `msg ${sender}`;
    div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Phản hồi giả lập khi chạy Demo offline
function getDemoReply(text) {
    const msg = text.toLowerCase();
    if (msg.includes("trống")) {
        return "Hiện tại có 14 phòng sẵn sàng (103, 104, 105, 111...). Bạn có thể click chọn trực tiếp trên màn hình nhé!";
    }
    if (msg.includes("mượn") || msg.includes("đặt")) {
        return "Để mượn phòng, bạn chọn 1 phòng ở Bước 1 -> Điền ngày giờ ở Bước 2 -> Xác nhận ở Bước 3 là xong.";
    }
    if (msg.includes("quy định")) {
        return "Sinh viên cần đăng ký trước tối thiểu 2 tiếng, tối đa 2 ca/ngày và giữ gìn vệ sinh phòng học.";
    }
    return "Mình đang chạy ở chế độ Demo. Hãy bật server Rasa và chuyển nút góc trên sang 'Rasa' để test NLP thật nhé!";
}

// Gửi tin nhắn
async function sendChatMessage(customText = null) {
    const text = (customText ?? chatInput.value).trim();
    if (!text) return;

    appendMessage(text, "user");
    chatInput.value = "";

    if (isDemoMode) {
        setTimeout(() => appendMessage(getDemoReply(text), "bot"), 400);
        return;
    }

    try {
        const res = await fetch(RASA_API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sender: "student1", message: text })
        });

        if (!res.ok) throw new Error("Rasa server error");
        const data = await res.json();

        if (data.length === 0) {
            appendMessage("Xin lỗi, mình chưa hiểu câu hỏi này. Bạn diễn đạt lại giúp mình nhé!", "bot");
        } else {
            data.forEach(item => {
                if (item.text) appendMessage(item.text, "bot");
            });
        }
    } catch (err) {
        appendMessage("Không kết nối được server Rasa (cổng 5005). Hãy chạy 'rasa run --enable-api --cors \"*\"' hoặc bấm nút 'Rasa' góc trên để chuyển sang Demo.", "bot");
    }
}

// Sự kiện gửi & Quick Replies
chatSendBtn.addEventListener("click", () => sendChatMessage());
chatInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") sendChatMessage();
});

document.querySelectorAll(".quick-btn").forEach(btn => {
    btn.addEventListener("click", () => sendChatMessage(btn.dataset.msg));
});
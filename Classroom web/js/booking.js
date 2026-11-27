const ITEMS_PER_PAGE = 10;
let currentPage = 1;
let currentStep = 1;
let selectedRoom = null;
let filteredRooms = [...ROOMS_DATA];

// DOM Elements
const roomGrid = document.getElementById("roomGrid");
const paginationEl = document.getElementById("pagination");
const availableCountEl = document.getElementById("availableCount");
const searchInput = document.getElementById("searchInput");
const btnNext = document.getElementById("btnNext");
const btnBack = document.getElementById("btnBack");

// Đặt ngày mặc định là hôm nay
document.getElementById("bookDate").valueAsDate = new Date();

// Render danh sách phòng
function renderRooms() {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageRooms = filteredRooms.slice(start, start + ITEMS_PER_PAGE);

    availableCountEl.textContent = filteredRooms.length;
    roomGrid.innerHTML = "";

    if (pageRooms.length === 0) {
        roomGrid.innerHTML = `<p style="grid-column: 1/-1; text-align:center; color:#64748b;">Không tìm thấy phòng phù hợp.</p>`;
        return;
    }

    pageRooms.forEach(room => {
        const card = document.createElement("div");
        card.className = `room-card ${selectedRoom?.id === room.id ? "selected" : ""}`;
        card.innerHTML = `
            <span class="status-pill">• ${room.status}</span>
            <div class="room-icon">🚪</div>
            <div class="room-name">${room.name}</div>
            <div class="room-meta">Sức chứa: ${room.capacity} chỗ</div>
            <div class="room-location">📍 ${room.location}</div>
        `;
        card.addEventListener("click", () => selectRoom(room));
        roomGrid.appendChild(card);
    });

    renderPagination();
}

// Chọn phòng
function selectRoom(room) {
    selectedRoom = room;
    btnNext.disabled = false;
    renderRooms();
}

// Render phân trang
function renderPagination() {
    const totalPages = Math.ceil(filteredRooms.length / ITEMS_PER_PAGE);
    paginationEl.innerHTML = "";

    const prevBtn = document.createElement("button");
    prevBtn.className = "page-btn";
    prevBtn.textContent = "< Trước";
    prevBtn.disabled = currentPage === 1;
    prevBtn.onclick = () => { currentPage--; renderRooms(); };
    paginationEl.appendChild(prevBtn);

    for (let i = 1; i <= totalPages; i++) {
        const btn = document.createElement("button");
        btn.className = `page-btn ${i === currentPage ? "active" : ""}`;
        btn.textContent = i;
        btn.onclick = () => { currentPage = i; renderRooms(); };
        paginationEl.appendChild(btn);
    }

    const nextBtn = document.createElement("button");
    nextBtn.className = "page-btn";
    nextBtn.textContent = "Sau >";
    nextBtn.disabled = currentPage === totalPages || totalPages === 0;
    nextBtn.onclick = () => { currentPage++; renderRooms(); };
    paginationEl.appendChild(nextBtn);
}

// Tìm kiếm phòng
searchInput.addEventListener("input", (e) => {
    const keyword = e.target.value.trim().toLowerCase();
    filteredRooms = ROOMS_DATA.filter(r =>
        r.name.toLowerCase().includes(keyword) ||
        r.location.toLowerCase().includes(keyword)
    );
    currentPage = 1;
    renderRooms();
});

// Chuyển bước (Stepper)
function updateStepUI() {
    for (let i = 1; i <= 3; i++) {
        document.getElementById(`step-${i}`).classList.toggle("active", i === currentStep);
        const indicator = document.getElementById(`step-indicator-${i}`);
        indicator.classList.remove("active", "done");
        if (i === currentStep) indicator.classList.add("active");
        if (i < currentStep) indicator.classList.add("done");
    }

    btnBack.style.visibility = currentStep === 1 ? "hidden" : "visible";
    btnNext.textContent = currentStep === 3 ? "Gửi yêu cầu ✓" : "Tiếp theo →";

    if (currentStep === 2 && selectedRoom) {
        document.getElementById("selectedRoomTitle").textContent = selectedRoom.name;
    }

    if (currentStep === 3 && selectedRoom) {
        const date = document.getElementById("bookDate").value;
        const slot = document.getElementById("bookSlot").value;
        const people = document.getElementById("bookPeople").value;
        const purpose = document.getElementById("bookPurpose").value || "Chưa nhập";

        document.getElementById("bookingSummary").innerHTML = `
            <div><strong>Phòng đã chọn:</strong> Phòng ${selectedRoom.name} (${selectedRoom.location})</div>
            <div><strong>Ngày mượn:</strong> ${date}</div>
            <div><strong>Khung giờ:</strong> ${slot}</div>
            <div><strong>Số người:</strong> ${people}</div>
            <div><strong>Mục đích:</strong> ${purpose}</div>
        `;
    }
}

btnNext.addEventListener("click", () => {
    if (currentStep < 3) {
        currentStep++;
        updateStepUI();
    } else {
        alert(`Đã gửi yêu cầu mượn phòng ${selectedRoom.name} thành công!`);
        currentStep = 1;
        selectedRoom = null;
        btnNext.disabled = true;
        updateStepUI();
        renderRooms();
    }
});

btnBack.addEventListener("click", () => {
    if (currentStep > 1) {
        currentStep--;
        updateStepUI();
    }
});

// Khởi chạy lần đầu
renderRooms();
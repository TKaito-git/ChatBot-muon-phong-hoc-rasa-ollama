import re
import requests
from typing import Any, Text, Dict, List
from rasa_sdk import Action, Tracker, FormValidationAction
from rasa_sdk.executor import CollectingDispatcher
from rasa_sdk.events import SlotSet
from rasa_sdk.types import DomainDict


SYSTEM_DATA = """
Bạn là Trợ lý AI Quản lý Phòng học và Thiết bị của trường đại học.
QUY TẮC BẮT BUỘC:
1. CHỈ trả lời dựa trên DỮ LIỆU HỆ THỐNG bên dưới. Tuyệt đối KHÔNG tự bịa thêm tên giấy tờ, quy trình hay thuật ngữ lạ.
2. Trả lời bằng tiếng Việt tự nhiên, ngắn gọn (2-4 câu), đi thẳng vào trọng tâm.

DỮ LIỆU HỆ THỐNG:
- Phòng trống Tầng 1: 103, 104, 105 (35-45 người), 111, 113 (50-60 người).
- Phòng trống Tầng 2: 202, 203 (50-60 người), 205, 206, 207 (35-45 người). Phòng 230, 231 đang bận/hỏng.
- Phòng trống Tầng 3: 301, 302 (Tòa A, 35-45 người, có điều hòa + máy chiếu), 305 (Tòa B, 50-60 người, có điều hòa + máy chiếu).
- Phòng trống Tầng 4: 401 (Tòa B, 80 người, đầy đủ điều hòa + máy chiếu).
- Quy định chung: Đặt trước ít nhất 2 tiếng. Sinh viên chỉ được đặt tối đa 2 ca/ngày.
- Mượn phòng cả ngày (cho sự kiện/hội thảo): Sinh viên cần có đơn xin mượn phòng có giấy xác nhận của Cố vấn học tập hoặc Đoàn Thanh niên - Hội Sinh viên. Giảng viên được mượn cả ngày không cần giấy xác nhận.
- Thủ tục trả phòng: Tắt hết điện, máy chiếu, điều hòa; dọn vệ sinh; trả chìa khóa cho bảo vệ; bấm nút "Trả phòng" trên hệ thống web.
"""

PHONG_TRONG = {
    "1": ["103", "104", "105", "111", "113"],
    "2": ["202", "203", "205", "206", "207"],
    "3": ["301", "302", "305"],
    "4": ["401"]
}
TAT_CA_PHONG_TRONG = [p for ds in PHONG_TRONG.values() for p in ds]


class ActionHoiLLM(Action):
    def name(self) -> Text:
        return "action_hoi_llm"

    def run(self, dispatcher: CollectingDispatcher, tracker: Tracker, domain: Dict[Text, Any]) -> List[Dict[Text, Any]]:
        history = []
        for event in tracker.events[-8:]:
            if event.get("event") == "user":
                history.append(f"Người dùng: {event.get('text')}")
            elif event.get("event") == "bot" and event.get("text"):
                history.append(f"Trợ lý: {event.get('text')}")
        context_chat = "\n".join(history)

        url = "http://127.0.0.1:11434/api/chat"
        payload = {
            "model": "qwen3.5:4b",
            "messages": [
                {"role": "system", "content": SYSTEM_DATA},
                {"role": "user", "content": f"Lịch sử trò chuyện:\n{context_chat}\n\nHãy trả lời ngắn gọn câu hỏi mới nhất của Người dùng:"}
            ],
            "stream": False,
            "think": False,
            "keep_alive": "30m",
            "options": {
                "temperature": 0.1,
                "num_predict": 250
            }
        }
        try:
            res = requests.post(url, json=payload, timeout=180)
            data = res.json()
            if "message" in data:
                reply = data["message"]["content"].strip()
                reply = re.sub(r'<think>.*?</think>', '', reply, flags=re.DOTALL).strip()
                dispatcher.utter_message(text=reply)
            else:
                print("LỖI OLLAMA:", data)
                dispatcher.utter_message(text="Hệ thống AI cục bộ đang xử lý chậm, bạn thử lại nhé!")
        except Exception as e:
            print("LỖI KẾT NỐI OLLAMA:", repr(e))
            dispatcher.utter_message(text="Chưa kết nối được Ollama! Bạn kiểm tra lại Terminal Action Server nhé.")

class ValidateDoiPhongForm(FormValidationAction):
    def name(self) -> Text:
        return "validate_doi_phong_form"

    def _kiem_tra_thoat_form(self, slot_value: Any, tracker: Tracker, dispatcher: CollectingDispatcher) -> bool:
        co_so = bool(re.findall(r'\d+', str(slot_value)))
        intent = tracker.get_intent_of_latest_message()
        if not co_so and intent not in ["cung_cap_thong_tin", "yeu_cau_doi_phong"]:
            dispatcher.utter_message(text="Mình đã tạm dừng việc đổi phòng. Bạn vui lòng nhắn lại yêu cầu vừa rồi nhé!")
            return True
        return False

    def validate_phong_hien_tai(
        self, slot_value: Any, dispatcher: CollectingDispatcher, tracker: Tracker, domain: DomainDict
    ) -> Dict[Text, Any]:
        if self._kiem_tra_thoat_form(slot_value, tracker, dispatcher):
            return {"requested_slot": None, "phong_hien_tai": None, "phong_moi": None}

        match = re.findall(r'\d+', str(slot_value))
        if not match:
            dispatcher.utter_message(text="Mình chưa nhận diện được số phòng. Bạn nhập lại số phòng hiện tại (ví dụ: 231) nhé!")
            return {"phong_hien_tai": None}

        phong = match[0]
        tang = phong[0]
        ds_cung_tang = PHONG_TRONG.get(tang, [])
        if ds_cung_tang:
            ds_str = ", ".join(ds_cung_tang)
            dispatcher.utter_message(
                text=f"Mình đã ghi nhận bạn đang ở phòng {phong} (Tầng {tang}). "
                     f"Hiện ngay cùng Tầng {tang} đang có các phòng trống: {ds_str}."
            )
        else:
            dispatcher.utter_message(
                text=f"Mình đã ghi nhận bạn đang ở phòng {phong}. "
                     f"Các phòng đang trống trên hệ thống hiện có: {', '.join(TAT_CA_PHONG_TRONG)}."
            )
        return {"phong_hien_tai": phong}

    def validate_phong_moi(
        self, slot_value: Any, dispatcher: CollectingDispatcher, tracker: Tracker, domain: DomainDict
    ) -> Dict[Text, Any]:
        if self._kiem_tra_thoat_form(slot_value, tracker, dispatcher):
            return {"requested_slot": None, "phong_hien_tai": None, "phong_moi": None}

        match = re.findall(r'\d+', str(slot_value))
        if not match:
            dispatcher.utter_message(text="Bạn vui lòng nhập đúng số phòng muốn chuyển sang (ví dụ: 202) nhé!")
            return {"phong_moi": None}

        phong_moi = match[0]
        if phong_moi not in TAT_CA_PHONG_TRONG:
            phong_cu = tracker.get_slot("phong_hien_tai") or "200"
            tang = phong_cu[0]
            goi_y = ", ".join(PHONG_TRONG.get(tang, TAT_CA_PHONG_TRONG))
            dispatcher.utter_message(
                text=f"Rất tiếc, phòng {phong_moi} hiện không có trong danh sách sẵn sàng (đang có lớp hoặc bảo trì). "
                     f"Bạn vui lòng chọn một trong các phòng trống sau: {goi_y} nhé!"
            )
            return {"phong_moi": None}
        return {"phong_moi": phong_moi}


class ActionXacNhanDoiPhong(Action):
    def name(self) -> Text:
        return "action_xac_nhan_doi_phong"

    def run(self, dispatcher: CollectingDispatcher, tracker: Tracker, domain: Dict[Text, Any]) -> List[Dict[Text, Any]]:
        phong_cu = tracker.get_slot("phong_hien_tai")
        phong_moi = tracker.get_slot("phong_moi")
        if not phong_cu or not phong_moi:
            return []

        dispatcher.utter_message(
            text=f"Đã chốt đổi lịch thành công từ phòng {phong_cu} sang phòng {phong_moi}! "
                 f"Mình đã báo bảo vệ mở cửa phòng {phong_moi} và cử kỹ thuật xuống kiểm tra phòng {phong_cu}."
        )
        return [SlotSet("phong_hien_tai", None), SlotSet("phong_moi", None)]
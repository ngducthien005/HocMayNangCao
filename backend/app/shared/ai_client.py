from collections.abc import AsyncIterator
import hashlib
import math
from typing import Protocol

import httpx

from app.shared.config import get_settings


class AIClient(Protocol):
    """Giao diện cô lập nhà cung cấp LLM & Embedding cho toàn bộ Modular Monolith."""

    async def embed(self, text: str) -> list[float]: ...

    async def generate(self, system_prompt: str, user_prompt: str) -> str: ...

    async def stream_generate(self, system_prompt: str, user_prompt: str) -> AsyncIterator[str]: ...


class MockAIClient:
    """Client dự phòng chạy offline không cần API key để demo và kiểm thử."""

    EMBED_DIM = 768

    async def embed(self, text: str) -> list[float]:
        # Tạo vector tất định 768 chiều từ hash từ khóa để test pipeline pgvector
        vec = [0.0] * self.EMBED_DIM
        tokens = [t.strip(".,?!:;()[]\"'").lower() for t in text.split() if t.strip()]
        if not tokens:
            return vec
        for token in tokens:
            digest = hashlib.sha256(token.encode("utf-8")).digest()
            idx = int.from_bytes(digest[:4], "big") % self.EMBED_DIM
            sign = 1.0 if digest[4] % 2 == 0 else -1.0
            vec[idx] += sign
        norm = math.sqrt(sum(v * v for v in vec)) or 1.0
        return [v / norm for v in vec]

    async def generate(self, system_prompt: str, user_prompt: str) -> str:
        # Nếu là prompt RAG có khối tài liệu tham khảo từ DB, trích xuất nội dung sạch để trả lời
        if "Tài liệu tham khảo:" in user_prompt:
            _, _, rest = user_prompt.partition("Tài liệu tham khảo:")
            ref_block, _, _ = rest.partition("\n\nCâu hỏi của sinh viên:")
            snippets = [
                line.strip()
                for line in ref_block.splitlines()
                if line.strip() and not line.strip().startswith("[Nguồn ")
            ]
            if snippets:
                joined = "\n• ".join(snippets[:3])
                return (
                    "Dựa trên tài liệu quy chế lưu trong cơ sở dữ liệu hệ thống:\n"
                    f"• {joined}\n\n"
                    "(Phản hồi trích xuất trực tiếp từ kho dữ liệu PostgreSQL; "
                    "cấu hình GEMINI_API_KEY để tổng hợp bằng LLM.)"
                )
        return (
            "Tổng hợp theo dữ liệu hệ thống:\n\n"
            f"{user_prompt[:500]}"
        )

    async def stream_generate(self, system_prompt: str, user_prompt: str) -> AsyncIterator[str]:
        full_text = await self.generate(system_prompt, user_prompt)
        for token in full_text.split(" "):
            yield token + " "


class GeminiAIClient:
    """Adapter gọi Gemini API qua httpx (dùng cho cả Embedding và LLM)."""

    BASE_URL = "https://generativelanguage.googleapis.com/v1beta"

    def __init__(self, api_key: str, model: str, embed_model: str) -> None:
        self.api_key = api_key
        self.model = model
        self.embed_model = embed_model

    async def embed(self, text: str) -> list[float]:
        url = f"{self.BASE_URL}/models/{self.embed_model}:embedContent?key={self.api_key}"
        payload = {
            "model": f"models/{self.embed_model}",
            "content": {"parts": [{"text": text}]},
        }
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()
            return list(data["embedding"]["values"])

    async def generate(self, system_prompt: str, user_prompt: str) -> str:
        url = f"{self.BASE_URL}/models/{self.model}:generateContent?key={self.api_key}"
        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {"temperature": 0.2},
        }
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()
            candidates = data.get("candidates", [])
            if not candidates:
                return "Không nhận được phản hồi từ mô hình AI."
            parts = candidates[0].get("content", {}).get("parts", [])
            return "".join(p.get("text", "") for p in parts).strip()

    async def stream_generate(self, system_prompt: str, user_prompt: str) -> AsyncIterator[str]:
        # Đơn giản hóa: lấy phản hồi chuẩn rồi phát từng cụm từ để tương thích SSE trên mọi proxy
        text = await self.generate(system_prompt, user_prompt)
        for chunk in text.split(" "):
            yield chunk + " "


def get_ai_client() -> AIClient:
    settings = get_settings()
    if settings.ai_provider.lower() == "gemini" and settings.gemini_api_key.strip():
        return GeminiAIClient(
            api_key=settings.gemini_api_key.strip(),
            model=settings.gemini_model,
            embed_model=settings.gemini_embed_model,
        )
    return MockAIClient()

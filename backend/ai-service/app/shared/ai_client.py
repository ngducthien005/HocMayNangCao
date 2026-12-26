from collections.abc import AsyncIterator, Awaitable, Callable, Sequence
import hashlib
import json
import logging
import math
from typing import Any, Protocol

from fastapi import HTTPException

from app.shared.config import get_settings

logger = logging.getLogger("student_portal_ai.ai_client")

EMBED_DIM = 768
_LEGACY_GENERATION_PREFIXES = ("gemini-2.5", "gemini-2.0", "gemini-1.5", "gemini-4-argon")
_LEGACY_EMBED_MODELS = {"text-embedding-004", "embedding-001"}
_FALLBACK_GENERATION_MODELS = ("gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-helium")

ConversationTurn = tuple[str, str]
ToolExecutor = Callable[[str, dict[str, Any]], Awaitable[str]]
AgentStreamEvent = tuple[str, str]


def normalize_gemini_model(model: str) -> str:
    cleaned = (model or "").strip() or "gemini-helium"
    if any(cleaned.startswith(prefix) for prefix in _LEGACY_GENERATION_PREFIXES):
        logger.warning("Model '%s' đã deprecated, tự động chuyển sang 'gemini-helium'.", cleaned)
        return "gemini-helium"
    return cleaned


def normalize_gemini_embed_model(embed_model: str) -> str:
    cleaned = (embed_model or "").strip() or "gemini-embedding-001"
    if cleaned in _LEGACY_EMBED_MODELS:
        logger.warning(
            "Embed model '%s' đã deprecated, tự động chuyển sang 'gemini-embedding-001'.",
            cleaned,
        )
        return "gemini-embedding-001"
    return cleaned


def _l2_normalize(vec: Sequence[float]) -> list[float]:
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [float(v) / norm for v in vec]


class AIClient(Protocol):
    """Giao diện cô lập nhà cung cấp LLM & Embedding cho toàn bộ AI Service."""

    async def embed(self, text: str, *, is_query: bool = True) -> list[float]: ...

    async def embed_batch(
        self, texts: Sequence[str], *, is_query: bool = False
    ) -> list[list[float]]: ...

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        history: Sequence[ConversationTurn] | None = None,
    ) -> str: ...

    def stream_generate(
        self,
        system_prompt: str,
        user_prompt: str,
        history: Sequence[ConversationTurn] | None = None,
    ) -> AsyncIterator[str]: ...

    async def generate_with_tools(
        self,
        system_prompt: str,
        user_prompt: str,
        tools: list[dict[str, Any]],
        tool_executor: ToolExecutor,
        history: Sequence[ConversationTurn] | None = None,
    ) -> tuple[str, list[str]]: ...

    def stream_generate_with_tools(
        self,
        system_prompt: str,
        user_prompt: str,
        tools: list[dict[str, Any]],
        tool_executor: ToolExecutor,
        history: Sequence[ConversationTurn] | None = None,
    ) -> AsyncIterator[AgentStreamEvent]: ...


class MockAIClient:
    """Client dự phòng chạy offline không cần API key để demo và kiểm thử."""

    async def embed(self, text: str, *, is_query: bool = True) -> list[float]:
        _ = is_query
        vec = [0.0] * EMBED_DIM
        tokens = [t.strip(".,?!:;()[]\"'").lower() for t in text.split() if t.strip()]
        if not tokens:
            return vec
        for token in tokens:
            digest = hashlib.sha256(token.encode("utf-8")).digest()
            idx = int.from_bytes(digest[:4], "big") % EMBED_DIM
            sign = 1.0 if digest[4] % 2 == 0 else -1.0
            vec[idx] += sign
        return _l2_normalize(vec)

    async def embed_batch(
        self, texts: Sequence[str], *, is_query: bool = False
    ) -> list[list[float]]:
        return [await self.embed(t, is_query=is_query) for t in texts]

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        history: Sequence[ConversationTurn] | None = None,
    ) -> str:
        _ = system_prompt
        history_hint = ""
        if history:
            prev_user = [content for role, content in history if role == "user"]
            if prev_user:
                history_hint = f"(Tiếp nối ngữ cảnh: \"{prev_user[-1][:70]}\")\n"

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
                    f"{history_hint}Dựa trên tài liệu quy chế lưu trong cơ sở dữ liệu hệ thống:\n"
                    f"• {joined}\n\n"
                    "(Đang chạy chế độ Mock offline — cấu hình `AI_PROVIDER=gemini` và `GEMINI_API_KEY` để tổng hợp bằng Gemini Helium.)"
                )
        return f"{history_hint}Tổng hợp theo dữ liệu hệ thống:\n\n{user_prompt[:500]}"

    async def stream_generate(
        self,
        system_prompt: str,
        user_prompt: str,
        history: Sequence[ConversationTurn] | None = None,
    ) -> AsyncIterator[str]:
        full_text = await self.generate(system_prompt, user_prompt, history=history)
        words = full_text.split(" ")
        for idx, token in enumerate(words):
            yield token if idx == len(words) - 1 else token + " "

    @staticmethod
    def _detect_mock_personal_tools(user_prompt: str) -> list[str]:
        _, _, q_part = user_prompt.partition("Câu hỏi của sinh viên:")
        q = (q_part or user_prompt).lower()
        personal_pronouns = ("của em", "của tôi", "của mình", "em đang", "em còn", "em bị", "em có", "cho em", "kỳ tới em")
        is_personal = any(p in q for p in personal_pronouns)
        matched: list[str] = []
        if any(k in q for k in ("lịch thi", "lịch học", "thời khóa biểu", "tkb", "phòng thi")):
            matched.append("get_my_schedules")
        if any(k in q for k in ("công nợ", "nợ học phí", "đóng bao nhiêu", "tiền học phí của")) or (
            is_personal and "học phí" in q
        ):
            matched.append("get_my_tuitions")
        if any(k in q for k in ("lộ trình", "nên đăng ký môn", "kỳ tới học môn", "gợi ý môn")):
            matched.append("recommend_my_roadmap")
        if any(k in q for k in ("bảng điểm", "cpa", "điểm của em", "môn nợ", "trượt môn nào")) or (
            is_personal and any(k in q for k in ("điểm", "học bổng", "tốt nghiệp", "tín chỉ"))
        ):
            matched.append("get_my_academic_transcript")
        return matched

    async def generate_with_tools(
        self,
        system_prompt: str,
        user_prompt: str,
        tools: list[dict[str, Any]],
        tool_executor: ToolExecutor,
        history: Sequence[ConversationTurn] | None = None,
    ) -> tuple[str, list[str]]:
        _ = tools
        tool_names = self._detect_mock_personal_tools(user_prompt)
        if not tool_names:
            text = await self.generate(system_prompt, user_prompt, history=history)
            return text, []

        sections: list[str] = []
        for t_name in tool_names:
            raw = await tool_executor(t_name, {})
            try:
                data = json.loads(raw)
            except ValueError:
                data = {"raw": raw}
            if "error" in data:
                sections.append(f"• {data['error']}")
            elif t_name == "get_my_academic_transcript":
                sections.append(
                    f"• **Kết quả học tập cá nhân:** Ngành `{data.get('program_code')}`, "
                    f"CPA **{data.get('cpa_4')}**/4.0, tích lũy **{data.get('earned_credits')}/{data.get('total_required_credits')}** tín chỉ. "
                    f"Môn nợ (điểm F): {', '.join(data.get('failed_codes') or []) or 'Không có'}."
                )
            elif t_name == "get_my_schedules":
                items = data.get("schedules") or []
                lines = [
                    f"{i['type']} `{i['course_code']}` ({i['course_name']}): {i['day_of_week']}, {i['period_range']}, phòng **{i['room']}**"
                    + (f", ngày thi **{i['exam_date']}**" if i.get("exam_date") else "")
                    for i in items
                ]
                sections.append("• **Lịch cá nhân:** " + ("; ".join(lines) if lines else "Chưa có lịch."))
            elif t_name == "get_my_tuitions":
                rem = data.get("total_remaining_debt_vnd", 0)
                sections.append(f"• **Công nợ học phí còn lại:** **{rem:,} VNĐ**.")
            elif t_name == "recommend_my_roadmap":
                recs = [f"`{c['code']}` ({c['name']} - {c['credits']} TC)" for c in (data.get("next_semester_courses") or [])]
                sections.append(
                    f"• **Gợi ý học kỳ tới ({data.get('next_semester_credits')} TC):** "
                    + (", ".join(recs) if recs else "Đã hoàn thành các học phần.")
                )

        base_rag = await self.generate(system_prompt, user_prompt, history=history)
        combined = "Tổng hợp dữ liệu cá nhân của bạn trên Cổng Đào tạo:\n" + "\n".join(sections) + "\n\n" + base_rag
        return combined, tool_names

    async def stream_generate_with_tools(
        self,
        system_prompt: str,
        user_prompt: str,
        tools: list[dict[str, Any]],
        tool_executor: ToolExecutor,
        history: Sequence[ConversationTurn] | None = None,
    ) -> AsyncIterator[AgentStreamEvent]:
        text, used_tools = await self.generate_with_tools(
            system_prompt, user_prompt, tools, tool_executor, history=history
        )
        for t_name in used_tools:
            yield ("tool", t_name)
        words = text.split(" ")
        for idx, token in enumerate(words):
            yield ("token", token if idx == len(words) - 1 else token + " ")


class GeminiAIClient:
    """Adapter chính thức dùng SDK google-genai (Interactions API + gemini-embedding-001)."""

    def __init__(self, api_key: str, model: str, embed_model: str) -> None:
        self.api_key = api_key
        self.model = normalize_gemini_model(model)
        self.embed_model = normalize_gemini_embed_model(embed_model)
        self._client: Any | None = None

    def _get_sdk_client(self) -> Any:
        if self._client is None:
            try:
                from google import genai
            except ImportError as exc:
                raise HTTPException(
                    status_code=500,
                    detail="Chưa cài đặt thư viện google-genai trên máy chủ AI Service.",
                ) from exc
            self._client = genai.Client(api_key=self.api_key)
        return self._client

    @staticmethod
    def _build_interaction_input(
        user_prompt: str, history: Sequence[ConversationTurn] | None
    ) -> str | list[dict[str, Any]]:
        if not history:
            return user_prompt
        return GeminiAIClient._build_steps_list(user_prompt, history)

    @staticmethod
    def _build_steps_list(
        user_prompt: str, history: Sequence[ConversationTurn] | None
    ) -> list[dict[str, Any]]:
        steps: list[dict[str, Any]] = []
        if history:
            for role, content in history:
                clean = (content or "").strip()
                if not clean:
                    continue
                step_type = "user_input" if role == "user" else "model_output"
                steps.append({"type": step_type, "content": [{"type": "text", "text": clean}]})
        steps.append({"type": "user_input", "content": [{"type": "text", "text": user_prompt}]})
        return steps

    async def _create_interaction_with_fallback(
        self,
        *,
        system_prompt: str,
        interaction_input: Any,
        tools: list[dict[str, Any]] | None = None,
        stream: bool = False,
    ) -> Any:
        client = self._get_sdk_client()
        last_exc: Exception | None = None
        for candidate in self._candidate_models():
            try:
                kwargs: dict[str, Any] = {
                    "model": candidate,
                    "system_instruction": system_prompt,
                    "input": interaction_input,
                    "generation_config": {"temperature": 0.2},
                    "store": False,
                    "timeout": 30.0,
                }
                if tools:
                    kwargs["tools"] = tools
                if stream:
                    kwargs["stream"] = True
                return await client.aio.interactions.create(**kwargs)
            except Exception as exc:
                last_exc = exc
                if not self._is_retryable_model_overload(exc):
                    raise self._translate_gemini_error(exc) from exc
                logger.warning(
                    "Model '%s' quá tải/timeout (%s), chuyển sang model dự phòng...",
                    candidate,
                    str(exc)[:140],
                )
        assert last_exc is not None
        raise self._translate_gemini_error(last_exc) from last_exc

    async def generate_with_tools(
        self,
        system_prompt: str,
        user_prompt: str,
        tools: list[dict[str, Any]],
        tool_executor: ToolExecutor,
        history: Sequence[ConversationTurn] | None = None,
    ) -> tuple[str, list[str]]:
        steps = self._build_steps_list(user_prompt, history)
        used_tools: list[str] = []
        for _ in range(3):
            interaction = await self._create_interaction_with_fallback(
                system_prompt=system_prompt,
                interaction_input=steps,
                tools=tools,
                stream=False,
            )
            resp_steps = list(getattr(interaction, "steps", None) or [])
            fcalls = [s for s in resp_steps if getattr(s, "type", None) == "function_call"]
            if not fcalls:
                text = (getattr(interaction, "output_text", None) or "").strip()
                return (text or "Không nhận được phản hồi văn bản từ mô hình Gemini."), used_tools

            steps.extend(s.model_dump(exclude_none=True) for s in resp_steps)
            for fc in fcalls:
                t_name = str(fc.name)
                if t_name not in used_tools:
                    used_tools.append(t_name)
                args = dict(fc.arguments or {}) if isinstance(fc.arguments, dict) else {}
                tool_out = await tool_executor(t_name, args)
                steps.append(
                    {
                        "type": "function_result",
                        "call_id": str(fc.id),
                        "name": t_name,
                        "result": tool_out,
                    }
                )

        final_interaction = await self._create_interaction_with_fallback(
            system_prompt=system_prompt,
            interaction_input=steps,
            tools=None,
            stream=False,
        )
        text = (getattr(final_interaction, "output_text", None) or "").strip()
        return (text or "Không nhận được phản hồi văn bản từ mô hình Gemini."), used_tools

    async def stream_generate_with_tools(
        self,
        system_prompt: str,
        user_prompt: str,
        tools: list[dict[str, Any]],
        tool_executor: ToolExecutor,
        history: Sequence[ConversationTurn] | None = None,
    ) -> AsyncIterator[AgentStreamEvent]:
        steps = self._build_steps_list(user_prompt, history)
        # Vòng 1..2: kiểm tra xem Gemini có cần gọi tool dữ liệu cá nhân / quy chế bổ sung không
        for round_idx in range(2):
            interaction = await self._create_interaction_with_fallback(
                system_prompt=system_prompt,
                interaction_input=steps,
                tools=tools,
                stream=False,
            )
            resp_steps = list(getattr(interaction, "steps", None) or [])
            fcalls = [s for s in resp_steps if getattr(s, "type", None) == "function_call"]
            if not fcalls:
                text = (getattr(interaction, "output_text", None) or "").strip()
                if not text:
                    yield ("token", "Không nhận được phản hồi văn bản từ mô hình Gemini.")
                    return
                # Nếu vòng 1 không cần gọi tool, phát luồng từ phản hồi đã có ngay để tránh gọi LLM lần 2
                if round_idx == 0:
                    chunk_size = 18
                    for i in range(0, len(text), chunk_size):
                        yield ("token", text[i : i + chunk_size])
                    return
                yield ("token", text)
                return

            steps.extend(s.model_dump(exclude_none=True) for s in resp_steps)
            for fc in fcalls:
                t_name = str(fc.name)
                yield ("tool", t_name)
                args = dict(fc.arguments or {}) if isinstance(fc.arguments, dict) else {}
                tool_out = await tool_executor(t_name, args)
                steps.append(
                    {
                        "type": "function_result",
                        "call_id": str(fc.id),
                        "name": t_name,
                        "result": tool_out,
                    }
                )
            # Sau khi đã chạy xong loạt tool đầu tiên, chuyển thẳng sang stream tổng hợp câu trả lời
            break

        try:
            stream = await self._create_interaction_with_fallback(
                system_prompt=system_prompt,
                interaction_input=steps,
                tools=tools,
                stream=True,
            )
            yielded = False
            async for event in stream:
                if getattr(event, "event_type", None) == "step.delta":
                    delta = getattr(event, "delta", None)
                    if getattr(delta, "type", None) == "text":
                        piece = getattr(delta, "text", None)
                        if piece:
                            yielded = True
                            yield ("token", piece)
            if not yielded:
                # Dự phòng trường hợp hiếm model yêu cầu thêm 1 vòng tool nữa khi đang stream
                fallback_text, extra_tools = await self.generate_with_tools(
                    system_prompt,
                    "Hãy tổng hợp câu trả lời cuối cùng dựa trên kết quả công cụ ở trên.",
                    tools=[],
                    tool_executor=tool_executor,
                    history=None,
                )
                for et in extra_tools:
                    yield ("tool", et)
                yield ("token", fallback_text)
        except Exception as exc:
            raise self._translate_gemini_error(exc) from exc

    @staticmethod
    def _translate_gemini_error(exc: Exception) -> HTTPException:
        if isinstance(exc, HTTPException):
            return exc
        code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
        msg = str(exc)
        upper = msg.upper()
        if (
            code in (400, 401, 403)
            or "API_KEY_INVALID" in upper
            or "API KEY NOT VALID" in upper
            or "PERMISSION_DENIED" in upper
            or "UNAUTHENTICATED" in upper
        ):
            logger.error("Lỗi xác thực Gemini API (code=%s): %s", code, msg[:240])
            return HTTPException(
                status_code=502,
                detail=(
                    "GEMINI_API_KEY không hợp lệ, bị từ chối quyền hoặc đã hết hạn. "
                    "Vui lòng cấp lại GEMINI_API_KEY mới trong cấu hình hệ thống."
                ),
            )
        if code == 429 or "RESOURCE_EXHAUSTED" in upper or "QUOTA" in upper:
            logger.warning("Gemini API vượt giới hạn quota (code=%s): %s", code, msg[:240])
            return HTTPException(
                status_code=429,
                detail=(
                    "Gemini API đã chạm giới hạn quota (429). "
                    "Vui lòng thử lại sau ít phút hoặc cấp GEMINI_API_KEY khác."
                ),
            )
        logger.error("Lỗi gọi Gemini API (code=%s): %s", code, msg[:240])
        return HTTPException(
            status_code=502,
            detail="Không thể kết nối tới Gemini API. Vui lòng kiểm tra mạng hoặc GEMINI_API_KEY.",
        )

    async def embed(self, text: str, *, is_query: bool = True) -> list[float]:
        client = self._get_sdk_client()
        from google.genai import types

        try:
            if self.embed_model == "gemini-embedding-2":
                prefix = "task: question answering | query: " if is_query else "text: "
                response = await client.aio.models.embed_content(
                    model=self.embed_model,
                    contents=f"{prefix}{text}",
                    config=types.EmbedContentConfig(output_dimensionality=EMBED_DIM),
                )
                return list(response.embeddings[0].values)

            task_type = "RETRIEVAL_QUERY" if is_query else "RETRIEVAL_DOCUMENT"
            response = await client.aio.models.embed_content(
                model=self.embed_model,
                contents=text,
                config=types.EmbedContentConfig(
                    output_dimensionality=EMBED_DIM,
                    task_type=task_type,
                ),
            )
            # gemini-embedding-001 cần chuẩn hóa L2 thủ công khi giảm chiều < 3072
            return _l2_normalize(response.embeddings[0].values)
        except Exception as exc:
            raise self._translate_gemini_error(exc) from exc

    async def embed_batch(
        self, texts: Sequence[str], *, is_query: bool = False
    ) -> list[list[float]]:
        if not texts:
            return []
        if self.embed_model == "gemini-embedding-2":
            # gemini-embedding-2 gộp danh sách thành 1 vector nên phải gọi từng mục
            return [await self.embed(t, is_query=is_query) for t in texts]

        client = self._get_sdk_client()
        from google.genai import types
        import asyncio

        task_type = "RETRIEVAL_QUERY" if is_query else "RETRIEVAL_DOCUMENT"
        out: list[list[float]] = []
        batch_size = 25
        try:
            for start in range(0, len(texts), batch_size):
                batch = list(texts[start : start + batch_size])
                for attempt in range(4):
                    try:
                        response = await client.aio.models.embed_content(
                            model=self.embed_model,
                            contents=batch,
                            config=types.EmbedContentConfig(
                                output_dimensionality=EMBED_DIM,
                                task_type=task_type,
                            ),
                        )
                        out.extend(_l2_normalize(item.values) for item in response.embeddings)
                        break
                    except Exception as batch_exc:
                        code = getattr(batch_exc, "code", None) or getattr(batch_exc, "status_code", None)
                        if attempt < 3 and (code == 429 or "RESOURCE_EXHAUSTED" in str(batch_exc).upper()):
                            wait_s = 25.0 * (attempt + 1)
                            logger.warning(
                                "Chạm giới hạn Free Tier 100 embed/phút, tự động đợi %.0fs rồi tiếp tục (lô %d)...",
                                wait_s,
                                start // batch_size + 1,
                            )
                            await asyncio.sleep(wait_s)
                            continue
                        raise
            return out
        except Exception as exc:
            raise self._translate_gemini_error(exc) from exc

    def _candidate_models(self) -> list[str]:
        ordered = [self.model]
        for candidate in _FALLBACK_GENERATION_MODELS:
            if candidate not in ordered:
                ordered.append(candidate)
        return ordered

    @staticmethod
    def _is_retryable_model_overload(exc: Exception) -> bool:
        code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
        upper = str(exc).upper()
        if any(
            k in upper
            for k in ("API_KEY_INVALID", "API KEY NOT VALID", "UNAUTHENTICATED", "PERMISSION_DENIED")
        ):
            return False
        return (
            code in (429, 500, 502, 503, 504)
            or "HIGH DEMAND" in upper
            or "SERVICE_UNAVAILABLE" in upper
            or "RESOURCE_EXHAUSTED" in upper
            or "TIMED OUT" in upper
            or "TIMEOUT" in upper
        )

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        history: Sequence[ConversationTurn] | None = None,
    ) -> str:
        client = self._get_sdk_client()
        interaction_input = self._build_interaction_input(user_prompt, history)
        last_exc: Exception | None = None
        for candidate in self._candidate_models():
            try:
                interaction = await client.aio.interactions.create(
                    model=candidate,
                    system_instruction=system_prompt,
                    input=interaction_input,
                    generation_config={"temperature": 0.2},
                    store=False,
                    timeout=25.0,
                )
                text = (getattr(interaction, "output_text", None) or "").strip()
                return text or "Không nhận được phản hồi văn bản từ mô hình Gemini."
            except Exception as exc:
                last_exc = exc
                if not self._is_retryable_model_overload(exc):
                    raise self._translate_gemini_error(exc) from exc
                logger.warning(
                    "Model '%s' quá tải/timeout (%s), chuyển sang model dự phòng...",
                    candidate,
                    str(exc)[:140],
                )
        assert last_exc is not None
        raise self._translate_gemini_error(last_exc) from last_exc

    async def stream_generate(
        self,
        system_prompt: str,
        user_prompt: str,
        history: Sequence[ConversationTurn] | None = None,
    ) -> AsyncIterator[str]:
        client = self._get_sdk_client()
        interaction_input = self._build_interaction_input(user_prompt, history)
        last_exc: Exception | None = None
        for candidate in self._candidate_models():
            yielded = False
            try:
                stream = await client.aio.interactions.create(
                    model=candidate,
                    system_instruction=system_prompt,
                    input=interaction_input,
                    generation_config={"temperature": 0.2},
                    store=False,
                    stream=True,
                    timeout=25.0,
                )
                async for event in stream:
                    if getattr(event, "event_type", None) == "step.delta":
                        delta = getattr(event, "delta", None)
                        if getattr(delta, "type", None) == "text":
                            piece = getattr(delta, "text", None)
                            if piece:
                                yielded = True
                                yield piece
                if not yielded:
                    yield "Không nhận được phản hồi văn bản từ mô hình Gemini."
                return
            except Exception as exc:
                last_exc = exc
                if yielded or not self._is_retryable_model_overload(exc):
                    raise self._translate_gemini_error(exc) from exc
                logger.warning(
                    "Stream model '%s' quá tải/timeout (%s), chuyển sang model dự phòng...",
                    candidate,
                    str(exc)[:140],
                )
        assert last_exc is not None
        raise self._translate_gemini_error(last_exc) from last_exc


def get_ai_provider_status() -> dict[str, Any]:
    settings = get_settings()
    provider = settings.ai_provider.strip().lower()
    has_key = bool(settings.gemini_api_key.strip())
    model = normalize_gemini_model(settings.gemini_model)
    embed_model = normalize_gemini_embed_model(settings.gemini_embed_model)
    if provider == "gemini":
        return {
            "provider": "gemini",
            "mode": "gemini" if has_key else "missing_key",
            "ready": has_key,
            "model": model,
            "embed_model": embed_model,
        }
    return {
        "provider": "mock",
        "mode": "mock",
        "ready": True,
        "model": "mock-deterministic",
        "embed_model": f"mock-sha256-{EMBED_DIM}d",
    }


def get_ai_client() -> AIClient:
    settings = get_settings()
    provider = settings.ai_provider.strip().lower()
    if provider == "gemini":
        key = settings.gemini_api_key.strip()
        if not key:
            raise HTTPException(
                status_code=503,
                detail=(
                    "Chưa cấu hình GEMINI_API_KEY cho chế độ AI_PROVIDER=gemini. "
                    "Vui lòng cấp GEMINI_API_KEY trong tệp .env để kích hoạt Trợ lý AI."
                ),
            )
        return GeminiAIClient(
            api_key=key,
            model=settings.gemini_model,
            embed_model=settings.gemini_embed_model,
        )
    return MockAIClient()

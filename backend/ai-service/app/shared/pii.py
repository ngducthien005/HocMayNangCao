from dataclasses import dataclass
import re
from typing import Iterable


_PHONE_RE = re.compile(r"\b(?:\+84|0)(?:\d[\s.\-]?){8,10}\b")
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_CCCD_RE = re.compile(r"\b\d{12}\b")
_MSSV_RE = re.compile(r"\b(?:MSSV|MSV)?\s*(?:19|20|21|22|23|24|25|26)\d{6}\b", re.IGNORECASE)


@dataclass(frozen=True)
class PIIContext:
    student_name: str | None = None
    student_code: str | None = None
    extra_terms: tuple[str, ...] = ()


def redact_pii(text: str, context: PIIContext | None = None) -> str:
    """Ẩn danh thông tin định danh cá nhân (PII) trước khi gửi ngữ cảnh tới LLM bên ngoài."""
    if not text:
        return text

    # Ẩn danh các mẫu chuẩn (email, CCCD, SĐT, MSSV) trước để tránh vỡ định dạng khi thay tên/mã
    sanitized = _EMAIL_RE.sub("[EMAIL_AN_DANH]", text)
    sanitized = _CCCD_RE.sub("[CCCD_AN_DANH]", sanitized)
    sanitized = _PHONE_RE.sub("[SDT_AN_DANH]", sanitized)
    sanitized = _MSSV_RE.sub("[MSSV_AN_DANH]", sanitized)

    if context:
        candidates: list[str] = []
        if context.student_name and context.student_name.strip():
            candidates.append(context.student_name.strip())
        if context.student_code and context.student_code.strip():
            candidates.append(context.student_code.strip())
        for term in context.extra_terms:
            if term and term.strip():
                candidates.append(term.strip())
        for item in sorted(candidates, key=len, reverse=True):
            sanitized = re.sub(re.escape(item), "[SINH_VIEN]", sanitized, flags=re.IGNORECASE)

    return sanitized


def anonymize_items(items: Iterable[str], context: PIIContext | None = None) -> list[str]:
    return [redact_pii(item, context) for item in items]

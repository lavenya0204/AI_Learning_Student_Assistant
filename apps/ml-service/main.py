from __future__ import annotations

from collections import Counter
from datetime import date, timedelta
from io import BytesIO
from math import ceil
import os
from re import findall
from typing import List
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import httpx
from pydantic import BaseModel, Field
from pypdf import PdfReader

app = FastAPI(title="AI Learning Assistant ML Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

STOPWORDS = {
    "the",
    "and",
    "for",
    "are",
    "with",
    "you",
    "that",
    "from",
    "this",
    "your",
    "have",
    "has",
    "will",
    "was",
    "were",
    "into",
    "about",
    "their",
    "they",
    "them",
    "which",
    "what",
    "when",
    "where",
    "why",
    "how",
    "can",
    "per",
    "day",
    "exam",
    "subject",
    "chapter",
    "topic",
    "topics",
    "notes",
    "question",
    "questions",
    "paper",
    "unit",
}

NEXT_APP_URL = os.getenv("NEXT_APP_URL", "http://localhost:3000")
CRON_SECRET = os.getenv("CRON_SECRET", "")
scheduler = AsyncIOScheduler()


class TopicRanking(BaseModel):
    topic: str
    frequency: int
    score: float


class IngestResponse(BaseModel):
    topic_rankings: List[TopicRanking]
    study_context: str


class GeneratePlanRequest(BaseModel):
    exam_date: date
    subject_name: str = Field(min_length=1)
    hours_per_day: float = Field(gt=0, le=18)
    topic_rankings: List[TopicRanking]


class PlanItem(BaseModel):
    date: date
    topic: str
    hours: float


class GeneratePlanResponse(BaseModel):
    plan_items: List[PlanItem]


async def trigger_notification_dispatch():
    if not CRON_SECRET:
        return
    url = f"{NEXT_APP_URL.rstrip('/')}/api/notifications/dispatch"
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            await client.post(url, headers={"x-cron-secret": CRON_SECRET})
    except Exception:
        return


@app.on_event("startup")
async def on_startup():
    if not scheduler.running:
        scheduler.add_job(trigger_notification_dispatch, "interval", minutes=1)
        scheduler.start()


@app.on_event("shutdown")
async def on_shutdown():
    if scheduler.running:
        scheduler.shutdown(wait=False)


@app.get("/health")
def health():
    return {"status": "ok"}


def extract_pdf_text(file_bytes: bytes) -> str:
    try:
        reader = PdfReader(BytesIO(file_bytes))
    except Exception as ex:
        raise HTTPException(status_code=400, detail=f"Invalid PDF: {ex}") from ex

    parts: List[str] = []
    for page in reader.pages:
        try:
            text = page.extract_text() or ""
        except Exception:
            text = ""
        if text.strip():
            parts.append(text)
    return "\n".join(parts)


def extract_docx_text(file_bytes: bytes) -> str:
    try:
        with ZipFile(BytesIO(file_bytes)) as zf:
            xml_bytes = zf.read("word/document.xml")
    except Exception as ex:
        raise HTTPException(status_code=400, detail=f"Invalid DOCX: {ex}") from ex

    try:
        root = ET.fromstring(xml_bytes)
    except Exception as ex:
        raise HTTPException(status_code=400, detail=f"Unreadable DOCX XML: {ex}") from ex

    texts: List[str] = []
    for node in root.iter():
        if node.tag.endswith("}t") and node.text:
            texts.append(node.text)
    return " ".join(texts)


def extract_doc_text(file_bytes: bytes) -> str:
    # Legacy .doc is a binary format. This fallback is best-effort only.
    text = file_bytes.decode("utf-8", errors="ignore").strip()
    if len(text) < 50:
        text = file_bytes.decode("latin-1", errors="ignore").strip()
    return text


def extract_supported_text(filename: str, file_bytes: bytes) -> str:
    name = (filename or "").lower()
    if name.endswith(".pdf"):
        return extract_pdf_text(file_bytes)
    if name.endswith(".docx"):
        return extract_docx_text(file_bytes)
    if name.endswith(".doc"):
        return extract_doc_text(file_bytes)
    raise HTTPException(status_code=400, detail="Unsupported file type")


def tokenize(text: str) -> List[str]:
    words = [w.lower() for w in findall(r"[a-zA-Z][a-zA-Z0-9_]{2,}", text)]
    return [w for w in words if w not in STOPWORDS]


def keyword_ranking(text: str, top_k: int = 25) -> List[TopicRanking]:
    tokens = tokenize(text)
    if not tokens:
        return []
    counts = Counter(tokens)
    max_count = max(counts.values())
    ranked = counts.most_common(top_k)
    output = [
        TopicRanking(topic=word.replace("_", " "), frequency=freq, score=round(freq / max_count, 4))
        for word, freq in ranked
    ]
    return output


def build_study_context(text: str, limit: int = 6000) -> str:
    normalized = " ".join(text.split())
    if len(normalized) <= limit:
        return normalized
    return normalized[:limit]


@app.post("/ingest", response_model=IngestResponse)
async def ingest(
    subject_name: str = Form(...),
    syllabus: UploadFile = File(...),
    previous_questions: List[UploadFile] = File(...),
    teacher_material: List[UploadFile] = File(...),
):
    _ = subject_name
    files = [syllabus, *previous_questions, *teacher_material]
    for f in files:
        name = (f.filename or "").lower()
        if not (name.endswith(".pdf") or name.endswith(".doc") or name.endswith(".docx")):
            raise HTTPException(status_code=400, detail="Files must be PDF, DOC, or DOCX")

    combined_text_parts: List[str] = []
    for f in files:
        content = await f.read()
        combined_text_parts.append(extract_supported_text(f.filename or "", content))

    corpus = "\n".join(combined_text_parts)
    ranking = keyword_ranking(corpus)
    return IngestResponse(topic_rankings=ranking, study_context=build_study_context(corpus))


@app.post("/generate-plan", response_model=GeneratePlanResponse)
def generate_plan(payload: GeneratePlanRequest):
    if payload.exam_date <= date.today():
        raise HTTPException(status_code=400, detail="Exam date must be in the future")
    if not payload.topic_rankings:
        raise HTTPException(status_code=400, detail="No topic ranking received")

    days_available = (payload.exam_date - date.today()).days
    if days_available <= 0:
        raise HTTPException(status_code=400, detail="No days available for planning")

    total_slots = ceil(days_available * payload.hours_per_day)
    if total_slots <= 0:
        raise HTTPException(status_code=400, detail="No study slots available")

    total_score = sum(t.score for t in payload.topic_rankings) or 1.0
    slots_by_topic = {}
    assigned = 0
    for topic in payload.topic_rankings:
        slots = max(1, round((topic.score / total_score) * total_slots))
        slots_by_topic[topic.topic] = slots
        assigned += slots

    # Normalize in case rounding overflowed/underflowed.
    while assigned > total_slots:
        for t in sorted(slots_by_topic, key=lambda x: slots_by_topic[x], reverse=True):
            if slots_by_topic[t] > 1 and assigned > total_slots:
                slots_by_topic[t] -= 1
                assigned -= 1
    while assigned < total_slots:
        for t in sorted(slots_by_topic, key=lambda x: slots_by_topic[x], reverse=True):
            if assigned < total_slots:
                slots_by_topic[t] += 1
                assigned += 1

    queue: List[str] = []
    for topic, count in sorted(slots_by_topic.items(), key=lambda x: x[1], reverse=True):
        queue.extend([topic] * count)

    plan_items: List[PlanItem] = []
    day_ptr = date.today()
    slot_ptr = 0
    daily_limit = max(1, int(payload.hours_per_day))

    while slot_ptr < len(queue) and day_ptr < payload.exam_date:
        for _ in range(daily_limit):
            if slot_ptr >= len(queue):
                break
            plan_items.append(PlanItem(date=day_ptr, topic=queue[slot_ptr], hours=1.0))
            slot_ptr += 1
        day_ptr = day_ptr + timedelta(days=1)

    if not plan_items:
        raise HTTPException(status_code=400, detail="Unable to generate plan with given constraints")

    return GeneratePlanResponse(plan_items=plan_items)

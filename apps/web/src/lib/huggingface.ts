type MCQQuestion = {
  type: "MCQ";
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
};

type ShortQuestion = {
  type: "SHORT";
  question: string;
  correctAnswer: string;
  explanation: string;
};

export type PracticeQuestionPayload = MCQQuestion | ShortQuestion;

const HF_API_TOKEN = process.env.HF_API_TOKEN ?? "";
const HF_MODEL = process.env.HF_MODEL ?? "HuggingFaceH4/zephyr-7b-beta";

function buildPrompt(params: { topic: string; subjectName: string; studyContext: string }) {
  const context = params.studyContext.slice(0, 3500);
  return `You are an exam tutor.
Generate ONE practice question from the provided study context.

Topic: ${params.topic}
Subject: ${params.subjectName}
Context:
${context}

Rules:
- Choose either MCQ or SHORT.
- Keep question clear and in-scope.
- Return ONLY valid JSON with this exact shape:
{
  "type": "MCQ" | "SHORT",
  "question": "text",
  "options": ["A", "B", "C", "D"], // only for MCQ
  "correctAnswer": "text",
  "explanation": "text"
}`;
}

function safeFallback(topic: string): PracticeQuestionPayload {
  return {
    type: "MCQ",
    question: `Which statement is most accurate for topic "${topic}"?`,
    options: [
      `Core concepts and definitions of ${topic}`,
      `Only historical background, no concepts`,
      `Only formulas, no applications`,
      `Not relevant for exam preparation`,
    ],
    correctAnswer: `Core concepts and definitions of ${topic}`,
    explanation:
      "For exam-focused prep, you should prioritize fundamental concepts, definitions, and common applications.",
  };
}

function tryExtractJson(text: string) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  const raw = text.slice(start, end + 1);
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function normalizeQuestion(input: unknown, topic: string): PracticeQuestionPayload {
  if (!input || typeof input !== "object") return safeFallback(topic);
  const data = input as Record<string, unknown>;
  const type = String(data.type ?? "MCQ").toUpperCase();
  const question = String(data.question ?? "").trim();
  const explanation = String(data.explanation ?? "").trim();
  const correctAnswer = String(data.correctAnswer ?? "").trim();

  if (!question || !correctAnswer || !explanation) return safeFallback(topic);

  if (type === "SHORT") {
    return {
      type: "SHORT",
      question,
      correctAnswer,
      explanation,
    };
  }

  const optionsRaw = Array.isArray(data.options) ? data.options : [];
  const options = optionsRaw.map((x) => String(x)).filter(Boolean).slice(0, 4);
  if (options.length < 2) return safeFallback(topic);

  return {
    type: "MCQ",
    question,
    options,
    correctAnswer,
    explanation,
  };
}

export async function generatePracticeQuestion(params: {
  topic: string;
  subjectName: string;
  studyContext: string;
}) {
  if (!HF_API_TOKEN) {
    return safeFallback(params.topic);
  }

  try {
    const response = await fetch(
      `https://api-inference.huggingface.co/models/${encodeURIComponent(HF_MODEL)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${HF_API_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          inputs: buildPrompt(params),
          parameters: {
            max_new_tokens: 360,
            temperature: 0.3,
            return_full_text: false,
          },
        }),
      },
    );

    if (!response.ok) {
      return safeFallback(params.topic);
    }

    const raw = await response.json();
    const text =
      Array.isArray(raw) && raw[0]?.generated_text
        ? String(raw[0].generated_text)
        : typeof raw?.generated_text === "string"
          ? raw.generated_text
          : "";

    const parsed = tryExtractJson(text);
    return normalizeQuestion(parsed, params.topic);
  } catch {
    return safeFallback(params.topic);
  }
}

export function checkAnswer(
  question: PracticeQuestionPayload,
  selectedAnswer: string,
) {
  if (question.type === "MCQ") {
    const ok =
      selectedAnswer.trim().toLowerCase() === question.correctAnswer.trim().toLowerCase();
    return { isCorrect: ok };
  }

  const expectedTokens = question.correctAnswer
    .toLowerCase()
    .split(/\W+/)
    .filter((x) => x.length > 2);
  const selected = selectedAnswer.toLowerCase();
  const hitCount = expectedTokens.filter((t) => selected.includes(t)).length;
  const ratio = expectedTokens.length ? hitCount / expectedTokens.length : 0;
  return { isCorrect: ratio >= 0.45 };
}


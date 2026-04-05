"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

type TopicItem = {
  topic: string;
  score: number;
  priority: "LOW" | "MEDIUM" | "HIGH";
};

type Question = {
  id: string;
  type: "MCQ" | "SHORT";
  question: string;
  options: string[];
};

export default function PracticePage() {
  const routeParams = useParams<{ sectionId: string }>();
  const sectionId = Array.isArray(routeParams.sectionId)
    ? routeParams.sectionId[0]
    : (routeParams.sectionId ?? "");

  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [selectedTopic, setSelectedTopic] = useState("");
  const [question, setQuestion] = useState<Question | null>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [resultType, setResultType] = useState<"ok" | "err">("ok");
  const [totalScore, setTotalScore] = useState(0);
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    if (!sectionId) return;
    fetch(`/api/sections/${sectionId}/practice/topics`)
      .then((r) => r.json())
      .then((data) => {
        const list: TopicItem[] = data.topics ?? [];
        setTopics(list);
      });
  }, [sectionId]);

  const topicMeta = useMemo(
    () => topics.find((x) => x.topic === selectedTopic),
    [topics, selectedTopic],
  );

  async function nextQuestion(topicArg?: string) {
    const topic = topicArg ?? selectedTopic;
    if (!topic) return;
    setLoadingQuestion(true);
    setFeedback("");
    setModalError("");
    setQuestion(null);
    setAnswer("");
    const res = await fetch(`/api/sections/${sectionId}/practice/question`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic }),
    });
    const data = await res.json();
    setLoadingQuestion(false);
    if (!res.ok) {
      setModalError(data.error || "Unable to generate practice question");
      return;
    }
    setQuestion(data.question);
    setTotalScore(data.totalScore ?? 0);
  }

  async function openTopicPractice(topic: string) {
    setSelectedTopic(topic);
    setModalOpen(true);
    await nextQuestion(topic);
  }

  async function submitAnswer() {
    if (!question || !answer.trim()) return;
    const res = await fetch(`/api/sections/${sectionId}/practice/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: question.id,
        selectedAnswer: answer,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || "Submission failed");
      setResultType("err");
      return;
    }
    setTotalScore(data.totalScore ?? 0);
    if (data.isCorrect) {
      setFeedback(`Congrats! Correct answer. ${data.explanation}`);
      setResultType("ok");
    } else {
      setFeedback(`Not correct. Right answer: ${data.correctAnswer}. ${data.explanation}`);
      setResultType("err");
    }
  }

  function priorityColor(priority: TopicItem["priority"]) {
    if (priority === "HIGH") return "#bf2f45";
    if (priority === "MEDIUM") return "#ad7a14";
    return "#2a6ec6";
  }

  return (
    <div className="card" style={{ padding: "1rem" }}>
      <h2 style={{ marginTop: 0 }}>Practice Page</h2>
      <p className="helper">
        Click any topic to open a focused practice card.
      </p>
      <div style={{ marginBottom: "0.7rem", fontWeight: 700 }}>Score: {totalScore}</div>

      <div className="card" style={{ padding: "0.7rem" }}>
        <h3 style={{ marginTop: 0 }}>Relevant Topics</h3>
        {topics.length === 0 ? (
          <p className="helper">Upload files first to generate topic ranking.</p>
        ) : (
          <div className="sectionList">
            {topics.map((t) => (
              <button
                key={t.topic}
                onClick={() => openTopicPractice(t.topic)}
                className="sectionItem"
                style={{
                  textAlign: "left",
                  cursor: "pointer",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  width: "100%",
                }}
              >
                <span>
                  <span
                    style={{
                      display: "inline-block",
                      width: 9,
                      height: 9,
                      borderRadius: 99,
                      marginRight: 8,
                      background: priorityColor(t.priority),
                    }}
                  />
                  {t.topic}
                </span>
                <span className="helper">{t.priority}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {modalOpen ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(6, 16, 36, 0.28)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            display: "grid",
            placeItems: "center",
            zIndex: 1000,
            padding: "1rem",
          }}
        >
          <div
            className="card"
            style={{
              width: "min(760px, 100%)",
              maxHeight: "85vh",
              overflow: "auto",
              padding: "1rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: "0.7rem" }}>
              <div>
                <h3 style={{ marginTop: 0, marginBottom: "0.35rem" }}>Question Card</h3>
                <div className="helper">
                  Topic: <strong>{selectedTopic}</strong>
                  {topicMeta ? ` (${topicMeta.priority})` : ""}
                </div>
              </div>
              <button className="btn btnGhost" onClick={() => setModalOpen(false)}>
                Close
              </button>
            </div>

            <div style={{ display: "flex", gap: "0.5rem", margin: "0.8rem 0" }}>
              <button className="btn btnPrimary" onClick={() => nextQuestion()} disabled={loadingQuestion}>
                {loadingQuestion ? "Loading..." : "Next"}
              </button>
              <button className="btn btnGhost" onClick={submitAnswer} disabled={!question}>
                Submit
              </button>
            </div>

            {modalError ? <div className="msg err">{modalError}</div> : null}

            {!question ? (
              <p className="helper">Loading question...</p>
            ) : (
              <div className="grid">
                <div style={{ fontWeight: 600 }}>{question.question}</div>
                {question.type === "MCQ" ? (
                  <div className="grid">
                    {question.options.map((opt) => (
                      <label key={opt} className="sectionItem" style={{ cursor: "pointer" }}>
                        <input
                          type="radio"
                          name="answer"
                          value={opt}
                          checked={answer === opt}
                          onChange={(e) => setAnswer(e.target.value)}
                          style={{ marginRight: "0.5rem" }}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                ) : (
                  <textarea
                    className="input"
                    rows={5}
                    placeholder="Write your answer"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                )}
              </div>
            )}

            {feedback ? (
              <div className={`msg ${resultType === "ok" ? "ok" : "err"}`} style={{ marginTop: "0.8rem" }}>
                {feedback}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

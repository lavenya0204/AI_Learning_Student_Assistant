"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

type ScorePoint = { date: string; score: number };
type TopicAccuracy = { topic: string; attempts: number; accuracy: number };
type AnalyticsPayload = {
  scoreOverTime: ScorePoint[];
  topicAccuracy: TopicAccuracy[];
  weakAreas: TopicAccuracy[];
  strongAreas: TopicAccuracy[];
  totalAttempts: number;
};

function ScoreLineChart({ points }: { points: ScorePoint[] }) {
  if (points.length === 0) return <p className="helper">No attempts yet.</p>;
  const width = 620;
  const height = 220;
  const pad = 24;
  const maxScore = Math.max(...points.map((p) => p.score), 10);
  const minScore = Math.min(...points.map((p) => p.score), 0);
  const xStep = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0;
  const scaleY = (v: number) => {
    const range = maxScore - minScore || 1;
    return height - pad - ((v - minScore) / range) * (height - pad * 2);
  };
  const d = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${pad + i * xStep} ${scaleY(p.score)}`)
    .join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", background: "#f8fbff", borderRadius: 12 }}>
      <path d={d} fill="none" stroke="#1f7ae0" strokeWidth="3" />
      {points.map((p, i) => (
        <circle key={`${p.date}-${i}`} cx={pad + i * xStep} cy={scaleY(p.score)} r="3.8" fill="#0f5cc0" />
      ))}
    </svg>
  );
}

export default function AnalyticsPage() {
  const routeParams = useParams<{ sectionId: string }>();
  const sectionId = Array.isArray(routeParams.sectionId)
    ? routeParams.sectionId[0]
    : (routeParams.sectionId ?? "");
  const [data, setData] = useState<AnalyticsPayload | null>(null);

  useEffect(() => {
    if (!sectionId) return;
    fetch(`/api/sections/${sectionId}/analytics`)
      .then((r) => r.json())
      .then((json) => setData(json));
  }, [sectionId]);

  const topTopics = useMemo(() => data?.topicAccuracy.slice(0, 8) ?? [], [data]);

  return (
    <div className="card" style={{ padding: "1rem" }}>
      <h2 style={{ marginTop: 0 }}>Analytics</h2>
      <p className="helper">Score trend, topic accuracy, and weak vs strong learning areas.</p>

      {!data ? (
        <p className="helper">Loading analytics...</p>
      ) : (
        <div className="grid">
          <div className="card" style={{ padding: "0.8rem" }}>
            <h3 style={{ marginTop: 0 }}>Score Over Time</h3>
            <ScoreLineChart points={data.scoreOverTime} />
          </div>

          <div className="card" style={{ padding: "0.8rem" }}>
            <h3 style={{ marginTop: 0 }}>Topic Accuracy</h3>
            {topTopics.length === 0 ? (
              <p className="helper">No practice attempts yet.</p>
            ) : (
              <div className="grid">
                {topTopics.map((t) => (
                  <div key={t.topic}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
                      <span>{t.topic}</span>
                      <span>{t.accuracy}%</span>
                    </div>
                    <div
                      style={{
                        marginTop: 4,
                        height: 10,
                        borderRadius: 99,
                        background: "#e5edf9",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.max(3, Math.min(100, t.accuracy))}%`,
                          height: "100%",
                          background: t.accuracy >= 80 ? "#16885c" : t.accuracy >= 60 ? "#ad7a14" : "#bf2f45",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid twoCol">
            <div className="card" style={{ padding: "0.8rem" }}>
              <h3 style={{ marginTop: 0 }}>Weak Areas</h3>
              {data.weakAreas.length === 0 ? (
                <p className="helper">No weak areas identified yet.</p>
              ) : (
                <div className="grid">
                  {data.weakAreas.map((x) => (
                    <div key={x.topic} className="sectionItem">
                      {x.topic} ({x.accuracy}%)
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="card" style={{ padding: "0.8rem" }}>
              <h3 style={{ marginTop: 0 }}>Strong Areas</h3>
              {data.strongAreas.length === 0 ? (
                <p className="helper">No strong areas identified yet.</p>
              ) : (
                <div className="grid">
                  {data.strongAreas.map((x) => (
                    <div key={x.topic} className="sectionItem">
                      {x.topic} ({x.accuracy}%)
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="helper">Total practice attempts: {data.totalAttempts}</div>
        </div>
      )}
    </div>
  );
}


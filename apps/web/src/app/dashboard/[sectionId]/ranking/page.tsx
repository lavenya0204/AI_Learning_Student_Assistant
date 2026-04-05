"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

type RankingItem = {
  id: string;
  topic: string;
  frequency: number;
  score: number;
};

export default function RankingPage() {
  const routeParams = useParams<{ sectionId: string }>();
  const sectionId = Array.isArray(routeParams.sectionId)
    ? routeParams.sectionId[0]
    : (routeParams.sectionId ?? "");
  const [items, setItems] = useState<RankingItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sectionId) return;
    setLoading(true);
    fetch(`/api/sections/${sectionId}/ranking`)
      .then((res) => res.json())
      .then((data) => {
        setItems(data.items ?? []);
      })
      .finally(() => setLoading(false));
  }, [sectionId]);

  return (
    <div className="card" style={{ padding: "1.1rem" }}>
      <h2 style={{ marginTop: 0 }}>Topic Priority Ranking</h2>
      <p className="helper">
        Ranked using keyword frequency from syllabus, previous questions, and teacher material PDFs.
      </p>
      {loading ? (
        <p className="helper">Loading ranking...</p>
      ) : items.length === 0 ? (
        <p className="helper">No ranking available yet. Upload documents first.</p>
      ) : (
        <div className="grid" style={{ marginTop: "0.7rem" }}>
          {items.map((item, idx) => (
            <div
              key={item.id}
              style={{
                border: "1px solid #d6e1f3",
                borderRadius: 10,
                padding: "0.7rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "1rem",
              }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>
                  #{idx + 1} {item.topic}
                </div>
                <div className="helper">Frequency: {item.frequency}</div>
              </div>
              <div className="tagPending">Score {item.score.toFixed(2)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

type PlanItem = {
  id: string;
  date: string;
  topic: string;
  hours: number;
  status: "PENDING" | "DONE";
};

export default function PlanPage() {
  const routeParams = useParams<{ sectionId: string }>();
  const sectionId = Array.isArray(routeParams.sectionId)
    ? routeParams.sectionId[0]
    : (routeParams.sectionId ?? "");
  const [items, setItems] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function loadPlan() {
    if (!sectionId) return;
    setLoading(true);
    const res = await fetch(`/api/sections/${sectionId}/plan`);
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return;
    setItems(data.items);
  }

  useEffect(() => {
    void loadPlan();
  }, [sectionId]);

  async function toggleDone(item: PlanItem) {
    const res = await fetch(`/api/sections/${sectionId}/plan/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: item.status === "DONE" ? "PENDING" : "DONE",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error || "Unable to update item");
      return;
    }
    setMessage("Plan updated and pending items auto-rebalanced.");
    setItems(data.items);
  }

  const grouped = useMemo(() => {
    const map = new Map<string, PlanItem[]>();
    for (const item of items) {
      const key = new Date(item.date).toISOString().slice(0, 10);
      const arr = map.get(key) ?? [];
      arr.push(item);
      map.set(key, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  return (
    <div className="card" style={{ padding: "1.1rem" }}>
      <h2 style={{ marginTop: 0 }}>Personalized Study Plan</h2>
      <p className="helper">
        Calendar-style daily breakdown. Marking a task complete rebalances pending tasks automatically.
      </p>
      {message ? <div className="msg ok">{message}</div> : null}
      {loading ? (
        <p className="helper">Loading plan...</p>
      ) : items.length === 0 ? (
        <p className="helper">No plan yet. Go to Upload page and click Generate Study Plan.</p>
      ) : (
        <div className="grid" style={{ marginTop: "0.8rem" }}>
          {grouped.map(([date, dayItems]) => (
            <div key={date} className="card" style={{ padding: "0.8rem" }}>
              <h4 style={{ margin: "0 0 0.4rem" }}>{date}</h4>
              <div className="grid">
                {dayItems.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      border: "1px solid #d6e1f3",
                      borderRadius: 10,
                      padding: "0.6rem",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "1rem",
                    }}
                  >
                    <div>
                      <strong>{item.topic}</strong>
                      <div className="helper">{item.hours} hours</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                      <span className={item.status === "DONE" ? "tagDone" : "tagPending"}>
                        {item.status}
                      </span>
                      <button className="btn btnGhost" onClick={() => toggleDone(item)}>
                        {item.status === "DONE" ? "Mark Pending" : "Mark Complete"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

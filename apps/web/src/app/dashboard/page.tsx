"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { NotificationBell } from "@/components/NotificationBell";

type Section = {
  id: string;
  title: string;
};

export default function DashboardHomePage() {
  const router = useRouter();
  const [sections, setSections] = useState<Section[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  async function loadSections() {
    const res = await fetch("/api/sections");
    const data = await res.json();
    if (res.ok) setSections(data.sections);
  }

  useEffect(() => {
    void loadSections();
  }, []);

  async function createSection() {
    setError("");
    if (!newTitle.trim()) {
      setError("Please enter a section name");
      return;
    }
    setLoading(true);
    const res = await fetch("/api/sections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTitle }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Unable to create section");
      return;
    }
    router.push(`/dashboard/${data.section.id}/upload`);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/auth");
  }

  async function renameSection(section: Section) {
    const title = window.prompt("Enter new section name", section.title)?.trim();
    if (!title || title === section.title) return;
    setActionLoading(true);
    setError("");
    const res = await fetch(`/api/sections/${section.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    const data = await res.json();
    setActionLoading(false);
    if (!res.ok) {
      setError(data.error || "Unable to rename section");
      return;
    }
    setSections((prev) =>
      prev.map((s) => (s.id === section.id ? { ...s, title: data.section.title } : s)),
    );
  }

  async function deleteSection(section: Section) {
    const confirmed = window.confirm(
      `Delete "${section.title}"? This also removes uploads, ranking, and study plan data.`,
    );
    if (!confirmed) return;
    setActionLoading(true);
    setError("");
    const res = await fetch(`/api/sections/${section.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    setActionLoading(false);
    if (!res.ok) {
      setError(data.error || "Unable to delete section");
      return;
    }
    setSections((prev) => prev.filter((s) => s.id !== section.id));
  }

  return (
    <main className="layout">
      <NotificationBell />
      <div className="container" style={{ paddingTop: "1.2rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <Logo />
          <button onClick={logout} className="btn btnGhost">
            Logout
          </button>
        </div>

        <div className="card" style={{ padding: "1.2rem", marginTop: "1rem" }}>
          <h2 style={{ marginTop: 0 }}>Create Exam Section</h2>
          <p className="helper">
            Examples: GATE 2027, UPSC Prelims, Internal Exam 1
          </p>
          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
            <input
              className="input"
              style={{ maxWidth: 360 }}
              placeholder="Section name"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <button onClick={createSection} className="btn btnPrimary" disabled={loading}>
              {loading ? "Creating..." : "Create"}
            </button>
          </div>
          {error ? <div className="msg err" style={{ marginTop: "0.7rem" }}>{error}</div> : null}
        </div>

        <div className="card" style={{ padding: "1.2rem", marginTop: "1rem" }}>
          <h3 style={{ marginTop: 0 }}>Your Sections</h3>
          {sections.length === 0 ? (
            <p className="helper">No sections yet. Create one to get started.</p>
          ) : (
            <div className="sectionList">
              {sections.map((section) => (
                <div key={section.id} className="sectionItem">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "0.6rem",
                      alignItems: "center",
                    }}
                  >
                    <Link href={`/dashboard/${section.id}/upload`}>{section.title}</Link>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      <button
                        className="btn btnGhost"
                        disabled={actionLoading}
                        onClick={() => renameSection(section)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn btnGhost"
                        disabled={actionLoading}
                        onClick={() => deleteSection(section)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

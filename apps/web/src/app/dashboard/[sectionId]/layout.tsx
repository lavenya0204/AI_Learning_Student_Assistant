"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { Logo } from "@/components/Logo";
import { NotificationBell } from "@/components/NotificationBell";

type Section = {
  id: string;
  title: string;
};

export default function SectionLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const routeParams = useParams<{ sectionId: string }>();
  const sectionId = Array.isArray(routeParams.sectionId)
    ? routeParams.sectionId[0]
    : (routeParams.sectionId ?? "");
  const [sections, setSections] = useState<Section[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  async function loadSections() {
    const res = await fetch("/api/sections");
    if (!res.ok) return;
    const data = await res.json();
    setSections(data.sections);
  }

  useEffect(() => {
    void loadSections();
  }, []);

  const sectionTitle = useMemo(
    () => sections.find((x) => x.id === sectionId)?.title ?? "Section",
    [sections, sectionId],
  );

  async function createSection() {
    if (!newTitle.trim()) return;
    const res = await fetch("/api/sections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTitle.trim() }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setNewTitle("");
    await loadSections();
    router.push(`/dashboard/${data.section.id}/upload`);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/auth");
  }

  async function renameCurrentSection() {
    const current = sections.find((s) => s.id === sectionId);
    if (!current) return;
    const title = window.prompt("Enter new section name", current.title)?.trim();
    if (!title || title === current.title) return;
    setActionLoading(true);
    const res = await fetch(`/api/sections/${sectionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    const data = await res.json();
    setActionLoading(false);
    if (!res.ok) return;
    setSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, title: data.section.title } : s)),
    );
  }

  async function deleteCurrentSection() {
    const current = sections.find((s) => s.id === sectionId);
    if (!current) return;
    const confirmed = window.confirm(
      `Delete "${current.title}"? This also removes uploads, ranking, and study plan data.`,
    );
    if (!confirmed) return;
    setActionLoading(true);
    const res = await fetch(`/api/sections/${sectionId}`, { method: "DELETE" });
    setActionLoading(false);
    if (!res.ok) return;
    setSections((prev) => prev.filter((s) => s.id !== sectionId));
    router.push("/dashboard");
  }

  function isActive(path: string) {
    return pathname === path;
  }

  return (
    <main className="dashboardShell">
      <NotificationBell />
      <aside className="sidebar">
        <Logo />
        <div style={{ marginTop: "1rem" }}>
          <label className="label">Create New Section</label>
          <input
            className="input"
            placeholder="e.g. GATE 2027"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <button
            className="btn btnPrimary"
            style={{ marginTop: "0.5rem", width: "100%" }}
            onClick={createSection}
          >
            Add Section
          </button>
        </div>
        <h3>Your Sections</h3>
        <div className="sectionList">
          {sections.map((section) => (
            <Link
              key={section.id}
              className={`sectionItem ${section.id === sectionId ? "active" : ""}`}
              href={`/dashboard/${section.id}/upload`}
            >
              {section.title}
            </Link>
          ))}
        </div>

        <h3 style={{ marginTop: "1rem" }}>{sectionTitle}</h3>
        <div style={{ display: "flex", gap: "0.45rem", marginBottom: "0.5rem" }}>
          <button className="btn btnGhost" disabled={actionLoading} onClick={renameCurrentSection}>
            Edit Section
          </button>
          <button className="btn btnGhost" disabled={actionLoading} onClick={deleteCurrentSection}>
            Delete Section
          </button>
        </div>
        <nav className="subNav">
          <Link
            href={`/dashboard/${sectionId}/upload`}
            className={isActive(`/dashboard/${sectionId}/upload`) ? "active" : ""}
          >
            Upload & Inputs
          </Link>
          <Link
            href={`/dashboard/${sectionId}/plan`}
            className={isActive(`/dashboard/${sectionId}/plan`) ? "active" : ""}
          >
            Personalized Study Plan
          </Link>
          <Link
            href={`/dashboard/${sectionId}/ranking`}
            className={isActive(`/dashboard/${sectionId}/ranking`) ? "active" : ""}
          >
            Topic Priority Ranking
          </Link>
          <Link
            href={`/dashboard/${sectionId}/practice`}
            className={isActive(`/dashboard/${sectionId}/practice`) ? "active" : ""}
          >
            Practice
          </Link>
          <Link
            href={`/dashboard/${sectionId}/analytics`}
            className={isActive(`/dashboard/${sectionId}/analytics`) ? "active" : ""}
          >
            Analytics
          </Link>
          <Link
            href={`/dashboard/${sectionId}/notifications`}
            className={isActive(`/dashboard/${sectionId}/notifications`) ? "active" : ""}
          >
            Reminder Settings
          </Link>
        </nav>
        <div style={{ marginTop: "1rem" }}>
          <Link href="/dashboard" className="btn btnGhost" style={{ display: "inline-block" }}>
            Main Dashboard
          </Link>
          <button
            className="btn btnGhost"
            style={{ width: "100%", marginTop: "0.5rem" }}
            onClick={logout}
          >
            Logout
          </button>
        </div>
      </aside>
      <section className="mainPane">{children}</section>
    </main>
  );
}

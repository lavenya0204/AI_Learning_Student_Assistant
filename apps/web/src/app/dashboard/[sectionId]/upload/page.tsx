"use client";

import { FormEvent, useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function UploadPage() {
  const router = useRouter();
  const routeParams = useParams<{ sectionId: string }>();
  const sectionId = Array.isArray(routeParams.sectionId)
    ? routeParams.sectionId[0]
    : (routeParams.sectionId ?? "");
  const [examDate, setExamDate] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [dailyHours, setDailyHours] = useState("4");
  const [syllabus, setSyllabus] = useState<File | null>(null);
  const [pqsFiles, setPqsFiles] = useState<File[]>([]);
  const [materialFiles, setMaterialFiles] = useState<File[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  async function submitUpload(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setError(false);
    try {
      if (!syllabus || pqsFiles.length === 0 || materialFiles.length === 0) {
        throw new Error("Please upload syllabus + at least one PYQ + at least one teacher material file.");
      }
      const form = new FormData();
      form.set("examDate", examDate);
      form.set("subjectName", subjectName);
      form.set("dailyHours", dailyHours);
      form.set("syllabus", syllabus);
      pqsFiles.forEach((file) => form.append("previousQuestions", file));
      materialFiles.forEach((file) => form.append("teacherMaterial", file));

      const res = await fetch(`/api/sections/${sectionId}/upload`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setMessage("Inputs and files uploaded successfully. You can generate plan now.");
    } catch (err) {
      setError(true);
      setMessage(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  async function generatePlan() {
    setGenerating(true);
    setMessage("");
    setError(false);
    const res = await fetch(`/api/sections/${sectionId}/generate-plan`, {
      method: "POST",
    });
    const data = await res.json();
    setGenerating(false);
    if (!res.ok) {
      setError(true);
      setMessage(data.error || "Unable to generate plan");
      return;
    }
    router.push(`/dashboard/${sectionId}/plan`);
  }

  return (
    <div className="card" style={{ padding: "1.1rem" }}>
      <h2 style={{ marginTop: 0 }}>Upload and Inputs</h2>
      <p className="helper">
        Required: one syllabus file, multiple PYQ files, multiple teacher material files (PDF/DOC/DOCX).
      </p>
      <form className="grid" onSubmit={submitUpload}>
        <div className="grid twoCol">
          <div>
            <label className="label">Exam Date</label>
            <input
              className="input"
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Subject Name</label>
            <input
              className="input"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="e.g. Operating Systems"
              required
            />
          </div>
        </div>
        <div>
          <label className="label">Hours per day you can study</label>
          <input
            className="input"
            type="number"
            min="1"
            max="16"
            step="0.5"
            value={dailyHours}
            onChange={(e) => setDailyHours(e.target.value)}
            required
          />
        </div>

        <div className="grid twoCol">
          <div>
            <label className="label">Syllabus File</label>
            <input
              className="input"
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => setSyllabus(e.target.files?.[0] ?? null)}
              required
            />
          </div>
          <div>
            <label className="label">Previous Questions File</label>
            <input
              className="input"
              type="file"
              multiple
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => setPqsFiles(Array.from(e.target.files ?? []))}
              required
            />
            {pqsFiles.length > 0 ? (
              <div className="helper" style={{ marginTop: "0.35rem" }}>
                {pqsFiles.length} file(s) selected
              </div>
            ) : null}
          </div>
        </div>
        <div>
          <label className="label">Teacher Material File</label>
          <input
            className="input"
            type="file"
            multiple
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => setMaterialFiles(Array.from(e.target.files ?? []))}
            required
          />
          {materialFiles.length > 0 ? (
            <div className="helper" style={{ marginTop: "0.35rem" }}>
              {materialFiles.length} file(s) selected
            </div>
          ) : null}
        </div>
        <button className="btn btnPrimary" disabled={loading}>
          {loading ? "Uploading..." : "Save Inputs & Upload Files"}
        </button>
      </form>

      <div style={{ marginTop: "1rem", display: "flex", gap: "0.7rem", flexWrap: "wrap" }}>
        <button
          className="btn btnPrimary"
          onClick={generatePlan}
          disabled={generating}
          type="button"
        >
          {generating ? "Generating..." : "Generate Study Plan"}
        </button>
      </div>
      {message ? <div className={`msg ${error ? "err" : "ok"}`} style={{ marginTop: "0.8rem" }}>{message}</div> : null}
    </div>
  );
}

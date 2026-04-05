import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function HomePage() {
  return (
    <main className="layout">
      <section className="container" style={{ padding: "1.5rem 0 1rem" }}>
        <Logo />
      </section>
      <section className="container" style={{ padding: "0.5rem 0 2rem" }}>
        <div className="card" style={{ padding: "1.25rem" }}>
          <h1 style={{ marginTop: 0, fontSize: "2rem" }}>
            Smarter exam prep with AI-generated daily plans
          </h1>
          <p className="helper" style={{ maxWidth: 680, lineHeight: 1.5 }}>
            Upload syllabus + previous questions + teacher material, then get a
            personalized study plan and topic priority ranking for each exam
            section like GATE, UPSC, or internal college tests.
          </p>
          <div style={{ display: "flex", gap: "0.7rem", marginTop: "1rem" }}>
            <Link href="/auth?mode=register" className="btn btnPrimary">
              Get Started
            </Link>
            <Link href="/auth?mode=login" className="btn btnGhost">
              Login
            </Link>
          </div>
          <div
            className="grid twoCol"
            style={{ marginTop: "1.4rem", alignItems: "stretch" }}
          >
            <img
              src="https://images.unsplash.com/photo-1434030216411-0b793f4b4173?q=80&w=1200&auto=format&fit=crop"
              alt="Students planning"
              style={{
                width: "100%",
                borderRadius: 14,
                objectFit: "cover",
                minHeight: 240,
              }}
            />
            <img
              src="https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?q=80&w=1200&auto=format&fit=crop"
              alt="Study material"
              style={{
                width: "100%",
                borderRadius: 14,
                objectFit: "cover",
                minHeight: 240,
              }}
            />
          </div>
        </div>
      </section>
      <footer className="container" style={{ paddingBottom: "2rem" }}>
        <p className="helper">
          Built for students who want consistency, focus, and better outcomes.
        </p>
      </footer>
    </main>
  );
}


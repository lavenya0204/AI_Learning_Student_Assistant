"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import { Logo } from "@/components/Logo";

type Mode = "login" | "register";

export default function AuthPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialMode = (searchParams.get("mode") as Mode) ?? "login";
  const [mode, setMode] = useState<Mode>(
    initialMode === "register" ? "register" : "login",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const title = useMemo(
    () => (mode === "login" ? "Welcome back" : "Create your account"),
    [mode],
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setIsError(false);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Authentication failed");
      router.push("/dashboard");
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="layout">
      <div className="container" style={{ paddingTop: "2rem" }}>
        <Logo />
        <div
          style={{
            maxWidth: 420,
            marginTop: "1.2rem",
          }}
          className="card"
        >
          <div style={{ padding: "1.2rem" }}>
            <h2 style={{ marginTop: 0 }}>{title}</h2>
            <p className="helper" style={{ marginTop: "-0.25rem" }}>
              {mode === "login"
                ? "Login to continue your study journey."
                : "Create account and start planning your exam prep."}
            </p>
            <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
              <button
                className="btn btnGhost"
                type="button"
                onClick={() => setMode("login")}
              >
                Login
              </button>
              <button
                className="btn btnGhost"
                type="button"
                onClick={() => setMode("register")}
              >
                Register
              </button>
            </div>
            <form onSubmit={onSubmit} className="grid">
              {mode === "register" ? (
                <div>
                  <label className="label">Name</label>
                  <input
                    className="input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              ) : null}
              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label">Password</label>
                <input
                  type="password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>
              <button className="btn btnPrimary" type="submit" disabled={loading}>
                {loading
                  ? "Please wait..."
                  : mode === "login"
                    ? "Login"
                    : "Register"}
              </button>
              {message ? (
                <div className={`msg ${isError ? "err" : "ok"}`}>{message}</div>
              ) : null}
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}


import { getCurrentSession } from "@/lib/auth";

export async function requireUser() {
  const session = await getCurrentSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}


import { getCurrentSession } from "@/lib/auth";
import { err, ok } from "@/lib/http";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return err("Unauthorized", 401);
  return ok({ user: session });
}


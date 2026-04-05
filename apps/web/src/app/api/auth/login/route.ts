import { prisma } from "@/lib/prisma";
import { comparePassword, createSessionToken, setSessionCookie } from "@/lib/auth";
import { err, ok } from "@/lib/http";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return err("Invalid request body");

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");

  if (!email || !password) return err("Email and password are required");

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return err("Invalid credentials", 401);

  const valid = await comparePassword(password, user.passwordHash);
  if (!valid) return err("Invalid credentials", 401);

  const token = await createSessionToken({
    userId: user.id,
    email: user.email,
    name: user.name,
  });
  await setSessionCookie(token);

  return ok({
    user: { id: user.id, name: user.name, email: user.email },
  });
}


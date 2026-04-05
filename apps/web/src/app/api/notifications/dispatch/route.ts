import { err, ok } from "@/lib/http";
import { generateDueNotificationsForAllUsers } from "@/lib/notifications";

export async function POST(req: Request) {
  const expected = process.env.CRON_SECRET ?? "";
  const incoming = req.headers.get("x-cron-secret") ?? "";
  if (!expected || incoming !== expected) {
    return err("Forbidden", 403);
  }

  await generateDueNotificationsForAllUsers();
  return ok({ success: true });
}


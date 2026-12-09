import { deleteSession } from "@/lib/session";
import { jsonData, respondError } from "@/lib/http";

export async function POST() {
  try {
    await deleteSession();
    return jsonData({ ok: true });
  } catch (error) {
    return respondError(error);
  }
}

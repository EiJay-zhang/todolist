import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { jsonData, respondError } from "@/lib/http";

export async function GET() {
  try {
    const user = await getCurrentUser();
    const hasAccount = user ? true : (await prisma.user.count()) > 0;
    return jsonData({ email: user?.email ?? null, hasAccount });
  } catch (error) {
    return respondError(error);
  }
}

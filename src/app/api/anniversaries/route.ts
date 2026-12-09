import {
  createAnniversaryRecord,
  listAnniversaries,
} from "@/lib/anniversaries";
import { formatLocalDate } from "@/lib/dates";
import {
  jsonData,
  jsonError,
  readJsonObject,
  requireApiUser,
  respondError,
} from "@/lib/http";
import { parseDateInput, readTitle } from "@/lib/validators";

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const today = formatLocalDate(new Date());
    return jsonData({
      today,
      anniversaries: await listAnniversaries(auth.user.id, today),
    });
  } catch (error) {
    return respondError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  const body = await readJsonObject(request);
  if (!body) {
    return jsonError("请求格式不正确", 400);
  }

  const title = readTitle(typeof body.title === "string" ? body.title : null);
  if (!title) {
    return jsonError("请填写名称", 400);
  }
  const parsed = parseDateInput(body.date, true);
  if (!parsed.ok) {
    return jsonError(parsed.error, 400);
  }
  if (!parsed.date) {
    return jsonError("请选择日期", 400);
  }

  try {
    const today = formatLocalDate(new Date());
    const anniversary = await createAnniversaryRecord(
      auth.user.id,
      { title, date: parsed.date },
      today,
    );
    return jsonData({ anniversary }, 201);
  } catch (error) {
    return respondError(error);
  }
}

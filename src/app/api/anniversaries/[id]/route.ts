import {
  deleteAnniversaryRecord,
  updateAnniversaryRecord,
} from "@/lib/anniversaries";
import { formatLocalDate } from "@/lib/dates";
import {
  jsonData,
  jsonError,
  readJsonObject,
  requireApiUser,
  respondError,
  validId,
} from "@/lib/http";
import { parseDateInput, readTitle } from "@/lib/validators";

type IdContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: IdContext) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!validId(id)) {
    return jsonError("找不到这个纪念日", 404);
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
    const anniversary = await updateAnniversaryRecord(
      auth.user.id,
      id,
      { title, date: parsed.date },
      today,
    );
    if (!anniversary) {
      return jsonError("找不到这个纪念日", 404);
    }
    return jsonData({ anniversary });
  } catch (error) {
    return respondError(error);
  }
}

export async function DELETE(_request: Request, context: IdContext) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!validId(id)) {
    return jsonError("找不到这个纪念日", 404);
  }

  try {
    const deleted = await deleteAnniversaryRecord(auth.user.id, id);
    if (!deleted) {
      return jsonError("找不到这个纪念日", 404);
    }
    return jsonData({ ok: true });
  } catch (error) {
    return respondError(error);
  }
}

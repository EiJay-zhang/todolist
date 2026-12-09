import {
  jsonData,
  jsonError,
  readJsonObject,
  requireApiUser,
  respondError,
  validId,
} from "@/lib/http";
import { deleteTodoRecord, updateTodoRecord } from "@/lib/todos";
import { readTitle } from "@/lib/validators";

type IdContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: IdContext) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!validId(id)) {
    return jsonError("找不到这条待办", 404);
  }

  const body = await readJsonObject(request);
  if (!body) {
    return jsonError("请求格式不正确", 400);
  }

  const data: { title?: string; done?: boolean } = {};
  if ("title" in body) {
    const title = readTitle(typeof body.title === "string" ? body.title : null);
    if (!title) {
      return jsonError("请填写待办", 400);
    }
    data.title = title;
  }
  if ("done" in body) {
    if (typeof body.done !== "boolean") {
      return jsonError("完成状态不正确", 400);
    }
    data.done = body.done;
  }
  if (data.title == null && data.done == null) {
    return jsonError("没有要修改的内容", 400);
  }

  try {
    const todo = await updateTodoRecord(auth.user.id, id, data);
    if (!todo) {
      return jsonError("找不到这条待办", 404);
    }
    return jsonData({ todo });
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
    return jsonError("找不到这条待办", 404);
  }

  try {
    const deleted = await deleteTodoRecord(auth.user.id, id);
    if (!deleted) {
      return jsonError("找不到这条待办", 404);
    }
    return jsonData({ ok: true });
  } catch (error) {
    return respondError(error);
  }
}

import {
  jsonData,
  jsonError,
  readJsonObject,
  requireApiUser,
  respondError,
} from "@/lib/http";
import { createTodoRecord, listTodos } from "@/lib/todos";
import { parseDateInput, readTitle } from "@/lib/validators";

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  try {
    return jsonData({ todos: await listTodos(auth.user.id) });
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
    return jsonError("请填写待办", 400);
  }
  const dueDate = parseDateInput(body.dueDate, false);
  if (!dueDate.ok) {
    return jsonError(dueDate.error, 400);
  }

  try {
    const todo = await createTodoRecord(auth.user.id, {
      title,
      dueDate: dueDate.date,
    });
    return jsonData({ todo }, 201);
  } catch (error) {
    return respondError(error);
  }
}

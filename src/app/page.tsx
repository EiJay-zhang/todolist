import { PageShell } from "@/components/app-frame";
import { TodoScreen } from "@/components/todo-screen";

export default function Home() {
  return (
    <PageShell>
      <TodoScreen />
    </PageShell>
  );
}

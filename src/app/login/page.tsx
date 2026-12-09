import { LoginPanel } from "@/components/login-panel";

export default function LoginPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <main className="w-full max-w-lg space-y-8">
        <div className="space-y-3">
          <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase">
            Self-hosted
          </p>
          <h1 className="text-4xl font-semibold tracking-tight">ToDoList</h1>
        </div>
        <LoginPanel />
      </main>
    </div>
  );
}

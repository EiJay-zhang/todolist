import { spawn } from "node:child_process";

const host = process.env.TAURI_DEV_HOST || "127.0.0.1";
const child = spawn(
  "npx",
  ["next", "dev", "--port", "3000", "--hostname", host],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_DESKTOP: "1",
      NEXT_PUBLIC_APP_VERSION: process.env.npm_package_version ?? "0.1.0",
    },
  },
);

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});

import { existsSync, renameSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";

const proxy = "src/proxy.ts";
const skipped = "src/proxy.ts.desktop-skip";

function restoreProxy() {
  if (!existsSync(proxy) && existsSync(skipped)) {
    renameSync(skipped, proxy);
  }
}

restoreProxy();

if (existsSync(proxy)) {
  renameSync(proxy, skipped);
}

rmSync("out", { recursive: true, force: true });
rmSync(".next-desktop", { recursive: true, force: true });

let status = 1;
try {
  const result = spawnSync("npx", ["next", "build"], {
    stdio: "inherit",
    env: {
      ...process.env,
      DESKTOP_EXPORT: "1",
      NEXT_PUBLIC_DESKTOP: "1",
    },
  });
  status = result.status ?? 1;
} finally {
  restoreProxy();
}

process.exit(status);

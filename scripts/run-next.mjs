import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const command = process.argv[2];
if (!command || !["dev", "start"].includes(command)) {
  console.error("Uso: node scripts/run-next.mjs <dev|start>");
  process.exit(1);
}

const nextBin = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
const nodeMajor = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);
const nodeFlags = process.platform === "win32" && nodeMajor >= 22
  ? ["--use-system-ca"]
  : [];

const child = spawn(
  process.execPath,
  [...nodeFlags, nextBin, command, ...process.argv.slice(3)],
  { stdio: "inherit", env: process.env },
);

child.on("error", (error) => {
  console.error("Não foi possível iniciar o Next.js:", error.message);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});

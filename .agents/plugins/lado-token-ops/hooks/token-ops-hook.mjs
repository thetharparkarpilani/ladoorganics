import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const mode = process.argv[2] || "";
const pluginRoot = path.resolve(import.meta.dirname, "..");
const repoRoot = path.resolve(pluginRoot, "..", "..", "..");
const graphJson = path.join(repoRoot, "graphify-out", "graph.json");
const reportMd = path.join(repoRoot, "graphify-out", "GRAPH_REPORT.md");
const buildScript = path.join(
  pluginRoot,
  "skills",
  "lado-token-saver",
  "scripts",
  "build_graph.py"
);

function drainStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

drainStdin();

if (mode === "session-start") {
  if (fs.existsSync(graphJson) && fs.existsSync(reportMd)) {
    const summaryLine =
      fs
        .readFileSync(reportMd, "utf8")
        .split(/\r?\n/)
        .find((line) => line.includes("nodes ·")) || "Graphify AST index ready";
    process.stdout.write(
      JSON.stringify({
        injectSteps: [
          {
            systemMessage: {
              systemMessage: `Lado Token Ops active: ${summaryLine.replace(/^-\s*/, "")}. Use lado-token-saver (graphify query --budget 800 + <=120-line reads) before scanning files.`,
            },
          },
        ],
      })
    );
  } else {
    process.stdout.write(JSON.stringify({}));
  }
  process.exit(0);
}

if (mode === "stop") {
  try {
    const changed = execFileSync(
      "git",
      ["status", "--porcelain", "--", "src", "scripts"],
      { cwd: repoRoot, encoding: "utf8", timeout: 4000, windowsHide: true }
    ).trim();
    const graphifyRepo = "C:\\Users\\aksai\\.gemini\\antigravity\\scratch\\graphify";
    if (changed && fs.existsSync(buildScript) && fs.existsSync(graphifyRepo)) {
      execFileSync(
        "uv",
        [
          "run",
          "--python",
          "3.13",
          "--with",
          graphifyRepo,
          "python",
          buildScript,
        ],
        { cwd: repoRoot, stdio: "ignore", timeout: 15000, windowsHide: true }
      );
    }
  } catch {
    // Fail open if uv or git is unavailable in the environment
  }
  process.stdout.write(JSON.stringify({}));
  process.exit(0);
}

process.stdout.write(JSON.stringify({}));

import { createSign } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const API = "https://api.github.com";
const repositoryDefault = "thetharparkarpilani/ladoorganics";

function encode(value: unknown) { return Buffer.from(JSON.stringify(value)).toString("base64url"); }

async function installationToken() {
  const appId = process.env.GITHUB_APP_ID || "";
  const installationId = process.env.GITHUB_APP_INSTALLATION_ID || "";
  const privateKey = (process.env.GITHUB_APP_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  if (!appId || !installationId || !privateKey.includes("BEGIN")) return null;
  const now = Math.floor(Date.now() / 1000);
  const unsigned = encode({ alg: "RS256", typ: "JWT" }) + "." + encode({ iat: now - 60, exp: now + 540, iss: appId });
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const jwt = unsigned + "." + signer.sign(privateKey, "base64url");
  const response = await fetch(API + "/app/installations/" + encodeURIComponent(installationId) + "/access_tokens", {
    method: "POST",
    headers: { Authorization: "Bearer " + jwt, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "Lado-Organics-Developer-Studio" },
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("GITHUB_INSTALLATION_TOKEN_HTTP_" + response.status);
  const data = await response.json() as { token?: string };
  return data.token || null;
}

async function github<T>(token: string, path: string): Promise<T> {
  const response = await fetch(API + path, {
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "Lado-Organics-Developer-Studio" },
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("GITHUB_API_HTTP_" + response.status);
  return response.json() as Promise<T>;
}

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_dev_studio_read", 30, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  const repository = (process.env.GITHUB_REPOSITORY || repositoryDefault).trim();
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) return NextResponse.json({ error: "GITHUB_REPOSITORY must use owner/repository format." }, { status: 500, headers });
  const appConfigured = Boolean(process.env.GITHUB_APP_ID && process.env.GITHUB_APP_INSTALLATION_ID && process.env.GITHUB_APP_PRIVATE_KEY?.includes("BEGIN"));
  if (!appConfigured) return NextResponse.json({
    configured: false, repository, checkedAt: new Date().toISOString(),
    permissionsRequired: ["Contents: read (write only after explicit owner-approved code workflow)", "Pull requests: read", "Actions: read"],
    message: "GitHub App credentials are not configured in the deployment environment. Repository operations remain unavailable; no secrets or external AI API keys are needed for the deterministic workspace.",
    branches: [], pullRequests: [], workflowRuns: [], commits: [],
  }, { headers });
  try {
    const token = await installationToken();
    if (!token) throw new Error("GITHUB_INSTALLATION_TOKEN_MISSING");
    const prefix = "/repos/" + repository.split("/").map(encodeURIComponent).join("/");
    const [repo, branches, pullRequests, runs, commits] = await Promise.all([
      github<{ full_name: string; default_branch: string; private: boolean; permissions?: { pull?: boolean; push?: boolean } }>(token, prefix),
      github<Array<{ name: string; protected: boolean; commit: { sha: string } }>>(token, prefix + "/branches?per_page=20"),
      github<Array<{ number: number; title: string; state: string; draft: boolean; html_url: string; updated_at: string; head: { ref: string; sha: string }; base: { ref: string } }>>(token, prefix + "/pulls?state=open&per_page=20"),
      github<{ workflow_runs: Array<{ id: number; name: string; display_title: string; status: string; conclusion: string | null; html_url: string; head_branch: string; head_sha: string; updated_at: string }> }>(token, prefix + "/actions/runs?per_page=12"),
      github<Array<{ sha: string; commit: { message: string; author?: { date?: string } }; html_url: string }>>(token, prefix + "/commits?per_page=8"),
    ]);
    const requestedPath = req.nextUrl.searchParams.get("path") || "";
    if (requestedPath.length > 300 || requestedPath.startsWith("/") || requestedPath.includes("\\") || /[\u0000-\u001f]/.test(requestedPath) || (requestedPath.length > 0 && requestedPath.split("/").some(part => part === "." || part === ".." || part.length === 0))) {
      return NextResponse.json({ error: "Invalid repository path." }, { status: 400, headers });
    }
    type ContentEntry = { name: string; path: string; type: string; size: number; sha: string; html_url?: string };
    let fileTree: ContentEntry[] = [];
    let filePreview: { path: string; sha: string; size: number; content: string | null; truncated: boolean } | null = null;
    if (requestedPath) {
      const content = await github<ContentEntry | { content?: string; encoding?: string; size: number; sha: string; path: string }>(token, prefix + "/contents/" + requestedPath.split("/").map(encodeURIComponent).join("/") + "?ref=" + encodeURIComponent(repo.default_branch));
      if (Array.isArray(content)) fileTree = content.slice(0, 100);
      else if (content && "content" in content) {
        const raw = typeof content.content === "string" && content.encoding === "base64" ? Buffer.from(content.content.replace(/\s/g, ""), "base64").toString("utf8") : null;
        filePreview = { path: content.path, sha: content.sha, size: content.size, content: raw && raw.length <= 60000 ? raw : null, truncated: Boolean(raw && raw.length > 60000) };
      }
    } else {
      const content = await github<ContentEntry[]>(token, prefix + "/contents?ref=" + encodeURIComponent(repo.default_branch));
      fileTree = Array.isArray(content) ? content.slice(0, 100) : [];
    }
    return NextResponse.json({
      configured: true, repository: repo.full_name, defaultBranch: repo.default_branch,
      currentPath: requestedPath, fileTree, filePreview,
      permissions: { read: repo.permissions?.pull === true, write: repo.permissions?.push === true },
      checkedAt: new Date().toISOString(),
      branches: branches.map(item => ({ name: item.name, protected: item.protected, sha: item.commit.sha })),
      pullRequests: pullRequests.map(item => ({ number: item.number, title: item.title, state: item.state, draft: item.draft, url: item.html_url, updatedAt: item.updated_at, branch: item.head.ref, sha: item.head.sha, base: item.base.ref })),
      workflowRuns: runs.workflow_runs.map(item => ({ id: item.id, name: item.name, title: item.display_title, status: item.status, conclusion: item.conclusion, url: item.html_url, branch: item.head_branch, sha: item.head_sha, updatedAt: item.updated_at })),
      commits: commits.map(item => ({ sha: item.sha, message: item.commit.message.split("\n")[0], url: item.html_url, date: item.commit.author?.date || null })),
      message: "Read-only repository and CI inspection completed. This workspace has not written to GitHub.",
    }, { headers });
  } catch (error) {
    const code = error instanceof Error ? error.message.replace(/[^A-Z0-9_-]/gi, "").slice(0, 60) : "GITHUB_READ_FAILED";
    return NextResponse.json({ configured: true, repository, error: "GitHub inspection failed (" + code + "). Verify the GitHub App installation and read permissions. No repository changes were made." }, { status: 502, headers });
  }
}

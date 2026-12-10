// Vercel's settings for the website (this file replaces vercel.json).
//
// The live site sends /api/v1 to the live API. A Coding desk branch (desk/<n>) is a preview of work nobody has approved
// yet, so it must never reach the live API: it uses the same branch's API preview, which runs on the test database.
//
// Setting in Vercel (hub-spacematch-frontend, Preview environment only):
//   PREVIEW_API_BYPASS       hub-spacematch-backend › Settings › Deployment Protection › Protection Bypass for Automation
import { createHash } from "node:crypto";

const LIVE_API = "https://hub-spacematch-backend.vercel.app";
const API_PROJECT = "hub-spacematch-backend";
const TEAM = process.env.PREVIEW_VERCEL_TEAM?.trim() || "linchpinglobaldev-1894s-projects";
const branch = process.env.VERCEL_GIT_COMMIT_REF ?? "";
const isDesk = process.env.VERCEL_ENV !== "production" && branch.startsWith("desk/");

/** The address Vercel gives the API's preview of this branch; same rule as backend coding.github.ts › previewAddress. */
function apiPreview() {
  const full = `${API_PROJECT}-git-${branch.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}-${TEAM}`;
  if (full.length <= 63) return `https://${full}.vercel.app`;
  const end = `-git-${createHash("sha256").update(`git-${branch}${API_PROJECT}`).digest("hex").slice(0, 6)}-${TEAM}`;
  return `https://${API_PROJECT.slice(0, 63 - end.length)}${end}.vercel.app`;
}

const base = {
  framework: "vite",
  installCommand: "npm ci",
  buildCommand: "npm run build",
  outputDirectory: "dist",
};
const page = "/((?!assets/|tools/|logo-white\\.png$|favicon\\.png$|icon-192\\.png$|icon-512\\.png$|__viktor_meta\\.json).*)";

function deskPreview() {
  const address = apiPreview();
  const bypass = process.env.PREVIEW_API_BYPASS?.trim();
  return {
    ...base,
    // A VITE_API_URL meant for the live site would skip the route below.
    buildCommand: "VITE_API_URL= npm run build",
    routes: [
      {
        src: "^/api/v1/(.*)$",
        dest: `${address}/api/v1/$1`,
        ...(bypass ? { transforms: [{ type: "request.headers", op: "set", target: { key: "x-vercel-protection-bypass" }, args: bypass }] } : {}),
      },
      { handle: "filesystem" },
      { src: `^${page}$`, dest: "/index.html" },
    ],
  };
}

export const config = isDesk ? deskPreview() : {
  ...base,
  rewrites: [
    { source: "/api/v1/:path*", destination: `${LIVE_API}/api/v1/:path*` },
    { source: page, destination: "/index.html" },
  ],
};

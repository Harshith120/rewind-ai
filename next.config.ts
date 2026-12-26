import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import type { NextConfig } from "next";

const projectRoot = process.cwd();
const projectId = createHash("sha1")
  .update(projectRoot.toLowerCase())
  .digest("hex")
  .slice(0, 8);
// Keep production builds from replacing chunks used by the development server.
const outputName = process.env.NODE_ENV === "development"
  ? `rewindai-next-${projectId}-dev`
  : `rewindai-next-${projectId}-production`;

const nextConfig: NextConfig = {
  distDir: path.relative(
    projectRoot,
    path.join(os.tmpdir(), outputName),
  ),
};

export default nextConfig;

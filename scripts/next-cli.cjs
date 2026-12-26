const path = require("node:path");
const Module = require("node:module");

const projectNodeModules = path.resolve(__dirname, "..", "node_modules");

// Keep dependencies resolvable when Next's build output is outside the project.
process.env.NODE_PATH = [projectNodeModules, process.env.NODE_PATH]
  .filter(Boolean)
  .join(path.delimiter);
Module._initPaths();

require(path.join(projectNodeModules, "next", "dist", "bin", "next"));

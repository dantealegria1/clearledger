import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const outDir = path.join(rootDir, ".tmp-tests");

function collectTestFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTestFiles(fullPath));
    } else if (entry.name.endsWith(".test.js")) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function rewritePathAliases(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      rewritePathAliases(fullPath);
    } else if (entry.name.endsWith(".js")) {
      const content = fs.readFileSync(fullPath, "utf8");
      if (!content.includes('"@/')) continue;
      const srcRoot = path.join(outDir, "src");
      const updated = content.replace(
        /require\("@\/([^"]+)"\)/g,
        (_, target) => {
          const absTarget = path.join(srcRoot, target);
          let rel = path.relative(path.dirname(fullPath), absTarget);
          if (!rel.startsWith(".")) rel = `./${rel}`;
          return `require("${rel.split(path.sep).join("/")}")`;
        }
      );
      fs.writeFileSync(fullPath, updated, "utf8");
    }
  }
}

try {
  fs.rmSync(outDir, { recursive: true, force: true });

  const tscBin = path.join(
    rootDir,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "tsc.cmd" : "tsc"
  );

  execFileSync(tscBin, ["-p", "tsconfig.test.json"], {
    cwd: rootDir,
    stdio: "inherit",
  });

  rewritePathAliases(outDir);

  const testFiles = collectTestFiles(path.join(outDir, "tests"));
  if (testFiles.length === 0) {
    throw new Error("No compiled test files found.");
  }

  execFileSync(process.execPath, ["--test", ...testFiles], {
    cwd: rootDir,
    stdio: "inherit",
  });
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}

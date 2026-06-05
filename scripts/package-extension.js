const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const extensionDir = path.join(root, "extension");
const distDir = path.join(root, "dist");
const outputPath = path.join(distDir, "federation-download-helper.zip");

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

const result = spawnSync("zip", ["-r", "-q", outputPath, "."], {
  cwd: extensionDir,
  stdio: "inherit"
});

if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status);

const size = fs.statSync(outputPath).size;
console.log(`Created ${path.relative(root, outputPath)} (${size} bytes)`);

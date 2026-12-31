// build.mjs — Bundle live-disc modules into a single self-contained HTML file
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILES = [
  path.resolve(__dirname, "..", "docs", "index.html"),
  path.resolve(__dirname, "..", "examples", "live-dualring-demo.html")
];

const read = (name) => {
  const p = path.join(__dirname, name);
  if (!fs.existsSync(p)) {
    throw new Error(`Missing required source file: ${p}`);
  }
  return fs.readFileSync(p, "utf8");
};

const safeScript = (code) => code.replace(/<\/script/gi, "<\\/script");

const css = read("ui-styles.css");
const bodyHtml = read("ui-body.html");

const scripts = [
  "engine-calendar.js",
  "engine-qimen.js",
  "engine-natal.js",
  "engine-liuyao.js",
  "engine-scenes.js",
  "ui-app.js",
  "ui-qai.js"
].map((file) => {
  const content = safeScript(read(file));
  return `<script data-module="${file}">\n${content}\n</script>`;
}).join("\n");

const headMatch = bodyHtml.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
const bodyMatch = bodyHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);

const headInner = headMatch ? headMatch[1] : `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>双环活盘 · 六场景实时择时与六爻问答</title>`;
const bodyInner = bodyMatch ? bodyMatch[1] : bodyHtml;

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
${headInner}
<style>
${css}
</style>
</head>
<body>
${bodyInner}
${scripts}
</body>
</html>
`;

const bytes = Buffer.byteLength(html, "utf8");
for (const outFile of OUT_FILES) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html, "utf8");
  console.log(`Built ${outFile} — ${(bytes / 1024).toFixed(1)} KB (${bytes} bytes)`);
}

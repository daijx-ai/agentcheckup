import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { applyDoctor } from "../src/doctor.mjs";
import { demoScan } from "../src/demo.mjs";
import { renderTerminal } from "../src/render-terminal.mjs";

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const root = resolve(import.meta.dirname, "..");
const output = resolve(root, "docs", "terminal.svg");
const report = applyDoctor(demoScan(new Date("2026-07-11T06:00:00.000Z")), {
  now: new Date("2026-07-11T06:00:00.000Z")
});
const lines = renderTerminal(report).trimEnd().split("\n").slice(0, 26);
const width = 1040;
const lineHeight = 23;
const height = 74 + lines.length * lineHeight;
const tspans = lines.map((line, index) => {
  const color = line.startsWith("WARNING") ? "#f5b942" : line.includes("✓") ? "#c7f9d4" : "#e8e6df";
  return `<tspan x="34" y="${62 + index * lineHeight}" fill="${color}">${escapeXml(line || " ")}</tspan>`;
}).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="AgentCheckup synthetic terminal demo">
<rect width="${width}" height="${height}" rx="18" fill="#171714"/>
<circle cx="27" cy="25" r="6" fill="#ee6a5f"/><circle cx="48" cy="25" r="6" fill="#f4bd4f"/><circle cx="69" cy="25" r="6" fill="#61c454"/>
<text font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="14">${tspans}</text>
</svg>\n`;
mkdirSync(resolve(root, "docs"), { recursive: true });
writeFileSync(output, svg);
console.log(`Wrote ${output}`);

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
const match = source.match(/function parseNumber\(raw\) \{[\s\S]*?\n  \}\n  function formatNumber/);
if (!match) throw new Error("Не удалось найти parseNumber в js/app.js");

const context = vm.createContext({});
vm.runInContext(`${match[0].replace(/\n  function formatNumber$/, "")}\nthis.parseNumber = parseNumber;`, context);

const cases = [
  ["0,5", 0.5],
  ["50%", 0.5],
  ["7/14", 0.5],
  ["9/15", 0.6],
  ["9\\15", 0.6],
  ["9∕15", 0.6],
  ["1/7", 1 / 7],
  [" 3 / 5 ", 0.6]
];

for (const [input, expected] of cases) {
  const actual = context.parseNumber(input);
  if (Math.abs(actual - expected) > 1e-12) throw new Error(`${input}: получено ${actual}, ожидалось ${expected}`);
  console.log(`OK  ${input} = ${actual}`);
}

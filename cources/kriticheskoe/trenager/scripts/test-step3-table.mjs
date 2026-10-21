import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
const match = source.match(/function parseNumber\(raw\) \{[\s\S]*?\n  \}\n  function tableCellLabel/);
if (!match) throw new Error("Не удалось извлечь функции разбора таблицы из js/app.js");

const context = vm.createContext({});
vm.runInContext(`${match[0].replace(/\n  function tableCellLabel$/, "")}\nthis.parseTableCell = parseTableCell;`, context);

const countTable = { unit: "count", allowUnknown: false };
const unknownTable = { unit: "count", allowUnknown: true };
const probabilityTable = { unit: "probability", allowUnknown: false };
const cases = [
  ["пустое значение", "", countTable, "empty", null],
  ["явный ноль", "0", countTable, "number", 0],
  ["целое количество", "8", countTable, "number", 8],
  ["процент вместо количества", "8%", countTable, "invalid", null],
  ["дробь вместо количества", "1/2", countTable, "invalid", null],
  ["недостаточно данных", "н/д", unknownTable, "unknown", null],
  ["дробная вероятность", "7/14", probabilityTable, "number", 0.5]
];

for (const [label, input, table, expectedKind, expectedValue] of cases) {
  const actual = context.parseTableCell(input, table);
  if (actual.kind !== expectedKind || (expectedValue !== null && Math.abs(actual.value - expectedValue) > 1e-12)) throw new Error(`${label}: получено ${JSON.stringify(actual)}`);
  console.log(`OK  ${label}: ${actual.kind}${actual.value === null ? "" : ` ${actual.value}`}`);
}

const benchmark = JSON.parse(fs.readFileSync(path.join(root, "exercises", "demo-software-sale.json"), "utf8"));
const step = benchmark.steps[2];
const expected = [8, 4, 12, 0, 88, 88, 8, 92, 100];
const actual = ["r1c1", "r1c2", "r1c3", "r2c1", "r2c2", "r2c3", "r3c1", "r3c2", "r3c3"].map((key) => step.table.expectedCells[key]);
if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`Эталонная таблица повреждена: ${actual.join(", ")}`);
if (step.followUpQuestions.length !== 6) throw new Error("В эталонном упражнении должно быть шесть отдельных вопросов");
console.log("OK  эталон 100 программ: 9 ячеек и 6 вопросов");

const exerciseFiles = fs.readdirSync(path.join(root, "exercises")).filter((file) => file.endsWith(".json") && file !== "index.json");
for (const file of exerciseFiles) {
  const exercise = JSON.parse(fs.readFileSync(path.join(root, "exercises", file), "utf8"));
  if (exercise.steps[2].followUpQuestions.length < 4) throw new Error(`${file}: нужно не меньше четырёх вопросов к таблице`);
}
console.log(`OK  во всех ${exerciseFiles.length} упражнениях не меньше 4 вопросов к таблице`);

const memory = new Map();
const storageContext = vm.createContext({
  window: {},
  console,
  localStorage: {
    getItem: (key) => memory.has(key) ? memory.get(key) : null,
    setItem: (key, value) => memory.set(key, value),
    removeItem: (key) => memory.delete(key)
  }
});
vm.runInContext(fs.readFileSync(path.join(root, "js", "storage.js"), "utf8"), storageContext);
const progress = storageContext.window.CTStorage.loadProgress(benchmark);
progress.answers.probability = { questionsVisible: true, tableCells: { r1c1: "8" }, followUps: {} };
storageContext.window.CTStorage.saveProgress(progress);
const restored = storageContext.window.CTStorage.loadProgress(benchmark);
if (!restored.answers.probability.questionsVisible || restored.answers.probability.tableCells.r1c1 !== "8") throw new Error("Состояние раскрытых вопросов и ответы шага 3 не восстановились");
if (Object.hasOwn(restored, "mode")) throw new Error("Режим проверки не должен сохраняться в прогрессе");
console.log("OK  localStorage восстанавливает раскрытые вопросы и ответы, но не режим проверки");

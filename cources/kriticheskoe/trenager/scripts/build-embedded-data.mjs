import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const exerciseDirectory = path.join(root, "exercises");
const index = JSON.parse(fs.readFileSync(path.join(exerciseDirectory, "index.json"), "utf8"));
const difficultyOrder = { easy: 0, medium: 1, hard: 2 };
const exercises = index.exerciseFiles
  .map((file) => JSON.parse(fs.readFileSync(path.join(exerciseDirectory, file), "utf8")))
  .sort((a, b) => difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty]);
const output = `(function () {\n  "use strict";\n  window.CT_DEMOS = ${JSON.stringify(exercises, null, 2)};\n})();\n`;

fs.writeFileSync(path.join(root, "js", "data.js"), output, "utf8");
console.log(`Встроено упражнений: ${exercises.length}`);

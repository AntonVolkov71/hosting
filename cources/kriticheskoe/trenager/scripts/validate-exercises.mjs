import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const context = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync(path.join(root, "js", "validator.js"), "utf8"), context);

const exerciseDirectory = path.join(root, "exercises");
const files = fs.readdirSync(exerciseDirectory).filter((file) => file.endsWith(".json") && file !== "index.json");
let failed = false;

for (const file of files) {
  try {
    const exercise = JSON.parse(fs.readFileSync(path.join(exerciseDirectory, file), "utf8"));
    context.window.CTValidator.validateExercise(exercise);
    console.log(`OK  ${file}`);
  } catch (error) {
    failed = true;
    console.error(`ERR ${file}: ${error.message}`);
  }
}

const index = JSON.parse(fs.readFileSync(path.join(exerciseDirectory, "index.json"), "utf8"));
for (const file of index.exerciseFiles) {
  if (!files.includes(file)) {
    failed = true;
    console.error(`ERR index.json: не найден ${file}`);
  }
}

if (failed) process.exitCode = 1;
else console.log(`Проверено упражнений: ${files.length}`);

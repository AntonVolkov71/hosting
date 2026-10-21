import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const exerciseDirectory = path.join(root, "exercises");
const files = fs.readdirSync(exerciseDirectory).filter((file) => file.endsWith(".json") && file !== "index.json");

function findIntegerTotal(values) {
  for (let total = 1; total <= 10000; total += 1) {
    if (values.every((value) => Math.abs(value * total - Math.round(value * total)) < 1e-7)) return total;
  }
  throw new Error("Не удалось подобрать целочисленный размер выборки");
}

function formatPercent(value) { return `${Number((Number(value) * 100).toFixed(4)).toLocaleString("ru-RU")}%`; }
function extraTableQuestions(exerciseId, table) {
  const id = exerciseId.replace(/[^a-z0-9]+/gi, "_"); const cells = table.expectedCells;
  const secondGroupKnown = Number.isFinite(cells.r2c1) && Number.isFinite(cells.r2c3) && cells.r2c3 > 0;
  const overallKnown = Number.isFinite(cells.r3c1) && Number.isFinite(cells.r3c3) && cells.r3c3 > 0;
  if (exerciseId === "software-sale-security") return [
    {
      id: `${id}_second_group_probability`, type: "number", answerUnit: "probability",
      prompt: "Если тест признал программу безопасной, какова вероятность, что она действительно небезопасна?",
      answerFormatHint: "Ответ можно записать десятичным числом, процентом или дробью.",
      correctAnswer: cells.r2c1 / cells.r2c3, tolerance: 0.001,
      explanation: `Среди ${cells.r2c3} программ, признанных безопасными, действительно небезопасных было ${cells.r2c1}: ${cells.r2c1}/${cells.r2c3} = ${formatPercent(cells.r2c1 / cells.r2c3)}.`
    },
    {
      id: `${id}_overall_probability`, type: "number", answerUnit: "probability",
      prompt: "Какова вероятность, что случайно выбранная программа действительно небезопасна?",
      answerFormatHint: "Ответ можно записать десятичным числом, процентом или дробью.",
      correctAnswer: cells.r3c1 / cells.r3c3, tolerance: 0.001,
      explanation: `Среди всех ${cells.r3c3} программ действительно небезопасных было ${cells.r3c1}: ${cells.r3c1}/${cells.r3c3} = ${formatPercent(cells.r3c1 / cells.r3c3)}.`
    }
  ];
  if (secondGroupKnown && overallKnown) return [
    {
      id: `${id}_second_group_probability`,
      type: "number",
      answerUnit: "probability",
      prompt: `В группе «${table.rowLabels[1]}» какова вероятность события «${table.columnLabels[0]}»?`,
      answerFormatHint: "Ответ можно записать десятичным числом, процентом или дробью.",
      correctAnswer: cells.r2c1 / cells.r2c3,
      tolerance: 0.001,
      explanation: `Знаменатель — итог строки «${table.rowLabels[1]}»: ${cells.r2c1}/${cells.r2c3} = ${formatPercent(cells.r2c1 / cells.r2c3)}.`
    },
    {
      id: `${id}_overall_probability`,
      type: "number",
      answerUnit: "probability",
      prompt: `Какова вероятность события «${table.columnLabels[0]}» среди всех наблюдений?`,
      answerFormatHint: "Ответ можно записать десятичным числом, процентом или дробью.",
      correctAnswer: cells.r3c1 / cells.r3c3,
      tolerance: 0.001,
      explanation: `Знаменатель — общий итог таблицы: ${cells.r3c1}/${cells.r3c3} = ${formatPercent(cells.r3c1 / cells.r3c3)}.`
    }
  ];
  return [
    {
      id: `${id}_first_group_share`,
      type: "number",
      answerUnit: "probability",
      prompt: `Какова доля группы «${table.rowLabels[0]}» среди всех наблюдений?`,
      answerFormatHint: "Ответ можно записать десятичным числом, процентом или дробью.",
      correctAnswer: cells.r1c3 / cells.r3c3,
      tolerance: 0.001,
      explanation: `Знаменатель — общий итог таблицы: ${cells.r1c3}/${cells.r3c3} = ${formatPercent(cells.r1c3 / cells.r3c3)}.`
    },
    {
      id: `${id}_second_group_count`,
      type: "number",
      answerUnit: "count",
      prompt: `Сколько наблюдений относится к группе «${table.rowLabels[1]}»?`,
      answerFormatHint: "Введите количество из итога строки.",
      correctAnswer: cells.r2c3,
      tolerance: 0.001,
      explanation: `Ответ берётся из итога строки «${table.rowLabels[1]}»: ${cells.r2c3}.`
    }
  ];
}
function humanizeProbabilityNote(note) {
  let match = note.match(/^P\((.+?) \| (.+?)\) = ([0-9.]+)\.$/);
  if (match) return `Из текста: среди группы «${match[2]}» событие «${match[1]}» встречается в ${formatPercent(match[3])} случаев.`;
  match = note.match(/^P\((.+?)\) = ([0-9.]+)\.$/);
  if (match) return `Из текста: к группе «${match[1]}» относятся ${formatPercent(match[2])} наблюдений.`;
  return note;
}

function countCells(problem) {
  const core = [problem.correctCells.r1c1, problem.correctCells.r1c2, problem.correctCells.r2c1, problem.correctCells.r2c2];
  const total = findIntegerTotal(core);
  const [a, b, c, d] = core.map((value) => Math.round(value * total));
  return {
    total,
    expectedCells: {
      r1c1: a, r1c2: b, r1c3: a + b,
      r2c1: c, r2c2: d, r2c3: c + d,
      r3c1: a + c, r3c2: b + d, r3c3: total
    }
  };
}

function genericStep(step, exercise) {
  const problem = step.problems[0];
  const { total, expectedCells } = countCells(problem);
  return {
    type: "probability",
    title: "Шаг 3. Таблица и вопросы",
    prompt: "Заполните все девять ячеек таблицы. После заполнения последней ячейки вопросы появятся под ней автоматически.",
    table: {
      unit: "count",
      unitLabel: "Количество наблюдений",
      context: exercise.passage,
      instructions: `Введите количества, а не проценты. Заполните все девять ячеек, включая итоги. Всего наблюдений: ${total}.`,
      rowLabels: problem.rowLabels,
      columnLabels: problem.columnLabels,
      expectedCells,
      tolerance: 0.001,
      allowUnknown: false,
      sourceNotes: [
        ...problem.givens,
        `Размер выборки для таблицы — ${total} наблюдений. Значения в строках и столбцах выводятся из указанных в тексте долей, а итоги проверяются сложением.`
      ]
    },
    followUpQuestions: [
      {
        id: `${problem.id}_probability`,
        type: "number",
        answerUnit: "probability",
        prompt: problem.question,
        answerFormatHint: problem.answerFormatHint,
        correctAnswer: problem.correctProbability,
        tolerance: problem.tolerance,
        explanation: `Знаменатель — итог строки «${problem.rowLabels[0]}», потому что условие вопроса ограничивает расчёт этой группой.`
      },
      {
        id: `${problem.id}_verdict`,
        type: "verdict",
        prompt: `Поддерживается ли вывод: «${problem.claim}»?`,
        options: problem.verdictOptions,
        correctOptionId: problem.correctVerdict,
        explanationPrompt: problem.explanationPrompt,
        referenceText: problem.referenceText,
        rubric: problem.rubric,
        formalTextChecks: problem.formalTextChecks
      },
      ...extraTableQuestions(exercise.id, { rowLabels: problem.rowLabels, columnLabels: problem.columnLabels, expectedCells })
    ]
  };
}

function benchmarkStep(exercise) {
  exercise.passage = exercise.passage.replace(
    /А: Что с безопасностью\?[\s\S]*?Б: Немаленькая, но в 10% случаев эксперты ошибались\./,
    "А: Насколько надёжна ваша система проверки программного обеспечения?\nБ: За последний год мы проверили 100 программ. Позже выяснилось, что 8 из них действительно имели серьёзные уязвимости.\nА: А сколько программ система признала небезопасными?\nБ: Всего 12. Но самое важное — за весь год не было ни одного случая, когда система признала безопасной программу, которая в действительности имела серьёзные уязвимости.\nА: Значит, если система признала программу небезопасной, вероятность того, что она действительно небезопасна, практически 100%?\nБ: Разумеется. Мы ведь не пропустили ни одной опасной программы."
  );
  return {
    type: "probability",
    title: "Шаг 3. Таблица и вопросы",
    prompt: "Заполните все девять ячеек таблицы. После заполнения последней ячейки вопросы появятся под ней автоматически.",
    table: {
      unit: "count",
      unitLabel: "Количество программ",
      context: "А: Насколько надёжна ваша система проверки программного обеспечения?\nБ: За последний год мы проверили 100 программ. Позже выяснилось, что 8 из них действительно имели серьёзные уязвимости.\nА: А сколько программ система признала небезопасными?\nБ: Всего 12. Но самое важное — за весь год не было ни одного случая, когда система признала безопасной программу, которая в действительности имела серьёзные уязвимости.\nА: Значит, если система признала программу небезопасной, вероятность того, что она действительно небезопасна, практически 100%?\nБ: Разумеется. Мы ведь не пропустили ни одной опасной программы.",
      instructions: "Вводите количество программ, а не проценты. Заполните все девять ячеек, включая итоги.",
      rowLabels: ["Тест: небезопасна", "Тест: безопасна"],
      columnLabels: ["Действительно небезопасна", "Действительно безопасна"],
      expectedCells: {
        r1c1: 8, r1c2: 4, r1c3: 12,
        r2c1: 0, r2c2: 88, r2c3: 88,
        r3c1: 8, r3c2: 92, r3c3: 100
      },
      tolerance: 0.001,
      allowUnknown: false,
      sourceNotes: [
        "«Проверили 100 программ» даёт общий итог 100.",
        "«8 из них действительно имели серьёзные уязвимости» даёт итог 8 действительно небезопасных программ.",
        "«Всего 12» система признала небезопасными — итог первой строки равен 12.",
        "«Не было ни одного случая, когда система признала безопасной [действительно небезопасную] программу» означает 0 в ячейке ложноотрицательных результатов.",
        "Все 8 небезопасных программ обнаружены; среди 12 признанных небезопасными остальные 4 действительно безопасны. Остальные значения получаются вычитанием и сложением."
      ]
    },
    followUpQuestions: [
      {
        id: "unsafe_if_flagged",
        type: "number",
        answerUnit: "probability",
        prompt: "Если система признала программу небезопасной, какова вероятность того, что она действительно небезопасна?",
        answerFormatHint: "Ответ можно записать как дробь, десятичное число или процент.",
        correctAnswer: 2 / 3,
        tolerance: 0.001,
        explanation: "Условие ограничивает нас 12 программами, которые тест признал небезопасными. Из них действительно небезопасны 8, поэтому ответ 8/12 = 2/3 ≈ 66,7%."
      },
      {
        id: "miss_if_unsafe",
        type: "number",
        answerUnit: "probability",
        prompt: "Какова вероятность, что система признает действительно небезопасную программу безопасной?",
        answerFormatHint: "Ответ можно записать как дробь, десятичное число или процент.",
        correctAnswer: 0,
        tolerance: 0.001,
        explanation: "Знаменатель — 8 действительно небезопасных программ. Ни одну из них тест не признал безопасной: 0/8 = 0%."
      },
      {
        id: "speaker_verdict",
        type: "verdict",
        prompt: "Прав ли собеседник, утверждая, что отсутствие пропущенных опасных программ доказывает практически стопроцентную вероятность действительной опасности при положительном тесте?",
        options: [
          { id: "supported", label: "Да" },
          { id: "not_supported", label: "Нет" },
          { id: "insufficient_data", label: "Недостаточно данных" }
        ],
        correctOptionId: "not_supported",
        explanationPrompt: "Объясните, какие две условные вероятности перепутаны.",
        referenceText: "Нет. Отсутствие пропусков показывает P(тест обнаружил опасность | программа опасна) = 100%. Но собеседник спрашивает P(программа опасна | тест обнаружил опасность) = 8/12 ≈ 66,7%. Это разные условные вероятности.",
        rubric: [
          { id: "directions", text: "Различены направления условной вероятности." },
          { id: "calculation", text: "Использован расчёт 8/12." }
        ],
        formalTextChecks: []
      },
      {
        id: "false_alarm_if_safe",
        type: "number",
        answerUnit: "probability",
        prompt: "Какова вероятность, что тест назовёт действительно безопасную программу небезопасной?",
        answerFormatHint: "Ответ можно записать как дробь, десятичное число или процент.",
        correctAnswer: 4 / 92,
        tolerance: 0.001,
        explanation: "Условие фиксирует 92 действительно безопасные программы, поэтому знаменатель равен 92. Ложных тревог было 4: 4/92 ≈ 4,35%."
      },
      ...extraTableQuestions(exercise.id, {
        rowLabels: ["Тест: небезопасна", "Тест: безопасна"],
        columnLabels: ["Действительно небезопасна", "Действительно безопасна"],
        expectedCells: { r1c1: 8, r1c2: 4, r1c3: 12, r2c1: 0, r2c2: 88, r2c3: 88, r3c1: 8, r3c2: 92, r3c3: 100 }
      })
    ]
  };
}

for (const file of files) {
  const filePath = path.join(exerciseDirectory, file);
  const exercise = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (exercise.schemaVersion === 2) {
    const table = exercise.steps[2].table; const contextWasMissing = !table.context;
    if (exercise.id !== "software-sale-security") {
      exercise.passage = exercise.passage.replace(/\n\nДля таблицы (?:используйте те же данные в выборке из \d+ наблюдений|возьмите \d+ наблюдений: \d+ относятся к группе «[^»]+», остальные \d+ — к группе «[^»]+»)\./, "").trim();
      if (contextWasMissing) {
        const share = Number((table.expectedCells.r1c3 / table.expectedCells.r3c3 * 100).toFixed(4));
        const shareText = `${String(share).replace(".", ",")}%`;
        table.context = exercise.passage.includes(shareText) || exercise.passage.includes(`${share}%`) ? exercise.passage : `${exercise.passage}\n\nГруппа «${table.rowLabels[0]}» составляет ${shareText} выборки.`;
      }
      table.sourceNotes = table.sourceNotes.map(humanizeProbabilityNote);
    } else if (contextWasMissing) {
      const match = exercise.passage.match(/А: Насколько надёжна ваша система проверки программного обеспечения\?[\s\S]*?Б: Разумеется\. Мы ведь не пропустили ни одной опасной программы\./);
      table.context = match?.[0] || exercise.passage;
    }
    if (contextWasMissing) exercise.revision += 1;
    exercise.steps[2].followUpQuestions.filter((question) => question.type === "number").forEach((question) => {
      question.answerUnit ||= "probability";
      question.answerFormatHint = question.answerFormatHint.replace(/\s*В (?:ячейках )?таблице.*$/i, "");
      const formula = question.prompt.match(/^Какова P\((.+?) \| (.+?)\)\?$/); if (formula) question.prompt = `В группе «${formula[2]}» какова вероятность события «${formula[1]}»?`;
    });
    const existingQuestionIds = new Set(exercise.steps[2].followUpQuestions.map((question) => question.id));
    extraTableQuestions(exercise.id, table).forEach((question) => { if (!existingQuestionIds.has(question.id)) exercise.steps[2].followUpQuestions.push(question); });
    fs.writeFileSync(filePath, `${JSON.stringify(exercise, null, 2)}\n`, "utf8");
    console.log(`Нормализовано: ${file}`);
    continue;
  }
  if (exercise.schemaVersion !== 1) continue;
  exercise.schemaVersion = 2;
  exercise.revision += 1;
  exercise.steps[2] = exercise.id === "software-sale-security" ? benchmarkStep(exercise) : genericStep(exercise.steps[2], exercise);
  fs.writeFileSync(filePath, `${JSON.stringify(exercise, null, 2)}\n`, "utf8");
  console.log(`Обновлено: ${file}`);
}

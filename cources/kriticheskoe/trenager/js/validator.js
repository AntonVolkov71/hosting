(function () {
  "use strict";

  const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const innerIdPattern = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;

  function fail(path, message) { throw new Error(`${path}: ${message}`); }
  function object(value, path) { if (!value || typeof value !== "object" || Array.isArray(value)) fail(path, "ожидался объект"); }
  function string(value, path) { if (typeof value !== "string" || !value.trim()) fail(path, "ожидался непустой текст"); }
  function array(value, path, min = 0) { if (!Array.isArray(value) || value.length < min) fail(path, `ожидался массив (не менее ${min})`); }
  function idsUnique(items, path) {
    const seen = new Set();
    items.forEach((item, index) => {
      object(item, `${path}[${index}]`); string(item.id, `${path}[${index}].id`);
      if (!innerIdPattern.test(item.id)) fail(`${path}[${index}].id`, "недопустимый формат id");
      if (seen.has(item.id)) fail(`${path}[${index}].id`, `повтор id «${item.id}»`);
      seen.add(item.id);
    });
    return seen;
  }

  function validateExercise(value) {
    object(value, "$ ");
    if (value.schemaVersion !== 2) fail("$.schemaVersion", `ожидалась версия 2, получено ${String(value.schemaVersion)}`);
    string(value.id, "$.id"); if (!idPattern.test(value.id)) fail("$.id", "используйте строчные латинские буквы, цифры и дефисы");
    if (!Number.isInteger(value.revision) || value.revision < 1) fail("$.revision", "ожидалось целое число от 1");
    string(value.title, "$.title");
    if (!["easy", "medium", "hard"].includes(value.difficulty)) fail("$.difficulty", "допустимы easy, medium или hard");
    array(value.tags, "$.tags"); object(value.source, "$.source"); string(value.instructions, "$.instructions"); string(value.passage, "$.passage");
    array(value.steps, "$.steps", 3); if (value.steps.length !== 3) fail("$.steps", "должно быть ровно три шага");
    const expectedTypes = ["causality", "fallacies", "probability"];
    value.steps.forEach((step, index) => { object(step, `$.steps[${index}]`); if (step.type !== expectedTypes[index]) fail(`$.steps[${index}].type`, `ожидалось «${expectedTypes[index]}»`); });

    const causality = value.steps[0];
    array(causality.claims, "$.steps[0].claims", 1); array(causality.methods, "$.steps[0].methods", 1);
    const claimIds = idsUnique(causality.claims, "$.steps[0].claims"); const methodIds = idsUnique(causality.methods, "$.steps[0].methods");
    array(causality.expectedClaimIds, "$.steps[0].expectedClaimIds", 1);
    causality.expectedClaimIds.forEach((id, i) => { if (!claimIds.has(id)) fail(`$.steps[0].expectedClaimIds[${i}]`, `неизвестный id «${id}»`); });
    object(causality.expectedMethodIdsByClaim, "$.steps[0].expectedMethodIdsByClaim");
    Object.entries(causality.expectedMethodIdsByClaim).forEach(([claimId, ids]) => {
      if (!claimIds.has(claimId)) fail("$.steps[0].expectedMethodIdsByClaim", `неизвестное утверждение «${claimId}»`);
      array(ids, `$.steps[0].expectedMethodIdsByClaim.${claimId}`, 1);
      ids.forEach((id) => { if (!methodIds.has(id)) fail(`$.steps[0].expectedMethodIdsByClaim.${claimId}`, `неизвестный метод «${id}»`); });
    });
    string(causality.explanationPrompt, "$.steps[0].explanationPrompt"); string(causality.referenceText, "$.steps[0].referenceText"); array(causality.rubric, "$.steps[0].rubric", 1);

    const fallacies = value.steps[1]; array(fallacies.cases, "$.steps[1].cases", 1); idsUnique(fallacies.cases, "$.steps[1].cases");
    fallacies.cases.forEach((item, i) => { array(item.options, `$.steps[1].cases[${i}].options`, 2); const optionIds = idsUnique(item.options, `$.steps[1].cases[${i}].options`); if (!optionIds.has(item.correctOptionId)) fail(`$.steps[1].cases[${i}].correctOptionId`, "нет такого варианта"); string(item.explanation, `$.steps[1].cases[${i}].explanation`); });

    const probability = value.steps[2];
    object(probability.table, "$.steps[2].table");
    const table = probability.table;
    if (!["count", "probability"].includes(table.unit)) fail("$.steps[2].table.unit", "допустимы count или probability");
    string(table.unitLabel, "$.steps[2].table.unitLabel"); string(table.context, "$.steps[2].table.context"); string(table.instructions, "$.steps[2].table.instructions");
    array(table.rowLabels, "$.steps[2].table.rowLabels", 2); array(table.columnLabels, "$.steps[2].table.columnLabels", 2);
    if (table.rowLabels.length !== 2 || table.columnLabels.length !== 2) fail("$.steps[2].table", "у таблицы должно быть по две строки и два столбца данных");
    if (typeof table.allowUnknown !== "boolean") fail("$.steps[2].table.allowUnknown", "ожидалось логическое значение");
    if (!(table.tolerance > 0 && table.tolerance <= .1)) fail("$.steps[2].table.tolerance", "ожидалось число больше 0 и не больше 0.1");
    object(table.expectedCells, "$.steps[2].table.expectedCells");
    const cellKeys = ["r1c1", "r1c2", "r1c3", "r2c1", "r2c2", "r2c3", "r3c1", "r3c2", "r3c3"];
    cellKeys.forEach((key) => {
      const n = table.expectedCells[key];
      if (n === null && table.allowUnknown) return;
      if (typeof n !== "number" || !Number.isFinite(n) || n < 0) fail(`$.steps[2].table.expectedCells.${key}`, "ожидалось неотрицательное число");
      if (table.unit === "probability" && n > 1) fail(`$.steps[2].table.expectedCells.${key}`, "для вероятности ожидалось число не больше 1");
    });
    if (!cellKeys.some((key) => table.expectedCells[key] === null)) {
      const c = table.expectedCells; const close = (a, b) => Math.abs(a - b) <= table.tolerance;
      if (!close(c.r1c1 + c.r1c2, c.r1c3) || !close(c.r2c1 + c.r2c2, c.r2c3) || !close(c.r1c1 + c.r2c1, c.r3c1) || !close(c.r1c2 + c.r2c2, c.r3c2) || !close(c.r1c3 + c.r2c3, c.r3c3) || !close(c.r3c1 + c.r3c2, c.r3c3)) fail("$.steps[2].table.expectedCells", "итоги таблицы не согласованы с центральными ячейками");
    }
    array(table.sourceNotes, "$.steps[2].table.sourceNotes", 1); table.sourceNotes.forEach((note, i) => string(note, `$.steps[2].table.sourceNotes[${i}]`));
    array(probability.followUpQuestions, "$.steps[2].followUpQuestions", 1); idsUnique(probability.followUpQuestions, "$.steps[2].followUpQuestions");
    probability.followUpQuestions.forEach((question, i) => {
      const path = `$.steps[2].followUpQuestions[${i}]`; string(question.prompt, `${path}.prompt`);
      if (question.type === "number") {
        if (!["count", "probability"].includes(question.answerUnit)) fail(`${path}.answerUnit`, "допустимы count или probability");
        string(question.answerFormatHint, `${path}.answerFormatHint`); string(question.explanation, `${path}.explanation`);
        if (typeof question.correctAnswer !== "number" || !Number.isFinite(question.correctAnswer)) fail(`${path}.correctAnswer`, "ожидалось число");
        if (!(question.tolerance > 0 && question.tolerance <= .1)) fail(`${path}.tolerance`, "ожидалось число больше 0 и не больше 0.1");
      } else if (question.type === "verdict") {
        array(question.options, `${path}.options`, 2); const optionIds = idsUnique(question.options, `${path}.options`); if (!optionIds.has(question.correctOptionId)) fail(`${path}.correctOptionId`, "нет такого варианта");
        string(question.explanationPrompt, `${path}.explanationPrompt`); string(question.referenceText, `${path}.referenceText`); array(question.rubric, `${path}.rubric`, 1); array(question.formalTextChecks, `${path}.formalTextChecks`);
      } else fail(`${path}.type`, "допустимы number или verdict");
    });
    return value;
  }

  window.CTValidator = { validateExercise };
})();

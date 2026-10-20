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
    if (value.schemaVersion !== 1) fail("$.schemaVersion", `ожидалась версия 1, получено ${String(value.schemaVersion)}`);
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

    const probability = value.steps[2]; array(probability.problems, "$.steps[2].problems", 1); idsUnique(probability.problems, "$.steps[2].problems");
    probability.problems.forEach((problem, i) => {
      const path = `$.steps[2].problems[${i}]`; array(problem.rowLabels, `${path}.rowLabels`, 2); array(problem.columnLabels, `${path}.columnLabels`, 2);
      if (problem.rowLabels.length !== 2 || problem.columnLabels.length !== 2) fail(path, "у таблицы должно быть по две строки и два столбца данных");
      object(problem.correctCells, `${path}.correctCells`); ["r1c1", "r1c2", "r2c1", "r2c2"].forEach((key) => { const n = problem.correctCells[key]; if (typeof n !== "number" || n < 0 || n > 1) fail(`${path}.correctCells.${key}`, "ожидалось число от 0 до 1"); });
      const sum = Object.values(problem.correctCells).reduce((a, b) => a + b, 0); if (Math.abs(sum - 1) > Math.max(problem.tolerance || 0, .000001)) fail(`${path}.correctCells`, `сумма равна ${sum}, а должна быть 1`);
      if (!(problem.tolerance > 0 && problem.tolerance <= .1)) fail(`${path}.tolerance`, "ожидалось число больше 0 и не больше 0.1");
      string(problem.answerFormatHint, `${path}.answerFormatHint`); if (!(problem.correctProbability >= 0 && problem.correctProbability <= 1)) fail(`${path}.correctProbability`, "ожидалось число от 0 до 1");
      array(problem.verdictOptions, `${path}.verdictOptions`, 2); const verdictIds = idsUnique(problem.verdictOptions, `${path}.verdictOptions`); if (!verdictIds.has(problem.correctVerdict)) fail(`${path}.correctVerdict`, "нет такого варианта");
      string(problem.referenceText, `${path}.referenceText`); array(problem.rubric, `${path}.rubric`, 1); array(problem.formalTextChecks, `${path}.formalTextChecks`);
    });
    return value;
  }

  window.CTValidator = { validateExercise };
})();

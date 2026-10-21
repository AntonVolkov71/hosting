(function () {
  "use strict";
  const { validateExercise } = window.CTValidator;
  const store = window.CTStorage;
  const difficultyNames = { easy: "Лёгкий", medium: "Средний", hard: "Сложный" };
  const stepNames = ["Причинность", "Ошибки", "Вероятности"];
  const tableKeys = ["r1c1", "r1c2", "r1c3", "r2c1", "r2c2", "r2c3", "r3c1", "r3c2", "r3c3"];
  const builtInExercises = window.CT_DEMOS.map(validateExercise);
  const state = { exercises: builtInExercises, selectedId: builtInExercises[0].id, difficulty: "all", mode: "reference", progress: null, stats: store.loadStats(), saveTimer: null };

  const el = Object.fromEntries(["exercise-list", "exercise-count", "exercise-header", "step-nav", "step-form", "feedback", "prev-step", "next-step", "check-step", "load-messages", "difficulty-filter", "stats-summary", "reset-current", "reset-all", "confirm-dialog", "dialog-title", "dialog-text", "mode-help"].map((id) => [id, document.getElementById(id)]));
  const currentExercise = () => state.exercises.find((item) => item.id === state.selectedId);
  const currentStep = () => currentExercise().steps[state.progress.currentStep];
  const answerFor = (type) => (state.progress.answers[type] ||= {});
  const node = (tag, className, text) => { const item = document.createElement(tag); if (className) item.className = className; if (text !== undefined) item.textContent = text; return item; };
  const clear = (target) => target.replaceChildren();

  function initializeProgress() {
    state.progress = store.loadProgress(currentExercise());
    state.stats.byExercise[state.selectedId] ||= { started: false, attempts: 0, bestStructured: null, worstStructured: null, lastStructured: null, completed: false, byStep: {} };
    state.stats.byExercise[state.selectedId].byStep ||= {};
  }

  function renderAll() { renderList(); renderHeader(); renderStepNav(); renderStep(); renderStats(); }
  function renderList() {
    clear(el["exercise-list"]);
    const filtered = state.exercises.filter((item) => state.difficulty === "all" || item.difficulty === state.difficulty);
    el["exercise-count"].textContent = `(${filtered.length})`;
    if (!filtered.length) el["exercise-list"].append(node("p", "tag", "На этом уровне пока нет упражнений."));
    filtered.forEach((exercise) => {
      const button = node("button", `exercise-item${exercise.id === state.selectedId ? " is-active" : ""}`); button.type = "button";
      button.append(node("strong", "", exercise.title));
      const meta = node("small"); meta.append(node("i", `difficulty-dot ${exercise.difficulty}`), document.createTextNode(difficultyNames[exercise.difficulty]));
      const progress = store.loadProgress(exercise); const exerciseStats = state.stats.byExercise[exercise.id]; const stepResults = Object.values(exerciseStats?.byStep || {}); const correct = stepResults.reduce((sum, result) => sum + (result.correct || 0), 0); const total = stepResults.reduce((sum, result) => sum + (result.total || 0), 0); const resultText = total ? ` · ✓ ${correct} · ✕ ${total - correct}` : ""; meta.append(node("span", "mini-progress", `${progress.completedSteps.length}/3 шага${resultText}`)); button.append(meta);
      button.addEventListener("click", () => selectExercise(exercise.id)); el["exercise-list"].append(button);
    });
  }
  function renderHeader() {
    const exercise = currentExercise(); clear(el["exercise-header"]); const meta = node("div", "exercise-header__meta");
    meta.append(node("span", "pill", difficultyNames[exercise.difficulty]), ...exercise.tags.map((tag) => node("span", "tag", `#${tag}`)));
    el["exercise-header"].append(meta, node("h2", "", exercise.title), node("p", "", exercise.instructions));
    if (state.progress.currentStep !== 2) el["exercise-header"].append(node("p", "passage", exercise.passage));
    if (state.progress.revisionWarning) el["exercise-header"].append(node("p", "message message--error", "Упражнение обновилось. Старый черновик не загружен, чтобы ответы не перепутались."));
  }
  function renderStepNav() {
    clear(el["step-nav"]); currentExercise().steps.forEach((step, index) => {
      const button = node("button", `step-tab${index === state.progress.currentStep ? " is-active" : ""}${state.progress.completedSteps.includes(index) ? " is-complete" : ""}`); button.type = "button";
      button.append(node("span", "", `Шаг ${index + 1}`), node("strong", "", stepNames[index])); button.addEventListener("click", () => changeStep(index)); el["step-nav"].append(button);
    });
  }
  function renderStep() {
    clear(el["step-form"]); hideFeedback(); const step = currentStep(); el["step-form"].classList.toggle("step-card--probability", step.type === "probability"); el["step-form"].append(node("h3", "", step.title), node("p", "step-intro", step.prompt));
    if (step.type === "causality") renderCausality(step); if (step.type === "fallacies") renderFallacies(step); if (step.type === "probability") renderProbability(step);
    const questionsVisible = step.type === "probability" && !!answerFor("probability").questionsVisible;
    el["check-step"].textContent = step.type !== "probability" ? "Проверить шаг" : questionsVisible ? "Проверить таблицу и вопросы" : "Проверить таблицу";
    el["prev-step"].disabled = state.progress.currentStep === 0; el["next-step"].disabled = state.progress.currentStep === 2;
  }

  function labeledChoice(type, name, value, labelText, checked) {
    const label = node("label", "choice"); const input = document.createElement("input"); input.type = type; input.name = name; input.value = value; input.checked = !!checked;
    label.append(input, node("span", "", labelText)); return label;
  }
  function renderCausality(step) {
    const answer = answerFor("causality"); answer.claimIds ||= []; answer.methodsByClaim ||= {};
    const claims = node("fieldset", "question-block"); claims.append(node("legend", "", "Какие фразы содержат причинный вывод?"));
    step.claims.forEach((claim) => {
      const choice = labeledChoice("checkbox", "claim", claim.id, claim.label, answer.claimIds.includes(claim.id)); claims.append(choice);
      const methods = node("div", "method-box"); methods.hidden = !answer.claimIds.includes(claim.id); methods.dataset.claim = claim.id; methods.append(node("p", "", "Как это проверить?"));
      step.methods.forEach((method) => methods.append(labeledChoice("checkbox", `method-${claim.id}`, method.id, method.label, (answer.methodsByClaim[claim.id] || []).includes(method.id)))); claims.append(methods);
    });
    el["step-form"].append(claims);
  }
  function renderFallacies(step) {
    const answer = answerFor("fallacies"); answer.selections ||= {};
    step.cases.forEach((item, index) => { const box = node("fieldset", "case"); box.append(node("legend", "question-title", `Ситуация ${index + 1}`), node("blockquote", "", `«${item.quote}»`)); item.options.forEach((option) => box.append(labeledChoice("radio", `case-${item.id}`, option.id, option.label, answer.selections[item.id] === option.id))); el["step-form"].append(box); });
  }
  function parseNumber(raw) {
    const clean = String(raw || "").trim().replace(/\s/g, "").replace(/,/g, ".");
    if (!clean) return null;
    const fraction = clean.match(/^([+-]?\d+(?:\.\d+)?)[\\/⁄∕]([+-]?\d+(?:\.\d+)?)$/);
    if (fraction) { const numerator = Number(fraction[1]); const denominator = Number(fraction[2]); return denominator !== 0 ? numerator / denominator : null; }
    const percent = clean.endsWith("%"); const numericText = percent ? clean.slice(0, -1) : clean;
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(numericText)) return null;
    const value = Number(numericText); return Number.isFinite(value) ? (percent ? value / 100 : value) : null;
  }
  function formatNumber(value) { return Number.isFinite(value) ? value.toLocaleString("ru-RU", { maximumFractionDigits: 4 }) : "—"; }
  function parseTableCell(raw, table) {
    const clean = String(raw ?? "").trim();
    if (!clean) return { kind: "empty", value: null };
    if (table.allowUnknown && /^(н\/?д|неизвестно|недостаточно данных)$/i.test(clean)) return { kind: "unknown", value: null };
    if (table.unit === "count") {
      const normalized = clean.replace(/\s/g, "").replace(/,/g, ".");
      if (!/^\d+(?:\.0+)?$/.test(normalized)) return { kind: "invalid", value: null };
      const value = Number(normalized); return Number.isSafeInteger(value) ? { kind: "number", value } : { kind: "invalid", value: null };
    }
    const value = parseNumber(clean);
    return value !== null && value >= 0 && value <= 1 ? { kind: "number", value } : { kind: "invalid", value: null };
  }
  function tableCellLabel(table, key) {
    const row = Number(key[1]) - 1; const col = Number(key[3]) - 1;
    const rowLabel = row === 2 ? "Итого" : table.rowLabels[row]; const columnLabel = col === 2 ? "Итого" : table.columnLabels[col];
    return `${rowLabel} — ${columnLabel}`;
  }
  function renderProbability(step) {
    const answer = answerFor("probability"); answer.tableCells ||= {}; answer.followUps ||= {};
    answer.questionsVisible ||= !!answer.tableChecked || tableKeys.every((key) => String(answer.tableCells[key] ?? "").trim());
    renderProbabilityTable(step, answer);
    renderProbabilityQuestions(step, answer);
  }
  function renderProbabilityTable(step, answer) {
    const box = node("section", "problem"); box.append(node("p", "substep-label", "Таблица"), node("h4", "", "Данные для таблицы"), node("p", "passage step-passage", step.table.context), node("h4", "table-task-title", "Заполните таблицу"), node("p", "table-instructions", step.table.instructions), node("p", "answer-unit", `Единица ввода: ${step.table.unitLabel}.`));
    const wrap = node("div", "table-wrap"); const table = node("table", "probability-table probability-table--editable"); const caption = node("caption", "visually-hidden", "Таблица сопряжённости. Все девять значений вводит пользователь."); table.append(caption);
    const head = document.createElement("tr"); head.append(node("th", "", ""), node("th", "", step.table.columnLabels[0]), node("th", "", step.table.columnLabels[1]), node("th", "", "Итого")); table.append(head);
    [0, 1, 2].forEach((row) => {
      const tr = document.createElement("tr"); tr.append(node("th", "", row === 2 ? "Итого" : step.table.rowLabels[row]));
      [0, 1, 2].forEach((col) => {
        const key = `r${row + 1}c${col + 1}`; const td = document.createElement("td"); if (row === 2 || col === 2) td.className = "total";
        const input = document.createElement("input"); input.className = "number-input"; input.inputMode = step.table.unit === "count" ? "numeric" : "decimal"; input.name = `table-${key}`; input.dataset.cell = key; input.value = answer.tableCells[key] ?? ""; input.placeholder = step.table.allowUnknown ? "число или н/д" : ""; input.setAttribute("aria-label", tableCellLabel(step.table, key)); td.append(input); tr.append(td);
      });
      table.append(tr);
    });
    wrap.append(table); box.append(wrap); el["step-form"].append(box);
  }
  function renderProbabilityQuestions(step, answer) {
    const section = node("section", "follow-up-section"); section.append(node("p", "substep-label", "Вопросы по таблице"), node("h4", "follow-up-title", "Ответьте по заполненной таблице"));
    section.hidden = !answer.questionsVisible;
    step.followUpQuestions.forEach((question, index) => {
      const saved = (answer.followUps[question.id] ||= {}); const box = node(question.type === "verdict" ? "fieldset" : "div", "case follow-up-question");
      const title = `${index + 1}. ${question.prompt}`;
      if (question.type === "number") {
        const label = node("label", "question-title", title); const hint = node("span", "answer-hint", question.answerFormatHint); const input = document.createElement("input"); input.className = "number-input"; input.inputMode = "text"; input.name = `followup-${question.id}`; input.dataset.question = question.id; input.dataset.role = "number"; input.value = saved.value ?? ""; label.append(hint, input); box.append(label);
      } else {
        box.append(node("legend", "question-title", title)); question.options.forEach((option) => box.append(labeledChoice("radio", `followup-${question.id}`, option.id, option.label, saved.verdict === option.id)));
      }
      section.append(box);
    });
    el["step-form"].append(section);
  }

  function collectAnswers() {
    const step = currentStep(); const form = el["step-form"];
    if (step.type === "causality") { const answer = answerFor(step.type); answer.claimIds = [...form.querySelectorAll('input[name="claim"]:checked')].map((x) => x.value); answer.methodsByClaim = {}; answer.claimIds.forEach((id) => { answer.methodsByClaim[id] = [...form.querySelectorAll(`input[name="method-${id}"]:checked`)].map((x) => x.value); }); }
    if (step.type === "fallacies") { const answer = answerFor(step.type); answer.selections = {}; step.cases.forEach((item) => { const selected = form.querySelector(`input[name="case-${item.id}"]:checked`); if (selected) answer.selections[item.id] = selected.value; }); }
    if (step.type === "probability") {
      const answer = answerFor(step.type); answer.tableCells ||= {}; answer.followUps ||= {};
      tableKeys.forEach((key) => { const input = form.querySelector(`[data-cell="${key}"]`); if (input) answer.tableCells[key] = input.value; });
      if (answer.questionsVisible) step.followUpQuestions.forEach((question) => {
        const saved = (answer.followUps[question.id] ||= {});
        if (question.type === "number") { const input = form.querySelector(`[data-question="${question.id}"][data-role="number"]`); if (input) saved.value = input.value; }
        else { const selected = form.querySelector(`input[name="followup-${question.id}"]:checked`); saved.verdict = selected?.value || ""; }
      });
    }
    touchAndSave();
  }
  function touchAndSave() { const now = new Date().toISOString(); state.progress.firstChangedAt ||= now; state.progress.lastChangedAt = now; state.stats.byExercise[state.selectedId].started = true; store.saveStats(state.stats); const progressToSave = state.progress; clearTimeout(state.saveTimer); state.saveTimer = setTimeout(() => { if (!store.saveProgress(progressToSave)) showMessage("Не удалось сохранить черновик: возможно, хранилище браузера недоступно.", true); }, 250); }

  const sameSet = (a, b) => a.length === b.length && a.every((value) => b.includes(value));
  const labelsForIds = (items, ids) => ids.map((id) => items.find((item) => item.id === id)?.label || id).join("; ");
  function probabilityTableResults(step) {
    const answer = answerFor(step.type); const results = [];
    tableKeys.forEach((key) => {
      const entered = parseTableCell(answer.tableCells?.[key], step.table); const expected = step.table.expectedCells[key]; const ok = expected === null ? entered.kind === "unknown" : entered.kind === "number" && Math.abs(entered.value - expected) <= step.table.tolerance;
      results.push({ label: tableCellLabel(step.table, key), ok, correctAnswer: expected === null ? "Недостаточно данных" : formatNumber(expected), cellKey: key, resultGroup: "table" });
    });
    return results;
  }
  function probabilityQuestionResults(step) {
    const answer = answerFor(step.type); const results = [];
    step.followUpQuestions.forEach((question) => {
      const saved = answer.followUps?.[question.id] || {};
      if (question.type === "number") { const parsed = question.answerUnit === "count" ? parseTableCell(saved.value, { unit: "count", allowUnknown: false }) : { kind: "number", value: parseNumber(saved.value) }; results.push({ label: question.prompt, ok: parsed.kind === "number" && parsed.value !== null && Math.abs(parsed.value - question.correctAnswer) <= question.tolerance, correctAnswer: formatNumber(question.correctAnswer), explanation: question.explanation, resultGroup: "questions" }); }
      else { const correct = question.options.find((option) => option.id === question.correctOptionId); results.push({ label: question.prompt, ok: saved.verdict === question.correctOptionId, correctAnswer: correct?.label || question.correctOptionId, explanation: question.referenceText, resultGroup: "questions" }); }
    });
    return results;
  }
  function structuredResults(step, includeProbabilityQuestions = false) {
    const results = [];
    if (step.type === "causality") { const answer = answerFor(step.type); results.push({ label: "Причинные утверждения", ok: sameSet(answer.claimIds || [], step.expectedClaimIds), correctAnswer: labelsForIds(step.claims, step.expectedClaimIds) }); step.expectedClaimIds.forEach((id) => results.push({ label: `Методы для «${step.claims.find((x) => x.id === id).label}»`, ok: sameSet(answer.methodsByClaim?.[id] || [], step.expectedMethodIdsByClaim[id] || []), correctAnswer: labelsForIds(step.methods, step.expectedMethodIdsByClaim[id] || []) })); }
    if (step.type === "fallacies") step.cases.forEach((item) => { const correct = item.options.find((option) => option.id === item.correctOptionId); results.push({ label: `Классификация: «${item.quote}»`, ok: answerFor(step.type).selections?.[item.id] === item.correctOptionId, correctAnswer: correct.label, explanation: item.explanation }); });
    if (step.type === "probability") {
      results.push(...probabilityTableResults(step));
      if (includeProbabilityQuestions) results.push(...probabilityQuestionResults(step));
    }
    return results;
  }
  function checkStep() {
    collectAnswers(); const step = currentStep(); const questionsVisible = step.type === "probability" && !!answerFor("probability").questionsVisible; const results = structuredResults(step, questionsVisible); const correct = results.filter((x) => x.ok).length; const score = results.length ? Math.round(correct / results.length * 100) : null;
    if ((step.type !== "probability" || questionsVisible) && !state.progress.completedSteps.includes(state.progress.currentStep)) state.progress.completedSteps.push(state.progress.currentStep);
    const stat = state.stats.byExercise[state.selectedId]; stat.attempts += 1; stat.completed = state.progress.completedSteps.length === 3;
    if (state.mode === "automatic") {
      stat.lastStructured = score; stat.bestStructured = Math.max(stat.bestStructured ?? 0, score ?? 0); stat.worstStructured = stat.worstStructured === null || stat.worstStructured === undefined ? score : Math.min(stat.worstStructured, score); stat.byStep ||= {};
      if (step.type === "probability") {
        const tableResults = results.filter((result) => result.resultGroup === "table"); const questionResults = results.filter((result) => result.resultGroup === "questions");
        stat.byStep.probability_table = { correct: tableResults.filter((result) => result.ok).length, total: tableResults.length };
        if (questionResults.length) stat.byStep.probability_questions = { correct: questionResults.filter((result) => result.ok).length, total: questionResults.length };
      } else stat.byStep[step.type] = { correct, total: results.length };
    }
    store.saveStats(state.stats); store.saveProgress(state.progress);
    renderStepNav(); renderList(); renderStats(); renderFeedback(step, results, score, step.type === "probability" ? (questionsVisible ? "combined" : "table-only") : null); el.feedback.focus();
  }
  function renderFeedback(step, results, score, probabilityMode = null) {
    clear(el.feedback); el.feedback.classList.add("is-visible");
    const allCorrect = results.length > 0 && results.every((result) => result.ok);
    if (step.type === "probability") results.filter((result) => result.resultGroup === "table").forEach((result) => { const input = result.cellKey ? el["step-form"].querySelector(`[data-cell="${result.cellKey}"]`) : null; if (input) { input.classList.toggle("is-correct", result.ok); input.classList.toggle("is-wrong", !result.ok); } });
    el.feedback.append(node("p", "eyebrow", state.mode === "reference" ? "Сравнение с эталоном" : "Результат"), node("h3", "", allCorrect ? "Ошибок нет" : "Где есть ошибки"), node("p", "", `Правильных ответов: ${results.filter((item) => item.ok).length} из ${results.length} (${score}%).`));
    const wrongResults = results.filter((result) => !result.ok);
    const list = node("ul", "result-list");
    wrongResults.forEach((result) => list.append(node("li", "result-bad", `✕ ${result.label}`)));
    if (wrongResults.length) el.feedback.append(list);
    const details = node("details", "answer-details"); const summary = node("summary", "", "Показать точный ответ"); const content = node("div", "answer-details__content"); details.append(summary, content); el.feedback.append(details);
    if (step.type === "probability") { appendTableReference(step, content); if (probabilityMode === "combined") appendQuestionReference(step, content); }
    else appendFullReference(step, content);
  }
  function formatPercent(value) { return `${(value * 100).toLocaleString("ru-RU", { maximumFractionDigits: 2 })}%`; }
  function tableCalculationLines(step) {
    const table = step.table; const cells = table.expectedCells; const value = (key) => cells[key]; const lines = [];
    const allKnown = tableKeys.every((key) => Number.isFinite(value(key)));
    if (table.unit === "count" && allKnown) {
      const total = value("r3c3"); const firstRowTotal = value("r1c3");
      if (total > 0) lines.push(`${table.rowLabels[0]}, итого: ${formatNumber(total)} × ${formatPercent(firstRowTotal / total)} = ${formatNumber(firstRowTotal)}.`);
      lines.push(`${table.rowLabels[1]}, итого: ${formatNumber(total)} − ${formatNumber(firstRowTotal)} = ${formatNumber(value("r2c3"))}.`);
      [1, 2].forEach((row) => {
        const rowTotal = value(`r${row}c3`); const first = value(`r${row}c1`); const second = value(`r${row}c2`); const rowLabel = table.rowLabels[row - 1];
        if (rowTotal > 0) lines.push(`${rowLabel}, ${table.columnLabels[0]}: ${formatNumber(rowTotal)} × ${formatPercent(first / rowTotal)} = ${formatNumber(first)}.`);
        lines.push(`${rowLabel}, ${table.columnLabels[1]}: ${formatNumber(rowTotal)} − ${formatNumber(first)} = ${formatNumber(second)}.`);
      });
      lines.push(`${table.columnLabels[0]}, итого: ${formatNumber(value("r1c1"))} + ${formatNumber(value("r2c1"))} = ${formatNumber(value("r3c1"))}.`);
      lines.push(`${table.columnLabels[1]}, итого: ${formatNumber(value("r1c2"))} + ${formatNumber(value("r2c2"))} = ${formatNumber(value("r3c2"))}.`);
      lines.push(`Проверка общего итога: ${formatNumber(value("r3c1"))} + ${formatNumber(value("r3c2"))} = ${formatNumber(total)}.`);
      return lines;
    }
    [1, 2].forEach((row) => {
      const first = value(`r${row}c1`); const second = value(`r${row}c2`); const total = value(`r${row}c3`);
      if ([first, second, total].every(Number.isFinite)) lines.push(`${table.rowLabels[row - 1]}, итого: ${formatNumber(first)} + ${formatNumber(second)} = ${formatNumber(total)}.`);
    });
    [1, 2].forEach((col) => {
      const first = value(`r1c${col}`); const second = value(`r2c${col}`); const total = value(`r3c${col}`);
      if ([first, second, total].every(Number.isFinite)) lines.push(`${table.columnLabels[col - 1]}, итого: ${formatNumber(first)} + ${formatNumber(second)} = ${formatNumber(total)}.`);
    });
    if ([value("r1c3"), value("r2c3"), value("r3c3")].every(Number.isFinite)) lines.push(`Проверка общего итога: ${formatNumber(value("r1c3"))} + ${formatNumber(value("r2c3"))} = ${formatNumber(value("r3c3"))}.`);
    tableKeys.filter((key) => value(key) === null).forEach((key) => lines.push(`${tableCellLabel(table, key)}: по условию вычислить нельзя — нужен ответ «н/д».`));
    return lines;
  }
  function appendTableReference(step, target = el.feedback) {
    const box = node("div", "exact-answer"); const table = node("table", "reference-table"); const head = document.createElement("tr"); head.append(node("th", "", ""), node("th", "", step.table.columnLabels[0]), node("th", "", step.table.columnLabels[1]), node("th", "", "Итого")); table.append(head);
    [0, 1, 2].forEach((row) => { const tr = document.createElement("tr"); tr.append(node("th", "", row === 2 ? "Итого" : step.table.rowLabels[row])); [0, 1, 2].forEach((col) => { const value = step.table.expectedCells[`r${row + 1}c${col + 1}`]; tr.append(node("td", "", value === null ? "Недостаточно данных" : formatNumber(value))); }); table.append(tr); });
    box.append(node("h4", "", "Правильная таблица"), table, node("h4", "", "Расчёт значений")); const notes = node("ul", "reference-methods"); tableCalculationLines(step).forEach((line) => notes.append(node("li", "", line))); box.append(notes); target.append(box);
  }
  function appendQuestionReference(step, target = el.feedback) {
    const box = node("div", "exact-answer"); step.followUpQuestions.forEach((question, index) => { const section = node("div", "reference-section"); section.append(node("h4", "", `${index + 1}. ${question.prompt}`)); if (question.type === "number") section.append(node("p", "", `Ответ: ${formatNumber(question.correctAnswer)}`), node("p", "", question.explanation)); else { const correct = question.options.find((option) => option.id === question.correctOptionId); section.append(node("p", "", `Ответ: ${correct?.label || question.correctOptionId}`), node("p", "", question.referenceText)); } box.append(section); });
    target.append(box);
  }
  function appendFullReference(step, target = el.feedback) {
    const box = node("div", "exact-answer");
    if (step.type === "causality") {
      const list = node("ul", "result-list");
      step.expectedClaimIds.forEach((id) => {
        const claim = step.claims.find((item) => item.id === id); const item = node("li", "reference-claim"); item.append(node("strong", "", claim.label), node("span", "reference-method-label", "Методы проверки:"));
        const methods = node("ul", "reference-methods"); (step.expectedMethodIdsByClaim[id] || []).forEach((methodId) => methods.append(node("li", "", step.methods.find((method) => method.id === methodId)?.label || methodId))); item.append(methods); list.append(item);
      });
      box.append(list, node("h4", "", "Объяснение"), node("p", "", step.referenceText));
    }
    if (step.type === "fallacies") step.cases.forEach((item, index) => { const correct = item.options.find((option) => option.id === item.correctOptionId); const answer = node("div", "reference-section"); answer.append(node("h4", "", `Ситуация ${index + 1}`), node("p", "", `Ответ: ${correct.label}`), node("p", "", item.explanation)); box.append(answer); });
    target.append(box);
  }

  function renderStats() {
    clear(el["stats-summary"]); const values = Object.values(state.stats.byExercise); const started = values.filter((x) => x.started).length; const completed = values.filter((x) => x.completed).length; const attempts = values.reduce((sum, x) => sum + (x.attempts || 0), 0); const stepResults = values.flatMap((item) => Object.values(item.byStep || {})); const correct = stepResults.reduce((sum, result) => sum + (result.correct || 0), 0); const total = stepResults.reduce((sum, result) => sum + (result.total || 0), 0);
    [["Верных/ошибок", `${correct} / ${total - correct}`], ["Попыток", attempts], ["Начато", started], ["Завершено", completed]].forEach(([label, value]) => { const box = document.createElement("div"); box.append(node("dt", "", label), node("dd", "", String(value))); el["stats-summary"].append(box); });
  }
  function selectExercise(id) { collectAnswers(); state.selectedId = id; initializeProgress(); renderAll(); document.getElementById("workspace").focus(); }
  function changeStep(index) { collectAnswers(); state.progress.currentStep = index; store.saveProgress(state.progress); renderHeader(); renderStepNav(); renderStep(); }
  function revealProbabilityQuestions() {
    const step = currentStep(); if (step.type !== "probability") return;
    const answer = answerFor("probability"); if (answer.questionsVisible || !tableKeys.every((key) => String(answer.tableCells?.[key] ?? "").trim())) return;
    answer.questionsVisible = true; store.saveProgress(state.progress);
    const section = el["step-form"].querySelector(".follow-up-section"); if (section) section.hidden = false;
    el["check-step"].textContent = "Проверить таблицу и вопросы";
  }
  function showMessage(text, error = false) { const message = node("div", `message${error ? " message--error" : ""}`, text); el["load-messages"].prepend(message); setTimeout(() => message.remove(), 9000); }
  function askConfirm(title, text, action) { el["dialog-title"].textContent = title; el["dialog-text"].textContent = text; el["confirm-dialog"].showModal(); el["confirm-dialog"].addEventListener("close", function onClose() { el["confirm-dialog"].removeEventListener("close", onClose); if (el["confirm-dialog"].returnValue === "confirm") action(); }); }

  el["step-form"].addEventListener("input", (event) => { if (event.target.name === "claim") { const methodBox = el["step-form"].querySelector(`[data-claim="${event.target.value}"]`); methodBox.hidden = !event.target.checked; } if (event.target.dataset.cell) event.target.classList.remove("is-correct", "is-wrong"); collectAnswers(); if (event.target.dataset.cell) revealProbabilityQuestions(); });
  el["step-form"].addEventListener("change", collectAnswers); el["check-step"].addEventListener("click", checkStep); el["prev-step"].addEventListener("click", () => changeStep(state.progress.currentStep - 1)); el["next-step"].addEventListener("click", () => changeStep(state.progress.currentStep + 1));
  el["difficulty-filter"].addEventListener("change", (event) => { state.difficulty = event.target.value; renderList(); });
  document.querySelectorAll('input[name="mode"]').forEach((input) => input.addEventListener("change", (event) => { state.mode = event.target.value; el["mode-help"].textContent = state.mode === "reference" ? "Сначала показать ошибки, точный ответ раскрывается вручную." : "Проверить ответы; точный разбор раскрывается вручную."; hideFeedback(); }));
  el["reset-current"].addEventListener("click", () => askConfirm("Сбросить упражнение?", "Ответы и прогресс только этого упражнения будут удалены. Общая статистика останется.", () => { store.removeProgress(state.selectedId); initializeProgress(); renderAll(); }));
  el["reset-all"].addEventListener("click", () => askConfirm("Стереть все данные?", "Будут удалены все черновики и вся статистика тренажёра в этом браузере.", () => { store.removeAll(); state.stats = store.loadStats(); initializeProgress(); renderAll(); }));
  function hideFeedback() { el.feedback.classList.remove("is-visible"); clear(el.feedback); }
  window.addEventListener("beforeunload", () => { if (state.progress) { collectAnswers(); store.saveProgress(state.progress); } });

  initializeProgress(); renderAll();
})();

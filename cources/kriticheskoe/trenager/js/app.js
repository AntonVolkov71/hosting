(function () {
  "use strict";
  const { validateExercise } = window.CTValidator;
  const store = window.CTStorage;
  const difficultyNames = { easy: "Лёгкий", medium: "Средний", hard: "Сложный" };
  const stepNames = ["Причинность", "Ошибки", "Вероятности"];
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
    el["exercise-header"].append(meta, node("h2", "", exercise.title), node("p", "", exercise.instructions), node("p", "passage", exercise.passage));
    if (state.progress.revisionWarning) el["exercise-header"].append(node("p", "message message--error", "Упражнение обновилось. Старый черновик не загружен, чтобы ответы не перепутались."));
  }
  function renderStepNav() {
    clear(el["step-nav"]); currentExercise().steps.forEach((step, index) => {
      const button = node("button", `step-tab${index === state.progress.currentStep ? " is-active" : ""}${state.progress.completedSteps.includes(index) ? " is-complete" : ""}`); button.type = "button";
      button.append(node("span", "", `Шаг ${index + 1}`), node("strong", "", stepNames[index])); button.addEventListener("click", () => changeStep(index)); el["step-nav"].append(button);
    });
  }
  function renderStep() {
    clear(el["step-form"]); hideFeedback(); const step = currentStep(); el["step-form"].append(node("h3", "", step.title), node("p", "step-intro", step.prompt));
    if (step.type === "causality") renderCausality(step); if (step.type === "fallacies") renderFallacies(step); if (step.type === "probability") renderProbability(step);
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
    const explanation = node("div", "question-block"); const explanationLabel = node("label", "question-title", step.explanationPrompt); const textarea = document.createElement("textarea"); textarea.name = "explanation"; textarea.value = answer.explanation || ""; explanationLabel.append(textarea); explanation.append(explanationLabel); el["step-form"].append(claims, explanation);
  }
  function renderFallacies(step) {
    const answer = answerFor("fallacies"); answer.selections ||= {};
    step.cases.forEach((item, index) => { const box = node("fieldset", "case"); box.append(node("legend", "question-title", `Ситуация ${index + 1}`), node("blockquote", "", `«${item.quote}»`)); item.options.forEach((option) => box.append(labeledChoice("radio", `case-${item.id}`, option.id, option.label, answer.selections[item.id] === option.id))); el["step-form"].append(box); });
  }
  function parseNumber(raw) {
    const clean = String(raw || "").trim().replace(/\s/g, "").replace(/,/g, ".");
    if (!clean) return null;
    const fraction = clean.match(/^([+-]?\d+(?:\.\d+)?)\/([+-]?\d+(?:\.\d+)?)$/);
    if (fraction) { const numerator = Number(fraction[1]); const denominator = Number(fraction[2]); return denominator !== 0 ? numerator / denominator : null; }
    const percent = clean.endsWith("%"); const numericText = percent ? clean.slice(0, -1) : clean;
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(numericText)) return null;
    const value = Number(numericText); return Number.isFinite(value) ? (percent ? value / 100 : value) : null;
  }
  function formatNumber(value) { return Number.isFinite(value) ? value.toLocaleString("ru-RU", { maximumFractionDigits: 4 }) : "—"; }
  function renderProbability(step) {
    const answer = answerFor("probability"); answer.problems ||= {};
    step.problems.forEach((problem, index) => {
      const saved = (answer.problems[problem.id] ||= { cells: {} }); const box = node("section", "problem"); box.append(node("h4", "", `${index + 1}. ${problem.claim}`)); const givens = node("ul", "givens"); problem.givens.forEach((text) => givens.append(node("li", "", text))); box.append(givens);
      const tableHint = node("p", "answer-hint", "Можно вводить вероятности, дроби или пропорциональные количества — таблица сама учтёт общую сумму."); box.append(tableHint); const wrap = node("div", "table-wrap"); const table = node("table", "probability-table"); const caption = node("caption", "", "Совместные вероятности. Введите четыре значения, итоги вычислятся автоматически."); caption.className = "visually-hidden"; table.append(caption);
      const head = document.createElement("tr"); head.append(node("th", "", ""), node("th", "", problem.columnLabels[0]), node("th", "", problem.columnLabels[1]), node("th", "", "Итого")); table.append(head);
      [0, 1].forEach((row) => { const tr = document.createElement("tr"); tr.append(node("th", "", problem.rowLabels[row])); [0, 1].forEach((col) => { const key = `r${row + 1}c${col + 1}`; const td = document.createElement("td"); const input = document.createElement("input"); input.className = "number-input"; input.inputMode = "decimal"; input.name = `${problem.id}-${key}`; input.dataset.problem = problem.id; input.dataset.cell = key; input.value = saved.cells[key] ?? ""; input.setAttribute("aria-label", `${problem.rowLabels[row]}, ${problem.columnLabels[col]}`); td.append(input); tr.append(td); }); const total = node("td", "total", "—"); total.dataset.total = `${problem.id}-r${row + 1}`; tr.append(total); table.append(tr); });
      const totals = document.createElement("tr"); totals.append(node("th", "", "Итого")); [1, 2].forEach((col) => { const td = node("td", "total", "—"); td.dataset.total = `${problem.id}-c${col}`; totals.append(td); }); const grand = node("td", "total", "—"); grand.dataset.total = `${problem.id}-grand`; totals.append(grand); table.append(totals); wrap.append(table); box.append(wrap);
      const fields = node("div", "inline-fields"); const probabilityLabel = node("label", "", problem.question); const hint = node("span", "answer-hint", problem.answerFormatHint); const probabilityInput = document.createElement("input"); probabilityInput.className = "number-input"; probabilityInput.inputMode = "text"; probabilityInput.placeholder = "Например: 3/5"; probabilityInput.name = `${problem.id}-probability`; probabilityInput.dataset.problem = problem.id; probabilityInput.dataset.role = "probability"; probabilityInput.value = saved.probability ?? ""; probabilityLabel.append(hint, probabilityInput);
      const verdictLabel = node("label", "", "Ваш вердикт"); const select = document.createElement("select"); select.name = `${problem.id}-verdict`; select.dataset.problem = problem.id; select.dataset.role = "verdict"; select.append(new Option("Выберите…", "")); problem.verdictOptions.forEach((item) => select.append(new Option(item.label, item.id))); select.value = saved.verdict || ""; verdictLabel.append(select); fields.append(probabilityLabel, verdictLabel); box.append(fields);
      const expl = node("div", "question-block"); const explanationLabel = node("label", "question-title", problem.explanationPrompt); const textarea = document.createElement("textarea"); textarea.name = `${problem.id}-explanation`; textarea.dataset.problem = problem.id; textarea.dataset.role = "explanation"; textarea.value = saved.explanation || ""; explanationLabel.append(textarea); expl.append(explanationLabel); box.append(expl); el["step-form"].append(box); updateTotals(problem.id);
    });
  }

  function collectAnswers() {
    const step = currentStep(); const form = el["step-form"];
    if (step.type === "causality") { const answer = answerFor(step.type); answer.claimIds = [...form.querySelectorAll('input[name="claim"]:checked')].map((x) => x.value); answer.methodsByClaim = {}; answer.claimIds.forEach((id) => { answer.methodsByClaim[id] = [...form.querySelectorAll(`input[name="method-${id}"]:checked`)].map((x) => x.value); }); answer.explanation = form.elements.explanation.value; }
    if (step.type === "fallacies") { const answer = answerFor(step.type); answer.selections = {}; step.cases.forEach((item) => { const selected = form.querySelector(`input[name="case-${item.id}"]:checked`); if (selected) answer.selections[item.id] = selected.value; }); }
    if (step.type === "probability") { const answer = answerFor(step.type); answer.problems ||= {}; step.problems.forEach((problem) => { const saved = (answer.problems[problem.id] ||= { cells: {} }); saved.cells = {}; ["r1c1", "r1c2", "r2c1", "r2c2"].forEach((key) => { saved.cells[key] = form.querySelector(`[data-problem="${problem.id}"][data-cell="${key}"]`).value; }); saved.probability = form.querySelector(`[data-problem="${problem.id}"][data-role="probability"]`).value; saved.verdict = form.querySelector(`[data-problem="${problem.id}"][data-role="verdict"]`).value; saved.explanation = form.querySelector(`[data-problem="${problem.id}"][data-role="explanation"]`).value; }); }
    touchAndSave();
  }
  function touchAndSave() { const now = new Date().toISOString(); state.progress.firstChangedAt ||= now; state.progress.lastChangedAt = now; state.stats.byExercise[state.selectedId].started = true; store.saveStats(state.stats); const progressToSave = state.progress; clearTimeout(state.saveTimer); state.saveTimer = setTimeout(() => { if (!store.saveProgress(progressToSave)) showMessage("Не удалось сохранить черновик: возможно, хранилище браузера недоступно.", true); }, 250); }

  function updateTotals(problemId) {
    const values = {}; ["r1c1", "r1c2", "r2c1", "r2c2"].forEach((key) => { values[key] = parseNumber(el["step-form"].querySelector(`[data-problem="${problemId}"][data-cell="${key}"]`)?.value); });
    const sum = (...keys) => keys.every((key) => values[key] !== null) ? keys.reduce((total, key) => total + values[key], 0) : NaN;
    const display = (suffix, value) => { const target = el["step-form"].querySelector(`[data-total="${problemId}-${suffix}"]`); if (target) target.textContent = formatNumber(value); };
    display("r1", sum("r1c1", "r1c2")); display("r2", sum("r2c1", "r2c2")); display("c1", sum("r1c1", "r2c1")); display("c2", sum("r1c2", "r2c2")); display("grand", sum("r1c1", "r1c2", "r2c1", "r2c2"));
  }
  const sameSet = (a, b) => a.length === b.length && a.every((value) => b.includes(value));
  const labelsForIds = (items, ids) => ids.map((id) => items.find((item) => item.id === id)?.label || id).join("; ");
  function structuredResults(step) {
    const results = [];
    if (step.type === "causality") { const answer = answerFor(step.type); results.push({ label: "Причинные утверждения", ok: sameSet(answer.claimIds || [], step.expectedClaimIds), correctAnswer: labelsForIds(step.claims, step.expectedClaimIds) }); step.expectedClaimIds.forEach((id) => results.push({ label: `Методы для «${step.claims.find((x) => x.id === id).label}»`, ok: sameSet(answer.methodsByClaim?.[id] || [], step.expectedMethodIdsByClaim[id] || []), correctAnswer: labelsForIds(step.methods, step.expectedMethodIdsByClaim[id] || []) })); }
    if (step.type === "fallacies") step.cases.forEach((item) => { const correct = item.options.find((option) => option.id === item.correctOptionId); results.push({ label: `Классификация: «${item.quote}»`, ok: answerFor(step.type).selections?.[item.id] === item.correctOptionId, correctAnswer: correct.label, explanation: item.explanation }); });
    if (step.type === "probability") step.problems.forEach((problem) => { const answer = answerFor(step.type).problems?.[problem.id] || { cells: {} }; const keys = ["r1c1", "r1c2", "r2c1", "r2c2"]; const entered = Object.fromEntries(keys.map((key) => [key, parseNumber(answer.cells?.[key])])); const validCells = keys.every((key) => entered[key] !== null && entered[key] >= 0); const enteredTotal = validCells ? keys.reduce((sum, key) => sum + entered[key], 0) : 0; keys.forEach((key) => { const normalized = enteredTotal > 0 ? entered[key] / enteredTotal : null; results.push({ label: `Ячейка ${key.toUpperCase()}`, ok: normalized !== null && Math.abs(normalized - problem.correctCells[key]) <= problem.tolerance, correctAnswer: formatNumber(problem.correctCells[key]) }); }); results.push({ label: "Условная вероятность", ok: Math.abs(parseNumber(answer.probability) - problem.correctProbability) <= problem.tolerance, correctAnswer: formatNumber(problem.correctProbability) }); const verdict = problem.verdictOptions.find((item) => item.id === problem.correctVerdict); results.push({ label: "Итоговый вердикт", ok: answer.verdict === problem.correctVerdict, correctAnswer: verdict?.label || problem.correctVerdict }); });
    return results;
  }
  function checkStep() {
    collectAnswers(); const step = currentStep(); const results = structuredResults(step); const correct = results.filter((x) => x.ok).length; const score = results.length ? Math.round(correct / results.length * 100) : null;
    if (!state.progress.completedSteps.includes(state.progress.currentStep)) state.progress.completedSteps.push(state.progress.currentStep);
    const stat = state.stats.byExercise[state.selectedId]; stat.attempts += 1; stat.completed = state.progress.completedSteps.length === 3;
    if (state.mode === "automatic") { stat.lastStructured = score; stat.bestStructured = Math.max(stat.bestStructured ?? 0, score ?? 0); stat.worstStructured = stat.worstStructured === null || stat.worstStructured === undefined ? score : Math.min(stat.worstStructured, score); stat.byStep ||= {}; stat.byStep[step.type] = { correct, total: results.length }; }
    store.saveStats(state.stats); store.saveProgress(state.progress);
    renderStepNav(); renderList(); renderStats(); renderFeedback(step, results, score); el.feedback.focus();
  }
  function renderFeedback(step, results, score) {
    clear(el.feedback); el.feedback.classList.add("is-visible");
    if (state.mode === "reference") {
      el.feedback.append(node("p", "eyebrow", "Эталон"), node("h3", "", "Точный ответ"));
      appendFullReference(step);
      return;
    }
    const allCorrect = results.length > 0 && results.every((result) => result.ok);
    el.feedback.append(node("p", "eyebrow", "Результат"), node("h3", "", allCorrect ? "Верно" : "Есть ошибки"), node("p", "", `Правильных ответов: ${results.filter((item) => item.ok).length} из ${results.length} (${score}%).`));
    const list = node("ul", "result-list");
    results.forEach((result) => { const item = node("li", result.ok ? "result-ok" : "result-bad", `${result.ok ? "✓ Верно" : "✕ Неверно"}: ${result.label}`); if (!result.ok) { item.append(node("p", "result-answer", `Правильный ответ: ${result.correctAnswer}.`)); if (result.explanation) item.append(node("p", "result-answer", result.explanation)); } list.append(item); });
    el.feedback.append(list);
    appendExplanationReference(step);
  }
  function appendExplanationReference(step) {
    const box = node("div", "exact-answer");
    if (step.type === "causality") box.append(node("h4", "", "Точный ответ для объяснения"), node("p", "", step.referenceText));
    if (step.type === "probability") step.problems.forEach((problem) => box.append(node("h4", "", "Точный ответ для объяснения"), node("p", "", problem.referenceText)));
    if (box.childNodes.length) el.feedback.append(box);
  }
  function appendFullReference(step) {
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
    if (step.type === "probability") step.problems.forEach((problem) => { const verdict = problem.verdictOptions.find((item) => item.id === problem.correctVerdict); const answer = node("div", "reference-section"); answer.append(node("h4", "", "Таблица")); const cells = node("ul", "reference-methods"); Object.entries(problem.correctCells).forEach(([key, value]) => cells.append(node("li", "", `${key.toUpperCase()}: ${formatNumber(value)}`))); answer.append(cells, node("p", "", `Условная вероятность: ${formatNumber(problem.correctProbability)}`), node("p", "", `Вердикт: ${verdict?.label || problem.correctVerdict}`), node("h4", "", "Объяснение"), node("p", "", problem.referenceText)); box.append(answer); });
    el.feedback.append(box);
  }

  function renderStats() {
    clear(el["stats-summary"]); const values = Object.values(state.stats.byExercise); const started = values.filter((x) => x.started).length; const completed = values.filter((x) => x.completed).length; const attempts = values.reduce((sum, x) => sum + (x.attempts || 0), 0); const stepResults = values.flatMap((item) => Object.values(item.byStep || {})); const correct = stepResults.reduce((sum, result) => sum + (result.correct || 0), 0); const total = stepResults.reduce((sum, result) => sum + (result.total || 0), 0);
    [["Верных/ошибок", `${correct} / ${total - correct}`], ["Попыток", attempts], ["Начато", started], ["Завершено", completed]].forEach(([label, value]) => { const box = document.createElement("div"); box.append(node("dt", "", label), node("dd", "", String(value))); el["stats-summary"].append(box); });
  }
  function selectExercise(id) { collectAnswers(); state.selectedId = id; initializeProgress(); renderAll(); document.getElementById("workspace").focus(); }
  function changeStep(index) { collectAnswers(); state.progress.currentStep = index; store.saveProgress(state.progress); renderStepNav(); renderStep(); }
  function showMessage(text, error = false) { const message = node("div", `message${error ? " message--error" : ""}`, text); el["load-messages"].prepend(message); setTimeout(() => message.remove(), 9000); }
  function askConfirm(title, text, action) { el["dialog-title"].textContent = title; el["dialog-text"].textContent = text; el["confirm-dialog"].showModal(); el["confirm-dialog"].addEventListener("close", function onClose() { el["confirm-dialog"].removeEventListener("close", onClose); if (el["confirm-dialog"].returnValue === "confirm") action(); }); }

  el["step-form"].addEventListener("input", (event) => { if (event.target.name === "claim") { const methodBox = el["step-form"].querySelector(`[data-claim="${event.target.value}"]`); methodBox.hidden = !event.target.checked; } if (event.target.dataset.cell) updateTotals(event.target.dataset.problem); collectAnswers(); });
  el["step-form"].addEventListener("change", collectAnswers); el["check-step"].addEventListener("click", checkStep); el["prev-step"].addEventListener("click", () => changeStep(state.progress.currentStep - 1)); el["next-step"].addEventListener("click", () => changeStep(state.progress.currentStep + 1));
  el["difficulty-filter"].addEventListener("change", (event) => { state.difficulty = event.target.value; renderList(); });
  document.querySelectorAll('input[name="mode"]').forEach((input) => input.addEventListener("change", (event) => { state.mode = event.target.value; el["mode-help"].textContent = state.mode === "reference" ? "Показать точный ответ целиком." : "Проверить выборы и числа автоматически."; hideFeedback(); }));
  el["reset-current"].addEventListener("click", () => askConfirm("Сбросить упражнение?", "Ответы и прогресс только этого упражнения будут удалены. Общая статистика останется.", () => { store.removeProgress(state.selectedId); initializeProgress(); renderAll(); }));
  el["reset-all"].addEventListener("click", () => askConfirm("Стереть все данные?", "Будут удалены все черновики и вся статистика тренажёра в этом браузере.", () => { store.removeAll(); state.stats = store.loadStats(); initializeProgress(); renderAll(); }));
  function hideFeedback() { el.feedback.classList.remove("is-visible"); clear(el.feedback); }
  window.addEventListener("beforeunload", () => { if (state.progress) { collectAnswers(); store.saveProgress(state.progress); } });

  initializeProgress(); renderAll();
})();

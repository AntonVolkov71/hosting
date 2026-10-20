(function () {
  "use strict";
  const PREFIX = "ct-trainer:v1:";
  const progressKey = (id) => `${PREFIX}progress:${id}`;
  const statsKey = `${PREFIX}stats`;

  function read(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (error) { console.warn("Не удалось прочитать локальные данные", error); return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (error) { console.warn("Не удалось сохранить локальные данные", error); return false; }
  }
  function loadProgress(exercise) {
    const saved = read(progressKey(exercise.id), null);
    if (!saved) return fresh(exercise);
    if (saved.revision !== exercise.revision) return { ...fresh(exercise), revisionWarning: true };
    return { ...fresh(exercise), ...saved, revision: exercise.revision };
  }
  function fresh(exercise) { return { exerciseId: exercise.id, revision: exercise.revision, currentStep: 0, answers: {}, completedSteps: [], firstChangedAt: null, lastChangedAt: null }; }
  function saveProgress(progress) { return write(progressKey(progress.exerciseId), progress); }
  function removeProgress(id) { try { localStorage.removeItem(progressKey(id)); } catch (_) {} }
  function loadStats() { return read(statsKey, { byExercise: {} }); }
  function saveStats(stats) { return write(statsKey, stats); }
  function removeAll() {
    try { Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)).forEach((key) => localStorage.removeItem(key)); } catch (_) {}
  }
  window.CTStorage = { loadProgress, saveProgress, removeProgress, loadStats, saveStats, removeAll };
})();

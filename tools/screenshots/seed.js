// Przykładowe postępy do zrzutów ekranu (album z naklejkami, gwiazdki, odhaczone gatunki).
(() => {
  const N = window.NATURE, S = { level: 2, stars: 124, box: {}, correct: {}, slotOk: {}, field: {}, streakBest: 9, rounds: 14, memWins: 5, filters: {} };
  const pick = (arr, n) => arr.filter((it) => it.level <= 2).slice(0, n);
  for (const it of [...pick(N.birds, 22), ...pick(N.animals, 10), ...pick(N.trees, 10)]) S.correct[it.id] = 3;
  for (const it of [...pick(N.birds, 5), ...pick(N.trees, 3)]) S.field[it.id] = "2026-12-20";
  localStorage.setItem("maly-przyrodnik-v1", JSON.stringify(S));
})();

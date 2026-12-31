// 一覧の画面は「戻ったら元の位置」、問題や講義の画面は「一番上から」にする。
// app.js の画面関数を包むだけで、画面の中身には手を入れない。
(function setupScrollMemory() {
  const LISTS = [
    "renderToday",
    "renderLectureList",
    "renderPatternList",
    "renderQuizMenu",
    "renderCalcMenu",
    "renderCalcGuideList",
    "renderWrittenList",
    "renderAppFormList",
    "renderHistory",
    "renderProgress",
  ];
  const DETAILS = [
    "renderLecture",
    "renderPattern",
    "renderCalcGuide",
    "renderCalcProblem",
    "renderWritten",
    "renderAppForm",
    "renderMistakeNotebook",
    "renderQuizQuestion",
    "renderQuizResult",
    "renderFlashQuestion",
    "renderFlashResult",
    "renderSrsCard",
    "renderSrsResult",
    "renderSrsEmpty",
    "renderMixItem",
    "renderMixResult",
    "renderMockQuiz",
    "renderMockWritten",
    "renderFullMockResult",
  ];
  const positions = new Map();
  let current = "renderToday"; // app.js が起動時に表示する画面

  window.addEventListener(
    "scroll",
    () => {
      if (current) positions.set(current, window.scrollY);
    },
    { passive: true },
  );

  const keyOf = (name, args) =>
    [
      name,
      ...args.filter((a) => ["string", "boolean"].includes(typeof a)),
    ].join(":");

  for (const name of LISTS) {
    const original = window[name];
    window[name] = function (...args) {
      current = keyOf(name, args);
      const result = original.apply(this, args);
      window.scrollTo(0, positions.get(current) || 0);
      return result;
    };
  }
  for (const name of DETAILS) {
    const original = window[name];
    window[name] = function (...args) {
      current = null;
      window.scrollTo(0, 0);
      return original.apply(this, args);
    };
  }

  // いま開いているタブをもう一度押したら、一番上へ戻す
  document.querySelectorAll("#tabBar button").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        if (btn.classList.contains("active") && current) {
          positions.delete(current);
          window.scrollTo(0, 0);
        }
      },
      { capture: true },
    );
  });
})();

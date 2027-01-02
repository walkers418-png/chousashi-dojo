// 調査士道場 メインアプリ
const view = document.getElementById("view");
const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function updateStreak() {
  document.getElementById("streakBadge").textContent = `🔥 ${Store.streak()}日`;
}

// ─────────── タブ切替 ───────────
document.querySelectorAll("#tabBar button").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll("#tabBar button")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    render(btn.dataset.tab);
  });
});

function render(tab) {
  window.scrollTo(0, 0);
  if (tab === "today") renderToday();
  else if (tab === "lecture") renderLectureList();
  else if (tab === "quiz") renderQuizMenu();
  else if (tab === "calc") renderCalcMenu();
  else if (tab === "written") renderWrittenList();
  else if (tab === "progress") renderProgress();
  updateStreak();
}

function gotoTab(tab) {
  document
    .querySelectorAll("#tabBar button")
    .forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  render(tab);
}

// フェーズの開始日表示。S1 の from は「方針変更前に開いてもフェーズ未定にしない」ための
// 過去日センチネルなので、そのまま出さず本気モード開始日（fullStartDate）に読み替える。
function phaseFrom(phase) {
  return phase.from < SCHEDULE.fullStartDate
    ? SCHEDULE.fullStartDate
    : phase.from;
}

// ─────────── 今日の学習 ───────────
function renderToday() {
  const phase = currentPhase();
  const dte = daysToExam();
  const today = Store.today();
  const checks = Store.taskChecks(today);
  const phaseIdx = SCHEDULE.phases.indexOf(phase);
  const pct = Math.round((phaseIdx / (SCHEDULE.phases.length - 1)) * 100);

  // 今日の目標（解答数）。目標は設定（進捗タブ）で変更可・既定20問。
  const dailyGoal = Number(localStorage.getItem("dailyGoal")) || 20;
  const todayRec = Store.load().daily[today] || { ok: 0, ng: 0 };
  const todayCount = todayRec.ok + todayRec.ng;
  const goalPct = Math.min(100, Math.round((todayCount / dailyGoal) * 100));
  const goalDone = todayCount >= dailyGoal;

  const upcoming = SCHEDULE.milestones
    .filter((m) => m.date >= today)
    .slice(0, 3)
    .map((m) => `<li><b>${m.date}</b> — ${m.label}</li>`)
    .join("");

  const tasks = phase.daily
    .map(
      (t, i) => `
    <div class="card clickable" style="display:flex;align-items:center;gap:12px;padding:13px 14px">
      <input type="checkbox" data-task="${i}" ${checks[i] ? "checked" : ""} style="width:22px;height:22px;accent-color:#0288d1">
      <div style="flex:1" data-goto="${t.tab}">${esc(t.task)}<div class="muted small">タップで${t.tab === "quiz" ? "択一" : t.tab === "calc" ? "計算道場" : t.tab === "written" ? "記述式" : "講義"}へ →</div></div>
    </div>`,
    )
    .join("");

  const srs = Store.srsCounts();
  const srsTodo = srs.due + srs.newAvail;
  const mistakes = Store.mistakeItems().length;
  // 実データから「今やると効く順」のおすすめを動的生成
  const actions = [];
  // 計算は「毎日触る」のが鉄則（STUDY_PLAN）。今日まだなら最優先で出す。
  // 助走期間中は計算だけが必須タスクなので、この一手を外さないことが最も効く。
  const calcToday = Store.calcDoneToday();
  if (calcToday === 0)
    actions.push({
      icon: "🧮",
      label: "計算道場 — 今日はまだ0問",
      sub: "1週間空けると速度が落ちる。まずは1問でも触る",
      act: "calc",
    });
  if (srsTodo > 0)
    actions.push({
      icon: "🧠",
      label: `SRS復習 ${srsTodo}枚`,
      sub: `期日${srs.due}・新規${srs.newAvail} — 忘れかけた頃に再出題`,
      act: "srs",
    });
  if (mistakes > 0)
    actions.push({
      icon: "📓",
      label: `間違いノート ${mistakes}件`,
      sub: "弱点・過信をまとめて復習",
      act: "note",
    });
  actions.push({
    icon: "🔀",
    label: "ミックス演習 20問",
    sub: "分野・形式をまぜて得点力を鍛える",
    act: "mix",
  });
  if (calcToday > 0)
    actions.push({
      icon: "🧮",
      label: `計算道場 — 今日 ${calcToday}問 ✅`,
      sub: "続けてもう1問（種目をまぜると本番に近い）",
      act: "calc",
    });
  const recoCard = `
    <div class="card" style="border:1px solid var(--accent-deep)">
      <b style="color:var(--accent)">🎯 今日のおすすめ</b>
      <div class="muted small">あなたの記録から、今やると効く順に。</div>
      ${actions
        .map(
          (a) => `<div class="reco" data-act="${a.act}">
        <span class="reco-ico">${a.icon}</span>
        <div style="flex:1"><b>${esc(a.label)}</b><div class="muted small">${esc(a.sub)}</div></div>
        <span class="reco-go">▶</span>
      </div>`,
        )
        .join("")}
      ${srsTodo === 0 ? '<div class="muted small" style="margin-top:8px">🧠 SRSは今日の分が完了 🎉・習得 ' + srs.learned + "/" + srs.total + "</div>" : ""}
    </div>`;

  view.innerHTML = `
    <div class="card">
      <div class="kicker">本試験まで</div>
      <div style="font-size:34px;font-weight:800" class="mono">${dte}<span style="font-size:15px;font-weight:400"> 日</span></div>
      <div class="muted small">${esc(examYearLabel())} 筆記試験（${SCHEDULE.examDate}・午前の部は測量士補で免除申請）</div>
      <div class="progressbar"><div style="width:${pct}%"></div></div>
      <div class="kicker" style="margin-top:8px">${esc(phase.name)}（${phaseFrom(phase)} 〜 ${phase.to}）</div>
      <p class="small">${esc(phase.goal)}</p>
    </div>
    <div class="card" style="padding:13px 14px">
      <div style="display:flex;justify-content:space-between;align-items:baseline">
        <b>📅 今日の目標</b>
        <span class="${goalDone ? "ok-text" : "muted"}" style="font-size:13px">${todayCount} / ${dailyGoal}問${goalDone ? " 達成 🎉" : ""}</span>
      </div>
      <div class="progressbar" style="margin-top:6px"><div style="width:${goalPct}%"></div></div>
    </div>
    ${recoCard}
    <h2 style="font-size:15px;margin:14px 4px 8px">今日のメニュー</h2>
    ${tasks}
    <div class="card">
      <h2>直近の手続き・マイルストーン</h2>
      <ul class="small" style="margin-left:18px">${upcoming || "<li>なし</li>"}</ul>
    </div>`;

  view.querySelectorAll("[data-act]").forEach((el) =>
    el.addEventListener("click", () => {
      const a = el.dataset.act;
      if (a === "srs") startSrs();
      else if (a === "note") renderMistakeNotebook();
      else if (a === "calc") {
        // 種目をまぜたほうが本番に近いので、いきなり「ごちゃ混ぜ」から始める
        gotoTab("calc");
        renderCalcProblem("__mix__");
      } else if (a === "mix") {
        gotoTab("quiz");
        startMix(buildMixDeck(20));
      }
    }),
  );
  view.querySelectorAll("input[type=checkbox]").forEach((cb) => {
    cb.addEventListener("change", () => {
      Store.setTaskCheck(today, Number(cb.dataset.task), cb.checked);
      updateStreak();
    });
  });
  view.querySelectorAll("[data-goto]").forEach((el) => {
    el.addEventListener("click", () => gotoTab(el.dataset.goto));
  });
}

// ─────────── 講義 ───────────
// ─────────── 重要度★ ───────────
function impBadge(n) {
  n = Math.max(1, Math.min(5, n || 3));
  return `<span class="imp" title="重要度 ${n}/5">${"★".repeat(n)}<span class="imp-off">${"☆".repeat(5 - n)}</span></span>`;
}

// ─────────── 条文リンク（タップで全文ポップアップ） ───────────
const LAW_ALIAS = {
  民法: "民法",
  不動産登記法: "不登法",
  不登法: "不登法",
  不動産登記規則: "規則",
  規則: "規則",
  準則: "準則",
  登記準則: "準則",
  建物の区分所有等に関する法律: "区分所有法",
  区分所有法: "区分所有法",
  土地家屋調査士法: "調査士法",
  調査士法: "調査士法",
  借地借家法: "借地借家法",
};
const ARTICLE_RE =
  /(民法|不動産登記法|不登法|不動産登記規則|規則|登記準則|準則|建物の区分所有等に関する法律|区分所有法|土地家屋調査士法|調査士法|借地借家法)?\s*第?(\d+)条(?:の(\d+))?/g;

// 択一カテゴリ・講義カテゴリ → 既定の法令（接頭辞のない「○条」をどの法令と解釈するか）
function defLawForCat(cat) {
  if (cat === "民法") return "民法";
  if (cat === "調査士法") return "調査士法";
  if (
    ["総論", "土地", "建物", "区分建物", "筆界特定", "不登法総論"].includes(cat)
  )
    return "不登法";
  return null;
}

function artKey(prefix, num, sub, defLaw) {
  const has = (k) => typeof ARTICLES !== "undefined" && !!ARTICLES[k];
  const suffix = num + (sub ? "の" + sub : "");
  // 接頭辞ありはその法令で厳密に判定
  if (prefix) {
    const k = LAW_ALIAS[prefix] + suffix;
    return has(k) ? k : null;
  }
  if (!defLaw) return null;
  // 接頭辞なし: 既定法令→民法→不登法 の順でフォールバック。
  // 「不登法の章で 177条」のような取り違え参照を、実在する条文（民法177）へ救済する。
  for (const code of [defLaw, "民法", "不登法"]) {
    const k = code + suffix;
    if (has(k)) return k;
  }
  return null;
}

// 要素内のテキストノードを走査し、辞書にある条文参照だけをタップ可能spanに変換
function linkArticlesInElement(root, defLaw) {
  if (!root || typeof ARTICLES === "undefined") return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const targets = [];
  let node;
  while ((node = walker.nextNode())) {
    if (node.parentElement && node.parentElement.closest(".artlink")) continue;
    // SVG図解内のテキストは条文リンク化しない（spanを入れると壊れて文字が消える）
    if (node.parentElement && node.parentElement.closest("svg")) continue;
    if (ARTICLE_RE.test(node.nodeValue)) targets.push(node);
    ARTICLE_RE.lastIndex = 0;
  }
  for (const textNode of targets) {
    const text = textNode.nodeValue;
    const frag = document.createDocumentFragment();
    let last = 0;
    let m;
    ARTICLE_RE.lastIndex = 0;
    while ((m = ARTICLE_RE.exec(text))) {
      const key = artKey(m[1], m[2], m[3], defLaw);
      if (!key) continue;
      if (m.index > last)
        frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      const span = document.createElement("span");
      span.className = "artlink";
      span.dataset.art = key;
      span.textContent = m[0];
      frag.appendChild(span);
      last = m.index + m[0].length;
    }
    if (last > 0) {
      if (last < text.length)
        frag.appendChild(document.createTextNode(text.slice(last)));
      textNode.parentNode.replaceChild(frag, textNode);
    }
  }
}

// SVG図解内の <text> はspan挿入で壊れるため、要素自体をタップ可能にする（属性のみ付与）。
// 1つの <text> が複数条文を含む場合は最初の参照の吹き出しを開く。
function linkArticlesInSvg(root, defLaw) {
  if (!root || typeof ARTICLES === "undefined") return;
  root.querySelectorAll("svg text").forEach((t) => {
    if (t.dataset.art) return;
    ARTICLE_RE.lastIndex = 0;
    let m;
    while ((m = ARTICLE_RE.exec(t.textContent))) {
      const key = artKey(m[1], m[2], m[3], defLaw);
      if (key) {
        t.classList.add("artlink");
        t.dataset.art = key;
        break;
      }
    }
    ARTICLE_RE.lastIndex = 0;
  });
}

function showArticlePopup(key) {
  const a = typeof ARTICLES !== "undefined" && ARTICLES[key];
  if (!a) return;
  let ov = document.getElementById("artOverlay");
  if (!ov) {
    ov = document.createElement("div");
    ov.id = "artOverlay";
    document.body.appendChild(ov);
    ov.addEventListener("click", (e) => {
      if (e.target === ov) ov.style.display = "none";
    });
  }
  // text は信頼できる法令データ（外部入力なし）。試験重要部分の <em class="art-hl"> 強調を
  // 活かすため esc せずHTMLとして描画する（law/no/title は素のテキストなので esc する）。
  ov.innerHTML = `<div class="art-pop">
      <div class="art-head"><b>${esc(a.law)}　${esc(a.no)}</b><div style="display:flex;gap:6px">${TTS.supported || ZAUDIO.has(artAudioId(key)) ? `<button class="art-close" id="artSpk" aria-label="読み上げ">🔊${ZAUDIO.has(artAudioId(key)) ? "🫛" : ""}</button>` : ""}<button class="art-close" aria-label="閉じる">×</button></div></div>
      <div class="art-pop-title">${esc(a.title)}</div>
      <div class="art-pop-text">${a.text.replace(/\n/g, "<br>")}</div>
    </div>`;
  ov.style.display = "flex";
  ov.querySelector(".art-close[aria-label='閉じる']").addEventListener(
    "click",
    () => {
      TTS.stop();
      ZAUDIO.stop();
      ov.style.display = "none";
    },
  );
  const spk = document.getElementById("artSpk");
  if (spk)
    spk.addEventListener("click", () =>
      speakContent(
        artAudioId(key),
        [
          { text: a.no + "。" + a.title, label: a.no },
          ...splitForSpeech(a.text, a.no),
        ],
        a.no,
      ),
    );
}

// 条文リンクのタップを一括処理（動的生成のため委譲）
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest(".artlink");
  if (a) showArticlePopup(a.dataset.art);
});

// ─────────── パターン図解（動く図解） ───────────
function renderPatternList() {
  view.innerHTML =
    `<button class="back" id="backBtn">← 講義一覧へ</button>
    <h2 style="font-size:15px;margin:4px">パターン図解（動く図解）</h2>
    <p class="muted small" style="margin:0 4px 10px">答えがパターンで分かれる論点を、順番に動く図で確認。勘違いしやすい型は最後に大きな <span style="color:var(--ng);font-weight:700">✕</span> で警告。</p>` +
    PATTERNS.map(
      (
        p,
      ) => `<div class="card clickable" data-pat="${p.id}" style="padding:13px 14px">
        <span class="tag">${esc(p.tag)}</span>
        <div style="margin-top:4px"><b>${esc(p.title)}</b></div>
        <div class="muted small">${esc(p.short || "")}</div>
      </div>`,
    ).join("");
  document
    .getElementById("backBtn")
    .addEventListener("click", renderLectureList);
  view
    .querySelectorAll("[data-pat]")
    .forEach((el) =>
      el.addEventListener("click", () => renderPattern(el.dataset.pat)),
    );
}

// パターン図解のタグ（例「民法 96条／177条」「不登法規則 115条」）から既定法令を推定
function defLawForTag(tag) {
  const t = String(tag || "");
  if (t.startsWith("不登法規則") || t.startsWith("規則")) return "規則";
  if (t.startsWith("不登法")) return "不登法";
  if (t.startsWith("民法")) return "民法";
  if (t.startsWith("区分所有法")) return "区分所有法";
  if (t.startsWith("調査士法")) return "調査士法";
  return null;
}

function renderPattern(id) {
  const p = PATTERNS.find((x) => x.id === id);
  if (!p) return renderPatternList();
  const maxStep = p.steps.length - 1;
  const patLaw = defLawForTag(p.tag);
  let step = 0;
  let timer = null;
  Store.touchToday();
  updateStreak();
  view.innerHTML = `
    <button class="back" id="backBtn">← パターン図解一覧</button>
    <div class="card">
      <span class="tag">${esc(p.tag)}</span>
      <h2 style="margin-top:6px">${esc(p.title)}</h2>
      <div class="lecture-body">${p.intro}</div>
      <div class="pat-stage">${p.scene}</div>
      <div class="pat-progress"><div id="patBar"></div></div>
      <div class="pat-narr" id="patNarr"></div>
      <div class="btn-row">
        <button class="btn secondary" id="patPrev">◀ 戻る</button>
        <button class="btn" id="patNext">次へ ▶</button>
      </div>
      <button class="btn ghost" id="patAuto">▶ 自動再生</button>
    </div>`;
  linkArticlesInElement(view.querySelector(".lecture-body"), patLaw);
  linkArticlesInSvg(view, patLaw);
  const svg = view.querySelector(".pat-stage svg");
  const narr = document.getElementById("patNarr");
  const bar = document.getElementById("patBar");
  const autoBtn = document.getElementById("patAuto");
  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
      autoBtn.textContent = "▶ 自動再生";
    }
  }
  function draw() {
    svg.querySelectorAll("[data-from]").forEach((el) => {
      const from = +el.dataset.from;
      const until = el.dataset.until !== undefined ? +el.dataset.until : 99;
      el.style.transition = "opacity .45s";
      el.style.opacity = step >= from && step <= until ? "1" : "0";
    });
    narr.innerHTML = `<span class="pat-step">手順 ${step + 1} / ${maxStep + 1}</span>${esc(p.steps[step])}`;
    linkArticlesInElement(narr, patLaw);
    bar.style.width = (step / maxStep) * 100 + "%";
    document.getElementById("patPrev").disabled = step === 0;
    document.getElementById("patNext").disabled = step === maxStep;
  }
  document.getElementById("patNext").addEventListener("click", () => {
    stop();
    if (step < maxStep) step++;
    draw();
  });
  document.getElementById("patPrev").addEventListener("click", () => {
    stop();
    if (step > 0) step--;
    draw();
  });
  autoBtn.addEventListener("click", () => {
    if (timer) return stop();
    if (step === maxStep) step = 0;
    autoBtn.textContent = "⏸ 停止";
    draw();
    timer = setInterval(() => {
      if (step >= maxStep) return stop();
      step++;
      draw();
    }, 2400);
  });
  document.getElementById("backBtn").addEventListener("click", () => {
    stop();
    renderPatternList();
  });
  draw();
}

// ─────────── 横断検索 ───────────
// 講義・図解・記述・択一・一問一答・条文を1つのインデックスで横断検索する。
let _searchIndex = null;
function buildSearchIndex() {
  if (_searchIndex) return _searchIndex;
  const idx = [];
  if (typeof LECTURES !== "undefined")
    LECTURES.forEach((l) =>
      idx.push({
        type: "講義",
        cat: l.cat,
        label: l.title,
        text: l.title + " " + stripHtml(l.body || ""),
        open: () => renderLecture(l.id),
      }),
    );
  if (typeof PATTERNS !== "undefined")
    PATTERNS.forEach((p) =>
      idx.push({
        type: "図解",
        cat: p.tag,
        label: p.title,
        text:
          p.title +
          " " +
          (p.short || "") +
          " " +
          stripHtml(p.intro || "") +
          " " +
          (p.steps || []).join(" "),
        open: () => renderPattern(p.id),
      }),
    );
  if (typeof WRITTEN !== "undefined")
    // 記述式は毎回生成するので問題文が固定でない。表題と論点タグを検索対象にする。
    WRITTEN.forEach((w) =>
      idx.push({
        type: "記述",
        cat: w.type,
        label: w.title,
        text: w.title + " " + w.type + " " + (w.combo || []).join(" "),
        open: () => renderWritten(w.id),
      }),
    );
  if (typeof QUESTIONS !== "undefined")
    QUESTIONS.forEach((q) => {
      const ans =
        Array.isArray(q.choices) && typeof q.answer === "number"
          ? q.choices[q.answer]
          : "";
      idx.push({
        type: "択一",
        cat: q.cat,
        label: q.q,
        text:
          q.q +
          " " +
          (q.choices || []).join(" ") +
          " " +
          (q.stmts || []).join(" ") +
          " " +
          (q.expl || ""),
        detail: `正解: <b>${esc(ans)}</b>${q.expl ? "<br>" + esc(q.expl) : ""}`,
      });
    });
  if (typeof FLASH !== "undefined")
    FLASH.forEach((f) =>
      idx.push({
        type: "一問一答",
        cat: f.cat,
        label: f.s,
        text: f.s + " " + (f.expl || ""),
        detail: `<b>${f.a ? "○ 正しい" : "✕ 誤り"}</b>　${esc(f.expl || "")}`,
      }),
    );
  if (typeof ARTICLES !== "undefined")
    Object.keys(ARTICLES).forEach((key) => {
      const a = ARTICLES[key];
      idx.push({
        type: "条文",
        cat: a.law,
        label: a.law + " " + a.no + (a.title ? "（" + a.title + "）" : ""),
        text: a.law + " " + a.no + " " + (a.title || "") + " " + (a.text || ""),
        open: () => showArticlePopup(key),
      });
    });
  _searchIndex = idx;
  return idx;
}
function _hlight(s, terms) {
  let out = esc(s);
  terms.forEach((t) => {
    if (!t) return;
    const re = new RegExp(
      "(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")",
      "gi",
    );
    out = out.replace(re, "<mark>$1</mark>");
  });
  return out;
}
function renderSearchResults(query) {
  const cont = document.getElementById("searchResults");
  const browse = document.getElementById("lecBrowse");
  if (!cont) return;
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) {
    cont.innerHTML = "";
    if (browse) browse.style.display = "";
    return;
  }
  if (browse) browse.style.display = "none";
  const matches = buildSearchIndex().filter((e) => {
    const hay = e.text.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
  if (!matches.length) {
    cont.innerHTML = `<p class="muted small" style="margin:14px 4px">「${esc(query)}」に一致する項目はありません。別の言葉でお試しください。</p>`;
    return;
  }
  const order = ["講義", "図解", "記述", "択一", "一問一答", "条文"];
  const byType = {};
  matches.forEach((m) => (byType[m.type] = byType[m.type] || []).push(m));
  const openable = [];
  let html = `<p class="muted small" style="margin:10px 4px 2px">${matches.length}件ヒット</p>`;
  order.forEach((type) => {
    const list = byType[type];
    if (!list) return;
    const shown = list.slice(0, 25);
    html += `<div class="srch-gh">${type}（${list.length}）</div>`;
    shown.forEach((m) => {
      if (m.open) {
        const oi = openable.push(m) - 1;
        html += `<div class="card clickable srch-item" data-so="${oi}"><span class="tag">${esc(m.cat || "")}</span> ${_hlight(m.label, terms)}</div>`;
      } else {
        html += `<details class="card srch-item"><summary><span class="tag">${esc(m.cat || "")}</span> ${_hlight(m.label, terms)}</summary><div class="expl">${m.detail}</div></details>`;
      }
    });
    if (list.length > shown.length)
      html += `<p class="muted small" style="margin:2px 4px 8px">他 ${list.length - shown.length} 件…（語を足すと絞り込めます）</p>`;
  });
  cont.innerHTML = html;
  cont
    .querySelectorAll("[data-so]")
    .forEach((el) =>
      el.addEventListener("click", () => openable[+el.dataset.so].open()),
    );
  // 択一の解説中の条文をタップ可能に
  cont
    .querySelectorAll("details .expl")
    .forEach((el) => linkArticlesInElement(el));
}

// 講義のレベル表示。必修＝本試験で問われる核／発展＝周辺論点・例外。
// 忙しいときは必修だけ、余裕があれば発展まで、と読み分けられるようにする。
function levelBadge(level) {
  if (level === "発展") return '<span class="lv-badge lv-adv">発展</span>';
  if (level === "必修") return '<span class="lv-badge lv-core">必修</span>';
  return "";
}

// 分野内の並び順。書き直しは既存IDの位置で行うため配列順は執筆順のままになる。
// 読む順は「必修 → 発展 → 未整理」が正しいので、表示側で並べ替える。
const LEVEL_ORDER = { 必修: 0, 発展: 1 };
function lecturesOfCat(cat) {
  return LECTURES.filter((l) => l.cat === cat)
    .map((l, i) => ({ l, i }))
    .sort(
      (a, b) =>
        (LEVEL_ORDER[a.l.level] ?? 2) - (LEVEL_ORDER[b.l.level] ?? 2) ||
        a.i - b.i,
    )
    .map((x) => x.l);
}

let lectureQuery = ""; // 講義を開いて戻っても検索結果が消えないようにする

function renderLectureList() {
  const cats = [...new Set(LECTURES.map((l) => l.cat))];
  const browseHtml =
    `<div class="card clickable" data-patopen="1" style="border:1px solid var(--accent-deep)">
      <b style="color:var(--accent)">🎬 パターン図解（動く図解）</b>
      <div class="muted small">取消し/解除/時効と登記・94条2項… 答えが分かれる論点をアニメで。勘違い型は大きな✕で警告</div>
    </div>` +
    cats
      .map((cat) =>
        lecturesOfCat(cat)
          .map(
            (l) =>
              `<div class="card clickable" data-lec="${l.id}" style="padding:13px 14px">
          <span class="tag">${esc(l.cat)}</span>${levelBadge(l.level)}${impBadge(LECTURE_IMP[l.id])}
          <div style="margin-top:5px">${esc(l.title)}</div>
        </div>`,
          )
          .join(""),
      )
      .join("");
  view.innerHTML = `<h2 style="font-size:15px;margin:4px">講義ノート（全${LECTURES.length}ユニット）</h2>
    <input type="search" id="globalSearch" class="search-box" placeholder="🔍 講義・条文・問題・図解を横断検索" autocomplete="off">
    <div id="searchResults"></div>
    <p class="muted small" style="margin:6px 4px 12px">${impBadge(5)} は重要度（過去問ウェイト・★5が最優先）。本文中の<span class="artlink">青い条文</span>をタップすると全文が吹き出しで出ます。</p>
    <div id="lecBrowse">${browseHtml}</div>`;
  const si = document.getElementById("globalSearch");
  si.value = lectureQuery;
  if (lectureQuery) renderSearchResults(lectureQuery);
  si.addEventListener("input", () => {
    lectureQuery = si.value;
    renderSearchResults(si.value);
  });
  view
    .querySelector("[data-patopen]")
    .addEventListener("click", renderPatternList);
  view
    .querySelectorAll("[data-lec]")
    .forEach((el) =>
      el.addEventListener("click", () => renderLecture(el.dataset.lec)),
    );
}

/**
 * 場合分けのある物語を、タブで切り替えられるようにする。
 *
 * データ側は <div class="st-case"><b class="st-label">◯◯の場合</b>本文…</div> を
 * 並べておくだけで、タブはここで組み立てる。ラベルを本文の中に置いておくのは、
 * 事前生成音声が lectures.js の文字列から作られるためで、こうしておくと
 * 「◯◯の場合」→その本文、の順で正しく読み上げられる。
 * JSが動かなければ、全部の場合が並んで見える形に倒れる。
 */
function initStoryTabs(root) {
  for (const st of root.querySelectorAll(".story")) {
    const cases = [...st.children].filter((c) =>
      c.classList.contains("st-case"),
    );
    if (cases.length < 2) continue;
    const bar = document.createElement("div");
    bar.className = "st-tabs";
    const show = (i) => {
      bar
        .querySelectorAll(".st-tab")
        .forEach((x, j) => x.classList.toggle("on", j === i));
      cases.forEach((x, j) => x.classList.toggle("on", j === i));
    };
    cases.forEach((c, i) => {
      const lab = c.querySelector(".st-label");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "st-tab";
      b.textContent = lab ? lab.textContent : "その" + (i + 1);
      b.addEventListener("click", () => show(i));
      bar.appendChild(b);
    });
    st.insertBefore(bar, cases[0]);
    st.classList.add("has-tabs");
    show(0);
  }
}

function renderLecture(id) {
  const l = LECTURES.find((x) => x.id === id);
  Store.touchToday();
  updateStreak();
  view.innerHTML = `
    <button class="back" id="backBtn">← 講義一覧へ</button>
    <div class="card">
      <span class="tag">${esc(l.cat)}</span>${levelBadge(l.level)}${impBadge(LECTURE_IMP[l.id])}${TTS.supported || ZAUDIO.has("lec_" + l.id) ? `<button class="spk" id="lecSpk" title="講義を音声で聴く">🔊${ZAUDIO.has("lec_" + l.id) ? "🫛" : ""}</button>` : ""}
      <h2 style="margin-top:6px">${esc(l.title)}</h2>
      <div class="lecture-body">${l.body}</div>
      <button class="btn secondary" id="toQuiz">この分野の択一を解く →</button>
    </div>`;
  const body = view.querySelector(".lecture-body");
  linkArticlesInElement(body, defLawForCat(l.cat));
  linkArticlesInSvg(body, defLawForCat(l.cat));
  initStoryTabs(body);
  const ls = document.getElementById("lecSpk");
  if (ls) {
    // 講義タイトル＋本文。音声があればずんだもん本人の声、無ければTTSで文ごと再生。
    const segs = [
      { text: l.title, label: "タイトル" },
      ...splitForSpeech(body.textContent, "講義"),
    ];
    ls.addEventListener("click", () => speakContent("lec_" + id, segs, "講義"));
  }
  document
    .getElementById("backBtn")
    .addEventListener("click", renderLectureList);
  document
    .getElementById("toQuiz")
    .addEventListener("click", () => gotoTab("quiz"));
}

// ─────────── 択一演習 ───────────
let quizState = null;

// 1セッションの問題数。20問固定だと「今から20問」の心理的な重さで
// 手が止まる日が出る。5問なら移動中でも成立するので、続けやすさを優先して選べるようにする。
const SESSION_LENS = [5, 10, 20];
function sessionLen() {
  const n = Number(localStorage.getItem("sessionLen"));
  return SESSION_LENS.includes(n) ? n : 20;
}
function setSessionLen(n) {
  localStorage.setItem("sessionLen", String(n));
}
function sessionLenPicker() {
  const cur = sessionLen();
  return `<div class="seglen">
    <span class="muted small">1回の問題数</span>
    <div class="seglen-btns">${SESSION_LENS.map((n) => `<button class="seglen-b${n === cur ? " on" : ""}" data-slen="${n}">${n}問</button>`).join("")}</div>
  </div>`;
}

function renderQuizMenu() {
  quizState = null;
  const stats = Store.catStats();
  const catBtns = QUIZ_CATS.map((c) => {
    const s = stats[c] || { ok: 0, ng: 0, total: 0 };
    const tot = s.ok + s.ng;
    const rate = tot ? Math.round((s.ok / tot) * 100) + "%" : "—";
    return `<div class="card clickable" data-cat="${c}" style="display:flex;justify-content:space-between;align-items:center;padding:13px 14px">
      <div>${esc(c)} <span class="muted small">(${s.total}問収録)</span><div style="margin-top:3px">${impBadge(CAT_IMP[c])}</div></div>
      <span class="tag ${tot && s.ok / tot >= 0.7 ? "ok" : tot ? "warn" : ""}">${rate}</span>
    </div>`;
  }).join("");
  const weak = Store.weakQuestions();
  const weakF = Store.weakFlash();
  const srs = Store.srsCounts();
  const over = Store.overconfidentItems();
  view.innerHTML = `
    <div class="card">
      <h2>本試験形式 模試</h2>
      <p class="small muted">全分野から20問・50分計測（本試験の択一と同形式・全${QUESTIONS.length}問収録）</p>
      <button class="btn" id="mockBtn">20問模試を開始する</button>
      ${weak.length ? `<button class="btn secondary" id="weakBtn">択一の弱点復習（${weak.length}問）</button>` : ""}
      <hr class="sep">
      <div class="muted small">📝 本番フル模試 — 午後形式（択一20＋記述2）を <b>2時間30分</b> 通しで計測</div>
      <button class="btn secondary" id="fullMockBtn">フル模試を開始する</button>
    </div>
    <div class="card">
      <h2>一問一答（○×スピード演習）</h2>
      <p class="small muted">スキマ時間用。知識の穴を高速で潰す（全${FLASH.length}問収録）</p>
      <select id="flashCat">
        <option value="">全分野ミックス</option>
        ${FLASH_CATS.map((c) => `<option value="${c}">${esc(c)}</option>`).join("")}
      </select>
      ${sessionLenPicker()}
      <button class="btn" id="flashBtn">${sessionLen()}問スタート</button>
      ${weakF.length ? `<button class="btn secondary" id="flashWeakBtn">一問一答の弱点復習（${weakF.length}問）</button>` : ""}
      <hr class="sep">
      <div class="muted small">🧠 間隔反復（SRS）— 期日 ${srs.due}枚・新規 ${srs.newAvail}枚</div>
      <button class="btn secondary" id="srsMenuBtn">SRSで復習する</button>
    </div>
    <div class="card" style="border:1px solid var(--accent-deep)">
      <h2>🔀 ミックス演習（インターリービング）</h2>
      <p class="small muted">択一＋一問一答を全分野からまぜて出題。「どの知識を使うか見抜く力」＝本試験の得点力を鍛える</p>
      <button class="btn" id="mixBtn">ミックス${sessionLen()}問スタート</button>
      ${over.length ? `<button class="btn secondary" id="overBtn">過信の復習（自信あり×不正解 ${over.length}件）</button>` : ""}
    </div>
    <div class="card">
      <h2>🧪 学習法モード（科学的強化）</h2>
      <p class="small muted">研究で効果が示された手法をオンにできます（手数は少し増えますが定着が上がります）。</p>
      <label class="modetog"><input type="checkbox" data-mode="recall" ${MODE("recall") ? "checked" : ""}><span><b>アクティブリコール</b><br><span class="muted small">一問一答で先に答えと理由を思い出してからめくる（生成効果）</span></span></label>
      <label class="modetog"><input type="checkbox" data-mode="explain" ${MODE("explain") ? "checked" : ""}><span><b>自己説明</b><br><span class="muted small">解説の前に「なぜ？」を自分の言葉で説明（精緻化）</span></span></label>
      <label class="modetog"><input type="checkbox" data-mode="conf" ${MODE("conf") ? "checked" : ""}><span><b>自信度の記録</b><br><span class="muted small">答え合わせ前に自信を申告→「過信（自信あり×不正解）」を優先復習（較正）</span></span></label>
      ${TTS.supported ? `<label class="modetog"><input type="checkbox" data-mode="tts" ${MODE("tts") ? "checked" : ""}><span><b>🔊 自動読み上げ</b><br><span class="muted small">問題・解説を音声で自動再生（ハンズフリー）。各問・講義・条文の🔊でも再生でき、前/次/一時停止/速度(1〜2倍)を操作できます</span></span></label>` : ""}
      ${TTS.supported ? `<label class="modetog"><input type="checkbox" data-mode="zunda" ${localStorage.getItem("mode_zunda") !== "0" ? "checked" : ""}><span><b>🫛 ずんだもん口調</b><br><span class="muted small">🫛印の付いた講義・問題は<b>VOICEVOXのずんだもん本人の声</b>（事前生成）で再生。それ以外はこの設定で端末内蔵の声を「〜のだ」調・高めにして読み上げます。<br>音声生成: <b>VOICEVOX:ずんだもん</b></span></span></label>` : ""}
    </div>
    <h2 style="font-size:15px;margin:14px 4px 8px">択一・分野別演習</h2>
    ${catBtns}`;
  document
    .getElementById("mockBtn")
    .addEventListener("click", () => startQuiz(pickQuestions(null, 20), true));
  const wb = document.getElementById("weakBtn");
  if (wb)
    wb.addEventListener("click", () => startQuiz(weak.slice(0, 20), false));
  document
    .getElementById("fullMockBtn")
    .addEventListener("click", startFullMock);
  document.getElementById("flashBtn").addEventListener("click", () => {
    const cat = document.getElementById("flashCat").value || null;
    startFlash(pickFlash(cat, sessionLen()));
  });
  const fwb = document.getElementById("flashWeakBtn");
  if (fwb) fwb.addEventListener("click", () => startFlash(weakF.slice(0, 20)));
  document.getElementById("srsMenuBtn").addEventListener("click", startSrs);
  document
    .getElementById("mixBtn")
    .addEventListener("click", () => startMix(buildMixDeck(sessionLen())));
  const ob = document.getElementById("overBtn");
  if (ob) ob.addEventListener("click", () => startMix(over.slice(0, 20)));
  view.querySelectorAll("[data-slen]").forEach((b) =>
    b.addEventListener("click", () => {
      setSessionLen(Number(b.dataset.slen));
      renderQuizMenu();
    }),
  );
  view.querySelectorAll("[data-mode]").forEach((cb) =>
    cb.addEventListener("change", () => {
      localStorage.setItem("mode_" + cb.dataset.mode, cb.checked ? "1" : "0");
    }),
  );
  view
    .querySelectorAll("[data-cat]")
    .forEach((el) =>
      el.addEventListener("click", () =>
        startQuiz(pickQuestions(el.dataset.cat, 10), false),
      ),
    );
}

function pickQuestions(cat, n) {
  const pool = cat ? QUESTIONS.filter((q) => q.cat === cat) : [...QUESTIONS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

// ─────────── 一問一答（○×） ───────────
let flashState = null;

function pickFlash(cat, n) {
  const pool = cat ? FLASH.filter((f) => f.cat === cat) : [...FLASH];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

// ─────────── 学習法モード（科学的強化） ───────────
// localStorage フラグ: mode_recall(アクティブリコール) / mode_explain(自己説明) / mode_conf(自信度) / mode_tts(自動読み上げ)
const MODE = (k) => localStorage.getItem("mode_" + k) === "1";

// ─────────── 音声プレイヤー（ブラウザ内蔵TTS・オフライン可） ───────────
const stripHtml = (s) =>
  String(s)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const TTS_RATES = [1, 1.25, 1.5, 2];

// テキストを文（。！？）ごとのセグメントに分割（前/次で移動する単位）。
// iOS互換のため後読み正規表現は使わない。
function splitForSpeech(html, label) {
  const text = stripHtml(html);
  const segs = [];
  let cur = "";
  for (const ch of text) {
    cur += ch;
    if (ch === "。" || ch === "！" || ch === "？") {
      if (cur.trim()) segs.push({ text: cur.trim(), label });
      cur = "";
    }
  }
  if (cur.trim()) segs.push({ text: cur.trim(), label });
  return segs;
}

// ずんだもん口調（読み上げ用の語尾変換。画面表示テキストは変えない）。
function zundaStyle(t) {
  if (localStorage.getItem("mode_zunda") === "0") return t;
  return String(t).replace(/([^。！？]*?)([。！？])/g, (m, body, end) => {
    let b = body.trim();
    if (!b) return m;
    if (/(のだ|なのだ)$/.test(b)) return b + end;
    const r = b.replace(/(です|である|だ)$/, "なのだ");
    if (r !== b) return r + end;
    // 末尾が動詞・形容詞などなら「のだ」、それ以外は「なのだ」
    if (/(る|い|た|ない|う|く|ぐ|す|つ|ぬ|む|ん|よ)$/.test(b)) b += "のだ";
    else b += "なのだ";
    return b + end;
  });
}

const TTS = {
  q: [], // セグメント配列 [{text,label}]
  i: -1,
  rate: TTS_RATES.includes(Number(localStorage.getItem("ttsRate")))
    ? Number(localStorage.getItem("ttsRate"))
    : 1,
  paused: false,
  seq: 0,
  get supported() {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  },
  _jaVoice() {
    const vs = window.speechSynthesis.getVoices();
    return vs.find((v) => /ja(-|_)?JP|Japanese/i.test(v.lang + v.name));
  },
  // 後方互換: 単発読み上げ（1セグメント再生）
  speak(text) {
    this.play([{ text: String(text || "") }]);
  },
  play(segments) {
    if (!this.supported) return;
    if (typeof ZAUDIO !== "undefined") ZAUDIO.stop(); // 事前生成音声と重ねない
    const q = (segments || []).filter((s) => s && stripHtml(s.text));
    if (!q.length) return;
    this.q = q;
    this.i = 0;
    this.paused = false;
    this._bar();
    this._speak();
  },
  _speak() {
    if (this.i < 0 || this.i >= this.q.length) return this.stop();
    const seq = ++this.seq;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(
      zundaStyle(stripHtml(this.q[this.i].text)),
    );
    u.lang = "ja-JP";
    u.rate = this.rate;
    u.pitch = 1.5; // ずんだもん風に高め
    const v = this._jaVoice();
    if (v) u.voice = v;
    u.onend = () => {
      if (seq !== this.seq || this.paused) return; // 中断・速度変更時は自動送りしない
      if (this.i < this.q.length - 1) {
        this.i++;
        this._speak();
      } else this.stop();
    };
    this.paused = false;
    window.speechSynthesis.speak(u);
    this._update();
  },
  next() {
    if (this.i < this.q.length - 1) {
      this.i++;
      this.paused = false;
      this._speak();
    }
  },
  prev() {
    if (this.i > 0) this.i--;
    this.paused = false;
    this._speak();
  },
  toggle() {
    // iOS互換のため pause/resume ではなく「停止／現在の文を再生」で実装
    if (this.paused) {
      this.paused = false;
      this._speak();
    } else {
      this.paused = true;
      this.seq++;
      window.speechSynthesis.cancel();
      this._update();
    }
  },
  cycleRate() {
    this.rate =
      TTS_RATES[(TTS_RATES.indexOf(this.rate) + 1) % TTS_RATES.length];
    localStorage.setItem("ttsRate", String(this.rate));
    this._update();
    if (!this.paused) this._speak(); // 現在の文を新しい速度で再生
  },
  stop() {
    this.q = [];
    this.i = -1;
    this.paused = false;
    if (this.supported) {
      this.seq++;
      window.speechSynthesis.cancel();
    }
    const b = document.getElementById("playerBar");
    if (b) b.style.display = "none";
  },
  _bar() {
    let b = document.getElementById("playerBar");
    if (!b) {
      b = document.createElement("div");
      b.id = "playerBar";
      b.innerHTML = `
        <button id="plPrev" aria-label="前へ">⏮</button>
        <button id="plToggle" aria-label="再生／一時停止">⏸</button>
        <button id="plNext" aria-label="次へ">⏭</button>
        <span id="plLabel"></span>
        <button id="plRate" aria-label="再生速度">1×</button>
        <button id="plClose" aria-label="閉じる">✕</button>`;
      document.body.appendChild(b);
      b.querySelector("#plPrev").onclick = () => this.prev();
      b.querySelector("#plToggle").onclick = () => this.toggle();
      b.querySelector("#plNext").onclick = () => this.next();
      b.querySelector("#plRate").onclick = () => this.cycleRate();
      b.querySelector("#plClose").onclick = () => this.stop();
    }
    b.style.display = "flex";
  },
  _update() {
    const b = document.getElementById("playerBar");
    if (!b) return;
    b.querySelector("#plToggle").textContent = this.paused ? "▶️" : "⏸";
    b.querySelector("#plRate").textContent = this.rate + "×";
    const seg = this.q[this.i];
    b.querySelector("#plLabel").textContent =
      (seg && seg.label ? seg.label : "読み上げ") +
      ` ${this.i + 1}/${this.q.length}`;
    b.querySelector("#plPrev").disabled = this.i <= 0;
    b.querySelector("#plNext").disabled = this.i >= this.q.length - 1;
  },
};

// 秒数を m:ss（1時間以上なら h:mm:ss）にする。プレイヤーの現在位置表示用。
function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return "0:00";
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60) % 60;
  const h = Math.floor(sec / 3600);
  const pad = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// 前後に送る秒数。講義1本が12〜22分あるので、聞き逃しの戻りに使う。
const SKIP_SEC = 15;

// 事前生成した「ずんだもん本人の声」(VOICEVOX) のMP3を再生する。
// 音声が用意された講義・問題ではこれを使い、未収録の項目は TTS（内蔵の声）に自動フォールバック。
// クレジット表記「VOICEVOX:ずんだもん」必須（プレイヤーバーに常時表示）。
const ZAUDIO = {
  manifest: {},
  ready: false,
  el: null,
  id: null,
  seeking: false,
  async load() {
    try {
      const r = await fetch("audio/manifest.json", { cache: "no-cache" });
      this.manifest = r.ok ? await r.json() : {};
    } catch (e) {
      this.manifest = {};
    }
    this.ready = true;
  },
  has(id) {
    return !!this.manifest[id];
  },
  _rate() {
    const r = Number(localStorage.getItem("ttsRate"));
    return TTS_RATES.includes(r) ? r : 1;
  },
  toggle(id, label) {
    // 同一音声が再生中なら一時停止／再開
    if (this.id === id && this.el) {
      this.el.paused ? this.el.play() : this.el.pause();
      this._bar(label);
      return;
    }
    this.stop();
    if (TTS.supported) TTS.stop(); // TTSと重ねない
    const a = new Audio("audio/" + id + ".mp3");
    a.playbackRate = this._rate();
    this.el = a;
    this.id = id;
    a.onplay = () => this._bar(label);
    a.onpause = () => this._bar(label);
    a.onloadedmetadata = () => this._tick();
    a.ontimeupdate = () => this._tick();
    a.onended = () => this.stop();
    a.onerror = () => this.stop();
    a.play().catch(() => {});
    this._bar(label);
  },
  cycleRate() {
    const nx =
      TTS_RATES[(TTS_RATES.indexOf(this._rate()) + 1) % TTS_RATES.length];
    localStorage.setItem("ttsRate", String(nx));
    if (this.el) this.el.playbackRate = nx;
    this._bar();
  },
  /** 前後に秒送りする。講義は12〜22分あるので、聞き直しに要る。 */
  skip(sec) {
    if (!this.el || !isFinite(this.el.duration)) return;
    this.el.currentTime = Math.max(
      0,
      Math.min(this.el.duration, this.el.currentTime + sec),
    );
    this._tick();
  },
  /** 再生位置の表示を更新する。つまみを操作中は触らない。 */
  _tick() {
    const b = document.getElementById("zPlayer");
    if (!b || !this.el) return;
    const d = this.el.duration;
    b.querySelector("#zCur").textContent = fmtTime(this.el.currentTime);
    b.querySelector("#zDur").textContent = isFinite(d) ? fmtTime(d) : "--:--";
    if (!this.seeking && isFinite(d) && d > 0)
      b.querySelector("#zSeek").value = Math.round(
        (this.el.currentTime / d) * 1000,
      );
  },
  stop() {
    if (this.el) {
      this.el.pause();
      this.el = null;
      this.id = null;
    }
    this.seeking = false;
    const b = document.getElementById("zPlayer");
    if (b) {
      b.style.display = "none";
      b.querySelector("#zSeek").value = 0;
    }
  },
  _bar(label) {
    let b = document.getElementById("zPlayer");
    if (!b) {
      b = document.createElement("div");
      b.id = "zPlayer";
      b.innerHTML = `
        <div class="z-seek">
          <span id="zCur">0:00</span>
          <input id="zSeek" type="range" min="0" max="1000" value="0" step="1" aria-label="再生位置">
          <span id="zDur">--:--</span>
        </div>
        <button id="zBack" aria-label="15秒戻る">⏪</button>
        <button id="zToggle" aria-label="再生／一時停止">⏸</button>
        <button id="zFwd" aria-label="15秒進む">⏩</button>
        <span id="zLabel"></span>
        <button id="zRate" aria-label="再生速度">1×</button>
        <button id="zClose" aria-label="閉じる">✕</button>
        <span class="z-credit">VOICEVOX:ずんだもん</span>`;
      document.body.appendChild(b);
      b.querySelector("#zToggle").onclick = () => {
        if (this.el) this.el.paused ? this.el.play() : this.el.pause();
      };
      b.querySelector("#zRate").onclick = () => this.cycleRate();
      b.querySelector("#zClose").onclick = () => this.stop();
      b.querySelector("#zBack").onclick = () => this.skip(-SKIP_SEC);
      b.querySelector("#zFwd").onclick = () => this.skip(SKIP_SEC);
      // つまみを動かしている間は再生位置の自動更新を止める（指と競合させない）
      const sk = b.querySelector("#zSeek");
      sk.oninput = () => {
        this.seeking = true;
        const d = this.el && this.el.duration;
        if (d)
          b.querySelector("#zCur").textContent = fmtTime((sk.value / 1000) * d);
      };
      sk.onchange = () => {
        const d = this.el && this.el.duration;
        if (d) this.el.currentTime = (sk.value / 1000) * d;
        this.seeking = false;
      };
    }
    if (label !== undefined) b.dataset.label = label;
    b.style.display = "flex";
    b.querySelector("#zToggle").textContent =
      this.el && this.el.paused ? "▶️" : "⏸";
    b.querySelector("#zRate").textContent = this._rate() + "×";
    b.querySelector("#zLabel").textContent =
      "🫛 " + (b.dataset.label || "ずんだもん音声");
    this._tick();
  },
};

// 条文の音声ID（例: 規則100 → art_k100 / 調査士法45の2 → art_c45_2）。
// ファイル名に日本語を出さないよう、法令の接頭辞をASCII1文字に置き換える。
//
// 抽出スクリプト（extract_audio_text.mjs）は app.js を読み込んだうえで
// **この関数を呼ぶ**。対応表を二重に持つとずれても気づけないので、正本はここ1つ。
function artAudioId(key) {
  const prefix = {
    不登法: "f",
    規則: "k",
    準則: "j",
    民法: "m",
    区分所有法: "b",
    調査士法: "c",
    借地借家法: "s",
  };
  const m = String(key).match(/^(.+?)((?:\d+)(?:の\d+)?)$/);
  if (!m || !prefix[m[1]]) return null;
  return "art_" + prefix[m[1]] + m[2].replace(/の/g, "_");
}

// 読み上げの統一入口: 事前生成のずんだもん音声があればMP3、無ければTTS（内蔵の声）。
function speakContent(id, fallbackSegs, label) {
  if (ZAUDIO.has(id)) ZAUDIO.toggle(id, label);
  else if (TTS.supported) TTS.play(fallbackSegs);
}

// ─────────── セッション中の進捗バーと連続正解 ───────────
// 択一・一問一答・ミックス・SRS はすべて answerFlow を通るので、
// ここに置けば1か所の実装で全モードに効く。

// 何問目かを示すバー。done/total を渡すと描画する。
function sessBar(done, total) {
  if (!total) return "";
  const pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
  return `<div class="sess-bar" role="progressbar" aria-valuenow="${done}" aria-valuemin="0" aria-valuemax="${total}"><div style="width:${pct}%"></div></div>`;
}

// 連続正解。セッションを跨いで持ち越さない（開始時に必ず0へ戻す）。
let comboCount = 0;
function comboReset() {
  comboCount = 0;
}
function comboUpdate(ok) {
  comboCount = ok ? comboCount + 1 : 0;
  return comboCount;
}
// 2連続からバッジを出す。1問正解のたびに出すと意味を失うため。
function comboBadge() {
  if (comboCount < 2) return "";
  const hot = comboCount >= 5 ? " hot" : "";
  return `<span class="combo${hot}">${comboCount}連続正解${comboCount >= 5 ? " 🔥" : ""}</span>`;
}

// 解答後の共通フロー: (自信度→) 正誤開示+記録 (→自己説明) → 解説 → 次へ
// o: { box, kind, id, ok, defLaw, explHtml, reveal(), record(), onNext() }
// ─────────── 混同しやすい論点の対比 ───────────
// 単独記憶が壊れる主因は忘却ではなく混同で、択一はその境界に作られる。
// 間違えた直後こそ、隣に置いて見分け方を示す価値が最も高い。
//
// 表示するのは TOPIC_MAP.fixed（人が確認済みの割り当て）だけ。
// 機械提案(draft)は誤りが混ざるため出さない。誤った関連づけは無いより害がある。
function contrastCard(id) {
  if (typeof TOPICS === "undefined" || typeof TOPIC_MAP === "undefined")
    return "";
  const mine = TOPIC_MAP.fixed && TOPIC_MAP.fixed[id];
  if (!mine || !mine.length) return "";

  // 同じ対が複数の論点から出ることがあるので、相手の論点IDで重複を除く
  const seen = new Set(mine);
  const rows = [];
  // sub の付いた対は、2件の枠から主な対を押し出さないよう後ろに回す
  const extra = [];
  for (const tid of mine) {
    const t = TOPICS[tid];
    if (!t) continue;
    for (const c of t.contrast || []) {
      if (seen.has(c.with) || !TOPICS[c.with]) continue;
      seen.add(c.with);
      const row = { from: t.name, to: TOPICS[c.with].name, axis: c.axis };
      (c.sub ? extra : rows).push(row);
    }
  }
  // 対比の相手が全部その項目自身の論点だったとき（例: 持分と敷地権の割合を
  // 両方扱う設問）は、除外せずにその対を出す。見分けが要るのは正にそこだから。
  if (!rows.length) {
    const pairs = new Set();
    for (const tid of mine) {
      const t = TOPICS[tid];
      if (!t) continue;
      for (const c of t.contrast || []) {
        if (!mine.includes(c.with) || !TOPICS[c.with]) continue;
        // 相互リンクなので同じ対が両方向から来る。順不同のキーで1本にまとめる
        const key = [tid, c.with].sort().join("|");
        if (pairs.has(key)) continue;
        pairs.add(key);
        rows.push({ from: t.name, to: TOPICS[c.with].name, axis: c.axis });
      }
    }
  }
  rows.push(...extra);
  if (!rows.length) return "";

  // 出しすぎると読まれない。2件までに絞る
  const html = rows
    .slice(0, 2)
    .map(
      (r) =>
        `<div class="cxrow"><div class="cxpair">${esc(r.from)} <span>⇔</span> ${esc(r.to)}</div><div class="cxaxis">${esc(r.axis)}</div></div>`,
    )
    .join("");
  return `<div class="contrast"><b>⇔ 混同しやすいのはこれ</b>${html}</div>`;
}

function answerFlow(o) {
  const box = o.box;
  const showExpl = () => {
    box.innerHTML = o.explHtml;
    // 正誤の手ごたえ＋連続正解。解説そのものは変えない。
    const ex = box.querySelector(".expl");
    if (ex) {
      ex.classList.add(o.ok ? "fb-ok" : "fb-ng");
      const b = ex.querySelector("b");
      if (o.ok && b) b.insertAdjacentHTML("afterend", comboBadge());
    }
    // 間違えたときだけ出す。正解時にも出すと毎問ノイズになる
    if (!o.ok && ex) ex.insertAdjacentHTML("afterend", contrastCard(o.id));
    linkArticlesInElement(box, o.defLaw);
    if (MODE("tts")) TTS.play(splitForSpeech(box.textContent, "解説"));
    o.onNext();
  };
  const afterReveal = () => {
    if (MODE("explain")) {
      box.innerHTML = `<div class="se-prompt">🤔 <b>なぜこの答えになる？</b><br>条文・理由を<u>自分の言葉で</u>頭の中で説明してから開こう（精緻化）。</div>
        <button class="btn secondary" id="seGo">解説を見る →</button>`;
      document.getElementById("seGo").addEventListener("click", showExpl);
    } else showExpl();
  };
  const reveal = (confident) => {
    o.reveal();
    o.record();
    comboUpdate(o.ok); // 解説を出す前に更新しておく（showExpl が参照する）
    if (confident !== null)
      Store.recordConfidence(o.kind, o.id, confident, o.ok);
    updateStreak();
    afterReveal();
  };
  if (MODE("conf")) {
    // フィードバック前に自信を申告（較正のため正誤はまだ見せない）
    box.innerHTML = `<div class="conf-ask">答え合わせの前に — この答え、<b>自信は？</b></div>
      <div class="conf-row">
        <button class="btn conf-yes" id="cYes">自信あり</button>
        <button class="btn conf-no" id="cNo">自信なし</button>
      </div>`;
    document
      .getElementById("cYes")
      .addEventListener("click", () => reveal(true));
    document
      .getElementById("cNo")
      .addEventListener("click", () => reveal(false));
  } else reveal(null);
}

// 一問一答1問の描画（通常セッション・ミックス共用）。ctx で見出し・採点・次への遷移を注入。
function renderOneFlash(f, ctx) {
  const recall = MODE("recall");
  view.innerHTML = `
    <div class="card">
      <div class="qhead"><span>${ctx.label}</span><span class="tag">${esc(f.cat)}</span>${ctx.kindTag || ""}${TTS.supported || ZAUDIO.has("f_" + f.id) ? `<button class="spk" id="spkBtn" title="読み上げ">🔊${ZAUDIO.has("f_" + f.id) ? "🫛" : ""}</button>` : ""}</div>
      ${ctx.progress ? sessBar(ctx.progress[0], ctx.progress[1]) : ""}
      <p class="statement" style="min-height:72px"><b>${esc(f.s)}</b></p>
      ${recall ? `<button class="btn ghost" id="recallBtn">🧠 ○か×か・理由まで思い出した → めくる</button>` : ""}
      <div class="btn-row" id="oxRow"${recall ? ' style="display:none"' : ""}>
        <button class="btn" id="oxO" style="font-size:24px;background:var(--surface2);border:1px solid var(--border);color:var(--ok)">○</button>
        <button class="btn" id="oxX" style="font-size:24px;background:var(--surface2);border:1px solid var(--border);color:var(--ng)">×</button>
      </div>
      <div id="explBox"></div>
      <button class="btn" id="nextBtn" style="display:none">次へ →</button>
    </div>
    ${ctx.footHtml || ""}`;
  if (recall)
    document.getElementById("recallBtn").addEventListener("click", () => {
      document.getElementById("recallBtn").style.display = "none";
      document.getElementById("oxRow").style.display = "flex";
    });
  {
    const sb = document.getElementById("spkBtn");
    const segs = [{ text: f.s, label: "問題" }];
    if (sb)
      sb.addEventListener("click", () =>
        speakContent("f_" + f.id, segs, "一問一答"),
      );
    if (MODE("tts")) speakContent("f_" + f.id, segs, "一問一答"); // 自動読み上げ
  }
  const box = document.getElementById("explBox");
  const answer = (userSaysTrue) => {
    const ok = userSaysTrue === f.a;
    document.getElementById("oxO").disabled = true;
    document.getElementById("oxX").disabled = true;
    answerFlow({
      box,
      kind: "flash",
      id: f.id,
      ok,
      defLaw: defLawForCat(f.cat),
      explHtml: `<div class="expl"><b>${ok ? "正解！" : "不正解"}</b> 答えは <b>${f.a ? "○" : "×"}</b><br>${f.expl}</div>`,
      reveal: () => {
        document.getElementById(f.a ? "oxO" : "oxX").style.borderColor =
          "var(--ok)";
        if (!ok)
          document.getElementById(
            userSaysTrue ? "oxO" : "oxX",
          ).style.borderColor = "var(--ng)";
      },
      record: () => {
        Store.recordFlash(f.id, ok);
        ctx.onScored(ok);
      },
      onNext: () =>
        (document.getElementById("nextBtn").style.display = "block"),
    });
  };
  document.getElementById("oxO").addEventListener("click", () => answer(true));
  document.getElementById("oxX").addEventListener("click", () => answer(false));
  document.getElementById("nextBtn").addEventListener("click", ctx.next);
}

// 択一1問の描画（通常・ミックス共用）。組み合わせ問題(stmts)・自信度・自己説明に対応。
function renderOneQuiz(q, ctx) {
  const nums = ["1", "2", "3", "4", "5"];
  const KANA = ["ア", "イ", "ウ", "エ", "オ"];
  const stmtsHtml = q.stmts
    ? `<div class="stmts">${q.stmts
        .map(
          (s, i) =>
            `<div class="stmt"><span class="stmt-mark">${KANA[i]}</span><span>${esc(s)}</span></div>`,
        )
        .join("")}</div>`
    : "";
  view.innerHTML = `
    ${ctx.topHtml || ""}
    <div class="card">
      <div class="qhead"><span>${ctx.label}</span><span class="tag">${esc(q.cat)}</span>${ctx.kindTag || ""}${TTS.supported || ZAUDIO.has("q_" + q.id) ? `<button class="spk" id="spkBtn" title="読み上げ">🔊${ZAUDIO.has("q_" + q.id) ? "🫛" : ""}</button>` : ""}</div>
      ${ctx.progress ? sessBar(ctx.progress[0], ctx.progress[1]) : ""}
      <p class="statement"><b>${esc(q.q)}</b></p>
      ${stmtsHtml}
      <div id="choices">
        ${q.choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="cnum">${nums[i]}</span>${esc(c)}</button>`).join("")}
      </div>
      <div id="explBox"></div>
      <button class="btn" id="nextBtn" style="display:none">次へ →</button>
    </div>
    ${ctx.footHtml || ""}`;
  if (q.stmts)
    linkArticlesInElement(view.querySelector(".stmts"), defLawForCat(q.cat));
  // 読み上げ: 設問・ア〜オ・選択肢を「前/次」で移動できるセグメントに
  const readSegs = [
    { text: q.q, label: "設問" },
    ...(q.stmts
      ? q.stmts.map((s, i) => ({ text: KANA[i] + "、" + s, label: KANA[i] }))
      : []),
    ...q.choices.map((c, i) => ({
      text: nums[i] + "、" + c,
      label: "選択肢" + nums[i],
    })),
  ];
  {
    const sb = document.getElementById("spkBtn");
    if (sb)
      sb.addEventListener("click", () =>
        speakContent("q_" + q.id, readSegs, "択一"),
      );
    if (MODE("tts")) speakContent("q_" + q.id, readSegs, "択一");
  }
  const box = document.getElementById("explBox");
  view.querySelectorAll(".choice").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.i);
      const ok = i === q.answer;
      view.querySelectorAll(".choice").forEach((b) => (b.disabled = true));
      answerFlow({
        box,
        kind: "quiz",
        id: q.id,
        ok,
        defLaw: defLawForCat(q.cat),
        explHtml: `<div class="expl"><b>${ok ? "正解！" : "不正解"}</b> 正答は ${q.answer + 1}。<br>${q.expl}</div>`,
        reveal: () => {
          view.querySelectorAll(".choice").forEach((b, bi) => {
            if (bi === q.answer) b.classList.add("correct");
            else if (bi === i && !ok) b.classList.add("wrong");
          });
        },
        record: () => {
          Store.recordQuiz(q.id, ok);
          ctx.onScored(ok);
        },
        onNext: () =>
          (document.getElementById("nextBtn").style.display = "block"),
      });
    });
  });
  document.getElementById("nextBtn").addEventListener("click", ctx.next);
}

function startFlash(items) {
  comboReset();
  if (!items.length) return;
  flashState = { fs: items, idx: 0, ok: 0, wrong: [] };
  renderFlashQuestion();
}

function renderFlashQuestion() {
  const st = flashState;
  renderOneFlash(st.fs[st.idx], {
    label: `一問一答 ${st.idx + 1} / ${st.fs.length}`,
    progress: [st.idx, st.fs.length],
    footHtml: `<p class="muted small" style="text-align:center">正答: ${st.ok} / ${st.idx}</p>`,
    onScored: (ok) => {
      if (ok) st.ok++;
      else st.wrong.push(st.fs[st.idx].cat);
    },
    next: () => {
      st.idx++;
      if (st.idx >= st.fs.length) renderFlashResult();
      else renderFlashQuestion();
    },
  });
}

// 今回どこを間違えたかを分野ごとに出す。正答率だけでは次の一手が決まらないため。
function wrongBreakdown(wrong) {
  if (!wrong || !wrong.length) return "";
  const cnt = {};
  wrong.forEach((c) => (cnt[c] = (cnt[c] || 0) + 1));
  const rows = Object.entries(cnt)
    .sort((a, b) => b[1] - a[1])
    .map(
      ([c, n]) =>
        `<button class="wrongcat" data-wcat="${esc(c)}">${esc(c)} <b>${n}</b></button>`,
    )
    .join("");
  return `<div class="wrongbox"><div class="muted small">間違えた分野（押すとその分野の講義へ）</div><div class="wrongrow">${rows}</div></div>`;
}

// 分野名から、その分野の講義一覧へ移動する
function gotoLectureCat(cat) {
  gotoTab("lecture");
  requestAnimationFrame(() => {
    const target = LECTURES.find(
      (l) => l.cat === cat || (cat === "総論" && l.cat === "不登法総論"),
    );
    if (!target) return;
    const el = view.querySelector(`[data-lec="${target.id}"]`);
    if (el) el.scrollIntoView({ block: "center" });
  });
}

function wireWrongCat() {
  view
    .querySelectorAll("[data-wcat]")
    .forEach((b) =>
      b.addEventListener("click", () => gotoLectureCat(b.dataset.wcat)),
    );
}

function renderFlashResult() {
  const st = flashState;
  flashState = null;
  const n = st.fs.length;
  const rate = Math.round((st.ok / n) * 100);
  view.innerHTML = `
    <div class="card" style="text-align:center">
      <div class="kicker">一問一答 結果</div>
      <div style="font-size:40px;font-weight:800">${st.ok} <span style="font-size:16px;font-weight:400">/ ${n}問</span></div>
      <p>正答率 ${rate}%${rate >= 90 ? " — 仕上がってきた 🎉" : rate >= 70 ? " — もう一周で定着" : " — 講義に戻って基礎から"}</p>
      ${wrongBreakdown(st.wrong)}
      <button class="btn" id="againBtn">もう${sessionLen()}問</button>
      <button class="btn secondary" id="menuBtn">メニューへ戻る</button>
    </div>`;
  document
    .getElementById("againBtn")
    .addEventListener("click", () => startFlash(pickFlash(null, sessionLen())));
  document.getElementById("menuBtn").addEventListener("click", renderQuizMenu);
  wireWrongCat();
}

// ─────────── 間隔反復（SRS） ───────────
let srsState = null;

function startSrs() {
  comboReset();
  const { due, newCards } = Store.srsDueDeck();
  const deck = [...due, ...newCards];
  if (!deck.length) return renderSrsEmpty();
  srsState = {
    deck,
    idx: 0,
    good: 0,
    again: 0,
    total: deck.length,
    newCount: newCards.length,
  };
  renderSrsCard();
}

function renderSrsEmpty() {
  const next = Store.srsNextDue();
  const c = Store.srsCounts();
  view.innerHTML = `
    <div class="card" style="text-align:center">
      <div style="font-size:34px">🎉</div>
      <h2 style="margin:6px 0">今日の復習は完了！</h2>
      <p class="muted small">期日の来たカードはすべて消化しました。間隔をあけて再出題されます。</p>
      <div style="display:flex;gap:8px;justify-content:center;margin-top:10px">
        <span class="tag ok">習得 ${c.learned}/${c.total}</span>
        ${next ? `<span class="tag">次の期日 ${next}</span>` : ""}
      </div>
      <button class="btn secondary" id="srsBack" style="margin-top:14px">戻る</button>
    </div>`;
  document
    .getElementById("srsBack")
    .addEventListener("click", () => gotoTab("today"));
}

function renderSrsCard() {
  const st = srsState;
  const entry = st.deck[st.idx];
  const item = entry.item;
  const isNew = !Store.srsCard(entry.id);
  const left = st.total - st.idx;
  const head = `<div class="qhead">
        <span>🧠 復習 ${st.idx + 1} / ${st.total}</span>
        <span class="tag">${esc(item.cat)}</span>${entry.kind === "quiz" ? '<span class="tag">択一</span>' : ""}${isNew ? '<span class="tag warn">NEW</span>' : ""}
      </div>${sessBar(st.idx, st.total)}`;
  const foot = `<p class="muted small" style="text-align:center">残り ${left}枚（うち正解 ${st.good}・要再復習 ${st.again}）</p>`;

  if (entry.kind === "quiz") {
    const nums = ["1", "2", "3", "4", "5"];
    const KANA = ["ア", "イ", "ウ", "エ", "オ"];
    const stmtsHtml = item.stmts
      ? `<div class="stmts">${item.stmts.map((s, i) => `<div class="stmt"><span class="stmt-mark">${KANA[i]}</span><span>${esc(s)}</span></div>`).join("")}</div>`
      : "";
    view.innerHTML = `
    <button class="back" id="backBtn">← 復習をやめる</button>
    <div class="card">
      ${head}
      <p class="statement"><b>${esc(item.q)}</b></p>
      ${stmtsHtml}
      <div id="choices">
        ${item.choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="cnum">${nums[i]}</span>${esc(c)}</button>`).join("")}
      </div>
      <div id="explBox"></div>
      <div id="gradeBox"></div>
    </div>
    ${foot}`;
    if (item.stmts)
      linkArticlesInElement(
        view.querySelector(".stmts"),
        defLawForCat(item.cat),
      );
    view.querySelectorAll(".choice").forEach((btn) =>
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.i);
        const ok = i === item.answer;
        view.querySelectorAll(".choice").forEach((b, bi) => {
          b.disabled = true;
          if (bi === item.answer) b.classList.add("correct");
          else if (bi === i && !ok) b.classList.add("wrong");
        });
        const box = document.getElementById("explBox");
        box.innerHTML = `<div class="expl"><b>${ok ? "正解！" : "不正解"}</b> 正答は ${item.answer + 1}。<br>${item.expl}</div>`;
        linkArticlesInElement(box, defLawForCat(item.cat));
        renderSrsGrade(entry, ok);
      }),
    );
  } else {
    view.innerHTML = `
    <button class="back" id="backBtn">← 復習をやめる</button>
    <div class="card">
      ${head}
      <p class="statement" style="min-height:72px"><b>${esc(item.s)}</b></p>
      <div class="btn-row" id="oxRow">
        <button class="btn" id="oxO" style="font-size:24px;background:var(--surface2);border:1px solid var(--border);color:var(--ok)">○</button>
        <button class="btn" id="oxX" style="font-size:24px;background:var(--surface2);border:1px solid var(--border);color:var(--ng)">×</button>
      </div>
      <div id="explBox"></div>
      <div id="gradeBox"></div>
    </div>
    ${foot}`;
    const answer = (userSaysTrue) => {
      const ok = userSaysTrue === item.a;
      document.getElementById("oxO").disabled = true;
      document.getElementById("oxX").disabled = true;
      document.getElementById(item.a ? "oxO" : "oxX").style.borderColor =
        "var(--ok)";
      document.getElementById("explBox").innerHTML =
        `<div class="expl"><b>${ok ? "正解！" : "不正解"}</b> 答えは <b>${item.a ? "○" : "×"}</b><br>${item.expl}</div>`;
      linkArticlesInElement(
        document.getElementById("explBox"),
        defLawForCat(item.cat),
      );
      renderSrsGrade(entry, ok);
    };
    document
      .getElementById("oxO")
      .addEventListener("click", () => answer(true));
    document
      .getElementById("oxX")
      .addEventListener("click", () => answer(false));
  }
  document.getElementById("backBtn").addEventListener("click", () => {
    srsState = null;
    gotoTab("today");
  });
}

// 解答後の自己評価。間違いは自動でラプス、正解なら難易度を3段階で自己申告して次回間隔を決める。
function renderSrsGrade(entry, ok) {
  const box = document.getElementById("gradeBox");
  const dayLabel = (n) => (n === 1 ? "明日" : `${n}日後`);
  if (!ok) {
    box.innerHTML = `
      <p class="srs-next">❌ ${dayLabel(1)}にもう一度出題されます</p>
      <button class="btn" id="srsNext">次へ →</button>`;
    document.getElementById("srsNext").addEventListener("click", () => {
      Store.srsReview(entry.id, 1);
      advanceSrs(false);
    });
    return;
  }
  const grades = [
    { q: 3, label: "むずかしい", cls: "grade-hard" },
    { q: 4, label: "ふつう", cls: "grade-good" },
    { q: 5, label: "かんたん", cls: "grade-easy" },
  ];
  box.innerHTML = `
    <p class="srs-next">記憶の手応えで次回の間隔が決まります</p>
    <div class="grade-row">
      ${grades
        .map(
          (g) =>
            `<button class="btn ${g.cls}" data-q="${g.q}">${g.label}<small>${dayLabel(Store.srsPreview(entry.id, g.q))}</small></button>`,
        )
        .join("")}
    </div>`;
  box.querySelectorAll("[data-q]").forEach((btn) =>
    btn.addEventListener("click", () => {
      Store.srsReview(entry.id, Number(btn.dataset.q));
      advanceSrs(true);
    }),
  );
}

function advanceSrs(ok) {
  const st = srsState;
  ok ? st.good++ : st.again++;
  updateStreak();
  st.idx++;
  if (st.idx >= st.deck.length) renderSrsResult();
  else renderSrsCard();
}

function renderSrsResult() {
  const st = srsState;
  srsState = null;
  const c = Store.srsCounts();
  const next = Store.srsNextDue();
  view.innerHTML = `
    <div class="card" style="text-align:center">
      <div class="kicker">復習セッション完了</div>
      <div style="font-size:40px;font-weight:800">${st.good} <span style="font-size:16px;font-weight:400">/ ${st.total}枚</span></div>
      <p class="muted small">一発正解 ${st.good}枚・要再復習 ${st.again}枚（新規 ${st.newCount}枚を導入）</p>
      <div style="display:flex;gap:8px;justify-content:center;margin-top:8px">
        <span class="tag ${c.due ? "warn" : "ok"}">残り期日 ${c.due}枚</span>
        ${next ? `<span class="tag">次の期日 ${next}</span>` : ""}
      </div>
      ${c.due + c.newAvail ? '<button class="btn" id="srsMore">続けて復習する</button>' : ""}
      <button class="btn secondary" id="srsHome">今日のメニューへ</button>
    </div>`;
  const more = document.getElementById("srsMore");
  if (more) more.addEventListener("click", startSrs);
  document
    .getElementById("srsHome")
    .addEventListener("click", () => gotoTab("today"));
}

function startQuiz(questions, timed) {
  comboReset();
  if (!questions.length) return;
  quizState = {
    qs: questions,
    idx: 0,
    ok: 0,
    answers: [],
    timed,
    start: Date.now(),
    limit: 50 * 60,
  };
  renderQuizQuestion();
  if (timed) tickTimer();
}

function tickTimer() {
  if (!quizState || !quizState.timed) return;
  const el = document.getElementById("quizTimer");
  if (el) {
    const remain =
      quizState.limit - Math.floor((Date.now() - quizState.start) / 1000);
    if (remain <= 0) {
      renderQuizResult();
      return;
    }
    const mm = String(Math.floor(remain / 60)).padStart(2, "0");
    const ss = String(remain % 60).padStart(2, "0");
    el.textContent = `⏱ ${mm}:${ss}`;
  }
  setTimeout(tickTimer, 1000);
}

function renderQuizQuestion() {
  const st = quizState;
  const q = st.qs[st.idx];
  renderOneQuiz(q, {
    label: `第${st.idx + 1}問 / ${st.qs.length}問`,
    progress: [st.idx, st.qs.length],
    topHtml: st.timed ? '<div class="timer" id="quizTimer">⏱ 50:00</div>' : "",
    onScored: (ok) => {
      st.answers.push({ id: q.id, ok });
      if (ok) st.ok++;
    },
    next: () => {
      st.idx++;
      if (st.idx >= st.qs.length) renderQuizResult();
      else renderQuizQuestion();
    },
  });
}

function renderQuizResult() {
  const st = quizState;
  quizState = null;
  const n = st.answers.length;
  const rate = n ? Math.round((st.ok / n) * 100) : 0;
  const pts = (st.ok * 2.5).toFixed(1);
  const passed =
    st.timed && n === 20
      ? st.ok * 2.5 >= 32.5
        ? "基準点クリア圏内 🎉"
        : "基準点（目安32.5点）まであと一歩"
      : "";
  view.innerHTML = `
    <div class="card" style="text-align:center">
      <div class="kicker">結果</div>
      <div style="font-size:40px;font-weight:800">${st.ok} <span style="font-size:16px;font-weight:400">/ ${n}問</span></div>
      <p>正答率 ${rate}%${st.timed && n === 20 ? `（${pts}点換算）` : ""}</p>
      ${passed ? `<p class="small" style="color:var(--warn)">${passed}</p>` : ""}
      <button class="btn" id="againBtn">もう一度</button>
      <button class="btn secondary" id="menuBtn">メニューへ戻る</button>
    </div>`;
  document.getElementById("againBtn").addEventListener("click", renderQuizMenu);
  document.getElementById("menuBtn").addEventListener("click", renderQuizMenu);
}

// ─────────── ミックス演習（インターリービング） ───────────
// 択一と一問一答を全分野からまぜて出題し、「どの知識を使うか」を選ぶ力を鍛える。
let mixState = null;

function buildMixDeck(n) {
  const pool = [
    ...QUESTIONS.map((q) => ({ kind: "quiz", item: q })),
    ...FLASH.map((f) => ({ kind: "flash", item: f })),
  ];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

function startMix(deck) {
  comboReset();
  if (!deck || !deck.length) return;
  mixState = { deck, idx: 0, ok: 0, wrong: [] };
  renderMixItem();
}

function renderMixItem() {
  const st = mixState;
  const cur = st.deck[st.idx];
  const ctx = {
    label: `🔀 ミックス ${st.idx + 1} / ${st.deck.length}`,
    progress: [st.idx, st.deck.length],
    kindTag:
      cur.kind === "flash"
        ? '<span class="tag warn">一問一答</span>'
        : '<span class="tag">択一</span>',
    footHtml: `<p class="muted small" style="text-align:center">正答: ${st.ok} / ${st.idx}</p>`,
    onScored: (ok) => {
      if (ok) st.ok++;
      else st.wrong.push(cur.item.cat); // 結果画面で「どこを間違えたか」を出すため
    },
    next: () => {
      st.idx++;
      if (st.idx >= st.deck.length) renderMixResult();
      else renderMixItem();
    },
  };
  if (cur.kind === "flash") renderOneFlash(cur.item, ctx);
  else renderOneQuiz(cur.item, ctx);
}

function renderMixResult() {
  const st = mixState;
  mixState = null;
  const n = st.deck.length;
  const rate = Math.round((st.ok / n) * 100);
  view.innerHTML = `
    <div class="card" style="text-align:center">
      <div class="kicker">🔀 ミックス演習 結果</div>
      <div style="font-size:40px;font-weight:800">${st.ok} <span style="font-size:16px;font-weight:400">/ ${n}問</span></div>
      <p>正答率 ${rate}%</p>
      ${wrongBreakdown(st.wrong)}
      <p class="muted small">分野・形式をまぜる練習は、本試験で問われる「どの知識を使うか見抜く力」を鍛えます（インターリービング）。</p>
      <button class="btn" id="againBtn">もう${sessionLen()}問</button>
      <button class="btn secondary" id="menuBtn">メニューへ戻る</button>
    </div>`;
  document
    .getElementById("againBtn")
    .addEventListener("click", () => startMix(buildMixDeck(sessionLen())));
  document.getElementById("menuBtn").addEventListener("click", renderQuizMenu);
  wireWrongCat();
}

// ─────────── 本番フル模試（午後形式：択一20＋記述2を通し計測） ───────────
let fullMockState = null;

function startFullMock() {
  // 本試験の記述式は「土地1問＋建物または区分建物1問」（区分建物は隔年で出る傾向）。
  // 2問目は建物と区分建物をまとめた母集団から引く。分けてしまうと区分建物が
  // 一度も出ないまま本番を迎えることになる。
  const tochi = WRITTEN.filter((w) => w.type === "土地");
  const tatemono = WRITTEN.filter(
    (w) => w.type === "建物" || w.type === "区分建物",
  );
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const wIds = [];
  if (tochi.length) wIds.push(pick(tochi).id);
  if (tatemono.length) wIds.push(pick(tatemono).id);
  fullMockState = {
    qs: pickQuestions(null, 20),
    qIdx: 0,
    qOk: 0,
    wIds,
    wIdx: 0,
    wScores: [],
    start: Date.now(),
    limit: 150 * 60, // 午後の部 2時間30分
  };
  // 全フェーズに浮かぶ固定タイマー
  let tm = document.getElementById("mockTimer");
  if (!tm) {
    tm = document.createElement("div");
    tm.id = "mockTimer";
    tm.className = "timer mock-timer";
    document.body.appendChild(tm);
  }
  renderMockQuiz();
  mockTick();
}

function mockTick() {
  if (!fullMockState) return;
  const remain =
    fullMockState.limit - Math.floor((Date.now() - fullMockState.start) / 1000);
  if (remain <= 0) return renderFullMockResult();
  const el = document.getElementById("mockTimer");
  if (el) {
    const h = Math.floor(remain / 3600);
    const m = Math.floor((remain % 3600) / 60);
    const s = remain % 60;
    el.textContent = `⏱ ${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  setTimeout(mockTick, 1000);
}

function abortFullMock() {
  fullMockState = null;
  const tm = document.getElementById("mockTimer");
  if (tm) tm.remove();
  renderQuizMenu();
}

function renderMockQuiz() {
  const st = fullMockState;
  const q = st.qs[st.qIdx];
  renderOneQuiz(q, {
    label: `📝 フル模試 択一 ${st.qIdx + 1}/${st.qs.length}`,
    onScored: (ok) => {
      if (ok) st.qOk++;
    },
    next: () => {
      st.qIdx++;
      if (st.qIdx >= st.qs.length) renderMockWritten();
      else renderMockQuiz();
    },
  });
}

function renderMockWritten() {
  const st = fullMockState;
  if (st.wIdx >= st.wIds.length) return renderFullMockResult();
  renderWritten(st.wIds[st.wIdx], {
    mock: true,
    onDone: (score, total) => {
      st.wScores.push({ score, total });
      st.wIdx++;
      renderMockWritten();
    },
  });
}

function renderFullMockResult() {
  const st = fullMockState;
  fullMockState = null;
  const tm = document.getElementById("mockTimer");
  if (tm) tm.remove();
  // 本試験の配点に合わせて100点満点に換算する。
  // 択一 20問×2.5点＝50点／記述 2問×25点＝50点。
  // 記述はテンプレートごとに満点（ルーブリックの合計）が違うので、得点率で50点へ直す。
  const qPts = st.qOk * 2.5;
  const wScore = st.wScores.reduce((a, b) => a + b.score, 0);
  const wMax = st.wScores.reduce((a, b) => a + b.total, 0);
  const wPts = wMax ? (wScore / wMax) * 50 : 0;
  const totalPts = qPts + wPts;
  const usedMin = Math.round((Date.now() - st.start) / 60000);
  const overTime = usedMin > 150;

  // 例年の目安（STUDY_PLAN.md）。年度で動くので「目安」として示す。
  const QUIZ_LINE = 32.5; // 択一の基準点の目安
  const WRITTEN_LINE = 30; // 記述の基準点の目安
  const PASS_LINE = 73; // 合格点の目安（例年70〜75点前後）
  const mark = (ok) =>
    ok
      ? '<span class="ok-text">到達</span>'
      : '<span class="ng-text">未達</span>';

  view.innerHTML = `
    <div class="card" style="text-align:center">
      <div class="kicker">📝 本番フル模試 結果</div>
      <div style="font-size:34px;font-weight:800" class="mono">${totalPts.toFixed(1)}<span style="font-size:16px;font-weight:400"> / 100点</span></div>
      <div style="font-size:14px;margin:2px 0 8px" class="${overTime ? "ng-text" : "muted"}">
        所要 約${usedMin}分 / 150分${overTime ? `（${usedMin - 150}分 超過）` : ""}
      </div>
      <div class="statgrid">
        <div class="stat"><div class="v">${qPts.toFixed(1)}<span style="font-size:14px;font-weight:400">/50</span></div><div class="l">択一 ${st.qOk}/20問</div></div>
        <div class="stat"><div class="v">${wPts.toFixed(1)}<span style="font-size:14px;font-weight:400">/50</span></div><div class="l">記述 ${wScore}/${wMax}点分</div></div>
      </div>
      <table class="simple" style="margin-top:12px;text-align:left">
        <tr><th>判定の目安</th><th>基準</th><th>結果</th></tr>
        <tr><td>択一の基準点</td><td class="num">${QUIZ_LINE}点</td><td>${mark(qPts >= QUIZ_LINE)}</td></tr>
        <tr><td>記述の基準点</td><td class="num">${WRITTEN_LINE}点</td><td>${mark(wPts >= WRITTEN_LINE)}</td></tr>
        <tr><td>合格点</td><td class="num">${PASS_LINE}点</td><td>${mark(totalPts >= PASS_LINE)}</td></tr>
        <tr><td>時間内完答</td><td class="num">150分</td><td>${mark(!overTime)}</td></tr>
      </table>
      <p class="muted small" style="margin-top:10px;text-align:left">
        基準点・合格点は<b>例年の目安</b>で、年度によって動きます（択一30〜37.5点・記述30点前後・合格70〜75点前後）。<br>
        記述は<b>申請書と計算の穴埋めの正答率</b>を50点に換算したものです。<b>作図の出来は採点に含まれていません</b>ので、本番の得点とは一致しません。
      </p>
      <button class="btn" id="againBtn">もう一度フル模試</button>
      <button class="btn secondary" id="menuBtn">メニューへ戻る</button>
    </div>`;
  document.getElementById("againBtn").addEventListener("click", startFullMock);
  document.getElementById("menuBtn").addEventListener("click", renderQuizMenu);
}

// ─────────── 計算道場 ───────────
// 関数電卓の安全な式評価。ボタンで組んだ式（÷×−√π・sin/cos/tan）だけを受け付ける。
// 三角関数は度。許可文字以外が混じる式は null（評価しない）。
// 標準モードの式評価（fx-JP500相当）。三角・逆三角(度)・√・³√・累乗(^)・log/ln・
// abs・π・Ans(前回値)・変数(A〜F,X,Y,M)に対応。安全のため文字をホワイトリストで
// 限定し、関数と変数値だけを new Function に渡す（evalは使わない）。
function evalCalc(disp, ans) {
  let e = disp
    .replace(/÷/g, "/")
    .replace(/×/g, "*")
    .replace(/−/g, "-")
    .replace(/³√/g, "CBRT") // ³√ は √→SQRT より先に処理
    .replace(/√/g, "SQRT")
    .replace(/π/g, "PI")
    .replace(/Ans/g, "ANS")
    .replace(/\^/g, "**") // 累乗
    .replace(/asin/g, "ASIN") // 逆三角は sin/cos/tan より先に置換
    .replace(/acos/g, "ACOS")
    .replace(/atan/g, "ATAN")
    .replace(/sin/g, "SIN")
    .replace(/cos/g, "COS")
    .replace(/tan/g, "TAN")
    .replace(/abs/g, "ABS")
    .replace(/log/g, "LOG")
    .replace(/ln/g, "LN")
    .replace(/exp/g, "EXP");
  // 暗黙の乗算: 数字→英字/( 、)→英数字/( に × を補う（2A, 2(, )(等）
  e = e.replace(/(\d)([A-Z(])/g, "$1*$2").replace(/(\))([A-Z0-9(])/g, "$1*$2");
  if (!e.trim()) return null;
  // 数字・小数点・四則・累乗・括弧・空白・大文字英字のみ許可（小文字は置換漏れとして拒否）
  if (/[^0-9.+\-*/()\sA-Z]/.test(e)) return null;
  try {
    const V = calcVars;
    const f = new Function(
      "SIN",
      "COS",
      "TAN",
      "ASIN",
      "ACOS",
      "ATAN",
      "SQRT",
      "CBRT",
      "ABS",
      "LOG",
      "LN",
      "EXP",
      "PI",
      "ANS",
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "X",
      "Y",
      "M",
      '"use strict";return (' + e + ");",
    );
    const D = Math.PI / 180;
    const r = f(
      (x) => Math.sin(x * D),
      (x) => Math.cos(x * D),
      (x) => Math.tan(x * D),
      (x) => Math.asin(x) / D,
      (x) => Math.acos(x) / D,
      (x) => Math.atan(x) / D,
      Math.sqrt,
      Math.cbrt,
      Math.abs,
      Math.log10,
      Math.log,
      Math.exp,
      Math.PI,
      ans || 0,
      V.A,
      V.B,
      V.C,
      V.D,
      V.E,
      V.F,
      V.X,
      V.Y,
      V.M,
    );
    return typeof r === "number" && isFinite(r) ? r : null;
  } catch (_) {
    return null;
  }
}
function fmtNum(r) {
  // 浮動小数の誤差を丸めて、整数はそのまま・小数は最大8桁で表示
  const v = parseFloat(r.toPrecision(12));
  return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e8) / 1e8);
}

// 度→度分秒の分解と整形（秒は小数2桁・繰り上げ処理つき）
function dmsPartsOf(x) {
  const sign = x < 0 ? "-" : "";
  const v = Math.abs(x);
  let d = Math.floor(v);
  let m = Math.floor((v - d) * 60);
  let s = Math.round(((v - d) * 60 - m) * 60 * 100) / 100;
  if (s >= 60) {
    s -= 60;
    m += 1;
  }
  if (m >= 60) {
    m -= 60;
    d += 1;
  }
  return { sign, d, m, s };
}
function degToDms(x) {
  const p = dmsPartsOf(x);
  return `${p.sign}${p.d}° ${p.m}′ ${p.s}″`;
}

// ── 複素数（カシオ fx-JP500 複素数モード相当）。X=実部・Y=虚部、∠は度。──
function Cx(re, im) {
  return { re: re, im: im || 0 };
}
const CxOps = {
  add: (a, b) => Cx(a.re + b.re, a.im + b.im),
  sub: (a, b) => Cx(a.re - b.re, a.im - b.im),
  mul: (a, b) => Cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re),
  div: (a, b) => {
    const d = b.re * b.re + b.im * b.im;
    return Cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
  },
};
// 複素数式を再帰下降で評価。i・∠（極形式）・四則・括弧・暗黙の乗算に対応。
function evalCx(str) {
  const s = str
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, String(Math.PI));
  const toks = s.match(
    /Conjg|Arg|Abs|Re|Im|[A-F]|\d+\.?\d*|\.\d+|[+\-*/()i∠]/g,
  );
  if (!toks) return null;
  let pos = 0;
  const peek = () => toks[pos];
  const isNum = (t) => t && /[\d.]/.test(t[0]);
  const isVar = (t) => t && /^[A-F]$/.test(t);
  function expr() {
    let v = term();
    while (peek() === "+" || peek() === "-") {
      const op = toks[pos++];
      const t = term();
      v = op === "+" ? CxOps.add(v, t) : CxOps.sub(v, t);
    }
    return v;
  }
  function term() {
    let v = unary();
    while (true) {
      const p = peek();
      if (p === "*" || p === "/") {
        pos++;
        const u = unary();
        v = p === "*" ? CxOps.mul(v, u) : CxOps.div(v, u);
      } else if (p === "(" || p === "i" || isNum(p) || isVar(p)) {
        v = CxOps.mul(v, unary()); // 暗黙の乗算（例: 4i, 2(3+i), 2A, AB）
      } else break;
    }
    return v;
  }
  function unary() {
    if (peek() === "-") {
      pos++;
      return CxOps.mul(Cx(-1, 0), unary());
    }
    if (peek() === "+") {
      pos++;
      return unary();
    }
    return polar();
  }
  function polar() {
    const v = primary();
    if (peek() === "∠") {
      pos++;
      const ang = primary();
      const t = (ang.re * Math.PI) / 180;
      return Cx(v.re * Math.cos(t), v.re * Math.sin(t));
    }
    return v;
  }
  function primary() {
    const p = peek();
    if (p === "(") {
      pos++;
      const v = expr();
      if (peek() === ")") pos++;
      return v;
    }
    if (p === "i") {
      pos++;
      return Cx(0, 1);
    }
    if (isVar(p)) {
      pos++;
      const v = calcCxVars[p];
      return Cx(v.re, v.im);
    }
    if (p === "∠") {
      pos++;
      const ang = primary();
      const t = (ang.re * Math.PI) / 180;
      return Cx(Math.cos(t), Math.sin(t));
    }
    if (["Conjg", "Re", "Im", "Arg", "Abs"].includes(p)) {
      pos++;
      let arg;
      if (peek() === "(") {
        pos++;
        arg = expr();
        if (peek() === ")") pos++;
      } else arg = primary();
      if (p === "Conjg") return Cx(arg.re, -arg.im);
      if (p === "Re") return Cx(arg.re, 0);
      if (p === "Im") return Cx(arg.im, 0); // 虚部を実数として返す
      if (p === "Abs") return Cx(Math.hypot(arg.re, arg.im), 0); // 絶対値（距離）
      // Arg: 偏角（度・0〜360の方向角）
      return Cx(
        ((((Math.atan2(arg.im, arg.re) * 180) / Math.PI) % 360) + 360) % 360,
        0,
      );
    }
    if (isNum(p)) {
      pos++;
      return Cx(parseFloat(p), 0);
    }
    throw new Error("parse");
  }
  try {
    const r = expr();
    if (pos < toks.length) return null;
    if (!isFinite(r.re) || !isFinite(r.im)) return null;
    return r;
  } catch (_) {
    return null;
  }
}
// 複素数の直交形式・極形式（方向角は0〜360度）を整形
function fmtCx(z) {
  const reZ = Math.abs(z.re) < 1e-9,
    imZ = Math.abs(z.im) < 1e-9;
  let rect;
  if (imZ) rect = fmtNum(z.re);
  else if (reZ) rect = fmtNum(z.im) + "i";
  else
    rect =
      fmtNum(z.re) + (z.im >= 0 ? " + " : " - ") + fmtNum(Math.abs(z.im)) + "i";
  const r = Math.hypot(z.re, z.im);
  const az = ((((Math.atan2(z.im, z.re) * 180) / Math.PI) % 360) + 360) % 360;
  return { rect, r: fmtNum(r), theta: fmtNum(az), dms: degToDms(az) };
}

// 連立一次方程式（n=2,3）。ガウス・ジョルダン消去。一意でなければ null。
function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => row.concat([b[i]]));
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++)
      if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    if (Math.abs(M[piv][col]) < 1e-10) return null;
    [M[col], M[piv]] = [M[piv], M[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col] / M[col][col];
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

// 電卓の描画先（フルページの view か、計算問題の下に出すインライン枠）。
// calcBody* / wireKeypad はこの calcHost を基準に DOM を引く。
let calcHost = null;
let calcAns = 0; // 直近の計算結果（Ans）
// 関数電卓の変数メモリ（fx-JP500相当）。M+/M-/MR/MC は M を操作する。
let calcVars = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, X: 0, Y: 0, M: 0 };
let calcStoMode = false; // STO押下後、次に押す変数キーへ保存するモード
// 複素数モードの変数（座標を複素数で記憶。4点交点 P=A+(B−A)·t など）
let calcCxVars = {
  A: { re: 0, im: 0 },
  B: { re: 0, im: 0 },
  C: { re: 0, im: 0 },
  D: { re: 0, im: 0 },
  E: { re: 0, im: 0 },
  F: { re: 0, im: 0 },
};
let calcCxStoMode = false;

// トップレベルのカンマで引数を分割（Pol/Rec の2引数用）
function splitTopArgs(s) {
  let depth = 0,
    cur = "",
    out = [];
  for (const ch of s) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

// 計算問題・記述式の「下」に電卓をインライン表示／非表示する（問題文を隠さない）
function toggleInlineCalc() {
  const c = document.getElementById("calcInline");
  if (!c) return;
  const fab = document.getElementById("calcFab");
  if (c.dataset.open === "1") {
    c.innerHTML = "";
    c.dataset.open = "0";
    if (fab) fab.textContent = "🔢";
  } else {
    renderCalculator("std", c, true);
    c.dataset.open = "1";
    if (fab) fab.textContent = "🔽";
    c.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function renderCalculator(mode, host, embedded) {
  calcHost = host || view;
  mode = mode || "std";
  calcHost.innerHTML = `
    ${embedded ? "" : '<button class="back" id="backBtn">← 計算道場メニュー</button>'}
    <h2 style="font-size:15px;margin:4px">関数電卓</h2>
    <div class="seg seg-wide" id="calcModeSeg" style="margin:2px 4px 10px">
      <button data-mode="std" class="${mode === "std" ? "active" : ""}">標準</button>
      <button data-mode="cmplx" class="${mode === "cmplx" ? "active" : ""}">複素数</button>
      <button data-mode="eqn" class="${mode === "eqn" ? "active" : ""}">連立方程式</button>
    </div>
    <div id="calcBody"></div>`;
  if (!embedded)
    document
      .getElementById("backBtn")
      .addEventListener("click", renderCalcMenu);
  calcHost
    .querySelectorAll("#calcModeSeg button")
    .forEach((b) =>
      b.addEventListener("click", () =>
        renderCalculator(b.dataset.mode, calcHost, embedded),
      ),
    );
  if (mode === "cmplx") calcBodyCmplx();
  else if (mode === "eqn") calcBodyEqn(2);
  else calcBodyStd();
}

// 電卓をオーバーレイで開く（計算問題・記述式を解きながら使える）
function openCalcOverlay() {
  let ov = document.getElementById("calcOverlay");
  if (!ov) {
    ov = document.createElement("div");
    ov.id = "calcOverlay";
    ov.innerHTML = `<div class="calc-modal"><button class="calc-modal-close" id="calcOvClose" aria-label="閉じる">×</button><div id="calcModalBody"></div></div>`;
    document.body.appendChild(ov);
    ov.addEventListener("click", (e) => {
      if (e.target === ov) ov.style.display = "none";
    });
    document
      .getElementById("calcOvClose")
      .addEventListener("click", () => (ov.style.display = "none"));
  }
  ov.style.display = "flex";
  renderCalculator("std", document.getElementById("calcModalBody"), true);
}

// 共通: 表示式を組み立てるキーパッドの配線（評価関数は呼び出し側が渡す）
function wireKeypad(onEquals) {
  const disp = document.getElementById("calcDisp");
  const res = document.getElementById("calcRes");
  document.querySelectorAll("#calcBody .calc-key").forEach((b) =>
    b.addEventListener("click", () => {
      const k = b.dataset.k;
      if (k === "AC") {
        disp.value = "";
        res.innerHTML = "";
      } else if (k === "←") {
        disp.value = disp.value.slice(0, -1);
      } else if (k === "=") {
        onEquals(disp, res);
      } else {
        disp.value += ["sin", "cos", "tan", "√"].includes(k) ? k + "(" : k;
      }
    }),
  );
}

function calcBodyStd() {
  const KEYS = [
    "AC",
    "←",
    "(",
    ")",
    "sin",
    "cos",
    "tan",
    "√",
    "7",
    "8",
    "9",
    "÷",
    "4",
    "5",
    "6",
    "×",
    "1",
    "2",
    "3",
    "−",
    "0",
    ".",
    "π",
    "+",
    "=",
  ];
  const ops = ["÷", "×", "−", "+"];
  document.getElementById("calcBody").innerHTML = `
    <p class="muted small" style="margin:0 4px 8px"><b>三角関数は度(°)</b>。<b>Pol</b>(ΔX,ΔY)=距離・方向角／<b>Rec</b>(距離,方向角)=ΔX,ΔY／<b>Ans</b>=前回値／<b>M</b>=メモリ。</p>
    <div class="card">
      <input type="text" id="calcDisp" class="calc-disp" readonly value="" aria-label="式">
      <div id="calcRes" class="calc-res"></div>
      <div id="calcMemInd" class="calc-mem"></div>
      <div class="optn-row" id="fnRow">
        <button class="chip" data-ins="Pol(">Pol(</button>
        <button class="chip" data-ins="Rec(">Rec(</button>
        <button class="chip" data-ins="abs(">Abs(</button>
        <button class="chip" data-ins="asin(">sin⁻¹(</button>
        <button class="chip" data-ins="acos(">cos⁻¹(</button>
        <button class="chip" data-ins="atan(">tan⁻¹(</button>
        <button class="chip" data-ins="log(">log(</button>
        <button class="chip" data-ins="ln(">ln(</button>
      </div>
      <div class="optn-row" id="powRow">
        <button class="chip" data-ins="^2">x²</button>
        <button class="chip" data-ins="^3">x³</button>
        <button class="chip" data-ins="^">xʸ</button>
        <button class="chip" data-ins="^(-1)">x⁻¹</button>
        <button class="chip" data-ins="³√(">³√(</button>
        <button class="chip" data-ins="10^(">10ˣ</button>
        <button class="chip" data-ins="exp(">eˣ</button>
      </div>
      <div class="optn-row" id="varRow">
        <button class="chip" id="stoBtn">STO</button>
        ${["A", "B", "C", "D", "E", "F", "X", "Y", "M"].map((v) => `<button class="chip" data-var="${v}">${v}</button>`).join("")}
      </div>
      <div class="optn-row" id="memRow">
        <button class="chip" data-ins="Ans">Ans</button>
        <button class="chip" data-mem="M+">M+</button>
        <button class="chip" data-mem="M-">M−</button>
        <button class="chip" data-mem="MR">MR</button>
        <button class="chip" data-mem="MC">MC</button>
      </div>
      <div class="calc-pad">
        ${KEYS.map((k) => `<button class="calc-key${k === "=" ? " eq" : ""}${ops.includes(k) ? " op" : ""}${["sin", "cos", "tan", "√", "π"].includes(k) ? " fn" : ""}" data-k="${k}">${k}</button>`).join("")}
      </div>
      <button class="btn ghost" id="ansToDms" style="margin-top:9px">答え（度）を度分秒に変換</button>
    </div>
    <div class="card">
      <h2>度分秒 ⇄ 十進度</h2>
      <p class="muted small">測量の角度は度分秒。計算では十進度に直して使います。</p>
      <div class="set-row"><span>度 / 分 / 秒</span>
        <span><input id="dmsD" class="dms-in" inputmode="numeric" placeholder="度"><input id="dmsM" class="dms-in" inputmode="numeric" placeholder="分"><input id="dmsS" class="dms-in" inputmode="decimal" placeholder="秒"></span>
      </div>
      <button class="btn secondary" id="toDec" style="margin-top:2px">度分秒 → 十進度</button>
      <div class="set-row" style="margin-top:12px"><span>十進度</span><input id="decDeg" class="dms-in wide" inputmode="decimal" placeholder="例: 123.456789"></div>
      <button class="btn secondary" id="toDms" style="margin-top:2px">十進度 → 度分秒</button>
      <div id="dmsOut" class="expl" style="display:none"></div>
    </div>`;
  const VARS = ["A", "B", "C", "D", "E", "F", "X", "Y", "M"];
  const updMem = () => {
    const ind = document.getElementById("calcMemInd");
    if (!ind) return;
    if (calcStoMode) {
      ind.textContent = "STO: 保存先の変数キー（A〜M）を押す";
      return;
    }
    const stored = VARS.filter((k) => calcVars[k] !== 0);
    ind.textContent = stored.length
      ? stored.map((k) => k + "=" + fmtNum(calcVars[k])).join("  ")
      : "";
  };
  updMem();
  wireKeypad((disp, res) => {
    const v = disp.value.trim();
    const pol = v.match(/^Pol\((.+)\)$/);
    const rec = v.match(/^Rec\((.+)\)$/);
    if (pol || rec) {
      const args = splitTopArgs((pol || rec)[1]);
      if (args.length !== 2) {
        res.textContent = "Pol/Rec は値が2つ必要です";
        return;
      }
      const A = evalCalc(args[0], calcAns),
        B = evalCalc(args[1], calcAns);
      if (A === null || B === null) {
        res.textContent = "式を確認してください";
        return;
      }
      const D = Math.PI / 180;
      if (pol) {
        const r = Math.hypot(A, B);
        const th = ((((Math.atan2(B, A) * 180) / Math.PI) % 360) + 360) % 360;
        calcAns = r;
        res.innerHTML = `r（距離）= <b>${fmtNum(r)}</b><br>θ（方向角）= <b>${fmtNum(th)}°</b> <span class="muted">(${degToDms(th)})</span>`;
        disp.value = fmtNum(r);
      } else {
        const x = A * Math.cos(B * D),
          y = A * Math.sin(B * D);
        calcAns = x;
        res.innerHTML = `ΔX（北）= <b>${fmtNum(x)}</b><br>ΔY（東）= <b>${fmtNum(y)}</b>`;
        disp.value = fmtNum(x);
      }
      return;
    }
    const r = evalCalc(disp.value, calcAns);
    if (r === null) {
      res.textContent = "式を確認してください";
    } else {
      res.textContent = "= " + fmtNum(r);
      calcAns = r;
      disp.value = fmtNum(r);
    }
  });
  // 機能チップ(挿入) と メモリチップ(M+/M-/MR/MC)
  calcHost.querySelectorAll(".optn-row [data-ins]").forEach((b) =>
    b.addEventListener("click", () => {
      document.getElementById("calcDisp").value += b.dataset.ins;
    }),
  );
  calcHost.querySelectorAll(".optn-row [data-mem]").forEach((b) =>
    b.addEventListener("click", () => {
      const disp = document.getElementById("calcDisp");
      const m = b.dataset.mem;
      if (m === "MC") calcVars.M = 0;
      else if (m === "MR") disp.value += fmtNum(calcVars.M);
      else {
        const val = evalCalc(disp.value, calcAns);
        if (val !== null) calcVars.M += m === "M+" ? val : -val;
      }
      updMem();
    }),
  );
  // STO（記憶）と変数キー（A〜F,X,Y,M）。STO後に変数キーで保存、通常は式へ呼び出し。
  const stoBtn = document.getElementById("stoBtn");
  if (stoBtn)
    stoBtn.addEventListener("click", () => {
      calcStoMode = !calcStoMode;
      stoBtn.classList.toggle("active", calcStoMode);
      updMem();
    });
  calcHost.querySelectorAll("[data-var]").forEach((b) =>
    b.addEventListener("click", () => {
      const disp = document.getElementById("calcDisp");
      const v = b.dataset.var;
      if (calcStoMode) {
        const val = evalCalc(disp.value, calcAns);
        if (val !== null) {
          calcVars[v] = val;
          const res = document.getElementById("calcRes");
          if (res) res.textContent = v + " ← " + fmtNum(val);
        }
        calcStoMode = false;
        stoBtn.classList.remove("active");
        updMem();
      } else {
        disp.value += v;
      }
    }),
  );
  document.getElementById("ansToDms").addEventListener("click", () => {
    const disp = document.getElementById("calcDisp");
    const res = document.getElementById("calcRes");
    const v = evalCalc(disp.value);
    if (v === null) {
      res.textContent = "数値を確認してください";
      return;
    }
    res.innerHTML = `<b>${fmtNum(v)}°</b> ＝ <b>${degToDms(v)}</b>`;
  });
  const out = document.getElementById("dmsOut");
  const showOut = (html) => {
    out.style.display = "";
    out.innerHTML = html;
  };
  document.getElementById("toDec").addEventListener("click", () => {
    const D = Number(document.getElementById("dmsD").value) || 0;
    const M = Number(document.getElementById("dmsM").value) || 0;
    const S = Number(document.getElementById("dmsS").value) || 0;
    const dec = (D < 0 ? -1 : 1) * (Math.abs(D) + M / 60 + S / 3600);
    document.getElementById("decDeg").value = fmtNum(dec);
    showOut(`${D}° ${M}′ ${S}″ ＝ <b>${fmtNum(dec)}°</b>（十進度）`);
  });
  document.getElementById("toDms").addEventListener("click", () => {
    const x = Number(document.getElementById("decDeg").value);
    if (!isFinite(x)) {
      showOut("十進度の数値を入力してください。");
      return;
    }
    const p = dmsPartsOf(x);
    document.getElementById("dmsD").value = p.sign + p.d;
    document.getElementById("dmsM").value = p.m;
    document.getElementById("dmsS").value = p.s;
    showOut(`<b>${fmtNum(x)}°</b> ＝ ${degToDms(x)}`);
  });
}

function calcBodyCmplx() {
  const KEYS = [
    "AC",
    "←",
    "(",
    ")",
    "7",
    "8",
    "9",
    "÷",
    "4",
    "5",
    "6",
    "×",
    "1",
    "2",
    "3",
    "−",
    "0",
    ".",
    "i",
    "+",
    "∠",
    "=",
  ];
  const ops = ["÷", "×", "−", "+"];
  document.getElementById("calcBody").innerHTML = `
    <p class="muted small" style="margin:0 4px 10px">カシオ複素数モード相当。<b>X=実部・Y=虚部</b>、<b>∠＝方向角(度)</b>。座標は <b>STO→変数(A〜F)</b> に複素数で記憶できる。<br>放射: <code>既知点＋距離∠方向角</code>　逆計算: <code>(新点−既知点)</code>=で r∠θ。<br><b>4点交点</b>(直線AB×CD): A〜Dへ座標を記憶し <code>A+(B−A)×(Im((C−A)/(D−C))/Im((B−A)/(D−C)))</code> を=。</p>
    <div class="card">
      <input type="text" id="calcDisp" class="calc-disp" readonly value="" aria-label="複素数式" placeholder="例: 100+200i + 50∠30">
      <div id="calcRes" class="calc-res"></div>
      <div id="cxMemInd" class="calc-mem"></div>
      <div class="optn-row">
        <button class="chip" data-fn="Conjg(">Conjg(</button>
        <button class="chip" data-fn="Arg(">Arg(</button>
        <button class="chip" data-fn="Abs(">Abs(</button>
        <button class="chip" data-fn="Re(">Re(</button>
        <button class="chip" data-fn="Im(">Im(</button>
        <button class="chip" data-conv="polar">▸r∠θ</button>
        <button class="chip" data-conv="rect">▸a+bi</button>
        <button class="chip" data-conv="dms">→度分秒</button>
      </div>
      <div class="optn-row" id="cxVarRow">
        <button class="chip" id="cxStoBtn">STO</button>
        ${["A", "B", "C", "D", "E", "F"].map((v) => `<button class="chip" data-cxvar="${v}">${v}</button>`).join("")}
      </div>
      <div class="calc-pad">
        ${KEYS.map((k) => `<button class="calc-key${k === "=" ? " eq3" : ""}${ops.includes(k) ? " op" : ""}${["i", "∠"].includes(k) ? " fn" : ""}" data-k="${k}">${k}</button>`).join("")}
      </div>
    </div>`;
  wireKeypad((disp, res) => {
    const z = evalCx(disp.value);
    if (!z) {
      res.innerHTML = "式を確認してください";
      return;
    }
    const f = fmtCx(z);
    res.innerHTML = `直交 X,Y: <b>${f.rect}</b><br>極 r∠θ: <b>${f.r} ∠ ${f.theta}°</b>　<span class="muted">(${f.dms})</span>`;
    disp.value = f.rect;
  });
  calcHost.querySelectorAll(".optn-row [data-fn]").forEach((b) =>
    b.addEventListener("click", () => {
      document.getElementById("calcDisp").value += b.dataset.fn;
    }),
  );
  calcHost
    .querySelectorAll(".optn-row [data-conv]")
    .forEach((b) =>
      b.addEventListener("click", () => cmplxConvert(b.dataset.conv)),
    );
  // 複素数変数 STO（座標記憶）・呼び出し
  const updCxMem = () => {
    const ind = document.getElementById("cxMemInd");
    if (!ind) return;
    if (calcCxStoMode) {
      ind.textContent = "STO: 保存先の変数キー（A〜F）を押す";
      return;
    }
    const st = ["A", "B", "C", "D", "E", "F"].filter(
      (k) => calcCxVars[k].re !== 0 || calcCxVars[k].im !== 0,
    );
    ind.textContent = st.length
      ? st.map((k) => k + "=" + fmtCx(calcCxVars[k]).rect).join("  ／  ")
      : "";
  };
  updCxMem();
  const cxSto = document.getElementById("cxStoBtn");
  if (cxSto)
    cxSto.addEventListener("click", () => {
      calcCxStoMode = !calcCxStoMode;
      cxSto.classList.toggle("active", calcCxStoMode);
      updCxMem();
    });
  calcHost.querySelectorAll("[data-cxvar]").forEach((b) =>
    b.addEventListener("click", () => {
      const disp = document.getElementById("calcDisp");
      const v = b.dataset.cxvar;
      if (calcCxStoMode) {
        const z = evalCx(disp.value);
        if (z) {
          calcCxVars[v] = { re: z.re, im: z.im };
          const res = document.getElementById("calcRes");
          if (res) res.innerHTML = v + " ← <b>" + fmtCx(z).rect + "</b>";
        }
        calcCxStoMode = false;
        cxSto.classList.remove("active");
        updCxMem();
      } else {
        disp.value += v;
      }
    }),
  );
}

// 複素数モードの表示変換（▸r∠θ / ▸a+bi / →度分秒）。現在の式を評価して整形する。
function cmplxConvert(form) {
  const disp = document.getElementById("calcDisp");
  const res = document.getElementById("calcRes");
  if (!disp) return;
  const z = evalCx(disp.value);
  if (!z) {
    res.innerHTML = "式を確認してください";
    return;
  }
  const f = fmtCx(z);
  if (form === "polar") {
    disp.value = f.r + "∠" + f.theta;
    res.innerHTML = `極 r∠θ: <b>${f.r} ∠ ${f.theta}°</b>　<span class="muted">(${f.dms})</span>`;
  } else if (form === "rect") {
    disp.value = f.rect;
    res.innerHTML = `直交 X,Y: <b>${f.rect}</b>`;
  } else {
    res.innerHTML = `方向角 θ = <b>${f.theta}°</b> ＝ <b>${f.dms}</b>`;
  }
}

function calcBodyEqn(n) {
  n = n || 2;
  const vars = ["x", "y", "z"].slice(0, n);
  let rows = "";
  for (let r = 0; r < n; r++) {
    let cells = "";
    for (let c = 0; c < n; c++)
      cells += `<input class="eqn-in" id="eq_${r}_${c}" autocomplete="off"><span class="eqn-var">${vars[c]}</span>${c < n - 1 ? '<span class="eqn-op">+</span>' : ""}`;
    rows += `<div class="eqn-row">${cells}<span class="eqn-op">=</span><input class="eqn-in" id="eq_${r}_${n}" autocomplete="off"></div>`;
  }
  document.getElementById("calcBody").innerHTML = `
    <div class="seg" id="eqnNSeg" style="margin:0 4px 10px">
      <button data-n="2" class="${n === 2 ? "active" : ""}">2元</button>
      <button data-n="3" class="${n === 3 ? "active" : ""}">3元</button>
    </div>
    <div class="card">
      <p class="muted small">各係数を入力して解きます（一次・実数）。空欄は0。係数欄を選んでから下のボタンで <code>sin(30)</code> 等も入力できます。</p>
      ${rows}
      <div class="optn-row" id="eqFnRow">
        <button class="chip" data-eqfn="sin(">sin(</button>
        <button class="chip" data-eqfn="cos(">cos(</button>
        <button class="chip" data-eqfn="tan(">tan(</button>
        <button class="chip" data-eqfn="√(">√(</button>
        <button class="chip" data-eqfn="π">π</button>
        <button class="chip" data-eqfn="(">(</button>
        <button class="chip" data-eqfn=")">)</button>
        <button class="chip" data-eqfn="/">÷</button>
      </div>
      <button class="btn" id="eqnSolve">解く</button>
      <div id="eqnOut" class="expl" style="display:none"></div>
      <button class="btn ghost" id="eqnToDms" style="display:none;margin-top:8px">答えを度分秒に変換</button>
    </div>`;
  calcHost
    .querySelectorAll("#eqnNSeg button")
    .forEach((b) =>
      b.addEventListener("click", () => calcBodyEqn(+b.dataset.n)),
    );
  // 係数欄の関数ボタン: 最後にフォーカスした入力欄へ挿入する
  let lastEqIn = null;
  calcHost.querySelectorAll(".eqn-in").forEach((inp) =>
    inp.addEventListener("focus", () => {
      lastEqIn = inp;
    }),
  );
  calcHost.querySelectorAll("#eqFnRow [data-eqfn]").forEach((b) =>
    b.addEventListener("mousedown", (e) => {
      e.preventDefault(); // フォーカスを係数欄に残す
      const inp = lastEqIn || calcHost.querySelector(".eqn-in");
      if (inp) {
        inp.value += b.dataset.eqfn;
        inp.focus();
      }
    }),
  );
  const coef = (id) => {
    const raw = document.getElementById(id).value.trim();
    if (!raw) return 0;
    const v = evalCalc(raw); // sin(30) などの式も可
    return v === null ? Number(raw) || 0 : v;
  };
  document.getElementById("eqnSolve").addEventListener("click", () => {
    const A = [],
      bb = [];
    for (let r = 0; r < n; r++) {
      const row = [];
      for (let c = 0; c < n; c++) row.push(coef(`eq_${r}_${c}`));
      A.push(row);
      bb.push(coef(`eq_${r}_${n}`));
    }
    const out = document.getElementById("eqnOut");
    const dmsBtn = document.getElementById("eqnToDms");
    out.style.display = "";
    const sol = solveLinear(A, bb);
    if (sol) {
      out.innerHTML = sol
        .map((v, i) => `<b>${vars[i]} = ${fmtNum(v)}</b>`)
        .join("　");
      dmsBtn.style.display = "";
      dmsBtn.onclick = () => {
        out.innerHTML = sol
          .map(
            (v, i) =>
              `<b>${vars[i]} = ${fmtNum(v)}</b> <span class="muted">(${degToDms(v)})</span>`,
          )
          .join("<br>");
      };
    } else {
      out.innerHTML = "解が一意に定まりません（係数行列が特異）。";
      dmsBtn.style.display = "none";
    }
  });
}

function renderCalcMenu() {
  const d = Store.load();
  view.innerHTML =
    `<h2 style="font-size:15px;margin:4px">計算道場（無限自動生成）</h2>
    <p class="muted small" style="margin:0 4px 10px">毎日30分。問題は無限に自動生成される。関数電卓の <b>Pol/Rec</b>（または複素数モード）を使って解くこと（→ガイド「関数電卓の必須機能」）。</p>
    <div class="card clickable" data-guide-open="1" style="border:1px solid var(--accent-deep)">
      <b style="color:var(--accent)">📚 計算手法ガイド</b>
      <div class="muted small">各計算を「複素数／関数電卓／手計算」の3通りで詳解（公式・図解つき）</div>
    </div>
    <div class="card clickable" data-calc-mix="1" style="border:1px solid var(--accent-deep)">
      <b style="color:var(--accent)">🔀 種目ごちゃ混ぜ（インターリービング）</b>
      <div class="muted small">毎問ランダムに別の種目を出題。「どの解法を使うか」を見抜く力が鍛わり、本試験に直結（研究で効果実証）</div>
    </div>
    <div class="card clickable" data-history="calc" style="border:1px solid var(--accent-deep)">
      <b style="color:var(--accent)">🔁 履歴・解き直し</b>
      <div class="muted small">解いた問題を同じ数値でもう一度。間違えた問題だけに絞ることもできる。</div>
    </div>
    <div class="card clickable" data-calc-tool="1" style="border:1px solid var(--accent-deep)">
      <b style="color:var(--accent)">🔢 関数電卓・度分秒変換</b>
      <div class="muted small">三角関数(度)・√の計算と、度分秒⇄十進度の相互変換。スキマ計算に。</div>
    </div>
    <div class="card" style="padding:11px 14px">
      <div class="muted small" style="margin-bottom:7px">座標系（小数第3位・mm表示）</div>
      <div class="btn-row">
        <button class="btn ${CalcUtil.coordMode === "local" ? "" : "ghost"}" data-coord="local" style="margin-top:0">任意座標</button>
        <button class="btn ${CalcUtil.coordMode === "jgd" ? "" : "ghost"}" data-coord="jgd" style="margin-top:0">世界測地系</button>
      </div>
      <div class="muted small" style="margin-top:6px">${CalcUtil.coordMode === "jgd" ? "平面直角座標系（原点から±数千〜数万m・符号つき）で出題中" : "扱いやすい任意座標（100前後）で出題中"}</div>
    </div>` +
    (typeof CALC_GROUPS !== "undefined"
      ? CALC_GROUPS
      : [{ label: "", types: CALC_TYPES }]
    )
      .map((grp) => {
        const head = grp.label
          ? `<h3 style="margin:16px 4px 6px;font-size:12.5px;color:var(--muted);letter-spacing:.04em">${esc(grp.label)}</h3>`
          : "";
        return (
          head +
          grp.types
            .map((t) => {
              const g = CalcGen[t];
              const s = d.calc[t] || { ok: 0, ng: 0 };
              return `<div class="card clickable" data-calc="${t}" style="padding:13px 14px">
        <b>${esc(g.name)}</b>${calcFreqBadge(t)}
        <div class="muted small">${esc(g.desc)}</div>
        <div class="small" style="margin-top:4px"><span class="tag ok">正解 ${s.ok}</span><span class="tag ng">不正解 ${s.ng}</span></div>
      </div>`;
            })
            .join("")
        );
      })
      .join("");
  view
    .querySelector("[data-guide-open]")
    .addEventListener("click", renderCalcGuideList);
  view
    .querySelector("[data-calc-mix]")
    .addEventListener("click", () => renderCalcProblem("__mix__"));
  view
    .querySelector("[data-calc-tool]")
    .addEventListener("click", renderCalculator);
  view
    .querySelector("[data-history]")
    .addEventListener("click", () => renderHistory("calc"));
  view.querySelectorAll("[data-coord]").forEach((el) =>
    el.addEventListener("click", () => {
      CalcUtil.coordMode = el.dataset.coord;
      localStorage.setItem("calcCoordMode", CalcUtil.coordMode);
      renderCalcMenu();
    }),
  );
  view
    .querySelectorAll("[data-calc]")
    .forEach((el) =>
      el.addEventListener("click", () => renderCalcProblem(el.dataset.calc)),
    );
}

// ─────────── 計算手法ガイド ───────────
function renderCalcGuideList() {
  view.innerHTML =
    `<button class="back" id="backBtn">← 計算道場メニュー</button>
    <h2 style="font-size:15px;margin:4px">計算手法ガイド</h2>
    <p class="muted small" style="margin:0 4px 10px">各テーマを「複素数モード／関数電卓（複素数なし）／手計算」の3通りで、途中式を省略せず図解。公式も併記。</p>` +
    CALC_GUIDE.map(
      (
        g,
      ) => `<div class="card clickable" data-guide="${g.id}" style="padding:13px 14px">
        <span class="tag">${esc(g.tag)}</span>
        <div style="margin-top:4px"><b>${esc(g.name)}</b></div>
        <div class="muted small">${esc(g.short || "")}</div>
      </div>`,
    ).join("");
  document.getElementById("backBtn").addEventListener("click", renderCalcMenu);
  view
    .querySelectorAll("[data-guide]")
    .forEach((el) =>
      el.addEventListener("click", () => renderCalcGuide(el.dataset.guide)),
    );
}

// 計算手法ガイド → 対応する計算道場の種目。頻度表示を両方でそろえるための対応表。
// 電卓・複素数は「解き方」であって出題分野ではないので、頻度ではなく別の注記を出す。
const GUIDE_CALC_TYPE = {
  kiso: "dist",
  koten: "intersect",
  naibunten: "internal",
  "zahyoho-area": "area",
  bunkatsu: "internal",
  "traverse-heigosa": "closedTraverse",
  tousekihenkei: null, // 等積変形（答練では確認できず）
};

function guideFreqBadge(id) {
  const t = GUIDE_CALC_TYPE[id];
  if (t) return calcFreqBadge(t);
  if (id === "dentaku" || id === "fukusosu")
    return '<span class="freq-badge freq-base">全問で使う</span>';
  if (id === "tousekihenkei")
    return '<span class="freq-badge freq-none">答練では未確認</span>';
  return "";
}

function guideFreqNote(id) {
  const t = GUIDE_CALC_TYPE[id];
  if (t) return calcFreqNote(t);
  if (id === "dentaku" || id === "fukusosu")
    return `<p class="muted small freq-note">📊 これは出題分野ではなく<b>解き方</b>です。どの計算にも使うため、ここを速くすると全体が速くなります。</p>`;
  if (id === "tousekihenkei")
    return `<p class="muted small freq-note">📊 答練63冊（2019〜2023年度）では出題を確認できませんでした。<b>※調査対象は答練であり本試験そのものではないため、本試験に出ないという意味ではありません。</b>面積を保ったまま境界を付け替える考え方は分割の理解に役立つため残しています。</p>`;
  return "";
}

function renderCalcGuide(id) {
  const g = CALC_GUIDE.find((x) => x.id === id);
  if (!g) return renderCalcGuideList();
  const casesHtml = g.cases
    .map(
      (c, ci) => `
      <h3>${/^例題/.test(c.title) ? "" : `📝 例題${ci + 1}　`}${esc(c.title)}</h3>
      <div class="lecture-body">${c.setup}</div>
      ${c.methods
        .map(
          (m) =>
            `<div class="method ${m.cls}"><h4 class="mh">${esc(m.name)}</h4><div class="lecture-body">${m.body}</div></div>`,
        )
        .join("")}`,
    )
    .join('<hr class="sep">');
  const animHtml = g.anim
    ? `<div class="pat-stage calc-anim">${g.anim.scene}</div>
       <div class="pat-progress"><div id="caBar"></div></div>
       <div class="pat-narr" id="caNarr"></div>
       <div class="btn-row">
         <button class="btn secondary" id="caPrev">◀ 戻る</button>
         <button class="btn" id="caNext">次へ ▶</button>
       </div>
       <button class="btn ghost" id="caAuto">▶ 自動再生</button>`
    : g.figure
      ? `<canvas class="fig" id="figCanvas" width="640" height="480"></canvas><p class="muted small" style="text-align:center;margin-top:-4px">${esc(g.figCaption || "")}</p>`
      : "";
  view.innerHTML = `
    <button class="back" id="backBtn">← 計算手法ガイド一覧</button>
    <div class="card">
      <span class="tag">${esc(g.tag)}</span>${guideFreqBadge(g.id)}
      <h2>${esc(g.name)}</h2>
      ${guideFreqNote(g.id)}
      <div class="lecture-body">${g.intro}</div>
      ${animHtml}
      <div class="formula">${g.formula}</div>
      ${casesHtml}
    </div>`;
  document
    .getElementById("backBtn")
    .addEventListener("click", renderCalcGuideList);
  view
    .querySelectorAll(".lecture-body, .formula")
    .forEach((el) => linkArticlesInElement(el, null));
  if (g.anim) mountCalcAnim(g.anim);
  else if (g.figure) drawFigure(g.figure, true);
}

// 計算手法ガイドの座標系アニメ図解を手順送りする（renderPattern と同じ方式）。
// data-from/data-until を持つSVG要素を、現在の手順で opacity 表示切替する。
function mountCalcAnim(anim) {
  const svg = view.querySelector(".calc-anim svg");
  const narr = document.getElementById("caNarr");
  const bar = document.getElementById("caBar");
  const prev = document.getElementById("caPrev");
  const next = document.getElementById("caNext");
  const autoBtn = document.getElementById("caAuto");
  if (!svg || !narr) return;
  const maxStep = anim.steps.length - 1;
  let step = 0;
  let timer = null;
  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
      autoBtn.textContent = "▶ 自動再生";
    }
  }
  function draw() {
    svg.querySelectorAll("[data-from]").forEach((el) => {
      const from = +el.dataset.from;
      const until = el.dataset.until !== undefined ? +el.dataset.until : 99;
      el.style.transition = "opacity .45s";
      el.style.opacity = step >= from && step <= until ? "1" : "0";
    });
    narr.innerHTML = `<span class="pat-step">手順 ${step + 1} / ${maxStep + 1}</span>${esc(anim.steps[step])}`;
    bar.style.width = (step / maxStep) * 100 + "%";
    prev.disabled = step === 0;
    next.disabled = step === maxStep;
  }
  next.addEventListener("click", () => {
    stop();
    if (step < maxStep) step++;
    draw();
  });
  prev.addEventListener("click", () => {
    stop();
    if (step > 0) step--;
    draw();
  });
  autoBtn.addEventListener("click", () => {
    if (timer) return stop();
    if (step === maxStep) step = 0;
    autoBtn.textContent = "⏸ 停止";
    draw();
    timer = setInterval(() => {
      if (step >= maxStep) return stop();
      step++;
      draw();
    }, 2600);
  });
  draw();
}

// 秒を「3分12秒」の形にする。1分未満は秒だけ、ちょうどの分は「5分」と読ませる。
function secLabel(sec) {
  if (sec == null) return "—";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (!m) return `${s}秒`;
  return s ? `${m}分${s}秒` : `${m}分`;
}

// 計算の正解時に出す所要時間バッジ。目標5分に対する現在地と自己ベスト更新を伝える。
function timeBadgeHtml(type, sec, prevBest) {
  const target = Store.CALC_TARGET_SEC;
  const avg = Store.calcAvgSec(type);
  const isBest = prevBest == null || sec < prevBest;
  const withinTarget = sec <= target;
  const parts = [
    `⏱ <b>${secLabel(sec)}</b>`,
    withinTarget
      ? `<span class="ok-text">目標${secLabel(target)}以内 ✅</span>`
      : `<span class="muted">目標${secLabel(target)}まであと${secLabel(sec - target)}</span>`,
  ];
  if (isBest && prevBest != null) parts.push("🏅 自己ベスト更新");
  if (avg != null)
    parts.push(`<span class="muted">平均 ${secLabel(avg)}</span>`);
  return `<div class="small" style="margin:6px 0 2px;display:flex;flex-wrap:wrap;gap:10px">${parts.join("")}</div>`;
}

// 数値入力欄。iOS の数字キーパッド（inputmode=decimal）にはマイナスキーがないため、
// 符号を反転する ± ボタンを必ず添える。世界測地系の座標は X が負になるので必須。
// type は number ではなく text にする。number だと "-" だけの中間状態を
// ブラウザが弾いてしまい、空欄から符号だけ先に立てることができないため。
// inputmode=decimal なので数字キーパッドは従来どおり出る。
function numInputHtml(id, style) {
  return `<div class="num-input">
    <input type="text" id="${id}" inputmode="decimal" autocomplete="off"${style ? ` style="${style}"` : ""}>
    <button type="button" class="sign-btn" data-sign="${id}" title="符号を反転">±</button>
  </div>`;
}

// ± ボタンを有効にする。描画のたびに呼ぶ。
function wireSignButtons(root) {
  (root || document).querySelectorAll(".sign-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const el = document.getElementById(btn.dataset.sign);
      if (!el) return;
      const v = el.value.trim();
      // 空欄で押したときは「−」を置いておく。続けて数字を打てば負数になる。
      if (v === "" || v === "-") el.value = v === "-" ? "" : "-";
      else if (v.startsWith("-")) el.value = v.slice(1);
      else el.value = "-" + v;
      el.focus();
    });
  });
}

// 出題頻度（CALC_FREQ.weight）に比例して種目を選ぶ。頻度データのない種目は重み1。
function pickWeightedCalcType() {
  const weights = CALC_TYPES.map((t) =>
    CALC_FREQ[t] ? CALC_FREQ[t].weight : 1,
  );
  const total = weights.reduce((s, w) => s + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < CALC_TYPES.length; i++) {
    r -= weights[i];
    if (r < 0) return CALC_TYPES[i];
  }
  return CALC_TYPES[CALC_TYPES.length - 1];
}

function renderCalcProblem(type, opts) {
  opts = opts || {};
  // "__mix__" は種目をまぜるインターリービング: 毎問ランダムに別種目を出す
  const isMix = type === "__mix__";
  // ごちゃ混ぜは一様抽選ではなく出題頻度で重み付けする。
  // 本試験でよく使う型に多く当たり、薄い型にも一定の割合で触れられるようにするため。
  const realType = isMix ? pickWeightedCalcType() : type;
  const gen = CalcGen[realType];
  // 解き直しでは履歴の seed と座標系を渡され、同じ数値の問題が再現される
  const seed = opts.seed || wgNewSeed();
  const mode = opts.mode || CalcUtil.coordMode;
  const prob = withCalcSeed(seed, mode, () => gen.gen());
  let recorded = false;
  // 解答までの所要時間を計る。目標は1問5分以内（STUDY_PLAN Phase 2）。
  const startedAt = Date.now();
  const fieldsHtml = prob.fields
    .map((f, i) => {
      if (f.kind === "dms") {
        return `<label class="fld">${esc(f.label)}（度・分・秒）</label>
        <div style="display:flex;gap:6px">
          <input type="number" id="f${i}d" placeholder="度" inputmode="numeric">
          <input type="number" id="f${i}m" placeholder="分" inputmode="numeric">
          <input type="number" id="f${i}s" placeholder="秒" inputmode="numeric">
        </div>`;
      }
      return `<label class="fld">${esc(f.label)}</label>${numInputHtml(`f${i}`)}`;
    })
    .join("");

  view.innerHTML = `
    <button class="back" id="backBtn">← 計算道場メニュー</button>
    <div class="card">
      ${isMix ? '<span class="tag">🔀 ごちゃ混ぜ</span>' : ""}${opts.seed ? '<span class="tag">🔁 解き直し</span>' : ""}${calcFreqBadge(realType)}
      <h2>${esc(gen.name)}</h2>
      <div class="muted small">問題番号 #${seed}（${mode === "jgd" ? "世界測地系" : "任意座標"}）</div>
      ${calcFreqNote(realType)}
      ${prob.html}
      ${fieldsHtml}
      <button class="btn" id="checkBtn">答え合わせ</button>
      <div id="resultBox"></div>
      <div class="btn-row">
        <button class="btn secondary" id="nextProb">次の問題</button>
        <button class="btn ghost" id="sameProb">同じ問題をもう一度</button>
      </div>
    </div>
    <div id="calcInline" data-open="0"></div>
    <button class="calc-fab" id="calcFab" title="電卓の表示／非表示">🔢</button>`;
  document.getElementById("backBtn").addEventListener("click", renderCalcMenu);
  document
    .getElementById("calcFab")
    .addEventListener("click", toggleInlineCalc);
  document
    .getElementById("nextProb")
    .addEventListener("click", () => renderCalcProblem(type));
  document
    .getElementById("sameProb")
    .addEventListener("click", () =>
      renderCalcProblem(realType, { seed, mode }),
    );
  wireSignButtons();
  document.getElementById("checkBtn").addEventListener("click", () => {
    let allOk = true;
    prob.fields.forEach((f, i) => {
      let ok;
      if (f.kind === "dms") {
        const dv = Number(document.getElementById(`f${i}d`).value);
        const mv = Number(document.getElementById(`f${i}m`).value);
        const sv = Number(document.getElementById(`f${i}s`).value);
        const userSec = dv * 3600 + mv * 60 + sv;
        const ansSec = f.answer.d * 3600 + f.answer.m * 60 + f.answer.s;
        let diff = Math.abs(userSec - ansSec);
        diff = Math.min(diff, 360 * 3600 - diff);
        ok = diff <= f.tolSec;
        ["d", "m", "s"].forEach((k) => {
          const el = document.getElementById(`f${i}${k}`);
          el.classList.remove("fld-ok", "fld-ng");
          el.classList.add(ok ? "fld-ok" : "fld-ng");
        });
      } else {
        const v = Number(document.getElementById(`f${i}`).value);
        ok =
          document.getElementById(`f${i}`).value !== "" &&
          Math.abs(v - f.answer) <= f.tol;
        const el = document.getElementById(`f${i}`);
        el.classList.remove("fld-ok", "fld-ng");
        el.classList.add(ok ? "fld-ok" : "fld-ng");
      }
      if (!ok) allOk = false;
    });
    const sec = Math.round((Date.now() - startedAt) / 1000);
    const prevBest = (Store.load().calc[realType] || {}).bestSec || null;
    Store.recordCalc(realType, allOk, sec);
    // 履歴は1画面につき最初の答え合わせだけ残す（同じ問題の再採点で水増ししない）
    if (!recorded) {
      recorded = true;
      Store.recordHistory({
        kind: "calc",
        key: realType,
        seed,
        mode,
        ok: allOk,
        sec,
      });
    }
    updateStreak();
    const ansList = prob.fields
      .map(
        (f) =>
          `<li>${esc(f.label)}: <b>${f.kind === "dms" ? CalcUtil.dmsStr(f.answer) : f.answer}</b></li>`,
      )
      .join("");
    document.getElementById("resultBox").innerHTML = `
      <div class="expl">
        <b>${allOk ? "✅ 全問正解！" : "❌ 不正解あり"}</b>
        ${allOk ? timeBadgeHtml(realType, sec, prevBest) : ""}
        <ul style="margin:6px 0 10px 18px">${ansList}</ul>
        <b>解法</b>${prob.solution}
      </div>`;
  });
}

// ─────────── 記述式 ───────────
// ─────────── 申請書様式（白紙再現用） ───────────
// 本試験は答案用紙に印刷された申請書の枠を埋める形式。枠の構成を知らないと
// 計算が合っていても書く場所を間違える。様式を一覧して確認できるようにする。
function renderAppFormList() {
  view.innerHTML =
    `<button class="back" id="backBtn">← 記述式一覧</button>
    <h2 style="font-size:15px;margin:4px">📄 申請書様式（白紙再現）</h2>
    <p class="muted small" style="margin:0 4px 10px">登記の種類ごとに欄の構成が違う。<b>どの欄があるか</b>を先に覚えてしまえば、本番は計算結果を流し込むだけになる。まず様式を見ずに紙へ再現し、それから開いて答え合わせすること。</p>` +
    APP_FORMS.map(
      (
        f,
      ) => `<div class="card clickable" data-af="${f.id}" style="padding:13px 14px">
        <span class="tag">${esc(f.type)}</span>
        <div style="margin-top:4px"><b>${esc(f.name)}</b></div>
        <div class="muted small">${esc(f.use)}</div>
      </div>`,
    ).join("");
  document
    .getElementById("backBtn")
    .addEventListener("click", renderWrittenList);
  view
    .querySelectorAll("[data-af]")
    .forEach((el) =>
      el.addEventListener("click", () => renderAppForm(el.dataset.af)),
    );
}

function renderAppForm(id) {
  const f = APP_FORMS.find((x) => x.id === id);
  if (!f) return renderAppFormList();

  const blockHtml = (b) => {
    if (b.kind === "note") return `<p class="af-note">${esc(b.text)}</p>`;
    if (b.kind === "fields")
      return b.items
        .map(
          (it) =>
            `<div class="af-field"><span class="af-label">${esc(it)}</span><span class="af-blank"></span></div>`,
        )
        .join("");
    // kind === "table"
    const title = b.title
      ? `<p class="af-table-title"><b>${esc(b.title)}</b></p>`
      : "";
    // 表の上に来る単独項目（所在・家屋番号など）
    const pre = (b.pre || [])
      .map(
        (p) =>
          `<tr><th class="af-pre">${esc(p)}</th><td colspan="${b.head.length}"></td></tr>`,
      )
      .join("");
    const head = `<tr>${b.head.map((h) => `<th>${h}</th>`).join("")}</tr>`;
    const body = Array.from(
      { length: b.rows },
      () => `<tr>${b.head.map(() => "<td></td>").join("")}</tr>`,
    ).join("");
    // 本番の様式では欄名が左端に縦書きで入る。ただしスマホ幅では長い欄名が
    // 表の高さを超えて下に余白を作るので、8文字を超えるものは見出しに切り替える。
    const useSide = b.side && b.side.length <= 8;
    const side = useSide ? `<div class="af-side">${esc(b.side)}</div>` : "";
    const caption =
      b.side && !useSide
        ? `<p class="af-table-title"><b>${esc(b.side)}</b></p>`
        : "";
    return `${title}${caption}<div class="af-table-wrap">${side}<div class="table-scroll"><table class="simple af-table">
      ${pre ? `<tbody>${pre}</tbody>` : ""}
      <tbody>${head}${body}</tbody>
    </table></div></div>`;
  };

  view.innerHTML = `
    <button class="back" id="backBtn">← 申請書様式一覧</button>
    <div class="card">
      <span class="tag">${esc(f.type)}</span>
      <h2 style="margin-top:6px">${esc(f.name)}</h2>
      <p class="muted small" style="margin:-2px 0 10px">${esc(f.use)}</p>
      <div class="af-sheet">
        <p class="af-title">登 記 申 請 書</p>
        ${f.blocks.map(blockHtml).join("")}
      </div>
    </div>
    <div class="card">
      <h2 style="font-size:15px">記載のポイント</h2>
      <ul class="af-points">${f.points.map((p) => `<li>${p}</li>`).join("")}</ul>
    </div>`;
  document
    .getElementById("backBtn")
    .addEventListener("click", renderAppFormList);
  // ポイント中の条文をタップ可能にする
  view
    .querySelectorAll(".af-points")
    .forEach((el) => linkArticlesInElement(el, null));
}

// 記述式は29本あり、平坦に並べると「まだやっていないもの」「点が取れなかったもの」を
// 探せない。難易度と履歴で絞り込めるようにする。
const WRITTEN_FILTERS = [
  ["all", "すべて"],
  ["todo", "未着手"],
  ["review", "要復習"],
  ["基礎", "基礎"],
  ["標準", "標準"],
  ["応用", "応用"],
  ["本試験", "本試験形式"],
];
function writtenFilter() {
  const v = localStorage.getItem("writtenFilter");
  return WRITTEN_FILTERS.some(([k]) => k === v) ? v : "all";
}
// 前回8割未満を「要復習」とする（本試験の記述の基準点が6割、余裕を見て8割）
function writtenNeedsReview(rec) {
  return rec && rec.total && rec.score / rec.total < 0.8;
}
function writtenLevelBadge(lv) {
  if (!lv) return "";
  const cls = lv === "基礎" ? "wl-b" : lv === "応用" ? "wl-a" : "wl-s";
  return `<span class="wlv ${cls}">${lv}</span>`;
}

function renderWrittenList() {
  const d = Store.load();
  const combos = WRITTEN.filter((w) => w.combo).length;
  const f = writtenFilter();
  const match = (w) => {
    const r = d.written[w.id];
    if (f === "all") return true;
    if (f === "todo") return !r;
    if (f === "review") return writtenNeedsReview(r);
    return w.level === f;
  };
  const list = WRITTEN.filter(match);
  const counts = {};
  WRITTEN_FILTERS.forEach(([k]) => {
    counts[k] = WRITTEN.filter((w) => {
      const r = d.written[w.id];
      if (k === "all") return true;
      if (k === "todo") return !r;
      if (k === "review") return writtenNeedsReview(r);
      return w.level === k;
    }).length;
  });

  view.innerHTML =
    `<h2 style="font-size:15px;margin:4px">記述式（書式）実践問題</h2>
    <p class="muted small" style="margin:0 4px 6px">紙と電卓と三角定規を用意して、実際に作図・申請書を書いてから答え合わせすること。</p>
    <div class="card clickable" id="histEntry" style="padding:13px 14px;border:1px solid var(--accent-deep)">
      <b style="color:var(--accent)">🔁 履歴・解き直し</b>
      <div class="muted small">解いた問題を同じ座標・同じ当事者でもう一度。</div>
    </div>
    <div class="card clickable" id="afEntry" style="padding:13px 14px;border:1px solid var(--accent-deep)">
      <b style="color:var(--accent)">📄 申請書様式（白紙再現）</b>
      <div class="muted small">登記の種類ごとの欄の構成を確認する。まず紙に再現してから開くこと。</div>
    </div>
    <p class="small" style="margin:0 4px 10px;color:var(--accent)">🎲 <b>開くたびに問題が変わります</b>（座標値・地目・地番・当事者・日付を毎回振り直し）。うち${combos}問は<b>登記の組み合わせ問題</b>で、申請件数と登記の目的まで問われます。</p>
    <div class="wfilter">${WRITTEN_FILTERS.map(([k, label]) => `<button class="wf${k === f ? " on" : ""}" data-wf="${k}"${counts[k] ? "" : " disabled"}>${label} <b>${counts[k]}</b></button>`).join("")}</div>` +
    (list.length
      ? list
          .map((w) => {
            const r = d.written[w.id];
            const comboTags = (w.combo || [])
              .map((c) => `<span class="tag warn">${esc(c)}</span>`)
              .join("");
            return `<div class="card clickable" data-w="${w.id}" style="padding:13px 14px">
        <span class="tag">${esc(w.type)}</span>${writtenLevelBadge(w.level)}${comboTags}<span class="muted small">${esc(w.target)}</span>
        <div style="margin-top:4px"><b>${esc(w.title)}</b></div>
        ${r ? `<span class="tag ${r.score / r.total >= 0.8 ? "ok" : "warn"}">前回 ${r.score}/${r.total}</span>` : ""}
      </div>`;
          })
          .join("")
      : `<p class="muted small" style="text-align:center;margin:18px 4px">この条件に当てはまる問題はありません。</p>`);

  view.querySelectorAll("[data-wf]").forEach((b) =>
    b.addEventListener("click", () => {
      localStorage.setItem("writtenFilter", b.dataset.wf);
      renderWrittenList();
    }),
  );
  view
    .querySelectorAll("[data-w]")
    .forEach((el) =>
      el.addEventListener("click", () => renderWritten(el.dataset.w)),
    );
  document
    .getElementById("afEntry")
    .addEventListener("click", renderAppFormList);
  document
    .getElementById("histEntry")
    .addEventListener("click", () => renderHistory("written"));
}

// ─────────── 履歴・解き直し ───────────
// 計算・記述式の履歴を新しい順に出し、タップで同じ seed の問題を再出題する。
// kind: "calc" | "written"。filter は localStorage に覚えさせず画面内だけで持つ。
const HISTORY_SHOW_MAX = 100;

function renderHistory(kind, onlyNg) {
  const isCalc = kind === "calc";
  const all = Store.load().history.filter((h) => h.kind === kind);
  const list = all.filter((h) => !onlyNg || !h.ok).slice(0, HISTORY_SHOW_MAX);
  const nameOf = (h) => {
    if (isCalc) return CalcGen[h.key] ? CalcGen[h.key].name : h.key;
    const w = WRITTEN.find((x) => x.id === h.key);
    return w ? w.title : h.key;
  };
  const rows = list
    .map((h) => {
      const idx = all.indexOf(h);
      const result = isCalc
        ? h.ok
          ? "✅"
          : "❌"
        : `${h.ok ? "✅" : "❌"} ${h.score}/${h.total}`;
      const mode = isCalc && h.mode === "jgd" ? "・世界測地系" : "";
      return `<div class="card clickable" data-hi="${idx}" style="padding:11px 14px">
        <div><b>${result}</b> ${esc(nameOf(h))}</div>
        <div class="muted small">${esc(h.date)}${mode}・#${h.seed}${h.sec ? "・" + h.sec + "秒" : ""}</div>
      </div>`;
    })
    .join("");
  view.innerHTML = `
    <button class="back" id="backBtn">← ${isCalc ? "計算道場メニュー" : "記述式一覧"}</button>
    <h2 style="font-size:15px;margin:4px">🔁 履歴・解き直し（${isCalc ? "計算" : "記述式"}）</h2>
    <p class="muted small" style="margin:0 4px 8px">タップすると、そのときと同じ数値の問題をもう一度解けます（直近${Store.HISTORY_MAX}件まで保存）。</p>
    <div class="wfilter">
      <button class="wf${onlyNg ? "" : " on"}" data-hf="0">すべて <b>${all.length}</b></button>
      <button class="wf${onlyNg ? " on" : ""}" data-hf="1">❌ 間違えた <b>${all.filter((h) => !h.ok).length}</b></button>
    </div>
    ${rows || '<p class="muted small" style="text-align:center;margin:18px 4px">該当する履歴はまだありません。</p>'}`;
  document
    .getElementById("backBtn")
    .addEventListener("click", isCalc ? renderCalcMenu : renderWrittenList);
  view
    .querySelectorAll("[data-hf]")
    .forEach((b) =>
      b.addEventListener("click", () => renderHistory(kind, b.dataset.hf === "1")),
    );
  view.querySelectorAll("[data-hi]").forEach((el) =>
    el.addEventListener("click", () => {
      const h = all[Number(el.dataset.hi)];
      if (isCalc) renderCalcProblem(h.key, { seed: h.seed, mode: h.mode });
      else renderWritten(h.key, { seed: h.seed });
    }),
  );
}

// 作図の自己採点チェックリスト。
// 手描きの図面は機械採点できないので、準則が定める記載事項を項目に落として自己申告させる。
// 本試験の減点は「求積を間違えた」より「記載事項を落とした」で起きることが多いため、
// 何を書き忘れたかを毎回突きつけるのがねらい。得点は自己申告なので本採点とは分けて表示する。
function figChecklistHtml(w) {
  const items = w.figureChecks || [];
  if (!items.length) return "";
  return `
    <div class="fig-check" id="figCheck">
      <div class="sb-row" style="margin-bottom:6px">
        <span><b>📐 作図の自己チェック</b>（図面に書けていた項目にチェック）</span>
        <span id="figCheckScore" class="muted">0 / ${items.length}</span>
      </div>
      ${items
        .map(
          (t, i) =>
            `<label class="fig-check-item"><input type="checkbox" data-fc="${i}"> <span>${esc(t)}</span></label>`,
        )
        .join("")}
      <p class="muted small" style="margin:6px 0 0">自己申告のため上の得点には含めません。チェックが付かなかった項目が本番での減点箇所です。</p>
    </div>`;
}

// チェックボックスの集計を配線する
function wireFigChecklist() {
  const box = document.getElementById("figCheck");
  if (!box) return;
  const boxes = box.querySelectorAll("input[data-fc]");
  const out = document.getElementById("figCheckScore");
  const update = () => {
    const n = box.querySelectorAll("input[data-fc]:checked").length;
    out.textContent = `${n} / ${boxes.length}`;
    out.className = n === boxes.length ? "ok-text" : "muted";
  };
  boxes.forEach((b) => b.addEventListener("change", update));
}

// ─────────── 申請書の答案用紙レイアウト ───────────
// 本試験は印刷された申請書の枠に書き込む。appForm の各項目をその枠の位置に並べる。
// 入力欄の id（wf{i}）は従来のままなので、採点処理は触らない。
// 枠に載る項目は slot（明示）または label で判定し、載らないもの（申請件数・申請義務の有無など
// 申請書の外で問う判断設問）は枠の下に別立てで出す。
const SHEET_SLOTS = [
  ["purpose", "登記の目的", /登記の目的/],
  ["cause", "登記原因及びその日付", /^登記原因及びその日付/],
  ["attach", "添付情報", /^添付情報/],
  ["applicant", "申請人", /^申請人(の資格)?$/],
  ["tax", "登録免許税", /^登録免許税$/],
];

// 申請書の表の定義。cols は [列キー, 見出し]。tail は「登記原因及びその日付」列を付ける表。
const SHEET_TABLES = {
  tochi: {
    side: "土地の表示",
    pres: ["所在"],
    cols: [
      ["chiban", "①地番"],
      ["chimoku", "②地目"],
      ["chiseki", "③地積（㎡）"],
    ],
    tail: true,
  },
  // 地目変更と合筆を一の申請情報でする申請書など、行ごとに登記原因が違う土地の表示（原因欄に入力できる）
  tochiG: {
    side: "土地の表示",
    pres: ["所在"],
    cols: [
      ["chiban", "①地番"],
      ["chimoku", "②地目"],
      ["chiseki", "③地積（㎡）"],
    ],
    tail: true,
    genCol: true,
  },
  // 連件の申請書では1件目・2件目それぞれに土地の表示の表がある
  tochi1: {
    side: "土地の表示（1件目）",
    pres: ["所在"],
    cols: [
      ["chiban", "①地番"],
      ["chimoku", "②地目"],
      ["chiseki", "③地積（㎡）"],
    ],
    tail: true,
  },
  tochi2: {
    side: "土地の表示（2件目）",
    pres: ["所在"],
    cols: [
      ["chiban", "①地番"],
      ["chimoku", "②地目"],
      ["chiseki", "③地積（㎡）"],
    ],
    tail: true,
  },
  // 建物の申請書は表の並びが3パターン＋区分建物（https://chosa4.com/sinseisyo-base/）。
  // pres は表の上の単独項目。採点するセルが無い欄は「採点しない入力欄」として出す。
  // パターン1: 建物表題・滅失・表題部変更/更正
  tatemono: {
    side: "建物の表示",
    pres: ["所在", "家屋番号"],
    cols: [
      ["shufuku", "主である建物<br>又は附属建物"],
      ["shurui", "①種類"],
      ["kozo", "②構造"],
      ["yuka", "③床面積（㎡）"],
    ],
    tail: true,
  },
  // 申請書が2通ある本試験形式（令和7年度型の建物）用。パターン1の並びで、行ごとに原因欄へ書く。
  tatemonoA: {
    side: "建物の表示（第1欄）",
    pres: ["所在", "家屋番号"],
    cols: [
      ["shufuku", "主である建物<br>又は附属建物"],
      ["shurui", "①種類"],
      ["kozo", "②構造"],
      ["yuka", "③床面積（㎡）"],
    ],
    tail: true,
    genCol: true,
  },
  tatemonoB: {
    side: "建物の表示（第2欄）",
    pres: ["所在", "家屋番号"],
    cols: [
      ["shufuku", "主である建物<br>又は附属建物"],
      ["shurui", "①種類"],
      ["kozo", "②構造"],
      ["yuka", "③床面積（㎡）"],
    ],
    tail: true,
    genCol: true,
  },
  // パターン2: 建物の分割・合併・分棟・分割合併
  tatemono2: {
    side: "建物の表示",
    pres: ["所在"],
    cols: [
      ["chiban", "地番"],
      ["kaoku", "家屋<br>番号"],
      ["shufuku", "主である建物<br>又は附属建物"],
      ["shurui", "①種類"],
      ["kozo", "②構造"],
      ["yuka", "③床面積（㎡）"],
    ],
    tail: true,
  },
  // パターン3: 合体。所有権の登記が関与するときは下の2表（特定事項）も書く
  tatemono3: {
    side: "建物の表示",
    pres: ["所在"],
    cols: [
      ["chiban", "地番"],
      ["kaoku", "家屋<br>番号"],
      ["shurui", "①種類"],
      ["kozo", "②構造"],
      ["yuka", "③床面積（㎡）"],
    ],
    tail: true,
    extra: [
      {
        title: "１．所有権登記特定事項",
        head: ["家屋番号", "順位事項", "受付年月日及び受付番号", "登記名義人の氏名・名称"],
        rows: 2,
      },
      {
        title: "２．存続登記特定事項",
        head: [
          "家屋番号",
          "順位事項",
          "登記の目的",
          "受付年月日及び<br>受付番号",
          "登記名義人の<br>氏名・名称",
          "目的となる権利",
        ],
        rows: 2,
      },
    ],
  },
  ittou: {
    side: "一棟の建物の表示",
    pres: ["所在", "建物の名称"],
    cols: [
      ["kozo", "①構造"],
      ["yuka", "②床面積（㎡）"],
    ],
  },
  kubunTochi: {
    side: "敷地権の目的である土地の表示",
    cols: [
      ["fugo", "①土地の符号"],
      ["chiban", "②所在及び地番"],
      ["chimoku", "③地目"],
      ["chiseki", "④地積（㎡）"],
    ],
  },
  kubunTatemono: {
    side: "区分した建物の表示",
    cols: [
      ["fudosan", "不動産<br>番号"],
      ["kaoku", "家屋<br>番号"],
      ["meisho", "建物の<br>名称"],
      ["shufuku", "主である建物<br>又は附属建物"],
      ["shurui", "①種類"],
      ["kozo", "②構造"],
      ["yuka", "③床面積（㎡）"],
    ],
  },
  shikichi: {
    side: "敷地権の表示",
    cols: [
      ["fugo", "①土地の符号"],
      ["shurui", "②敷地権の種類"],
      ["wariai", "③敷地権の割合"],
    ],
  },
};

function appFormSlotOf(f) {
  if (f.cell) return "cell";
  if (f.slot) return f.slot;
  const hit = SHEET_SLOTS.find((s) => s[2].test(f.label));
  return hit ? hit[0] : null;
}

function appFormSheetHtml(w, group) {
  group = group || 0;
  const input = (f, i, ph) =>
    `<input type="text" class="af-in" id="wf${i}" autocomplete="off" placeholder="${esc(ph || "")}"><div id="wfExpl${i}"></div>`;
  const bySlot = {};
  const cells = [];
  const judge = [];
  w.appForm.forEach((f, i) => {
    if ((f.sheetNo || 0) !== group) return;
    const slot = appFormSlotOf(f);
    if (slot === "cell") cells.push({ f, i });
    else if (slot) (bySlot[slot] = bySlot[slot] || []).push({ f, i });
    else judge.push({ f, i });
  });

  const field = (slot, name) => {
    const items = bySlot[slot];
    if (!items) return "";
    return `<div class="af-field af-field-in"><span class="af-label">${esc(name)}</span><div class="af-inputs">${items
      .map(({ f, i }) => input(f, i, f.label !== name ? f.label : f.hint))
      .join("")}</div></div>`;
  };

  // 表。セルは cell:{table, row, col}、表の上の単独項目（所在・家屋番号など）は cell:{table, pre}。
  // table を省くと土地の表示表として扱う（分筆系の既存テンプレートとの互換）。
  // 採点するセルが無い欄は、書き込めるが採点しない入力欄（id なし）にする。
  let tableHtml = "";
  let hasFree = false;
  const freeInput = (label) => {
    hasFree = true;
    return `<input type="text" class="af-in af-free" autocomplete="off" aria-label="${esc(label)}（採点なし）">`;
  };
  for (const [tid, def] of Object.entries(SHEET_TABLES)) {
    const mine = cells.filter((c) => (c.f.cell.table || "tochi") === tid);
    if (!mine.length) continue;
    const gradedPres = [];
    mine.forEach((c) => {
      if (c.f.cell.pre && !gradedPres.some((p) => p.f.cell.pre === c.f.cell.pre))
        gradedPres.push(c);
    });
    // def.pres の順に並べ、採点する欄はそのまま、無い欄は採点しない欄にする
    const names = (def.pres || []).slice();
    gradedPres.forEach((c) => {
      if (!names.includes(c.f.cell.pre)) names.push(c.f.cell.pre);
    });
    const body = mine.filter((c) => c.f.cell.col);
    const nRows = body.length
      ? Math.max(...body.map((c) => c.f.cell.row)) + 1
      : 0;
    const span = def.cols.length + (def.tail ? 1 : 0);
    const preHtml = names
      .map((name) => {
        const c = gradedPres.find((p) => p.f.cell.pre === name);
        return `<tr><th class="af-pre">${esc(name)}</th><td colspan="${span}">${c ? input(c.f, c.i, "") : freeInput(name)}</td></tr>`;
      })
      .join("");
    const rowsHtml = Array.from({ length: nRows }, (_, r) => {
      const tds = def.cols
        .map(([col, colName]) => {
          const c = body.find((x) => x.f.cell.row === r && x.f.cell.col === col);
          return `<td>${c ? input(c.f, c.i, "") : freeInput(colName.replace(/<br>/g, ""))}</td>`;
        })
        .join("");
      // genCol の表は、行ごとに登記原因が違う申請書（取壊し・新築が同じ表に並ぶ等）なので原因欄に書く
      const gen = def.genCol ? body.find((x) => x.f.cell.row === r && x.f.cell.col === "gen") : null;
      const tailTd = !def.tail
        ? ""
        : def.genCol
          ? `<td>${gen ? input(gen.f, gen.i, "") : freeInput("登記原因及びその日付")}</td>`
          : '<td class="muted small">原因欄は上の項目で答える</td>';
      return `<tr>${tds}${tailTd}</tr>`;
    }).join("");
    const head = def.cols.map((c) => `<th>${c[1]}</th>`).join("");
    const tail = def.tail ? "<th>登記原因及び<br>その日付</th>" : "";
    // 欄名が長いと縦書きが表の高さを超えるので、8文字を超えるものは見出しにする
    const useSide = def.side.length <= 8;
    tableHtml += `${useSide ? "" : `<p class="af-table-title"><b>${esc(def.side)}</b></p>`}<div class="af-table-wrap">${useSide ? `<div class="af-side">${esc(def.side)}</div>` : ""}<div class="table-scroll"><table class="simple af-table">
      ${preHtml ? `<tbody>${preHtml}</tbody>` : ""}
      ${nRows ? `<tbody><tr>${head}${tail}</tr>${rowsHtml}</tbody>` : ""}
    </table></div></div>`;
    // 合体の特定事項など、表の下に付く採点なしの表
    (def.extra || []).forEach((ex) => {
      const exHead = ex.head.map((h) => `<th>${h}</th>`).join("");
      const exBody = Array.from(
        { length: ex.rows },
        () =>
          `<tr>${ex.head.map((h) => `<td>${freeInput(h.replace(/<br>/g, ""))}</td>`).join("")}</tr>`,
      ).join("");
      tableHtml += `<p class="af-table-title"><b>${esc(ex.title)}</b></p><div class="table-scroll"><table class="simple af-table"><tbody><tr>${exHead}</tr>${exBody}</tbody></table></div>`;
    });
  }

  const judgeHtml = judge.length
    ? `<h4 style="margin:16px 0 0">判断・確認の設問</h4>
       <p class="muted small" style="margin:2px 0 0">申請書の外で問われる点です。</p>` +
      judge
        .map(
          ({ f, i }) => `
    <label class="fld">${esc(f.label)} <span class="muted">${f.hint ? "（" + esc(f.hint) + "）" : ""}</span></label>
    <input type="text" id="wf${i}" autocomplete="off">
    <div id="wfExpl${i}"></div>`,
        )
        .join("")
    : "";

  if (!cells.length && !Object.keys(bySlot).length) return judgeHtml;
  return `<div class="af-sheet">
      <div class="af-title">登記申請書</div>
      ${field("purpose", "登記の目的")}
      ${field("cause", "登記原因及びその日付")}
      ${field("attach", "添付情報")}
      <p class="af-note">令和　年　月　日申請　　　　法務局　　　支局</p>
      ${field("applicant", "申請人")}
      ${field("tax", "登録免許税")}
      ${tableHtml}
      ${hasFree ? '<p class="af-free-note muted small">薄い欄は採点されません。本番の用紙にある欄として、書く練習に使ってください。</p>' : ""}
    </div>${judgeHtml}`;
}

// 申請書が2通以上ある問題（本試験の第1欄・第2欄）は、項目の sheetNo で分け、w.sheetTitles の見出しを付けて並べる。
function appFormSheetsHtml(w) {
  const groups = [...new Set(w.appForm.map((f) => f.sheetNo || 0))].sort((a, b) => a - b);
  if (groups.length <= 1) return appFormSheetHtml(w, groups[0] || 0);
  return groups
    .map(
      (g) =>
        `<h4 style="margin:16px 0 4px">${esc((w.sheetTitles || {})[g] || "第" + g + "欄")}</h4>` +
        appFormSheetHtml(w, g),
    )
    .join("");
}

// 記述式1問を表示する。問題は開くたびに buildWritten() で作り直すので、
// 同じ id でも数値・地目・当事者が毎回変わる（opts.seed を渡せば同じ問題を再現できる）。
// 履歴上「合格圏」とみなす得点率。択一の基準点に合わせて6割とする（弱点絞り込み用）。
const WRITTEN_PASS_RATIO = 0.6;

function renderWritten(id, opts) {
  opts = opts || {};
  let writtenLogged = false;
  const w = buildWritten(id, opts.seed || wgNewSeed());
  if (!w) {
    view.innerHTML = `<div class="card"><b>問題の生成に失敗しました。</b><p class="muted small">もう一度お試しください。</p></div>`;
    return;
  }
  const coordsTable = w.coords.length
    ? `
    <table class="simple"><tr><th>点</th><th>X座標(m)</th><th>Y座標(m)</th><th>備考</th></tr>
    ${w.coords.map((c) => `<tr><td>${c.name}</td><td class="num">${c.x.toFixed(2)}</td><td class="num">${c.y.toFixed(2)}</td><td>${esc(c.note || "")}</td></tr>`).join("")}
    </table>`
    : "";

  const tasksHtml = w.tasks
    .map(
      (t, i) => `
    <div style="margin-top:14px">
      <b>${esc(t.label || "問" + (i + 1))}</b> ${esc(t.q)}
      <div style="display:flex;gap:8px;align-items:center">
        ${numInputHtml(`wt${i}`, "flex:1")}
        <span class="muted">${esc(t.unit || "")}</span>
      </div>
      <div id="wtExpl${i}"></div>
    </div>`,
    )
    .join("");

  const formHtml = appFormSheetsHtml(w);

  // 本試験の記述式は問2で条文の穴埋めを問う。条文データがあるときだけ出す。
  const af = w.articleFill;
  const WKANA = ["ア", "イ", "ウ", "エ", "オ", "カ", "キ", "ク"];
  const articleFieldsHtml = !af
    ? ""
    : `
      <hr class="sep">
      <h3>条文（空欄を埋める）</h3>
      <p class="muted small" style="margin:-4px 0 8px">次は${esc(af.lawLabel)}の条文である。（ア）から（${WKANA[af.fields.length - 1]}）までに入る文言を答えなさい。</p>
      <div class="art-fill">${af.html}</div>
      ${af.fields
        .map(
          (f, i) => `
      <label class="fld">${esc(f.label)}</label>
      <input type="text" id="wa${i}" autocomplete="off">
      <div id="waExpl${i}"></div>`,
        )
        .join("")}`;

  view.innerHTML = `
    <button class="back" id="backBtn">${opts.mock ? "← 模試を中断" : "← 記述式一覧"}</button>
    <div class="card">
      <span class="tag">${esc(w.type)}</span>${(w.combo || []).map((c) => `<span class="tag warn">${esc(c)}</span>`).join("")}<span class="muted small">${esc(w.target)}</span>
      ${opts.mock ? "" : `<span class="w-timer" id="wTimer">⏱ 00:00</span>`}
      <h2 style="margin-top:6px">${esc(w.title)}</h2>
      <p class="muted small" style="margin:-4px 0 8px">問題番号 #${w.seed}（この番号の問題は同じ内容で再現できます）</p>
      ${w.statement}
      ${coordsTable}
      ${
        w.figure
          ? `<canvas class="fig" id="figCanvas" width="640" height="480"></canvas>
      <p class="muted small">▲ 問題図。紙と三角定規・電卓で作図してから採点してください（採点後に「作図ステップ」で段階確認できます）。</p>`
          : `<p class="muted small">この登記は<b>図面の提供を要しない</b>ため問題図はありません。申請書の記載に集中すること。</p>`
      }
      <hr class="sep">
      <h3>計算問題</h3>
      ${tasksHtml}
      ${articleFieldsHtml}
      <hr class="sep">
      <h3>登記申請書（答案用紙）</h3>
      ${formHtml}
      <button class="btn" id="gradeBtn">採点する</button>
      <div id="wResult"></div>
    </div>
    <div id="calcInline" data-open="0"></div>
    <button class="calc-fab" id="calcFab" title="電卓の表示／非表示">🔢</button>`;

  document
    .getElementById("calcFab")
    .addEventListener("click", toggleInlineCalc);
  drawFigure(w.figure, 0);
  // 問題文・申請書ヒント中の条文をタップ可能に（土地/建物/区分建物→不登法を既定法令とする）
  linkArticlesInElement(view, defLawForCat(w.type));

  // 経過時間タイマー（標準記述式のみ・フル模試は専用タイマーがあるため省略）
  const targetMin = Number((w.target.match(/(\d+)\s*分/) || [])[1]) || 0;
  const wStart = Date.now();
  const fmtMMSS = (sec) => {
    const m = Math.floor(sec / 60),
      s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  };
  let wTimerInt = null;
  if (document.getElementById("wTimer")) {
    wTimerInt = setInterval(() => {
      const el = document.getElementById("wTimer");
      if (!el) {
        clearInterval(wTimerInt);
        return;
      }
      const sec = Math.floor((Date.now() - wStart) / 1000);
      el.textContent = "⏱ " + fmtMMSS(sec);
      if (targetMin && sec > targetMin * 60) el.classList.add("over");
    }, 1000);
  }

  document.getElementById("backBtn").addEventListener("click", () => {
    if (wTimerInt) clearInterval(wTimerInt);
    if (opts.mock) {
      if (confirm("フル模試を中断しますか？")) abortFullMock();
    } else renderWrittenList();
  });
  wireSignButtons();
  document.getElementById("gradeBtn").addEventListener("click", () => {
    if (wTimerInt) {
      clearInterval(wTimerInt);
      wTimerInt = null;
    }
    const finalSec = Math.floor((Date.now() - wStart) / 1000);
    // 項目別配点（ルーブリック）: 計算は既定2点・申請書は既定1点。データで pts を上書き可。
    let calcGot = 0,
      calcMax = 0,
      formGot = 0,
      formMax = 0;
    w.tasks.forEach((t, i) => {
      const pts = t.pts || 2;
      calcMax += pts;
      const el = document.getElementById(`wt${i}`);
      const v = Number(el.value);
      const ok = el.value !== "" && Math.abs(v - t.answer) <= t.tol;
      if (ok) calcGot += pts;
      el.classList.remove("fld-ok", "fld-ng");
      el.classList.add(ok ? "fld-ok" : "fld-ng");
      document.getElementById(`wtExpl${i}`).innerHTML =
        `<div class="expl">${ok ? "✅ 正解 (+" + pts + "点)" : "❌ 正答: <b>" + t.answer + (t.unit || "") + "</b>"}<br>${t.expl}</div>`;
    });
    // 表記ゆれを許容: 空白・読点・カンマ・「金」を無視、全角英数を半角化。
    const norm = (s) =>
      String(s)
        .replace(/[\s,，、。･・金]/g, "")
        .replace(/[０-９Ａ-Ｚａ-ｚ]/g, (ch) =>
          String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
        )
        .toLowerCase();
    w.appForm.forEach((f, i) => {
      const pts = f.pts || 1;
      formMax += pts;
      const el = document.getElementById(`wf${i}`);
      // answer は文字列または「許容解の配列」。いずれかに一致すれば正解。
      const accepts = Array.isArray(f.answer) ? f.answer : [f.answer];
      const ok = accepts.some((a) => norm(el.value) === norm(a));
      if (ok) formGot += pts;
      el.classList.remove("fld-ok", "fld-ng");
      el.classList.add(ok ? "fld-ok" : "fld-ng");
      document.getElementById(`wfExpl${i}`).innerHTML = ok
        ? ""
        : `<div class="expl">正答: <b>${esc(accepts[0])}</b>${accepts.length > 1 ? `（他に「${accepts.slice(1).map(esc).join("」「")}」も可）` : ""}</div>`;
    });
    // 条文の穴埋め（本試験の問2）。表記ゆれを吸収するため申請書と同じ正規化で照合する。
    let artGot = 0,
      artMax = 0;
    if (af) {
      af.fields.forEach((f, i) => {
        const pts = f.pts || 2;
        artMax += pts;
        const el = document.getElementById(`wa${i}`);
        const ok = f.answer.some((a) => norm(el.value) === norm(a));
        if (ok) artGot += pts;
        el.classList.remove("fld-ok", "fld-ng");
        el.classList.add(ok ? "fld-ok" : "fld-ng");
        document.getElementById(`waExpl${i}`).innerHTML = ok
          ? ""
          : `<div class="expl">正答: <b>${esc(f.answer[0])}</b></div>`;
      });
    }
    const score = calcGot + formGot + artGot;
    const total = calcMax + formMax + artMax;
    Store.recordWritten(w.id, score, total, { sec: finalSec });
    // 履歴は1画面につき最初の採点だけ残す。seed があれば後日同じ問題を再現できる。
    if (!writtenLogged) {
      writtenLogged = true;
      Store.recordHistory({
        kind: "written",
        key: w.id,
        seed: w.seed,
        score,
        total,
        ok: total > 0 && score / total >= WRITTEN_PASS_RATIO,
        sec: finalSec,
      });
    }
    updateStreak();
    drawFigure(w.figure, 3);
    const pct = total ? Math.round((score / total) * 100) : 0;
    let timeNote;
    if (targetMin) {
      const over = finalSec - targetMin * 60;
      timeNote =
        over <= 0
          ? `<span class="ok-text">⏱ ${fmtMMSS(finalSec)}（目標${targetMin}分以内 ✓）</span>`
          : `<span class="ng-text">⏱ ${fmtMMSS(finalSec)}（目標${targetMin}分を ${Math.ceil(over / 60)}分 超過）</span>`;
    } else {
      timeNote = `⏱ ${fmtMMSS(finalSec)}`;
    }
    const pctBar = (g, m) => (m ? Math.round((g / m) * 100) : 0);
    document.getElementById("wResult").innerHTML = `
      <div class="card" style="margin-top:12px;background:var(--surface2)">
        <div style="text-align:center">
          <div style="font-size:28px;font-weight:800">${score} / ${total}点 <span class="muted" style="font-size:16px">(${pct}%)</span></div>
          <div style="margin-top:2px">${timeNote}</div>
        </div>
        <div class="score-breakdown">
          <div class="sb-row"><span>計算・求積</span><span>${calcGot} / ${calcMax}点</span></div>
          <div class="sb-bar"><div style="width:${pctBar(calcGot, calcMax)}%"></div></div>
          ${
            artMax
              ? `<div class="sb-row"><span>条文</span><span>${artGot} / ${artMax}点</span></div>
          <div class="sb-bar"><div style="width:${pctBar(artGot, artMax)}%"></div></div>`
              : ""
          }
          <div class="sb-row"><span>申請書</span><span>${formGot} / ${formMax}点</span></div>
          <div class="sb-bar"><div style="width:${pctBar(formGot, formMax)}%"></div></div>
        </div>
        ${
          w.figure
            ? `<div class="fig-steps" id="figSteps">
          <span class="muted small">作図ステップ:</span>
          <button class="chip" data-fl="0">①問題図</button>
          <button class="chip" data-fl="1">②測点</button>
          <button class="chip" data-fl="2">③分筆線</button>
          <button class="chip active" data-fl="3">④求積</button>
        </div>
        <p class="muted small">自分の紙の作図とステップで見比べてください。${opts.mock ? "" : "配点は本番に近づけた目安（計算重視）です。"}</p>`
            : `<p class="muted small">${opts.mock ? "" : "配点は本番に近づけた目安（計算重視）です。"}</p>`
        }
        ${figChecklistHtml(w)}
        ${
          opts.mock
            ? '<button class="btn" id="mockWNext">記述採点を記録して次へ ▶</button>'
            : `<button class="btn" id="wAgainBtn">🎲 同じ論点で別の問題を解く</button>
        <button class="btn secondary" id="wSameBtn">同じ問題(#${w.seed})をもう一度</button>`
        }
      </div>`;
    // 作図ステップ切替
    view.querySelectorAll("#figSteps .chip").forEach((b) =>
      b.addEventListener("click", () => {
        view
          .querySelectorAll("#figSteps .chip")
          .forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        drawFigure(w.figure, Number(b.dataset.fl));
        document
          .getElementById("figCanvas")
          .scrollIntoView({ block: "center" });
      }),
    );
    wireFigChecklist();
    // 解説中の条文もタップ可能に
    view
      .querySelectorAll('[id^="wtExpl"], [id^="wfExpl"]')
      .forEach((el) => linkArticlesInElement(el, defLawForCat(w.type)));
    if (opts.mock) {
      document
        .getElementById("mockWNext")
        .addEventListener("click", () => opts.onDone(score, total));
    } else {
      // 「別の問題」は新しいシードで作り直し、「もう一度」は同じシードで再現する
      document
        .getElementById("wAgainBtn")
        .addEventListener("click", () => renderWritten(id));
      document
        .getElementById("wSameBtn")
        .addEventListener("click", () => renderWritten(id, { seed: w.seed }));
    }
  });
}

// 作図レンダラー（X=北を上、Y=東を右に描画）
// level: 0=問題図(筆界+既知点) / 1=+交点(測点プロット) / 2=+分筆線 / 3=完成(求積ラベル)
// 後方互換: reveal===false→0, reveal===true→3
function drawFigure(fig, reveal) {
  const level = reveal === true ? 3 : reveal === false ? 0 : reveal || 0;
  const canvas = document.getElementById("figCanvas");
  if (!canvas || !fig) return;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const pts = fig.points;
  const names = Object.keys(pts);
  const xs = names.map((n) => pts[n][0]),
    ys = names.map((n) => pts[n][1]);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs);
  const minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const pad = 50;
  const sx = (canvas.width - pad * 2) / Math.max(maxY - minY, 1);
  const sy = (canvas.height - pad * 2) / Math.max(maxX - minX, 1);
  const s = Math.min(sx, sy);
  const px = (n) => pad + (pts[n][1] - minY) * s;
  const py = (n) => pad + (maxX - pts[n][0]) * s;

  // グリッド
  ctx.strokeStyle = "#e3e8ee";
  ctx.lineWidth = 1;
  for (let gx = Math.ceil(minY / 5) * 5; gx <= maxY; gx += 5) {
    ctx.beginPath();
    ctx.moveTo(pad + (gx - minY) * s, pad - 20);
    ctx.lineTo(pad + (gx - minY) * s, canvas.height - pad + 20);
    ctx.stroke();
  }
  for (let gy = Math.ceil(minX / 5) * 5; gy <= maxX; gy += 5) {
    ctx.beginPath();
    ctx.moveTo(pad - 20, pad + (maxX - gy) * s);
    ctx.lineTo(canvas.width - pad + 20, pad + (maxX - gy) * s);
    ctx.stroke();
  }

  // 北矢印
  ctx.fillStyle = "#555";
  ctx.font = "14px sans-serif";
  ctx.fillText("N ↑", 12, 22);

  // 筆界（ポリゴン）
  ctx.strokeStyle = "#222";
  ctx.lineWidth = 2.5;
  for (const poly of fig.polys) {
    ctx.beginPath();
    poly.forEach((n, i) =>
      i === 0 ? ctx.moveTo(px(n), py(n)) : ctx.lineTo(px(n), py(n)),
    );
    ctx.closePath();
    ctx.stroke();
  }

  // 穴（吹抜け等）
  if (fig.holes) {
    for (const h of fig.holes) {
      ctx.strokeStyle = "#888";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      h.poly.forEach((p, i) => {
        const X = pad + (p[1] - minY) * s,
          Y = pad + (maxX - p[0]) * s;
        i === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      const c = h.poly[0];
      ctx.fillStyle = "#888";
      ctx.fillText(
        h.label,
        pad + (c[1] - minY) * s + 4,
        pad + (maxX - c[0]) * s - 6,
      );
    }
  }

  // 補助線（分筆線等）— level2以降
  if (level >= 2) {
    ctx.strokeStyle = "#d32f2f";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 5]);
    for (const ln of fig.lines) {
      ctx.beginPath();
      ctx.moveTo(px(ln[0]), py(ln[0]));
      ctx.lineTo(px(ln[1]), py(ln[1]));
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  // 求積（面積ラベル）— level3（完成）のみ
  if (level >= 3) {
    ctx.fillStyle = "#d32f2f";
    ctx.font = "13px sans-serif";
    for (const al of fig.areaLabels || []) {
      ctx.fillText(
        al.text,
        pad + (al.at[1] - minY) * s - 30,
        pad + (maxX - al.at[0]) * s,
      );
    }
  }

  // 点（交点等の revealPoints は level1 以降で表示）
  for (const n of names) {
    const hidden = level < 1 && (fig.revealPoints || []).includes(n);
    if (hidden) continue;
    const isAnswer = (fig.revealPoints || []).includes(n);
    ctx.fillStyle = isAnswer ? "#d32f2f" : "#1565c0";
    ctx.beginPath();
    ctx.arc(px(n), py(n), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(n, px(n) + 7, py(n) - 7);
  }
}

// ─────────── 進捗 ───────────
// ─────────── 間違いノート ───────────
function renderMistakeNotebook() {
  const items = Store.mistakeItems();
  const reasonTag = (r) =>
    `<span class="tag ${r === "過信" ? "ng" : r === "SRSで苦戦" ? "warn" : ""}">${esc(r)}</span>`;
  const rows = items
    .map((m) => {
      const it = m.item;
      const stmt = m.kind === "flash" ? it.s : it.q;
      const ans =
        m.kind === "flash"
          ? `答え: <b>${it.a ? "○" : "×"}</b><br>${it.expl}`
          : `正答: <b>${it.answer + 1}</b><br>${it.expl}`;
      return `<div class="card" style="padding:13px 14px">
        <div>${m.kind === "flash" ? '<span class="tag warn">一問一答</span>' : '<span class="tag">択一</span>'}<span class="tag">${esc(it.cat)}</span>${m.reasons.map(reasonTag).join("")}</div>
        <div style="margin-top:6px;font-size:14px">${esc(stmt)}</div>
        <details style="margin-top:6px"><summary class="muted small">答え・解説を見る</summary><div class="expl" data-deflaw="${esc(it.cat)}">${ans}</div></details>
        <textarea class="memo" data-kind="${m.kind}" data-id="${it.id}" placeholder="📝 メモ（なぜ間違えた？覚え方は？）">${esc(m.memo)}</textarea>
      </div>`;
    })
    .join("");
  view.innerHTML = `
    <button class="back" id="backBtn">← 進捗へ</button>
    <h2 style="font-size:15px;margin:4px">📓 間違いノート（${items.length}件）</h2>
    <p class="muted small" style="margin:0 4px 10px">弱点（不正解先行）・過信（自信あり×不正解）・SRSで苦戦中の問題を集約。メモを残し、まとめて復習できます。</p>
    ${
      items.length
        ? `<button class="btn" id="reviewAllBtn">この${Math.min(items.length, 20)}件をまとめて復習</button>` +
          rows
        : '<div class="card"><p class="muted small">まだ間違いはありません 🎉 演習を進めると、弱点や「自信あったのに外した」問題がここに集まります。</p></div>'
    }`;
  document
    .getElementById("backBtn")
    .addEventListener("click", () => gotoTab("progress"));
  const rb = document.getElementById("reviewAllBtn");
  if (rb)
    rb.addEventListener("click", () =>
      startMix(items.slice(0, 20).map((m) => ({ kind: m.kind, item: m.item }))),
    );
  view
    .querySelectorAll(".expl[data-deflaw]")
    .forEach((el) =>
      linkArticlesInElement(el, defLawForCat(el.dataset.deflaw)),
    );
  view
    .querySelectorAll("textarea.memo")
    .forEach((t) =>
      t.addEventListener("change", () =>
        Store.setMemo(t.dataset.kind, t.dataset.id, t.value),
      ),
    );
}

// ─────────── バックアップUI ───────────
function doExportBackup(area) {
  const json = Store.exportJSON();
  area.innerHTML = `
    <p class="muted small" style="margin-top:10px">下のテキストをコピーするか、ファイルに保存して保管してください。</p>
    <textarea class="memo" id="bkText" readonly style="height:110px">${esc(json)}</textarea>
    <div class="btn-row">
      <button class="btn secondary" id="bkCopy" style="margin-top:8px">コピー</button>
      <button class="btn secondary" id="bkDownload" style="margin-top:8px">ファイルで保存</button>
    </div>`;
  document.getElementById("bkCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(json);
    } catch (e) {
      const ta = document.getElementById("bkText");
      ta.select();
      document.execCommand("copy");
    }
    document.getElementById("bkCopy").textContent = "コピーしました ✓";
  });
  document.getElementById("bkDownload").addEventListener("click", () => {
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `chousashi-dojo-backup-${Store.today()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}

function doImportBackup(area) {
  area.innerHTML = `
    <p class="muted small" style="margin-top:10px">⚠️ 復元すると今の進捗は<b>上書き</b>されます。バックアップのJSONを貼り付けるか、ファイルを選んでください。</p>
    <input type="file" id="bkFile" accept="application/json,.json" style="margin:6px 0">
    <textarea class="memo" id="bkImportText" placeholder="ここにバックアップJSONを貼り付け" style="height:100px"></textarea>
    <button class="btn" id="bkRestore" style="margin-top:8px">復元する</button>
    <div id="bkMsg" class="small" style="margin-top:6px"></div>`;
  const fileEl = document.getElementById("bkFile");
  fileEl.addEventListener("change", () => {
    const f = fileEl.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      document.getElementById("bkImportText").value = r.result;
    };
    r.readAsText(f);
  });
  document.getElementById("bkRestore").addEventListener("click", () => {
    const txt = document.getElementById("bkImportText").value;
    const msg = document.getElementById("bkMsg");
    if (!txt.trim()) {
      msg.innerHTML = '<span style="color:var(--ng)">JSONが空です。</span>';
      return;
    }
    if (!confirm("今の進捗を上書きして復元します。よろしいですか？")) return;
    const res = Store.importJSON(txt);
    if (res.ok) {
      msg.innerHTML =
        '<span style="color:var(--ok)">復元しました。再読み込みします…</span>';
      setTimeout(() => location.reload(), 600);
    } else {
      msg.innerHTML = `<span style="color:var(--ng)">${esc(res.error)}</span>`;
    }
  });
}

// 学習推移のミニ棒グラフ（日別・正答=緑/不正解=赤を積み上げ）
function miniTrendChart(series) {
  const W = 320,
    H = 96,
    padX = 2,
    baseY = H - 16,
    top = 6;
  const max = Math.max(1, ...series.map((s) => s.ok + s.ng));
  const bw = (W - padX * 2) / series.length;
  let bars = "";
  series.forEach((s, i) => {
    const tot = s.ok + s.ng;
    const x = padX + i * bw;
    const bh = (tot / max) * (baseY - top);
    const okh = tot ? (s.ok / tot) * bh : 0;
    if (tot) {
      bars += `<rect x="${(x + 1).toFixed(1)}" y="${(baseY - bh).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(bh - okh).toFixed(1)}" fill="#ef5350"/>`;
      bars += `<rect x="${(x + 1).toFixed(1)}" y="${(baseY - okh).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${okh.toFixed(1)}" fill="#66bb6a"/>`;
    }
    if (i === 0 || i === series.length - 1)
      bars += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 3}" text-anchor="middle" fill="#8fa0ae" font-size="9">${s.date.slice(5)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="trend-svg"><line x1="0" y1="${baseY}" x2="${W}" y2="${baseY}" stroke="#2e3942"/>${bars}</svg>`;
}

function renderProgress() {
  const d = Store.load();
  const stats = Store.catStats();
  let totalOk = 0,
    totalNg = 0;
  const rows = QUIZ_CATS.map((c) => {
    const s = stats[c] || { ok: 0, ng: 0, total: 0 };
    totalOk += s.ok;
    totalNg += s.ng;
    const tot = s.ok + s.ng;
    const rate = tot ? Math.round((s.ok / tot) * 100) : 0;
    return `<tr><td>${esc(c)}</td><td class="num">${tot}</td><td class="num">${rate}%</td>
      <td><div class="progressbar" style="margin:0"><div style="width:${rate}%"></div></div></td></tr>`;
  }).join("");
  const calcRows = CALC_TYPES.map((t) => {
    const s = d.calc[t] || { ok: 0, ng: 0 };
    const tot = s.ok + s.ng;
    const avg = Store.calcAvgSec(t);
    // 目標（5分以内）を満たした平均は緑、超えていれば赤で現在地が一目で分かるようにする
    const avgCls =
      avg == null
        ? "muted"
        : avg <= Store.CALC_TARGET_SEC
          ? "ok-text"
          : "ng-text";
    return `<tr><td>${esc(CalcGen[t].name)}</td><td class="num">${tot}</td><td class="num">${tot ? Math.round((s.ok / tot) * 100) + "%" : "—"}</td>
      <td class="num ${avgCls}">${secLabel(avg)}</td><td class="num">${secLabel(s.bestSec || null)}</td></tr>`;
  }).join("");
  const fstats = Store.flashCatStats();
  let fOk = 0,
    fNg = 0;
  const flashRows = FLASH_CATS.map((c) => {
    const s = fstats[c] || { ok: 0, ng: 0, total: 0 };
    fOk += s.ok;
    fNg += s.ng;
    const tot = s.ok + s.ng;
    const rate = tot ? Math.round((s.ok / tot) * 100) : 0;
    return `<tr><td>${esc(c)}</td><td class="num">${tot}</td><td class="num">${tot ? rate + "%" : "—"}</td>
      <td><div class="progressbar" style="margin:0"><div style="width:${rate}%"></div></div></td></tr>`;
  }).join("");
  const weak = Store.weakQuestions();
  const weakF = Store.weakFlash();
  const srs = Store.srsCounts();
  const srsNext = Store.srsNextDue();
  const calib = Store.calibStats();
  const over = Store.overconfidentItems();
  const confTot = calib.co + calib.cx;
  const calibPct = confTot ? Math.round((calib.co / confTot) * 100) : null;
  const mistakeCount = Store.mistakeItems().length;
  // 表示設定
  const fz = localStorage.getItem("fontScale") || "m";
  const theme = localStorage.getItem("theme") || "dark";
  const dailyGoal = Number(localStorage.getItem("dailyGoal")) || 20;
  // 学習推移（直近14日）
  const series = Store.dailySeries(14);
  const seriesTotal = series.reduce((a, s) => a + s.ok + s.ng, 0);
  // 記述式トラッカー（前回得点・ベスト所要時間）
  const fmtSec = (s) =>
    s == null
      ? "—"
      : Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  const writtenDone = WRITTEN.filter((w) => d.written[w.id]).length;
  const writtenRows = WRITTEN.map((w) => {
    const r = d.written[w.id];
    if (!r)
      return `<tr><td>${esc(w.type)}</td><td>${esc(w.title)}</td><td class="num muted">—</td><td class="num muted">—</td></tr>`;
    const pct = r.total ? Math.round((r.score / r.total) * 100) : 0;
    return `<tr><td>${esc(w.type)}</td><td>${esc(w.title)}</td><td class="num">${r.score}/${r.total}<span class="muted" style="font-size:11px">（${pct}%）</span></td><td class="num">${fmtSec(r.bestSec)}</td></tr>`;
  }).join("");
  // 合格予測（択一の実測正答率を 20問×2.5＝50点満点に換算した概算）
  const ansN = totalOk + totalNg;
  const estScore = ansN ? Math.round((totalOk / ansN) * 50 * 10) / 10 : 0;
  const targetScore = 32.5;
  let weakest = null;
  for (const c of QUIZ_CATS) {
    const s = stats[c] || { ok: 0, ng: 0 };
    const t = s.ok + s.ng;
    if (t >= 3) {
      const r = s.ok / t;
      if (!weakest || r < weakest.r) weakest = { c, r };
    }
  }
  const dteP = daysToExam();
  view.innerHTML = `
    <div class="card" style="border:1px solid var(--accent-deep)">
      <h2>🎯 合格予測（択一・実測ベースの概算）</h2>
      <div class="statgrid">
        <div class="stat"><div class="v">${ansN ? estScore : "—"}<span style="font-size:14px;font-weight:400">/50</span></div><div class="l">想定択一得点</div></div>
        <div class="stat"><div class="v">${dteP}</div><div class="l">本試験まで(日)</div></div>
      </div>
      <p class="muted small" style="margin-top:8px">
        ${ansN ? `基準点の目安(${targetScore}点)まで <b style="color:${estScore >= targetScore ? "var(--ok)" : "var(--warn)"}">${estScore >= targetScore ? "到達圏内 🎉" : "あと" + (targetScore - estScore).toFixed(1) + "点"}</b>。` : "択一を解くと予測が表示されます。"}
        ${weakest ? ` 要強化: <b>${esc(weakest.c)}</b>（正答率${Math.round(weakest.r * 100)}%）` : ""}
      </p>
      <p class="muted" style="font-size:11px;margin-top:4px">※ 直近の実測正答率を換算した概算で、合否を保証するものではありません。</p>
    </div>
    <div class="statgrid">
      <div class="stat"><div class="v">${Store.streak()}</div><div class="l">連続学習日数</div></div>
      <div class="stat"><div class="v">${d.days.length}</div><div class="l">累計学習日数</div></div>
      <div class="stat"><div class="v">${totalOk + totalNg}</div><div class="l">択一 解答数</div></div>
      <div class="stat"><div class="v">${totalOk + totalNg ? Math.round((totalOk / (totalOk + totalNg)) * 100) : 0}%</div><div class="l">択一 正答率</div></div>
      <div class="stat"><div class="v">${fOk + fNg}</div><div class="l">一問一答 解答数</div></div>
      <div class="stat"><div class="v">${fOk + fNg ? Math.round((fOk / (fOk + fNg)) * 100) : 0}%</div><div class="l">一問一答 正答率</div></div>
    </div>
    <div class="card" style="margin-top:12px">
      <h2>🧠 間隔反復（SRS）</h2>
      <div class="statgrid">
        <div class="stat"><div class="v">${srs.learned}<span style="font-size:14px;font-weight:400">/${srs.total}</span></div><div class="l">習得カード</div></div>
        <div class="stat"><div class="v">${srs.due}</div><div class="l">今日の期日</div></div>
      </div>
      <p class="muted small" style="margin-top:8px">未学習 ${srs.fresh}枚${srsNext ? `・次の期日 ${srsNext}` : ""}</p>
      ${srs.due + srs.newAvail ? `<button class="btn" id="srsProgGo">今日の${srs.due + srs.newAvail}枚を復習する</button>` : ""}
    </div>
    ${
      confTot + calib.uo + calib.ux > 0 || over.length
        ? `<div class="card" style="margin-top:12px">
      <h2>🎯 自信度キャリブレーション</h2>
      <div class="statgrid">
        <div class="stat"><div class="v">${calibPct === null ? "—" : calibPct + "%"}</div><div class="l">「自信あり」の的中率</div></div>
        <div class="stat"><div class="v">${over.length}</div><div class="l">過信（自信あり×不正解）</div></div>
      </div>
      <p class="muted small" style="margin-top:8px">自信あり ○${calib.co}/×${calib.cx}・自信なし ○${calib.uo}/×${calib.ux}。「自信あったのに外した」項目こそ最大の伸びしろ。</p>
      ${over.length ? `<button class="btn" id="overProgGo">過信の${Math.min(over.length, 20)}問を復習する</button>` : ""}
    </div>`
        : ""
    }
    <div class="card" style="margin-top:12px">
      <h2>択一・分野別正答率</h2>
      <table class="simple"><tr><th>分野</th><th>解答数</th><th>正答率</th><th></th></tr>${rows}</table>
    </div>
    <div class="card">
      <h2>一問一答・分野別正答率</h2>
      <table class="simple"><tr><th>分野</th><th>解答数</th><th>正答率</th><th></th></tr>${flashRows}</table>
    </div>
    <div class="card">
      <h2>計算道場</h2>
      <p class="muted small" style="margin:0 0 8px">平均・ベストは<b>正解した問題だけ</b>を対象に計測しています。目標は1問${secLabel(Store.CALC_TARGET_SEC)}以内。</p>
      <div class="table-scroll"><table class="simple"><tr><th>種目</th><th>解答数</th><th>正答率</th><th>平均</th><th>ベスト</th></tr>${calcRows}</table></div>
    </div>
    <div class="card">
      <h2>📈 学習の推移（直近14日）</h2>
      ${
        seriesTotal
          ? miniTrendChart(series) +
            `<p class="muted small" style="text-align:center;margin-top:2px"><span style="color:var(--ok)">■</span> 正答　<span style="color:var(--ng)">■</span> 不正解　／　バーの高さ＝解答数</p>`
          : `<p class="muted small">択一・一問一答・計算を解くと、ここに日別の学習量と正答内訳が積み上がります。</p>`
      }
    </div>
    <div class="card">
      <h2>📝 記述式トラッカー（${writtenDone}/${WRITTEN.length} 着手）</h2>
      <p class="muted small">前回の得点と、自己ベストの所要時間。本番の時間配分づくりに。</p>
      <table class="simple"><tr><th>区分</th><th>問題</th><th>前回</th><th>ベスト</th></tr>${writtenRows}</table>
    </div>
    <div class="card">
      <h2>📓 間違いノート（${mistakeCount}件）</h2>
      <p class="muted small">弱点・過信・SRSで苦戦中の問題を集約。メモを残してまとめて復習できます。</p>
      <button class="btn" id="notebookBtn">${mistakeCount ? "間違いノートを開く" : "間違いノート（まだ空）"}</button>
    </div>
    <div class="card">
      <h2>⚙️ 表示設定</h2>
      <div class="set-row">
        <span>テーマ</span>
        <div class="seg" id="themeSeg">
          <button data-theme="dark" class="${theme === "dark" ? "active" : ""}">🌙 ダーク</button>
          <button data-theme="light" class="${theme === "light" ? "active" : ""}">☀️ ライト</button>
        </div>
      </div>
      <div class="set-row">
        <span>文字サイズ</span>
        <div class="seg" id="fzSeg">
          <button data-fz="s" class="${fz === "s" ? "active" : ""}">小</button>
          <button data-fz="m" class="${fz === "m" ? "active" : ""}">標準</button>
          <button data-fz="l" class="${fz === "l" ? "active" : ""}">大</button>
          <button data-fz="xl" class="${fz === "xl" ? "active" : ""}">特大</button>
        </div>
      </div>
      <div class="set-row">
        <span>1日の目標（問題数）</span>
        <input type="number" id="goalInput" min="1" max="500" value="${dailyGoal}" inputmode="numeric">
      </div>
      <p class="muted small" style="margin-top:4px">今日タブの「今日の目標」バーに反映されます。</p>
    </div>
    <div class="card">
      <h2>💾 データのバックアップ</h2>
      <p class="muted small">学習記録（SRS・連続日数・統計）は<b>この端末内だけ</b>に保存されます。端末変更・データ削除で消えるので、定期的に書き出して保管してください。</p>
      <div class="btn-row">
        <button class="btn" id="bkExportBtn" style="margin-top:0">書き出す</button>
        <button class="btn secondary" id="bkImportBtn" style="margin-top:0">復元する</button>
      </div>
      <div id="bkArea"></div>
      <button class="btn ghost" id="howtoBtn" style="margin-top:10px">📖 アプリの使い方をもう一度見る</button>
    </div>`;
  document
    .getElementById("notebookBtn")
    .addEventListener("click", renderMistakeNotebook);
  document
    .getElementById("bkExportBtn")
    .addEventListener("click", () =>
      doExportBackup(document.getElementById("bkArea")),
    );
  document
    .getElementById("bkImportBtn")
    .addEventListener("click", () =>
      doImportBackup(document.getElementById("bkArea")),
    );
  document.getElementById("howtoBtn").addEventListener("click", showOnboarding);
  view.querySelectorAll("#themeSeg button").forEach((b) =>
    b.addEventListener("click", () => {
      localStorage.setItem("theme", b.dataset.theme);
      applyDisplayPrefs();
      renderProgress();
    }),
  );
  view.querySelectorAll("#fzSeg button").forEach((b) =>
    b.addEventListener("click", () => {
      localStorage.setItem("fontScale", b.dataset.fz);
      applyDisplayPrefs();
      renderProgress();
    }),
  );
  const gi = document.getElementById("goalInput");
  if (gi)
    gi.addEventListener("change", () => {
      const v = Math.max(1, Math.min(500, Number(gi.value) || 20));
      localStorage.setItem("dailyGoal", v);
      gi.value = v;
    });
  const spg = document.getElementById("srsProgGo");
  if (spg) spg.addEventListener("click", startSrs);
  const opg = document.getElementById("overProgGo");
  if (opg)
    opg.addEventListener("click", () => {
      gotoTab("quiz");
      startMix(over.slice(0, 20));
    });
  // ai.js は任意の機能。読み込めていなくても進捗画面は動く
  if (typeof AiTeacher !== "undefined")
    document.getElementById("view").append(AiTeacher.settingsCard());
}

// ─────────── スワイプ操作（右で戻る・左で進む） ───────────
// 詳細画面では右スワイプで「戻る」(#backBtn)、左スワイプで「進む」(次の手順/次の問題)。
// ─────────── スワイプ操作 ───────────
// トップレベルのタブ画面 → 左右で下タブを移動 / 詳細画面 → 右=戻る・左=進む。
const TAB_ORDER = ["today", "lecture", "quiz", "calc", "written", "progress"];
function switchTabBy(delta) {
  const active = document.querySelector("#tabBar button.active");
  const cur = active ? TAB_ORDER.indexOf(active.dataset.tab) : 0;
  const next = cur + delta;
  if (next < 0 || next >= TAB_ORDER.length) return; // 端ではラップしない
  gotoTab(TAB_ORDER[next]);
  // スワイプ方向に軽くスライドさせて操作を視覚化
  const v = document.getElementById("view");
  if (v) {
    v.classList.remove("slide-l", "slide-r");
    void v.offsetWidth; // reflow でアニメ再生をリセット
    v.classList.add(delta > 0 ? "slide-l" : "slide-r");
  }
}

(function setupSwipeNav() {
  let sx = 0,
    sy = 0,
    st = 0,
    tracking = false;
  const TH = 50; // 横移動のしきい値(px)
  const isFormEl = (el) =>
    el && el.closest && el.closest("input,textarea,select");
  const tap = (sel) => {
    const el = document.querySelector(sel);
    if (el && !el.disabled && el.offsetParent !== null) {
      el.click();
      return true;
    }
    return false;
  };
  document.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1 || isFormEl(e.touches[0].target)) {
        tracking = false;
        return;
      }
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      st = Date.now();
      tracking = true;
    },
    { passive: true },
  );
  document.addEventListener(
    "touchend",
    (e) => {
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx,
        dy = t.clientY - sy;
      if (Date.now() - st > 800) return; // ゆっくりは無視
      if (Math.abs(dx) < TH || Math.abs(dx) < Math.abs(dy) * 1.5) return; // 横方向が明確なときだけ
      // 条文ポップアップが開いていれば、スワイプは「閉じる」に充てる
      const ov = document.getElementById("artOverlay");
      if (ov && ov.style.display === "flex") {
        ov.style.display = "none";
        return;
      }
      const right = dx > 0;
      const hasBack = !!document.querySelector("#backBtn");
      const inSession =
        quizState || flashState || mixState || fullMockState || srsState;
      if (hasBack) {
        // 詳細画面: 右=戻る / 左=進む
        if (right) tap("#caPrev") || tap("#backBtn") || tap("#patPrev");
        else
          tap("#caNext") ||
            tap("#patNext") ||
            tap("#nextBtn") ||
            tap("#srsNext") ||
            tap("#nextProb");
      } else if (inSession) {
        // 演習中（戻るボタンなし）: 左=次へのみ。右でのタブ移動は誤操作防止のため無効
        if (!right)
          tap("#nextBtn") ||
            tap("#patNext") ||
            tap("#srsNext") ||
            tap("#nextProb");
      } else {
        // トップレベルのタブ画面: 左右で下タブを移動（右=前のタブ / 左=次のタブ）
        switchTabBy(right ? -1 : 1);
      }
    },
    { passive: true },
  );
})();

// ─────────── 初回ガイド（オンボーディング） ───────────
function showOnboarding() {
  const ov = document.createElement("div");
  ov.id = "obOverlay";
  ov.innerHTML = `<div class="ob-card">
      <h2>調査士道場へようこそ 🎉</h2>
      <ul class="ob-list">
        <li>📅 <b>今日</b>タブの「今日のおすすめ」から、いま効く演習に直行できます。</li>
        <li>👉 画面を<b>右スワイプで戻る</b>・左スワイプで次へ進めます。</li>
        <li>🧠 <b>SRS（間隔反復）</b>が、忘れた頃に自動で再出題して記憶を定着させます。</li>
        <li>🔀 <b>ミックス演習</b>で分野・形式をまぜると、本番の得点力が鍛えられます。</li>
        <li>🧪 択一タブの<b>学習法モード</b>で、科学的な強化（アクティブリコール等）と🔊読み上げをオンにできます。</li>
        <li>💾 進捗タブで<b>バックアップ</b>を忘れずに（記録はこの端末内だけに保存されます）。</li>
      </ul>
      <button class="btn" id="obStart">はじめる</button>
    </div>`;
  document.body.appendChild(ov);
  document.getElementById("obStart").addEventListener("click", () => {
    localStorage.setItem("onboarded", "1");
    ov.remove();
  });
}

// 表示設定（文字サイズ・テーマ）を <html> の data 属性に適用する。CSSで切替。
function applyDisplayPrefs() {
  const el = document.documentElement;
  el.dataset.fz = localStorage.getItem("fontScale") || "m";
  el.dataset.theme = localStorage.getItem("theme") || "dark";
}

// 座標系の設定を復元
CalcUtil.coordMode = localStorage.getItem("calcCoordMode") || "local";
applyDisplayPrefs();
// 事前生成のずんだもん音声マニフェストを読み込み（無くてもTTSにフォールバック）
ZAUDIO.load();

// 初期表示
render("today");
if (localStorage.getItem("onboarded") !== "1") showOnboarding();

// AI先生（任意の機能）。自分の Mac で動かす中継（ai-relay/）に質問を送る。
// 接続先はこの端末だけに保存し、公開コードやバックアップには含めない。
const AiTeacher = {
  KEY: "chousashi_ai_url",

  // Tailscale の自分の端末（https）か、この Mac 自身だけを接続先にできる。
  normalizeUrl(input) {
    let url;
    try {
      // スマホで打ちやすいよう、https:// は省略できる
      const typed = input.trim();
      url = new URL(typed.includes("://") ? typed : "https://" + typed);
    } catch (e) {
      return null;
    }
    const mine = url.protocol === "https:" && url.hostname.endsWith(".ts.net");
    const local =
      url.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(url.hostname);
    return mine || local ? url.origin : null;
  },

  url() {
    return this.normalizeUrl(localStorage.getItem(this.KEY) || "");
  },

  el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  },

  async request(base, path, options) {
    let res;
    try {
      res = await fetch(base + path, options);
    } catch (e) {
      if (e.name === "AbortError") throw e;
      throw new Error(
        "Mac に届きません。Tailscale、Mac の電源、中継の起動を確かめてください",
      );
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 502 && !data.error)
      throw new Error(
        "Mac には届きましたが、中継が起動していません。Mac で relay.py を起動してください",
      );
    if (!res.ok) throw new Error(data.error || `エラー（${res.status}）`);
    return data;
  },

  refreshButton() {
    document.getElementById("aiBtn").hidden = !this.url();
  },

  // 進捗タブの末尾に置く接続先の設定
  settingsCard() {
    const card = this.el("div", "", "card");
    const input = this.el("input");
    input.type = "text";
    input.value = localStorage.getItem(this.KEY) || "";
    input.placeholder = "https://〇〇.ts.net";
    input.autocapitalize = "off";
    input.autocomplete = "off";
    input.inputMode = "url";
    input.spellcheck = false;
    input.setAttribute("autocorrect", "off");
    const save = this.el("button", "保存して接続を確かめる", "btn secondary");
    const status = this.el("p", "", "ai-note");

    save.addEventListener("click", async () => {
      if (!input.value.trim()) {
        localStorage.removeItem(this.KEY);
        this.refreshButton();
        status.textContent = "接続先を消しました";
        return;
      }
      const base = this.normalizeUrl(input.value);
      if (!base) {
        status.textContent = "https://〇〇.ts.net の形で入力してください";
        return;
      }
      localStorage.setItem(this.KEY, base);
      this.refreshButton();
      save.disabled = true;
      status.textContent = "確認中…";
      try {
        const data = await this.request(base, "/health");
        status.textContent = data.model_ready
          ? "接続できました。画面上の「AIに質問」から使えます"
          : "Mac には届きましたが、モデルが見つかりません";
      } catch (e) {
        status.textContent = e.message;
      }
      save.disabled = false;
    });

    card.append(
      this.el("h3", "🤖 AI先生（自分の Mac を使う）"),
      this.el(
        "p",
        "Mac で中継を起動している人向けの任意の機能です。",
        "ai-note",
      ),
      input,
      save,
      status,
    );
    return card;
  },

  open() {
    const dialog = this.el("dialog", "", "ai-dialog");
    const close = this.el("button", "閉じる", "btn ghost");
    const input = this.el("textarea");
    input.rows = 3;
    input.maxLength = 500;
    input.placeholder = "例: 合筆の登記ができないのはどんな場合ですか";
    const send = this.el("button", "質問する", "btn");
    const output = this.el("div");
    let controller = null;

    send.addEventListener("click", async () => {
      const question = input.value.trim();
      if (!question) return;
      send.disabled = true;
      controller = new AbortController();
      output.replaceChildren(
        this.el("p", "考えています…（1分ほどかかることがあります）", "ai-note"),
      );
      try {
        const data = await this.request(this.url(), "/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question }),
          signal: controller.signal,
        });
        this.showAnswer(output, data);
      } catch (e) {
        if (e.name !== "AbortError")
          output.replaceChildren(this.el("p", e.message, "ai-warn"));
      }
      send.disabled = false;
    });

    close.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      if (controller) controller.abort();
      dialog.remove();
    });

    dialog.append(
      close,
      this.el("h3", "🤖 AIに質問"),
      this.el(
        "p",
        "AI の回答は誤ることがあります。下の根拠の教材で確かめてください。",
        "ai-note",
      ),
      input,
      send,
      output,
    );
    document.body.append(dialog);
    dialog.showModal();
  },

  showAnswer(output, data) {
    const parts = [this.el("div", data.answer, "ai-answer")];
    if (data.truncated)
      parts.push(this.el("p", "⚠ 回答が途中で切れています。", "ai-warn"));
    if (data.unsupported?.length)
      parts.push(
        this.el(
          "p",
          "⚠ 根拠の教材に無い条番号: " + data.unsupported.join("、"),
          "ai-warn",
        ),
      );
    if (data.sources?.length)
      parts.push(this.el("h4", "根拠の教材（AI に渡した内容）"));
    (data.sources || []).forEach((source, i) => {
      const item = this.el("details", "", "ai-source");
      item.append(
        this.el("summary", `[${i + 1}] ${source.kind}: ${source.title}`),
        this.el("div", source.text, "ai-answer"),
      );
      parts.push(item);
    });
    output.replaceChildren(...parts);
  },

  init() {
    document
      .getElementById("aiBtn")
      .addEventListener("click", () => this.open());
    this.refreshButton();
  },
};
AiTeacher.init();

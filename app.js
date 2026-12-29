/* AgnesCode 重建版：纯前端演示，不调用任何模型接口，也不读取密钥 */
(() => {
  "use strict";

  const state = { sessions: [], current: null, seq: 0 };

  const $ = (sel) => document.querySelector(sel);
  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  /** 内置示例回复：按关键词匹配，明确是示例而不是模型输出 */
  const RECIPES = [
    {
      match: /防抖|debounce/i,
      title: "防抖函数",
      body: "下面是一个最小实现：返回包装后的函数，并用定时器合并短时间内的多次调用。",
      code: `function debounce(fn, wait = 300) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}`,
      note: "注意：取消与立即执行（leading）没有实现，按需扩展。",
    },
    {
      match: /测试|test|单测/i,
      title: "补测试的思路",
      body: "按「一个行为一个用例」拆：正常路径、边界、异常三类各至少一条。示例用 node:test。",
      code: `import test from "node:test";
import assert from "node:assert/strict";

test("空数组返回 0", () => {
  assert.equal(sum([]), 0);
});

test("遇到非数值抛错", () => {
  assert.throws(() => sum([1, "a"]), /非法输入/);
});`,
      note: "先把失败用例写出来，再改实现，避免测试迁就实现。",
    },
    {
      match: /报错|错误|error|undefined/i,
      title: "排查顺序",
      body: "先定位「哪一行、什么值」，再判断是取值时机还是类型问题，最后才改结构。",
      code: `// 1) 打印真实值，而不是你以为的值
console.log({ value, type: typeof value });

// 2) 常见原因：异步未等待 / 解构层级错 / 字段名拼错
const data = await load();      // 少了 await 就是 Promise
const name = data?.user?.name;  // 缺一层就 undefined`,
      note: "能复现的 bug 才有确定的修法；先写最小复现。",
    },
  ];

  function genericReply(text) {
    return {
      title: "示例回复",
      body: `我收到了你的问题：「${text.slice(0, 60)}${text.length > 60 ? "…" : ""}」。这是重建版演示页，没有连接真实模型，因此这里只展示界面结构，不编造代码结论。`,
      code: "",
      note: "接入真实模型后，这里应显示模型返回内容；演示页不会假装那是模型输出。",
    };
  }

  function pickRecipe(text) {
    return RECIPES.find((item) => item.match.test(text)) || genericReply(text);
  }

  function reasoningFor(text) {
    return `思路摘要（示例）：先判断问题类型${/函数|实现/.test(text) ? "（实现类）" : ""}，再给出最小可用片段，最后列出未覆盖的边界。`;
  }

  function renderSessions() {
    const box = $("#sessions");
    if (!box) return;
    if (!state.sessions.length) {
      box.innerHTML = `<p class="side-note">还没有会话</p>`;
      return;
    }
    box.innerHTML = state.sessions
      .map(
        (session) => `<button type="button" class="session" data-id="${session.id}" aria-current="${
          state.current === session.id ? "true" : "false"
        }">${escapeHtml(session.title)}</button>`,
      )
      .join("");
  }

  function messageNode(role, html) {
    const who = role === "user" ? "你" : "A";
    return `<div class="msg ${role}"><div class="avatar" aria-hidden="true">${who}</div><div class="bubble">${html}</div></div>`;
  }

  function renderMessages() {
    const box = $("#messages");
    if (!box) return;
    const session = state.sessions.find((item) => item.id === state.current);
    if (!session) {
      box.innerHTML = "";
      return;
    }
    box.innerHTML = session.messages
      .map((message) => {
        if (message.role === "user") return messageNode("user", `<p>${escapeHtml(message.text)}</p>`);
        const reasoning = message.reasoning && $("#show-reasoning").checked
          ? `<div class="reasoning">${escapeHtml(message.reasoning)}</div>`
          : "";
        const code = message.code
          ? `<div class="code"><div class="code-head"><span>示例代码</span><button type="button" class="copy">复制</button></div><pre><code>${escapeHtml(
              message.code,
            )}</code></pre></div>`
          : "";
        return messageNode(
          "bot",
          `<p><strong>${escapeHtml(message.title)}</strong></p><p>${escapeHtml(message.body)}</p>${code}${
            message.note ? `<p class="muted">${escapeHtml(message.note)}</p>` : ""
          }${reasoning}`,
        );
      })
      .join("");
    box.scrollTop = box.scrollHeight;
  }

  function newSession() {
    state.seq += 1;
    const session = { id: `s${state.seq}`, title: `会话 ${state.seq}`, messages: [] };
    state.sessions.unshift(session);
    state.current = session.id;
    $("#chat-title").textContent = session.title;
    renderSessions();
    renderMessages();
    $("#input").focus();
  }

  function send(text) {
    const session = state.sessions.find((item) => item.id === state.current);
    if (!session || !text.trim()) return;
    session.messages.push({ role: "user", text });
    if (session.messages.length === 1) {
      session.title = text.trim().slice(0, 18);
      if (document.querySelector(`[data-id="${session.id}"]`)) $("#chat-title").textContent = session.title;
    }
    const recipe = pickRecipe(text);
    session.messages.push({
      role: "bot",
      title: recipe.title,
      body: recipe.body,
      code: recipe.code,
      note: recipe.note,
      reasoning: reasoningFor(text),
    });
    renderSessions();
    renderMessages();
  }

  function wire() {
    const form = $("#composer");
    const input = $("#input");
    const temp = $("#temperature");

    temp.addEventListener("input", () => {
      $("#temp-out").textContent = temp.value;
    });
    $("#show-reasoning").addEventListener("change", renderMessages);
    $("#new-chat").addEventListener("click", newSession);

    $("#sessions").addEventListener("click", (event) => {
      const button = event.target.closest(".session");
      if (!button) return;
      state.current = button.dataset.id;
      const session = state.sessions.find((item) => item.id === state.current);
      $("#chat-title").textContent = session ? session.title : "新会话";
      renderSessions();
      renderMessages();
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = input.value;
      if (!text.trim()) return;
      input.value = "";
      send(text);
    });

    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        form.requestSubmit();
      }
    });

    $("#messages").addEventListener("click", async (event) => {
      const button = event.target.closest(".copy");
      if (!button) return;
      const code = button.closest(".code")?.querySelector("code")?.textContent ?? "";
      try {
        await navigator.clipboard.writeText(code);
        button.textContent = "已复制";
        setTimeout(() => {
          button.textContent = "复制";
        }, 1500);
      } catch {
        button.textContent = "复制失败";
      }
    });
  }

  newSession();
  wire();
})();

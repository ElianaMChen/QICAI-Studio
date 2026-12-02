/* Adapted from Guanmo UI Moments gallery/originals/actions.html Copy Button.
 * Copyright (c) 2026 guanmo-ai, MIT. Success/error handling strengthened here.
 */
(() => {
  const timers = new WeakMap();
  copyText = async function (text, message = "已复制") {
    const button = document.activeElement?.closest("button");
    try {
      if (navigator.clipboard?.writeText)
        await navigator.clipboard.writeText(text);
      else {
        const field = document.createElement("textarea");
        field.value = text;
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.append(field);
        field.select();
        const ok = document.execCommand("copy");
        field.remove();
        if (!ok) throw new Error("复制不可用");
        button?.focus();
      }
      if (button) {
        button.classList.add("copy-feedback");
        button.dataset.done = "";
        clearTimeout(timers.get(button));
        timers.set(
          button,
          setTimeout(() => {
            delete button.dataset.done;
          }, 1600),
        );
      }
      showToast(message);
    } catch {
      showToast("复制失败，请手动选择内容复制");
    }
  };
})();

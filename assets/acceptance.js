/* Report recoverable download errors without a false success toast. */
for (const name of [
  "exportSRT",
  "exportTimecodeCSV",
  "exportJianyingJSON",
  "exportScriptMarkdown",
]) {
  const original = window[name];
  window[name] = function (...args) {
    try {
      return original(...args);
    } catch (error) {
      showToast(
        "文件导出失败：" +
          error.message +
          "。请检查下载权限或磁盘空间后重试；当前草稿仍保留。",
      );
    }
  };
}

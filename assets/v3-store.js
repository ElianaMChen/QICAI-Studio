/* Structured state in localStorage; media bytes exclusively in IndexedDB. */
window.V3Store = (() => {
  const key = "qicai.v3.state";
  let db;
  async function open() {
    if (db) return db;
    db = await new Promise((resolve, reject) => {
      const r = indexedDB.open("qicai-v3-media", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("files");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return db;
  }
  async function file(action, id, value) {
    const d = await open();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(
          "files",
          action === "get" ? "readonly" : "readwrite",
        ),
        s = tx.objectStore("files");
      let result;
      const r =
        action === "put"
          ? s.put(value, id)
          : action === "delete"
            ? s.delete(id)
            : s.get(id);
      r.onsuccess = () => (result = r.result);
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("素材写入中止"));
    });
  }
  return {
    load() {
      const raw = localStorage.getItem(key);
      if (!raw) return V3.empty();
      const s = JSON.parse(raw);
      if (
        s.version !== 3 ||
        ![
          "activityTypes",
          "activities",
          "assets",
          "tasks",
          "reviews",
          "publishes",
          "distributions",
        ].every((k) => Array.isArray(s[k]))
      )
        throw Error("本机数据格式异常，未覆盖原数据。请先导出备份再修复。");
      const before = JSON.stringify(s);
      V3.migrate(s);
      if (before !== JSON.stringify(s))
        localStorage.setItem(key, JSON.stringify(s));
      return s;
    },
    save(s) {
      localStorage.setItem(key, JSON.stringify(s));
    },
    file,
    open,
  };
})();

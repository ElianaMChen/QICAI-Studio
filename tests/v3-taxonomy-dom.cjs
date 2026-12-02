const { JSDOM } = require("jsdom"),
  { IDBFactory } = require("fake-indexeddb"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const D = require("../assets/v3-core.js");
const s = D.empty();
delete s.taxonomyRevision;
s.activityTypes = s.activityTypes.filter(
  (t) => t.id !== "school-verification-visit",
);
s.activityTypes.push({
  id: "school-2",
  name: "游学活动",
  categoryId: "school",
});
s.activities.push({
  id: "old",
  typeId: "school-2",
  categoryId: "school",
  name: "历史活动",
  facts: [],
});
s.assets.push({
  id: "media",
  activityId: "old",
  hasFile: true,
  type: "image/png",
  name: "历史素材.png",
  group: "图片",
});
s.tasks.push({
  ...D.task("old", "article"),
  article: { title: "原稿", blocks: [] },
});
const dom = new JSDOM("", {
    url: "https://example.org/v3/",
    runScripts: "outside-only",
  }),
  w = dom.window;
w.indexedDB = new IDBFactory();
w.structuredClone = structuredClone;
w.localStorage.setItem("qicai.v3.state", JSON.stringify(s));
for (const name of ["workflow-core.js", "v3-core.js", "v3-store.js"])
  w.eval(fs.readFileSync("assets/" + name, "utf8"));
(async () => {
  await w.V3Store.file("put", "media", new Blob(["original bytes"]));
  const upgraded = w.V3Store.load();
  assert.equal(upgraded.taxonomyRevision, 2);
  assert.equal(upgraded.tasks[0].article.title, "原稿");
  assert.equal(upgraded.activities[0].typeId, "school-2");
  assert.equal(
    await (await w.V3Store.file("get", "media")).text(),
    "original bytes",
  );
  assert.equal(
    JSON.parse(w.localStorage.getItem("qicai.v3.state")).taxonomyRevision,
    2,
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(w.V3Store.load())),
    JSON.parse(JSON.stringify(upgraded)),
  );
  console.log(
    "PASS migration persistence, reload, historical draft and original IndexedDB bytes",
  );
  w.document.body.innerHTML =
    '<div id="app"></div><div id="toast"></div><dialog id="dialog"></dialog>';
  w.lucide = { createIcons() {} };
  w.URL.createObjectURL = () => "blob:synthetic";
  w.URL.revokeObjectURL = () => {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  w.eval(fs.readFileSync("assets/v3-app.js", "utf8"));
  const tick = () => new Promise((r) => setTimeout(r, 15));
  const q = (sel) => {
    const el = w.document.querySelector(sel);
    assert.ok(el, sel);
    return el;
  };
  const click = async (action, attrs = "") => {
    q(`[data-action="${action}"]${attrs}`).click();
    await tick();
  };
  const fill = (sel, value) => {
    const el = q(sel);
    el.value = value;
    el.dispatchEvent(new w.Event("input", { bubbles: true }));
  };
  const submit = async (sel) => {
    q(sel).dispatchEvent(
      new w.Event("submit", { bubbles: true, cancelable: true }),
    );
    await tick();
  };
  await click("nav-library");
  assert.match(q("main").textContent, /游学活动（历史类型）/);
  for (const [category, id, name] of [
    ["school", "school-verification-visit", "核实走访"],
    ["elder", "elder-village-name", "村名介绍"],
  ]) {
    await click("nav-projects");
    if (w.document.querySelector("[data-action=categories]"))
      await click("categories");
    await click("category", `[data-id="${category}"]`);
    assert.equal(
      w.document.querySelector(`[data-action="type"][data-id="${category}-2"]`),
      null,
    );
    assert.ok(
      q(`[data-action="type"][data-id="${id}"]`).textContent.includes(name),
    );
    await click("type", `[data-id="${id}"]`);
    await click("new-activity");
    fill("[name=name]", name + "合成测试");
    await submit("#activity-form");
    await click("new-fact");
    fill("[name=text]", "唯一的合成事实");
    fill("[name=source]", "合成记录");
    await submit("#fact-form");
    await click("create-task", '[data-kind="video"]');
    await click("topic-template");
    const expected = D.creativeBrief({ typeId: id, categoryId: category });
    assert.equal(q("[data-path=topic]").value, expected.topic);
    await click("next");
    await click("new-shot");
    assert.equal(q('[data-path="shots.0.visual"]').value, expected.visual);
    await click("next");
    await click("script-template");
    assert.equal(q('[data-path="shots.0.narration"]').value, "唯一的合成事实");
    await click("activity");
    await click("create-task", '[data-kind="article"]');
    await click("next");
    await click("article-topic");
    assert.equal(q("[data-path=topic]").value, expected.articleTopic);
    await click("next");
    await click("article-template");
    await click("next");
    assert.match(q("main").textContent, /事实|出处/);
    if (category === "elder")
      assert.ok(
        [...w.document.querySelectorAll("textarea")].some(
          (el) => el.value === "村名与资料出处",
        ),
      );
    console.log(
      "PASS " +
        name +
        " creation, video topic/shooting/script and article topic/editor",
    );
  }
  dom.window.close();
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
  dom.window.close();
});

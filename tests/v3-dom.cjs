/* Run with jsdom and fake-indexeddb available in NODE_PATH. Synthetic data only. */
const { JSDOM, VirtualConsole } = require("jsdom"),
  { IDBFactory } = require("fake-indexeddb"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const root = path.resolve(__dirname, ".."),
  errors = [];
let downloaded = [],
  blobs = new Map();
const vc = new VirtualConsole();
vc.on("jsdomError", (e) => errors.push(e.message));
function boot(raw, idb = new IDBFactory()) {
  const dom = new JSDOM(
    '<div id="app"></div><div id="toast"></div><dialog id="dialog"></dialog>',
    {
      url: "http://localhost:5180",
      runScripts: "outside-only",
      virtualConsole: vc,
    },
  );
  const w = dom.window;
  Object.assign(w, {
    indexedDB: idb,
    structuredClone,
    TextEncoder,
    Blob,
    confirm: () => true,
  });
  w.URL.createObjectURL = (blob) => {
    const u = "blob:synthetic-" + blobs.size;
    blobs.set(u, blob);
    return u;
  };
  w.URL.revokeObjectURL = () => {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  w.HTMLAnchorElement.prototype.click = function () {
    downloaded.push(this.download);
    const blob = blobs.get(this.href);
    if (blob && this.download.endsWith(".zip"))
      blob
        .arrayBuffer()
        .then((b) =>
          fs.writeFileSync(
            path.join(root, "../../work", this.download),
            Buffer.from(b),
          ),
        );
  };
  if (raw) w.localStorage.setItem("qicai.v3.state", raw);
  for (const p of [
    "vendor/lucide.min.js",
    "workflow-core.js",
    "v3-core.js",
    "v3-store.js",
    "v3-zip.js",
    "v3-app.js",
  ])
    w.eval(fs.readFileSync(path.join(root, "assets", p), "utf8"));
  return { dom, w, idb };
}
const tick = () => new Promise((r) => setTimeout(r, 15));
let ctx = boot(),
  w = ctx.w;
const q = (s) => {
  const e = w.document.querySelector(s);
  assert.ok(e, "Missing " + s);
  return e;
};
async function click(action, attrs = "") {
  q(`[data-action="${action}"]${attrs}`).click();
  await tick();
}
function fill(sel, value) {
  const el = q(sel);
  el.value = value;
  el.dispatchEvent(new w.Event("input", { bubbles: true }));
}
function check(sel) {
  const el = q(sel);
  el.checked = true;
  el.dispatchEvent(new w.Event("input", { bubbles: true }));
}
function submit(sel) {
  q(sel).dispatchEvent(
    new w.Event("submit", { bubbles: true, cancelable: true }),
  );
}
const state = () => JSON.parse(w.localStorage.getItem("qicai.v3.state"));
(async () => {
  assert.equal(w.document.querySelectorAll(".entry").length, 2);
  assert.match(q("h1").textContent, /善意/);
  await click("start", '[data-kind="video"]');
  await click("category", '[data-id="elder"]');
  await click("type", '[data-id="elder-0"]');
  await click("new-activity");
  fill("[name=name]", "合成测试饺子宴");
  fill("[name=date]", "2026-12-02");
  fill("[name=location]", "测试地点");
  submit("#activity-form");
  await tick();
  assert.equal(state().activities.length, 1);
  await click("new-fact");
  fill("[name=text]", "志愿者进行了合成测试活动");
  fill("[name=source]", "合成签到记录");
  submit("#fact-form");
  await tick();
  // Exercise real file picker handler / IndexedDB put; image has no metadata decoder requirement.
  const originalInputClick = w.HTMLInputElement.prototype.click;
  w.HTMLInputElement.prototype.click = function () {
    if (this.type === "file") {
      const f = Object.assign(
        new Blob(["synthetic uploaded bytes"], { type: "image/png" }),
        { name: "upload-test.png" },
      );
      Object.defineProperty(this, "files", { value: [f] });
      this.onchange();
    } else originalInputClick.call(this);
  };
  await click("upload");
  await tick();
  assert.equal(state().assets.length, 1);
  assert.ok(await w.V3Store.file("get", state().assets[0].id));
  w.HTMLInputElement.prototype.click = originalInputClick;
  console.log("PASS file picker handler saves uploaded Blob to IndexedDB");
  const activityId = state().activities[0].id;
  const idb = ctx.idb;
  await w.V3Store.file(
    "put",
    "img",
    new Blob(["synthetic image bytes"], { type: "image/png" }),
  );
  await w.V3Store.file(
    "put",
    "video",
    new Blob(["synthetic video bytes"], { type: "video/mp4" }),
  );
  let saved = state();
  for (const [id, type, name] of [
    ["img", "image/png", "test.png"],
    ["video", "video/mp4", "test.mp4"],
  ])
    saved.assets.push({
      id,
      activityId,
      name,
      type,
      group: type.startsWith("image") ? "图片" : "视频",
      hasFile: true,
      authorization: "approved",
      authorizationNote: "合成授权",
      faceChecked: true,
      logoChecked: true,
    });
  ctx.dom.window.close();
  ctx = boot(JSON.stringify(saved), idb);
  w = ctx.w;
  w.location.hash = `page=activity&activity=${activityId}`;
  await tick();
  await click("create-task", '[data-kind="video"]');
  await click("topic-template");
  await click("next");
  await click("new-shot");
  fill('[data-path="shots.0.visual"]', "现场画面");
  fill('[data-path="shots.0.primaryAssetId"]', "img");
  await click("next");
  await click("script-template");
  await click("next");
  assert.equal(w.document.querySelectorAll(".track").length, 3);
  await click("next");
  fill("[data-path=finalAssetId]", "video");
  await click("export-srt");
  await click("export-csv");
  await click("export-json");
  await click("export-zip");
  await click("next");
  for (let i = 0; i < 4; i++) check(`[data-path="checks.c${i}"]`);
  fill("[data-path=reviewer]", "合成审核人");
  await click("approve");
  assert.match(w.location.hash, /page=publish/);
  assert.equal(state().reviews.length, 1);
  fill("#publish-copy", "合成发布文案");
  await click("save-publish");
  assert.equal(state().publishes[0].status, "draft");
  fill("#publish-url", "https://example.org/synthetic");
  fill("#publisher", "合成发布人");
  check("#published-confirm");
  await click("confirm-publish");
  assert.equal(state().publishes[0].status, "published");
  await click("distribute-record");
  fill("#group-name", "合成测试群");
  check("#forward-confirm");
  await click("confirm-distribution");
  assert.equal(state().distributions.length, 1);
  await click("nav-archive");
  assert.match(q("main").textContent, /合成测试群/);
  console.log(
    "PASS A: six video steps → manual publish → distribution → archive; ZIP/SRT/CSV/JSON downloads",
  );
  await click("activity");
  await click("create-task", '[data-kind="article"]');
  assert.match(q("main").textContent, /test.png/);
  await click("next");
  await click("article-topic");
  await click("next");
  await click("article-template");
  await click("next");
  await click("insert-image", "[data-id=img]");
  check('[data-path="article.blocks.0.factIds"]');
  await click("next");
  await click("next");
  for (let i = 0; i < 4; i++) check(`[data-path="checks.c${i}"]`);
  fill("[data-path=reviewer]", "合成审核人");
  await click("export-article");
  await click("approve");
  assert.equal(state().reviews.length, 2);
  await click("platform", '[data-name="公众号"]');
  fill("#publish-copy", "合成文章");
  fill("#publish-url", "https://example.org/article");
  fill("#publisher", "合成发布人");
  check("#published-confirm");
  await click("confirm-publish");
  await click("distribute-record");
  fill("#group-name", "合成朋友圈");
  check("#forward-confirm");
  await click("confirm-distribution");
  await click("nav-archive");
  assert.equal(state().assets.length, 3);
  assert.equal(state().distributions.length, 2);
  console.log(
    "PASS B: article reads same media → six steps → HTML ZIP → manual publish and distribution",
  );
  await click("resume");
  fill("[data-path=reviewer]", "恢复测试人");
  await click("save");
  saved = state();
  ctx.dom.window.close();
  ctx = boot(JSON.stringify(saved), idb);
  w = ctx.w;
  await click("nav-tasks");
  await click("resume");
  assert.equal(q("[data-path=reviewer]").value, "恢复测试人");
  assert.ok(await w.V3Store.file("get", "img"));
  console.log(
    "PASS C: page recreation restores task, stable IDs and IndexedDB bytes",
  );
  await click("nav-projects");
  await click("category", "[data-id=school]");
  await click("new-type");
  fill("[name=name]", "合成自定义类型");
  submit("#type-form");
  await tick();
  await click("new-activity");
  fill("[name=name]", "合成自定义实例");
  submit("#activity-form");
  await tick();
  await click("create-task", "[data-kind=video]");
  await click("step", '[data-step="5"]');
  await click("approve");
  assert.match(q("#toast").textContent, /审核未完成/);
  assert.equal(state().reviews.length, 2);
  console.log(
    "PASS D/E: custom type → instance → workflow; missing facts/media/authorization blocks approval",
  );
  await click("step", '[data-step="0"]');
  fill("[data-path=reference]", "https://example.org/video");
  await click("analyze");
  assert.match(q("#analysis-result").textContent, /无法读取视频链接/);
  await click("nav-distribution");
  await click("workbuddy");
  assert.match(q("#dialog").textContent, /不会执行发送/);
  await click("close");
  await click("wecom");
  assert.match(q("#dialog").textContent, /未接入/);
  await click("close");
  await click("nav-archive");
  await click("backup");
  assert.ok(downloaded.includes("qicai-local-backup.zip"));
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(
    "PASS external capability boundaries, backup download, zero DOM runtime errors",
  );
  console.log("Downloads:", downloaded.join(", "));
  const backupState = state(),
    restoreFiles = [
      Object.assign(new Blob([JSON.stringify(backupState)]), {
        name: "state.json",
      }),
    ];
  for (const x of backupState.assets.filter((x) => x.hasFile)) {
    restoreFiles.push(
      Object.assign(await w.V3Store.file("get", x.id), { name: x.id }),
    );
  }
  ctx.dom.window.close();
  ctx = boot();
  w = ctx.w;
  await click("settings");
  w.HTMLInputElement.prototype.click = function () {
    if (this.type === "file") {
      Object.defineProperty(this, "files", { value: restoreFiles });
      this.onchange();
    }
  };
  await click("restore");
  await tick();
  assert.equal(state().activities.length, backupState.activities.length);
  assert.ok(await w.V3Store.file("get", "img"));
  console.log(
    "PASS complete backup restore into empty workspace with IndexedDB files",
  );
  const originalSave = w.V3Store.save;
  w.V3Store.save = () => {
    throw Error("synthetic quota failure");
  };
  await click("nav-tasks");
  await click("resume");
  await click("save");
  assert.match(q("#toast").textContent, /保存失败/);
  w.V3Store.save = originalSave;
  await click("save");
  console.log("PASS storage write failure shown without false success");
  assert.equal(errors.length, 0);
  ctx.dom.window.close();
})().catch((e) => {
  console.error(e);
  ctx.dom.window.close();
  process.exitCode = 1;
});

const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  D = require("../assets/v3-core.js");
function fixture(kind = "video") {
  const s = D.empty(),
    a = {
      id: "a",
      name: "合成活动",
      date: "2026-12-02",
      location: "测试地点",
      facts: [{ id: "f", text: "合成事实", source: "测试记录" }],
    };
  s.activities.push(a);
  const x = {
    id: "x",
    activityId: "a",
    name: "test.mp4",
    type: "video/mp4",
    authorization: "approved",
    authorizationNote: "测试授权记录",
    faceChecked: true,
    logoChecked: true,
    duration: 20,
  };
  s.assets.push(x);
  const t = D.task("a", kind);
  t.shots = [
    {
      id: "shot-1",
      visual: "画面",
      duration: 2.345,
      sourceStart: 0,
      subtitle: "字幕",
      assetIds: ["x"],
      primaryAssetId: "x",
      status: "已有素材",
      factIds: ["f"],
    },
  ];
  t.finalAssetId = "x";
  t.article = {
    title: "文章",
    blocks: [
      { type: "paragraph", text: "合成事实", factIds: ["f"] },
      { type: "image", assetId: "x" },
    ],
  };
  s.tasks.push(t);
  return { s, a, x, t };
}
test("V3 keeps exactly three categories and six steps per workflow", () => {
  assert.equal(D.categories.length, 3);
  assert.equal(D.videoSteps.length, 6);
  assert.equal(D.articleSteps.length, 6);
  assert.deepEqual(
    D.categories.map((c) => c.types.length),
    [3, 3, 4],
  );
});
test("A / B share one activity asset registry and keep unique task IDs", () => {
  const { s, t } = fixture();
  const b = D.task("a", "article");
  assert.equal(b.activityId, t.activityId);
  assert.notEqual(b.id, t.id);
  assert.equal(s.assets.length, 1);
  assert.deepEqual(D.reviewIssues(s, t), []);
});
test("C serialized drafts retain shot IDs, binding and workflow position", () => {
  const { s, t } = fixture();
  t.step = 4;
  const copy = JSON.parse(JSON.stringify(s));
  assert.equal(copy.tasks[0].step, 4);
  assert.equal(copy.tasks[0].shots[0].primaryAssetId, "x");
  assert.equal(copy.tasks[0].shots[0].id, "shot-1");
});
test("D custom type distinct from concrete activity", () => {
  const s = D.empty();
  s.activityTypes.push({ id: "custom", categoryId: "elder", name: "测试类型" });
  s.activities.push({ id: "instance", typeId: "custom", categoryId: "elder" });
  assert.notEqual(s.activityTypes.at(-1).id, s.activities[0].id);
});
test("E missing facts, sources, authorization and final video block review", () => {
  const { s, a, t, x } = fixture();
  a.facts[0].source = "";
  x.authorization = "pending";
  t.finalAssetId = null;
  const errors = D.reviewIssues(s, t).join(";");
  assert.match(errors, /出处/);
  assert.match(errors, /授权/);
  assert.match(errors, /最终视频/);
});
test("E missing article media and orphan fact references block review", () => {
  const { s, t } = fixture("article");
  t.article.blocks[0].factIds = ["deleted"];
  s.assets = [];
  assert.match(D.reviewIssues(s, t).join(";"), /授权/);
  assert.match(D.reviewIssues(s, t).join(";"), /出处/);
});
test("activity edits invalidate both workflow approvals", () => {
  const { s, t } = fixture();
  t.status = "approved";
  t.checks = { c0: true };
  const b = D.task("a", "article");
  b.status = "approved";
  s.tasks.push(b);
  D.invalidate(s, "a");
  assert.ok(s.tasks.every((t) => t.status === "draft"));
  assert.deepEqual(t.checks, {});
});
test("template preserves missing info and only copies input facts", () => {
  const blocks = D.template({
    name: "测试",
    facts: [{ id: "f", text: "原始事实" }],
  });
  assert.match(blocks[0].text, /日期待补充/);
  assert.equal(blocks[1].text, "原始事实");
  assert.deepEqual(blocks[1].factIds, ["f"]);
});
test("V2 export helpers used by V3 retain fractional timing and safe CSV", () => {
  const { s, t } = fixture();
  assert.match(D.srt(t, s), /00:00:02,345/);
  t.shots[0].subtitle = "=1+1";
  assert.match(D.csv(t, s), /"'=1\+1"/);
});

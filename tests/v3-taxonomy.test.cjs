const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  D = require("../assets/v3-core.js");
test("new types use distinct IDs while rename preserves graduation ID", () => {
  const s = D.empty();
  assert.equal(
    s.activityTypes.find((t) => t.id === "school-1").name,
    "毕业季活动",
  );
  assert.equal(
    s.activityTypes.find((t) => t.name === "核实走访").id,
    "school-verification-visit",
  );
  assert.equal(
    s.activityTypes.find((t) => t.name === "村名介绍").id,
    "elder-village-name",
  );
  assert.ok(
    !s.activityTypes.some((t) => ["游学活动", "村民介绍"].includes(t.name)),
  );
  assert.deepEqual(D.categories[0].types, ["品牌宣传", "志愿服务", "其他活动"]);
});
function old() {
  const s = D.empty();
  delete s.taxonomyRevision;
  s.activityTypes = s.activityTypes.filter(
    (t) => !["school-verification-visit", "elder-village-name"].includes(t.id),
  );
  s.activityTypes.find((t) => t.id === "school-1").name = "毕业季";
  s.activityTypes.push(
    { id: "school-2", name: "游学活动", categoryId: "school" },
    { id: "elder-2", name: "村民介绍", categoryId: "elder" },
    { id: "custom", name: "游学活动", categoryId: "school", custom: true },
  );
  s.activities.push(
    { id: "a", typeId: "school-2", name: "历史游学活动", facts: [] },
    { id: "b", typeId: "elder-2", name: "历史人物活动", facts: [] },
  );
  s.assets.push({ id: "media", activityId: "a", hasFile: true });
  s.tasks.push(
    {
      ...D.task("a", "video"),
      topic: "用户原始选题",
      status: "approved",
      shots: [{ id: "shot", primaryAssetId: "media", subtitle: "旧字幕" }],
    },
    {
      ...D.task("b", "article"),
      article: { title: "旧稿", blocks: [{ id: "block", text: "旧正文" }] },
    },
  );
  s.reviews.push({ id: "review", taskId: s.tasks[0].id });
  s.publishes.push({ id: "publish", url: "https://example.org/old" });
  s.distributions.push({ id: "distribution" });
  return s;
}
test("migration preserves historical semantics and every activity/media/draft/record", () => {
  const s = old(),
    kept = JSON.parse(JSON.stringify(s));
  D.migrate(s);
  for (const k of [
    "activities",
    "assets",
    "tasks",
    "reviews",
    "publishes",
    "distributions",
  ])
    assert.deepEqual(s[k], kept[k]);
  assert.equal(s.activityTypes.find((t) => t.id === "school-2").legacy, true);
  assert.equal(
    s.activityTypes.find((t) => t.id === "elder-2").name,
    "村民介绍",
  );
  assert.equal(
    s.activityTypes.find((t) => t.id === "school-1").name,
    "毕业季活动",
  );
  assert.deepEqual(
    s.activityTypes.find((t) => t.id === "custom"),
    kept.activityTypes.find((t) => t.id === "custom"),
  );
  const once = JSON.stringify(s);
  D.migrate(s);
  assert.equal(JSON.stringify(s), once);
});
test("missing old type metadata reconstructed for referenced historical activities", () => {
  const s = old();
  s.activityTypes = s.activityTypes.filter((t) => t.id !== "school-2");
  D.migrate(s);
  assert.equal(
    s.activityTypes.find((t) => t.id === "school-2").name,
    "游学活动",
  );
  assert.equal(s.activities[0].typeId, "school-2");
});
test("verification visit uses generic guidance in both workflows without travel claims", () => {
  const a = {
    categoryId: "school",
    typeId: "school-verification-visit",
    name: "测试走访",
    facts: [{ id: "f", text: "已确认的合成事实" }],
  };
  const b = D.creativeBrief(a);
  assert.match(b.visual, /通用拍摄/);
  assert.match(b.articleTopic, /通用活动纪实/);
  assert.doesNotMatch(
    JSON.stringify([b, D.template(a)]),
    /游学|旅行|参观|学习空间|毕业/,
  );
  assert.equal(D.template(a)[1].text, a.facts[0].text);
});
test("village-name content concerns place names and sources, not a personal portrait", () => {
  const a = {
    typeId: "elder-village-name",
    categoryId: "elder",
    name: "测试村名",
    facts: [],
  };
  const b = D.creativeBrief(a);
  assert.match(b.topic, /村名/);
  assert.match(b.question, /文献|出处/);
  assert.match(b.articleTopic, /村名写法/);
  assert.equal(D.template(a)[0].text, "村名与资料出处");
  assert.doesNotMatch(b.topic, /一餐饭|个人|村民/);
});

test("migrated cards retain canonical order with custom types last", () => {
  const s = old();
  D.migrate(s);
  assert.deepEqual(
    D.visibleTypes(s, "elder").map((t) => t.name),
    ["福满院饺子宴", "村书记采访", "村名介绍", "慰问与物资帮扶"],
  );
  assert.deepEqual(
    D.visibleTypes(s, "school").map((t) => t.name),
    ["阳光小屋", "毕业季活动", "核实走访", "游学活动"],
  );
});

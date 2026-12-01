const { test } = require("node:test");
const assert = require("node:assert/strict");
const C = require("../assets/workflow-core.js");
test("link-only input is rejected, text analysis reflects provided sentences", () => {
  for (const url of [
    "https://bilibili.com/video/A",
    "https://douyin.com/video/B",
  ])
    assert.throws(() => C.analyze(url), /无法读取视频链接/);
  const a = C.analyze("志愿者清晨在村里包饺子。老人们围坐聊天。"),
    b = C.analyze("阳光小屋的孩子们阅读绘本。老师陪伴完成手工作品。");
  assert.notDeepEqual(a.sentences, b.sentences);
  assert.equal(a.category, "福满院饺子宴");
  assert.equal(b.category, "阳光小屋");
  assert.equal(
    C.analyze("https://example.com\n志愿者清晨在村里包饺子。老人们围坐聊天。")
      .urls.length,
    1,
  );
});
test("stable IDs and multiple candidates survive reorder and serialization", () => {
  const shots = C.normalize([
    { duration: 5, subtitle: "甲" },
    { duration: 4, subtitle: "乙" },
  ]);
  const id = shots[0].id;
  shots[0].assetIds = ["a", "b"];
  shots[0].primaryAssetId = "b";
  shots.reverse();
  const restored = C.normalize(JSON.parse(JSON.stringify(shots)));
  assert.equal(restored[1].id, id);
  assert.deepEqual(restored[1].assetIds, ["a", "b"]);
  const t = C.timeline(restored, [
    { id: "b", name: "real.png", authorization: "approved" },
  ]);
  assert.equal(t[1].assetId, "b");
  assert.equal(t[1].start, 4);
  assert.equal(t[1].subtitle, "甲");
});
test("legacy missing and duplicate IDs migrate without replacing valid IDs", () => {
  const shots = C.normalize([{ id: "existing" }, { id: "existing" }, {}]);
  assert.equal(shots[0].id, "existing");
  assert.equal(new Set(shots.map((s) => s.id)).size, 3);
  const old = shots.map((s) => s.id);
  C.normalize(shots);
  assert.deepEqual(
    shots.map((s) => s.id),
    old,
  );
});
test("media gate blocks missing/restricted/short material, pending shots and original risks", () => {
  const s = {
    duration: 8,
    status: "待补拍",
    primaryAssetId: "a",
    assetIds: ["a"],
    sourceStart: 3,
  };
  const a = { id: "a", duration: 10, authorization: "restricted" };
  const errors = C.issues([s], [a], [{ status: "换用", title: "平台拦截" }]);
  assert.equal(errors.length, 4);
  a.authorization = "approved";
  a.duration = 20;
  s.status = "已有素材";
  assert.deepEqual(C.issues([s], [a], []), []);
  s.riskFlag = true;
  assert.match(C.issues([s], [a], [])[0], /风险/);
});
test("suggestions target actual matching text and do not mutate shots", () => {
  const shots = [
    { id: "a", visual: "学校阅读", subtitle: "孩子" },
    { id: "b", visual: "志愿者包饺子手部特写" },
  ];
  const before = JSON.stringify(shots),
    rank = C.suggest({ description: "包饺子 手部特写" }, shots);
  assert.equal(rank[0].shotId, "b");
  assert.equal(rank[0].score, 2);
  assert.equal(JSON.stringify(shots), before);
});
test("fractional shot durations retain SRT millisecond precision", () => {
  assert.equal(C.srtTime(2.5), "00:00:02,500");
  assert.equal(C.srtTime(62.125), "00:01:02,125");
});
test("export reviews live evidence flags and actual project platform rule", () => {
  const s = [
      {
        id: "s",
        duration: 4,
        status: "已有素材",
        assetIds: ["a"],
        primaryAssetId: "a",
      },
    ],
    a = [{ id: "a", authorization: "approved" }],
    rule = { tencent: true, bytedance: false };
  assert.deepEqual(
    C.reviewIssues(
      s,
      a,
      [{ id: "C_PLAT", status: "换用", title: "仅腾讯" }],
      [],
      rule,
      "tencent",
    ),
    [],
  );
  assert.match(
    C.reviewIssues(s, a, [], [], rule, "bytedance").join(),
    /不允许/,
  );
  assert.match(
    C.reviewIssues(
      s,
      a,
      [],
      [{ unverifiedQuote: true, ref: "现场原声" }],
      rule,
      "tencent",
    ).join(),
    /未核实引语/,
  );
  assert.match(
    C.reviewIssues(
      s,
      a,
      [],
      [{ hasWatermark: true, ref: "原片" }],
      rule,
      "tencent",
    ).join(),
    /水印/,
  );
});
test("JSON skeleton deduplicates reused media and aligns video/subtitle tracks", () => {
  const shots = [
      {
        id: "a",
        duration: 2.5,
        subtitle: "一",
        assetIds: ["m"],
        primaryAssetId: "m",
      },
      {
        id: "b",
        duration: 4,
        subtitle: "二",
        sourceStart: 3,
        assetIds: ["m"],
        primaryAssetId: "m",
      },
    ],
    j = C.draftSkeleton(
      shots,
      [{ id: "m", name: "test.mp4", duration: 20 }],
      {},
    );
  assert.equal(j.materials.videos.length, 1);
  assert.equal(j.duration, 6500000);
  assert.equal(j.tracks[0].segments[1].source_timerange.start, 3000000);
  assert.deepEqual(
    j.tracks[0].segments.map((x) => x.target_timerange),
    j.tracks[1].segments.map((x) => x.target_timerange),
  );
});
test("overlong and blank inputs are rejected with recovery guidance", () => {
  assert.throws(() => C.analyze("  "), /12 字/);
  assert.throws(() => C.analyze("测".repeat(20001)), /按段拆分/);
});
test("invalid time values and empty timelines are blocked", () => {
  assert.match(C.issues([], []).join(), /没有可导出/);
  assert.match(
    C.issues(
      [{ duration: Infinity, sourceStart: -1, status: "已有素材" }],
      [],
    ).join(),
    /时长或源片起点无效/,
  );
});
test("shot narration and subtitles use actual evidence rather than fixed example quotes", () => {
  const shots = [
    { assetRef: "test.png", subtitle: "旧字幕", narration: "旧旁白" },
  ];
  C.groundShots(shots, [
    { ref: "test.png", fact: "测试人员整理测试卡片", quote: "无直接原声" },
  ]);
  assert.equal(shots[0].subtitle, "测试人员整理测试卡片");
  C.groundShots(shots, [
    {
      ref: "test.png",
      fact: "测试事实",
      quote: "不应直接引用",
      unverifiedQuote: true,
    },
  ]);
  assert.equal(shots[0].subtitle, "测试事实");
  assert.match(shots[0].narration, /删去未核实/);
});

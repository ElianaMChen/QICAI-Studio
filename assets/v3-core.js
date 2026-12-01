/* V3 domain functions. No service calls or generated activity facts. */
(function (root) {
  const C =
    typeof module !== "undefined"
      ? require("./workflow-core.js")
      : root.WorkflowCore;
  const categories = [
    {
      id: "org",
      name: "机构宣传",
      icon: "building-2",
      types: ["品牌宣传", "志愿服务", "其他活动"],
      color: "blue",
    },
    {
      id: "school",
      name: "我要上学",
      icon: "graduation-cap",
      types: ["阳光小屋", "毕业季", "游学活动"],
      color: "amber",
    },
    {
      id: "elder",
      name: "关爱老人",
      icon: "heart-handshake",
      types: ["福满院饺子宴", "村书记采访", "村民介绍", "慰问与物资帮扶"],
      color: "green",
    },
  ];
  const videoSteps = [
    "创新选题",
    "选题拆解",
    "文案生成",
    "智能粗剪",
    "剪映精剪",
    "内容审核",
  ];
  const articleSteps = [
    "整理活动资料",
    "文章选题",
    "推文生成",
    "图文编辑",
    "事实核对",
    "内容审核",
  ];
  function empty() {
    return {
      version: 3,
      activityTypes: categories.flatMap((c) =>
        c.types.map((name, i) => ({
          id: c.id + "-" + i,
          categoryId: c.id,
          name,
        })),
      ),
      activities: [],
      assets: [],
      tasks: [],
      reviews: [],
      publishes: [],
      distributions: [],
    };
  }
  function task(activityId, kind) {
    return {
      id: C.uid("task"),
      activityId,
      kind,
      step: 0,
      title: "",
      topic: "",
      reference: "",
      shots: [],
      article: { title: "", blocks: [] },
      checks: {},
      status: "draft",
      updatedAt: new Date().toISOString(),
    };
  }
  function invalidate(s, activityId) {
    s.tasks
      .filter((t) => t.activityId === activityId)
      .forEach((t) => {
        t.status = "draft";
        t.checks = {};
        t.contentRevision = (t.contentRevision || 0) + 1;
      });
  }
  function reviewIssues(s, t) {
    const a = s.activities.find((a) => a.id === t.activityId);
    const out = [];
    if (!a || !a.date || !a.location || !a.name)
      out.push("补齐活动名称、日期和地点");
    if (
      !a?.facts?.length ||
      a.facts.some((f) => !f.text.trim() || !f.source.trim())
    )
      out.push("补齐活动事实与出处");
    const ids =
      t.kind === "video"
        ? t.shots.flatMap((x) => x.assetIds)
        : t.article.blocks
            .filter((b) => b.type === "image")
            .map((b) => b.assetId);
    if (t.kind === "video") out.push(...C.issues(t.shots, s.assets));
    if (
      t.kind === "article" &&
      (!t.article.title.trim() ||
        !t.article.blocks.some((b) => b.type === "paragraph" && b.text.trim()))
    )
      out.push("补齐文章标题和正文");
    if (t.kind === "article" && !ids.length) out.push("添加至少一张活动图片");
    for (const id of new Set(ids)) {
      const asset = s.assets.find((a) => a.id === id);
      if (
        !asset ||
        asset.authorization !== "approved" ||
        !asset.authorizationNote?.trim()
      )
        out.push("素材缺少授权记录");
      if (asset && (!asset.faceChecked || !asset.logoChecked))
        out.push("完成人脸与第三方商标人工标注");
    }
    if (
      t.kind === "video" &&
      t.shots.some(
        (x) =>
          !x.factIds?.length ||
          x.factIds.some((id) => !a?.facts.some((f) => f.id === id)),
      )
    )
      out.push("每个镜头文案须关联有效事实出处");
    if (
      t.kind === "article" &&
      t.article.blocks.some(
        (b) =>
          b.type === "paragraph" &&
          (!b.factIds?.length ||
            b.factIds.some((id) => !a?.facts.some((f) => f.id === id))),
      )
    )
      out.push("每段正文须关联有效事实出处");
    if (t.kind === "video" && !t.finalAssetId)
      out.push("上传并选择精剪后的最终视频");
    if (t.kind === "video" && t.finalAssetId) {
      const f = s.assets.find((a) => a.id === t.finalAssetId);
      if (
        !f ||
        f.authorization !== "approved" ||
        !f.authorizationNote ||
        !f.faceChecked ||
        !f.logoChecked
      )
        out.push("最终视频须完成授权、人脸与商标核对");
    }
    return [...new Set(out)];
  }
  function srt(t, s) {
    return C.timeline(t.shots, s.assets)
      .map(
        (r, i) =>
          `${i + 1}\n${C.srtTime(r.start)} --> ${C.srtTime(r.start + r.duration)}\n${r.subtitle}\n`,
      )
      .join("\n");
  }
  function csv(t, s) {
    const q = (v) =>
      '"' +
      String(v ?? "")
        .replace(/^[=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    return (
      "\ufeff" +
      [
        [
          "Shot ID",
          "序号",
          "开始秒",
          "时长秒",
          "源片起点",
          "Asset ID",
          "文件",
          "授权",
          "字幕",
        ],
        ...C.timeline(t.shots, s.assets).map((r) => [
          r.shotId,
          r.sequence,
          r.start,
          r.duration,
          r.sourceStart,
          r.assetId,
          r.filename,
          r.authorization,
          r.subtitle,
        ]),
      ]
        .map((r) => r.map(q).join(","))
        .join("\r\n")
    );
  }
  function template(a) {
    return [
      {
        id: C.uid("block"),
        type: "paragraph",
        text: `${a.date || "【日期待补充】"}，${a.name}在${a.location || "【地点待补充】"}开展。`,
        factIds: [],
      },
      ...a.facts.map((f) => ({
        id: C.uid("block"),
        type: "paragraph",
        text: f.text,
        factIds: [f.id],
      })),
    ];
  }
  const api = {
    categories,
    videoSteps,
    articleSteps,
    empty,
    task,
    invalidate,
    reviewIssues,
    srt,
    csv,
    template,
  };
  if (typeof module !== "undefined") module.exports = api;
  else root.V3 = api;
})(globalThis);

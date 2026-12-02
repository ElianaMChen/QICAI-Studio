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
      types: ["阳光小屋", "毕业季活动", "核实走访"],
      color: "amber",
    },
    {
      id: "elder",
      name: "关爱老人",
      icon: "heart-handshake",
      types: ["福满院饺子宴", "村书记采访", "村名介绍", "慰问与物资帮扶"],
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
      taxonomyRevision: 2,
      activityTypes: categories.flatMap((c) =>
        c.types.map((name, i) => ({
          id:
            c.id === "school" && i === 2
              ? "school-verification-visit"
              : c.id === "elder" && i === 2
                ? "elder-village-name"
                : c.id + "-" + i,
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
  // Rename-only changes keep IDs. Semantic replacements get new IDs; old
  // activities, facts, media, task text and review/publication snapshots stay intact.
  function migrate(s) {
    if ((s.taxonomyRevision || 0) >= 2) return s;
    for (const [id, name, categoryId] of [
      ["school-2", "游学活动", "school"],
      ["elder-2", "村民介绍", "elder"],
    ]) {
      let old = s.activityTypes.find((t) => t.id === id);
      if (!old && s.activities.some((a) => a.typeId === id)) {
        old = { id, name, categoryId };
        s.activityTypes.push(old);
      }
      if (old && !old.custom) Object.assign(old, { legacy: true });
    }
    for (const fresh of empty().activityTypes) {
      const existing = s.activityTypes.find((t) => t.id === fresh.id);
      if (!existing) s.activityTypes.push(fresh);
      else if (!existing.custom) Object.assign(existing, fresh);
    }
    s.taxonomyRevision = 2;
    return s;
  }
  function visibleTypes(s, categoryId) {
    const ids = empty().activityTypes.map((t) => t.id);
    const rank = (t) => (ids.includes(t.id) ? ids.indexOf(t.id) : ids.length);
    return s.activityTypes
      .filter((t) => t.categoryId === categoryId && !t.legacy)
      .sort((a, b) => rank(a) - rank(b));
  }
  function creativeBrief(a) {
    if (a.typeId === "school-verification-visit")
      return {
        topic: "围绕已确认事实记录本次活动",
        visual:
          "通用拍摄指导：经同意后记录活动环境、过程与已核实资料；避免暴露受访者隐私。",
        question:
          "通用采访建议：哪些信息已经确认？依据是什么？还有哪些信息待补充？",
        articleTopic: "通用活动纪实：活动背景 → 已确认事实与出处 → 待补充信息",
      };
    if (a.typeId === "elder-village-name")
      return {
        topic: "一个村名的来源与地方记忆",
        visual:
          "拍摄指导：记录村名标识、村庄环境及经许可的资料；以地名为主线，不制作村民个人介绍。",
        question:
          "村名的写法和由来有哪些可核查出处？不同说法能否找到文献或记录佐证？",
        articleTopic:
          "村名介绍：村名写法 → 有出处的由来与地方记忆 → 资料来源及待核实说法",
      };
    return {
      topic:
        a.categoryId === "elder"
          ? "一餐饭里的人与故事"
          : a.categoryId === "school"
            ? "从一个学习空间看改变"
            : "跟随一位志愿者",
      visual: "",
      question: "",
      articleTopic: "活动纪实：背景 → 现场事实 → 资料与致谢",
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
      ...(a.typeId === "elder-village-name"
        ? [{ id: C.uid("block"), type: "heading", text: "村名与资料出处" }]
        : []),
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
    migrate,
    creativeBrief,
    visibleTypes,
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

/* Pure data helpers shared by the browser workflow and regression tests. */
(function (root) {
  const uid = (prefix) =>
    prefix +
    "_" +
    (globalThis.crypto?.randomUUID?.() ||
      Date.now().toString(36) + "_" + Math.random().toString(36).slice(2));
  function normalize(shots) {
    const seen = new Set();
    for (const s of shots) {
      if (!s.id || seen.has(s.id)) s.id = uid("shot");
      seen.add(s.id);
      s.assetIds = Array.isArray(s.assetIds) ? [...new Set(s.assetIds)] : [];
      if (!s.assetIds.includes(s.primaryAssetId))
        s.primaryAssetId = s.assetIds[0] || null;
    }
    return shots;
  }
  function analyze(raw) {
    if (raw.length > 20000)
      throw new Error(
        "文案超过 20,000 字符。请按段拆分后分析，原输入未被删除。",
      );
    const urls = raw.match(/(?:https?:\/\/|www\.)\S+/gi) || [];
    const text = raw.replace(/(?:https?:\/\/|www\.)\S+/gi, "").trim();
    if (text.replace(/[\s\p{P}]/gu, "").length < 12)
      throw new Error(
        urls.length
          ? "无法读取视频链接。请粘贴视频字幕、口播文案或至少 12 字的内容描述；当前未接入视频解析服务。"
          : "请提供至少 12 字的字幕、口播文案或内容描述。",
      );
    const sentences = text
      .split(/[。！？\n]+/)
      .map((x) => x.trim())
      .filter(Boolean);
    const words = [
      ...new Set(text.match(/[\p{Script=Han}]{2,8}|[A-Za-z]{3,}/gu) || []),
    ];
    return {
      text,
      urls,
      sentences,
      words,
      category: /上学|书包|助学/.test(text)
        ? "我要上学"
        : /小屋/.test(text)
          ? "阳光小屋"
          : /饺子/.test(text)
            ? "福满院饺子宴"
            : "关爱老人系列",
    };
  }
  function timeline(shots, assets) {
    let cursor = 0;
    return normalize(shots).map((s, i) => {
      const duration = Math.max(0.1, Number(s.duration) || 4),
        a = assets.find((a) => a.id === s.primaryAssetId);
      const row = {
        shotId: s.id,
        sequence: i + 1,
        start: cursor,
        duration,
        sourceStart: Number(s.sourceStart) || 0,
        subtitle: s.subtitle || "",
        narration: s.narration || "",
        visual: s.visual,
        status: s.status,
        candidateAssetIds: [...s.assetIds],
        assetId: a?.id || null,
        filename: a?.name || null,
        mediaType: a?.type || null,
        authorization: a?.authorization || "unbound",
      };
      cursor += duration;
      return row;
    });
  }
  function issues(shots, assets, compliance = []) {
    const errors = [];
    if (!shots.length) errors.push("没有可导出的镜头，请先创建或恢复草稿");
    for (const [i, s] of shots.entries()) {
      if (
        !Number.isFinite(Number(s.duration)) ||
        Number(s.duration) <= 0 ||
        !Number.isFinite(Number(s.sourceStart || 0)) ||
        Number(s.sourceStart || 0) < 0
      )
        errors.push(`镜 ${i + 1} 时长或源片起点无效，请重新填写`);
      const a = assets.find((a) => a.id === s.primaryAssetId);
      if (!a) errors.push(`镜 ${i + 1} 未绑定主素材`);
      else {
        if (a.authorization !== "approved")
          errors.push(`镜 ${i + 1} 素材未获公开使用授权`);
        if (
          a.duration &&
          Number(s.sourceStart || 0) + Number(s.duration) > a.duration + 0.05
        )
          errors.push(`镜 ${i + 1} 超过源素材时长`);
      }
      if (s.status !== "已有素材") errors.push(`镜 ${i + 1} 状态为${s.status}`);
      if (s.riskFlag) errors.push(`镜 ${i + 1} 仍带风险标记`);
    }
    for (const c of compliance) if (c.status !== "可用") errors.push(c.title);
    return [...new Set(errors)];
  }
  function suggest(asset, shots) {
    const terms = [
      ...new Set(
        (asset.description || "")
          .split(/[\s,，、。;；]+/)
          .filter((x) => x.length >= 2),
      ),
    ];
    return shots
      .map((s, i) => {
        const hay = s.visual + " " + s.subtitle + " " + s.narration;
        const hits = terms.filter((x) => hay.includes(x));
        return {
          shotId: s.id,
          index: i,
          score: hits.length,
          reason: hits.length
            ? `描述关键词「${hits.join("、")}」与镜头文本一致。`
            : "没有关键词重合，建议先补充素材描述或采访记录。",
        };
      })
      .sort((a, b) => b.score - a.score || a.index - b.index);
  }
  function srtTime(seconds) {
    const ms = Math.max(0, Math.round(Number(seconds) * 1000));
    return (
      [
        Math.floor(ms / 3600000),
        Math.floor(ms / 60000) % 60,
        Math.floor(ms / 1000) % 60,
      ]
        .map((x) => String(x).padStart(2, "0"))
        .join(":") +
      "," +
      String(ms % 1000).padStart(3, "0")
    );
  }
  function reviewIssues(shots, assets, compliance, evidences, rule, platform) {
    const result = issues(
      shots,
      assets,
      compliance.filter((c) => !(c.id === "C_PLAT" && platform === "tencent")),
    );
    for (const e of evidences) {
      if (e.unverifiedQuote) result.push("当前素材仍含未核实引语：" + e.ref);
      if (e.hasWatermark) result.push("当前素材仍含可疑水印：" + e.ref);
    }
    if (!rule || !rule[platform]) result.push("当前项目不允许向所选平台交接");
    return [...new Set(result)];
  }
  function draftSkeleton(shots, assets, meta) {
    const rows = timeline(shots, assets),
      videoMaterials = new Map();
    for (const r of rows) {
      const id = r.assetId || r.shotId,
        source = assets.find((a) => a.id === r.assetId);
      const duration = Math.round(
        (source?.duration || r.sourceStart + r.duration) * 1e6,
      );
      const old = videoMaterials.get(id);
      videoMaterials.set(id, {
        id,
        path: r.filename || "待指定原片",
        duration: Math.max(duration, old?.duration || 0),
        status: r.status,
      });
    }
    return {
      meta: { ...meta, kind: "draft-skeleton-not-verified" },
      canvas_config: { width: 1080, height: 1920, ratio: "9:16" },
      duration: Math.round(rows.reduce((n, r) => n + r.duration, 0) * 1e6),
      materials: {
        videos: [...videoMaterials.values()],
        texts: rows.map((r) => ({
          id: "text_" + r.shotId,
          content: r.subtitle,
        })),
      },
      tracks: [
        {
          type: "video",
          segments: rows.map((r) => ({
            shot_id: r.shotId,
            material_id: r.assetId || r.shotId,
            source_timerange: {
              start: Math.round(r.sourceStart * 1e6),
              duration: Math.round(r.duration * 1e6),
            },
            target_timerange: {
              start: Math.round(r.start * 1e6),
              duration: Math.round(r.duration * 1e6),
            },
          })),
        },
        {
          type: "text",
          segments: rows.map((r) => ({
            material_id: "text_" + r.shotId,
            target_timerange: {
              start: Math.round(r.start * 1e6),
              duration: Math.round(r.duration * 1e6),
            },
          })),
        },
      ],
    };
  }
  function groundShots(shots, evidences) {
    for (const s of shots) {
      const e = evidences.find((e) => e.ref === s.assetRef);
      if (!e) continue;
      const text =
        e.quote && !/^无|^请|原声记录/.test(e.quote) && !e.unverifiedQuote
          ? e.quote
          : e.fact;
      s.audioType = e.unverifiedQuote
        ? "旁白（风控改写）"
        : text === e.quote
          ? "采访原声（待人工核对）"
          : "旁白（依据素材描述）";
      s.narration = e.unverifiedQuote
        ? "【已自动删去未核实直引】旁白：" + e.fact
        : text || "待补充已核事实";
      s.subtitle = (text || "待核实").slice(0, 60);
    }
    return shots;
  }
  const api = {
    uid,
    normalize,
    analyze,
    timeline,
    issues,
    suggest,
    srtTime,
    reviewIssues,
    draftSkeleton,
    groundShots,
  };
  if (typeof module !== "undefined") module.exports = api;
  else root.WorkflowCore = api;
})(globalThis);

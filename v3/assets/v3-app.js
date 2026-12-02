/* QICAI Studio V3: local-first activity workspace, no external API credentials. */
(() => {
  "use strict";
  const C = WorkflowCore,
    D = V3,
    S = V3Store,
    $ = (s) => document.querySelector(s),
    esc = (x) =>
      String(x ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );
  let data,
    route = {},
    kind = "video",
    category = "",
    type = "",
    platform = "视频号",
    toastTimer,
    saveError = false;
  const urls = new Map();
  const nav = [
    ["home", "首页", "house"],
    ["projects", "项目与活动", "folders"],
    ["library", "共享资料库", "layers"],
    ["tasks", "我的创作", "square-pen"],
    ["publish", "发布中心", "send"],
    ["distribution", "社群分发", "share-2"],
    ["archive", "内容档案", "archive"],
  ];
  const icon = (n) => `<i data-lucide="${n}"></i>`,
    btn = (text, act, cls = "", attrs = "") =>
      `<button class="${cls}" data-action="${act}" ${attrs}>${text}</button>`,
    badge = (text, color = "") =>
      `<span class="badge ${color}">${esc(text)}</span>`;
  const aBy = (id) => data.activities.find((a) => a.id === id),
    tBy = (id) => data.tasks.find((t) => t.id === id),
    assets = (a) => data.assets.filter((x) => x.activityId === a.id),
    tasks = (a) => data.tasks.filter((x) => x.activityId === a.id),
    steps = (t) => (t.kind === "video" ? D.videoSteps : D.articleSteps);
  const empty = (title, desc = "") =>
    `<div class="empty">${icon("folder-open")}<strong>${title}</strong><p>${desc}</p></div>`;
  function safeUrl(raw) {
    try {
      const u = new URL(raw);
      return ["https:", "http:"].includes(u.protocol) ? u.href : "#";
    } catch {
      return "#";
    }
  }
  function toast(s) {
    $("#toast").textContent = s;
    $("#toast").style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("#toast").style.display = "none"), 4500);
  }
  function save(quiet = false) {
    try {
      S.save(data);
      saveError = false;
      if (!quiet) toast("已保存到本机");
      return true;
    } catch (e) {
      saveError = true;
      toast("保存失败：" + e.message + "。请导出本机备份，勿关闭页面。");
      return false;
    }
  }
  function go(page, params = {}) {
    document.body.classList.remove("menu");
    location.hash = new URLSearchParams({ page, ...params }).toString();
  }
  function readRoute() {
    route = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
    route.page ||= "home";
    if (route.kind) kind = route.kind;
    render();
  }
  function field(label, model, path, value, tag = "input", extra = "") {
    return `<label>${label}<${tag} data-model="${model}" data-path="${path}" ${extra}${tag === "input" ? ` value="${esc(value)}">` : `>${esc(value)}</${tag}>`}</label>`;
  }
  function select(label, model, path, value, items) {
    return `<label>${label}<select data-model="${model}" data-path="${path}">${items.map(([v, n]) => `<option value="${esc(v)}" ${v === value ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
  }
  function pageHead(eyebrow, title, desc, action = "") {
    return `<div class="page-head"><div><div class="eyebrow">${eyebrow}</div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div>${action}</div>`;
  }
  function flow(current) {
    return `<div class="flow">${["首页入口", "项目与活动", "活动资料库", "AI 内容生产", "统一发布", "社群分发", "内容归档"].map((x, i) => `<span class="${i === current ? "current" : ""}">${x}</span>${i < 6 ? icon("chevron-right") : ""}`).join("")}</div>`;
  }
  function taskRows(list) {
    return list.length
      ? list
          .map(
            (t) =>
              `<div class="row"><div><strong>${esc(t.title || aBy(t.activityId)?.name || "未命名创作")}</strong><small>${t.kind === "video" ? "短视频" : "公众号"} · 第 ${t.step + 1} 步 / ${steps(t)[t.step]} · ${t.status === "approved" ? "已审核" : "草稿"} · ${new Date(t.updatedAt).toLocaleString("zh-CN")}</small></div>${btn("继续创作", "resume", "", `data-id="${t.id}"`)}</div>`,
          )
          .join("")
      : empty("还没有进行中的创作", "从上方选择一种内容，开始记录活动。");
  }
  function home() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return `<section class="hero"><div class="eyebrow">QICAI CONTENT WORKSPACE · V3.0</div><h1>把每一份善意，讲成好故事。</h1><p>从真实活动出发，让素材、创作与传播有序连接。</p></section><div class="grid two">${[
      [
        "video",
        "短视频制作",
        "从创新选题到剪映精剪，六步完成一次创作。",
        "clapperboard",
        "blue",
        "VIDEO STUDIO",
      ],
      [
        "article",
        "公众号推文",
        "共用活动资料，让每一篇推文有据可依。",
        "file-text",
        "purple",
        "ARTICLE STUDIO",
      ],
    ]
      .map(
        ([k, title, desc, ico, color, en]) =>
          `<button class="entry ${color}" data-action="start" data-kind="${k}"><div class="entry-top"><span class="symbol">${icon(ico)}</span>${badge(en)}</div><h2>${title}</h2><p>${desc}</p><span class="arrow">${icon("arrow-up-right")}</span></button>`,
      )
      .join("")}</div><div class="grid four stats">${[
      [
        "进行中的创作",
        data.tasks.filter((t) => t.status === "draft").length,
        "square-pen",
      ],
      [
        "待审核内容",
        data.tasks.filter((t) => t.step === 5 && t.status !== "approved")
          .length,
        "clipboard-check",
      ],
      [
        "本周发布记录",
        data.publishes.filter(
          (p) => p.status === "published" && new Date(p.publishedAt) >= start,
        ).length,
        "send",
      ],
      ["已建活动", data.activities.length, "calendar-days"],
    ]
      .map(
        ([name, n, i]) =>
          `<div class="card stat">${icon(i)}<div><strong>${n}</strong><small>${name}</small></div></div>`,
      )
      .join(
        "",
      )}</div><div class="grid two"><section><div class="section-title"><h2>继续手边的创作</h2>${btn("查看全部 →", "nav-tasks", "mini")}</div><div class="card">${taskRows([...data.tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3))}</div></section><section><div class="section-title"><h2>最近活动</h2><small>共享资料 · 一次整理，多次使用</small></div><div class="card">${
      data.activities.length
        ? [...data.activities]
            .reverse()
            .slice(0, 3)
            .map(
              (a) =>
                `<div class="row"><div><strong>${esc(a.name)}</strong><small>${esc(a.date || "日期待补充")} · ${assets(a).length} 份素材 · ${tasks(a).length} 项创作</small></div>${btn(icon("arrow-right"), "activity", "mini", `data-id="${a.id}"`)}</div>`,
            )
            .join("")
        : empty(
            "活动故事，从这里开始",
            "创建活动后，图片、视频和采访记录将在这里汇集。",
          )
    }</div></section></div><div class="notice">${icon("shield-check")} 当前为本机工作台 · 模板与人工编辑可用 · 在线 AI 未接入 · 平台发布与微信群转发由人工完成</div>`;
  }
  function projects() {
    const cat = D.categories.find((c) => c.id === category);
    return (
      flow(1) +
      pageHead(
        "PROJECTS & ACTIVITIES",
        kind === "video" ? "为短视频选择活动" : "为公众号选择活动",
        "项目分类 → 活动类型 → 具体活动实例",
      ) +
      (!cat
        ? `<div class="grid three">${D.categories.map((c) => `<button class="card category ${c.color}" data-action="category" data-id="${c.id}"><span class="symbol">${icon(c.icon)}</span><h2>${c.name}</h2><p>${c.types.join(" · ")}<br>支持自定义活动类型</p></button>`).join("")}</div>`
        : `<div class="actions">${btn("← 返回三大分类", "categories")} ${badge(cat.name, "green")}</div><div class="section-title"><h2>选择活动类型</h2>${btn("+ 自定义活动类型", "new-type")}</div><div class="grid three">${data.activityTypes
            .filter((t) => t.categoryId === category && !t.legacy)
            .map(
              (t) =>
                `<button class="card category ${cat.color}" style="min-height:100px" data-action="type" data-id="${t.id}"><h2>${esc(t.name)}</h2><p>${data.activities.filter((a) => a.typeId === t.id).length} 个具体活动 ${icon("arrow-right")}</p></button>`,
            )
            .join("")}</div>${
            type
              ? activityList(
                  data.activities.filter((a) => a.typeId === type),
                  true,
                )
              : ""
          }`)
    );
  }
  function activityList(list, create = false) {
    return `<div class="section-title"><h2>${create ? "选择或新建具体活动" : "活动资料库"}</h2>${create ? btn("+ 新建具体活动", "new-activity", "primary") : btn("选择项目与活动", "nav-projects")}</div><div class="grid two">${list.map((a) => `<div class="card"><div class="actions">${badge(D.categories.find((c) => c.id === a.categoryId)?.name)}${badge((data.activityTypes.find((t) => t.id === a.typeId)?.name || "") + (data.activityTypes.find((t) => t.id === a.typeId)?.legacy ? "（历史类型）" : ""))}</div><h2 style="margin-top:18px">${esc(a.name)}</h2><p>${esc(a.date || "日期待补充")} · ${esc(a.location || "地点待补充")}</p><p>${assets(a).length} 份素材 · ${a.facts.length} 条活动事实</p>${btn("进入共享资料库 →", "activity", "", `data-id="${a.id}"`)}</div>`).join("") || `<div class="card">${empty("暂无活动实例", "请先新建本次活动，再整理资料与创作。")}</div>`}</div>`;
  }
  function factView(a) {
    return a.facts.length
      ? a.facts
          .map(
            (f) =>
              `<div class="row"><div><strong>${esc(f.text)}</strong><small>出处：${esc(f.source)} · ${esc(f.id)}</small></div><div class="actions">${btn("编辑", "edit-fact", "mini", `data-id="${f.id}"`)}${btn("删除", "delete-fact", "mini danger", `data-id="${f.id}"`)}</div></div>`,
          )
          .join("")
      : empty(
          "还没有活动事实",
          "记录真实信息及出处；未知时间、人数、金额或引语须待补充。",
        );
  }
  function activity(a) {
    return (
      flow(2) +
      pageHead(
        "SHARED ACTIVITY LIBRARY",
        a.name,
        "短视频与公众号共用此活动资料；修改资料会使既有审核需要重做。",
        btn("编辑基础信息", "edit-activity"),
      ) +
      `<div class="card"><div class="actions">${badge(D.categories.find((c) => c.id === a.categoryId)?.name, "green")}${badge((data.activityTypes.find((t) => t.id === a.typeId)?.name || "") + (data.activityTypes.find((t) => t.id === a.typeId)?.legacy ? "（历史类型）" : ""))}</div><p>${esc(a.date || "日期待补充")} · ${esc(a.location || "地点待补充")}</p><p>${esc(a.info || "基本信息待补充")}</p><span class="id">${a.id}</span></div><div class="section-title"><h2>活动事实与出处</h2>${btn("+ 添加事实", "new-fact")}</div><div class="card">${factView(a)}</div><div class="section-title"><h2>共享素材库 <small> / ${assets(a).length} 份</small></h2><div class="actions">${btn("添加采访 / 授权 / 补充资料", "new-note")}${btn(icon("upload") + " 上传图片 / 视频", "upload", "", `data-activity="${a.id}"`)}</div></div>${assetCards(a)}<div class="notice">文件只保存在当前浏览器 IndexedDB，不会上传云端。单文件限 100 MB；浏览器清理数据、无痕模式或更换设备可能丢失资料，请定期导出本机备份。</div><div class="actions">${btn("开始短视频六步创作", "create-task", "primary", `data-kind="video"`)}${btn("开始公众号六步创作", "create-task", "", `data-kind="article"`)}</div>`
    );
  }
  function assetCards(a) {
    return `<div class="grid asset-grid">${
      assets(a)
        .map(
          (x) =>
            `<article class="card asset-card">${x.type.startsWith("image/") ? `<img class="media" data-blob="${x.id}" alt="${esc(x.name)}">` : x.type.startsWith("video/") ? `<video class="media" data-blob="${x.id}" controls preload="metadata"></video>` : `<div class="empty">${icon(x.group === "采访记录" ? "mic" : "file-text")}</div>`}<h3 style="margin-top:12px">${esc(x.name)}</h3>${badge(x.group)} ${badge(x.authorization === "approved" ? "授权已记录" : x.authorization === "restricted" ? "限制使用" : "授权待核实", x.authorization === "approved" ? "green" : "amber")}<p class="asset-meta">${esc(x.description || "暂无描述")}</p><div class="actions">${btn("编辑 / 标注", "edit-asset", "mini", `data-id="${x.id}"`)}${btn("保存文件", "asset-download", "mini", `data-id="${x.id}" ${x.hasFile ? "" : "disabled"}`)}${btn("删除", "delete-asset", "mini danger", `data-id="${x.id}"`)}</div></article>`,
        )
        .join("") ||
      `<div class="card">${empty("共享资料库是空的", "上传真实图片、视频，或添加采访与授权记录。")}</div>`
    }</div>`;
  }
  function sourceChecks(t, path, selected = []) {
    const a = aBy(t.activityId);
    return `<div class="editor-note">关联事实出处（可多选）</div>${a.facts.map((f) => `<label class="check"><input type="checkbox" data-model="task" data-path="${path}" data-array="${f.id}" ${selected.includes(f.id) ? "checked" : ""}>${esc(f.text)} · ${esc(f.source)}</label>`).join("") || '<p class="error">请返回共享资料库添加有出处的事实。</p>'}`;
  }
  function workflow(t) {
    const a = aBy(t.activityId);
    return (
      flow(3) +
      pageHead(
        t.kind === "video" ? "VIDEO STUDIO" : "ARTICLE STUDIO",
        t.kind === "video" ? "短视频制作" : "公众号推文",
        a.name,
        `<div class="actions">${btn("共享活动资料", "activity", "", `data-id="${a.id}"`)}${badge(t.status === "approved" ? "已审核" : "本机草稿", "green")}</div>`,
      ) +
      `<div class="steps">${steps(t)
        .map((s, i) =>
          btn(
            `<b>${i + 1}</b>${s}`,
            "step",
            i === t.step ? "active" : "",
            `data-step="${i}"`,
          ),
        )
        .join(
          "",
        )}</div>${t.kind === "video" ? videoStep(t, a) : articleStep(t, a)}<div class="stepfoot">${btn("← 上一步", "prev", "", t.step === 0 ? "disabled" : "")}<div class="actions"><span class="editor-note">本机自动保存 · ${esc(t.id.slice(0, 16))}</span>${btn("保存草稿", "save")}${btn(t.step === 5 ? "完成审核，进入发布中心 →" : "下一步 →", t.step === 5 ? "approve" : "next", "primary")}</div></div>`
    );
  }
  function videoStep(t, a) {
    if (t.step === 0)
      return `<div class="grid two"><div class="card"><h2>创新选题</h2><p>推荐方向来自项目类别与通用创作结构，不是外部热榜或实时视频分析。</p><div class="actions">${["org", "school", "elder"].includes(a.categoryId) ? btn(esc(D.creativeBrief(a).topic), "topic-template") : ""}${btn("活动中的一个细节", "topic-detail")}</div>${field("自定义选题", "task", "topic", t.topic, "textarea")}</div><div class="card"><h2>爆款雷达 · 文本结构参考</h2>${badge("本地规则辅助 · 外部检索未接入", "amber")}<p>仅支持你提供的字幕或内容描述。视频链接本身无法读取。</p>${field("参考文案 / 视频字幕", "task", "reference", t.reference, "textarea")}${btn("按输入文本拆解", "analyze")}<div id="analysis-result">${esc(t.analysis || "")}</div></div></div>`;
    if (t.step === 1)
      return `<div class="section-title"><div><h2>可编辑镜头清单</h2><p>每个镜头有稳定 ID；现场拍摄后可直接上传或绑定活动素材。</p></div>${btn("+ 添加镜头", "new-shot", "primary")}</div>${
        t.shots
          .map(
            (s, i) =>
              `<div class="card shot"><div class="shot-head"><h2>镜 ${i + 1}</h2><div class="actions">${btn("↑", "move-shot", "mini", `data-index="${i}" data-delta="-1" ${i === 0 ? "disabled" : ""}`)}${btn("↓", "move-shot", "mini", `data-index="${i}" data-delta="1" ${i === t.shots.length - 1 ? "disabled" : ""}`)}${btn("删除", "delete-shot", "mini danger", `data-index="${i}"`)}</div></div><span class="shot-id">${s.id}</span><div class="grid three">${field("画面 / 拍摄指导", "task", `shots.${i}.visual`, s.visual, "textarea")}${field("采访问题（建议，非采访原话）", "task", `shots.${i}.question`, s.question, "textarea")}<div>${select(
                "主素材",
                "task",
                `shots.${i}.primaryAssetId`,
                s.primaryAssetId || "",
                [
                  ["", "待绑定"],
                  ...assets(a)
                    .filter((x) => x.hasFile)
                    .map((x) => [x.id, x.name]),
                ],
              )}${btn("为此镜头上传", "upload", "mini", `data-shot="${i}" data-activity="${a.id}"`)}</div></div><div class="grid three">${field("时长（秒）", "task", `shots.${i}.duration`, s.duration, "input", 'type="number" min="0.1" step="0.1"')}${field("源片起点（秒）", "task", `shots.${i}.sourceStart`, s.sourceStart, "input", 'type="number" min="0" step="0.1"')}${select(
                "镜头状态",
                "task",
                `shots.${i}.status`,
                s.status,
                [
                  ["待拍摄", "待拍摄"],
                  ["已有素材", "已有素材"],
                  ["待补拍", "待补拍"],
                ],
              )}</div></div>`,
          )
          .join("") ||
        `<div class="card">${empty("还没有镜头", "点击添加镜头，编排画面与拍摄指导。")}</div>`
      }`;
    if (t.step === 2)
      return `<div class="notice">在线 AI 尚未接入。可手动编写脚本、口播及字幕，或将已记录的事实填入空白镜头；不会新增时间、金额、人数或引语。</div>${btn("将活动事实填入空白镜头（模板辅助）", "script-template")} ${t.shots.map((s, i) => `<div class="card shot" style="margin-top:15px"><h2>镜 ${i + 1} · ${esc(s.visual)}</h2><div class="grid two">${field("口播 / 旁白脚本", "task", `shots.${i}.narration`, s.narration, "textarea")}${field("字幕", "task", `shots.${i}.subtitle`, s.subtitle, "textarea")}</div>${sourceChecks(t, `shots.${i}.factIds`, s.factIds)}</div>`).join("") || empty("请先添加镜头")}`;
    if (t.step === 3) {
      const rows = C.timeline(t.shots, data.assets);
      return `<div class="card"><h2>智能粗剪 · 人工编排与素材初检</h2><p>复用 V2 时间轴计算。当前为素材顺序预览，不渲染成片，不自动识别人脸或商标。</p>${["素材轨", "字幕轨", "风险提示轨"].map((name, i) => `<h3>${name}</h3><div class="track">${rows.map((r) => `<div class="clip ${i === 1 ? "sub" : i === 2 ? "risk" : ""}" style="flex:${r.duration}">${r.start.toFixed(1)}s — ${(r.start + r.duration).toFixed(1)}s<br>${esc(i === 0 ? r.filename || "未绑定素材" : i === 1 ? r.subtitle || "字幕待补充" : r.authorization === "approved" ? "请核对人工标注" : "授权待核实")}</div>`).join("") || "暂无镜头"}</div>`).join("")}<ul class="audit-list">${C.issues(
        t.shots,
        data.assets,
      )
        .map((s) => `<li>${esc(s)}</li>`)
        .join(
          "",
        )}</ul>${btn("返回镜头清单调整顺序 / 时长", "step", "", `data-step="1"`)} ${btn("打开资料库核对人脸 / 商标 / 授权", "activity", "", `data-id="${a.id}"`)}</div>`;
    }
    if (t.step === 4)
      return `<div class="card"><h2>剪映精剪 · 人工交接</h2>${badge("剪映直接导入待验证", "amber")}<p>可用：SRT 字幕、CSV 素材清单、JSON 草稿骨架与含已授权媒体的 ZIP。JSON 不是剪映完整草稿，不能据此宣称导入成功。</p><div class="actions">${btn("导出 SRT", "export-srt")}${btn("导出 CSV", "export-csv")}${btn("导出 JSON 骨架", "export-json")}${btn("导出制作交接包 ZIP", "export-zip", "primary")}</div>${select(
        "选择精剪后的最终视频（请先上传至共享资料库）",
        "task",
        "finalAssetId",
        t.finalAssetId || "",
        [
          ["", "待上传 / 待选择"],
          ...assets(a)
            .filter((x) => x.type.startsWith("video/"))
            .map((x) => [x.id, x.name]),
        ],
      )}${btn("上传最终视频", "upload", "", `data-activity="${a.id}"`)}<p>在剪映中人工导入文件、精剪、导出成片后，上传并核对最终视频。</p></div>`;
    return review(t);
  }
  function articleStep(t, a) {
    if (t.step === 0)
      return `<div class="grid two"><div class="card"><h2>活动事实</h2>${factView(a)}</div><div class="card"><h2>同一活动，共享素材</h2><p>${assets(a).length} 份原始资料，与短视频工作流共用。</p>${
        assets(a)
          .map(
            (x) =>
              `<div class="row"><span>${esc(x.name)}</span>${badge(x.group)}</div>`,
          )
          .join("") || empty("请先添加图文素材")
      }${btn("整理共享资料", "activity", "", `data-id="${a.id}"`)}</div></div>`;
    if (t.step === 1)
      return `<div class="card"><h2>文章选题</h2>${field("文章角度 / 标题方向 / 结构", "task", "topic", t.topic, "textarea")}${btn("采用活动纪实方向（模板）", "article-topic")}<p>从已确认的事实中确定表达角度，缺失的事实在资料库补充。</p></div>`;
    if (t.step === 2)
      return `<div class="card"><h2>推文初稿</h2>${badge("模板辅助 · 在线 AI 未接入", "amber")}<p>按活动基础信息和事实原文整理；不会编造活动结果或采访原话。模板会保留缺失信息提示。</p>${btn("依据活动事实创建模板初稿", "article-template", "primary")}${field("文章标题", "task", "article.title", t.article.title)}<p>正文在下一步逐段编辑、绑定出处和添加图片。已有内容不会被模板覆盖。</p></div>`;
    if (t.step === 3)
      return `<div class="article-workspace"><div class="card"><h3>活动资料</h3>${a.facts.map((f) => `<p class="editor-note">${esc(f.text)}<br>出处：${esc(f.source)}</p>`).join("") || "<p>暂无事实</p>"}<h3>可用图片</h3>${
        assets(a)
          .filter((x) => x.type.startsWith("image/"))
          .map(
            (x) =>
              `<div class="block"><img class="media" data-blob="${x.id}" alt="${esc(x.name)}">${btn("插入图片", "insert-image", "mini", `data-id="${x.id}"`)}</div>`,
          )
          .join("") || "<p>暂无图片</p>"
      }</div><div class="card paper">${field("文章标题", "task", "article.title", t.article.title, "input", 'class="article-title"')}${t.article.blocks.map((b, i) => `<div class="block">${b.type === "image" ? `<img data-blob="${b.assetId}" alt="活动图片">${field("图注", "task", `article.blocks.${i}.caption`, b.caption)}` : `${field(b.type === "heading" ? "小标题" : "正文", "task", `article.blocks.${i}.text`, b.text, "textarea")}${b.type === "paragraph" ? sourceChecks(t, `article.blocks.${i}.factIds`, b.factIds) : ""}`}<div class="actions">${btn("↑", "move-block", "mini", `data-index="${i}" data-delta="-1" ${i === 0 ? "disabled" : ""}`)}${btn("↓", "move-block", "mini", `data-index="${i}" data-delta="1" ${i === t.article.blocks.length - 1 ? "disabled" : ""}`)}${btn("移除", "delete-block", "mini danger", `data-index="${i}"`)}</div></div>`).join("")}<div class="actions" style="margin-top:15px">${btn("+ 正文段落", "add-paragraph")}${btn("+ 小标题", "add-heading")}</div></div><div class="card article-tools"><h3>${icon("sparkles")} AI 辅助</h3>${badge("服务未接入", "amber")}<p>当前提供本地检查和版式辅助。</p>${select(
        "正文版式",
        "task",
        "article.layout",
        t.article.layout || "comfortable",
        [
          ["comfortable", "舒适留白"],
          ["compact", "紧凑阅读"],
        ],
      )}${btn("检查缺失信息", "article-check")}<p class="editor-note">所有修改由你确认。数据、引语和事实须有对应来源。</p></div></div>`;
    if (t.step === 4)
      return `<div class="card"><h2>事实与授权核对</h2>${factView(a)}<ul class="audit-list">${
        D.reviewIssues(data, t)
          .map((x) => `<li>${esc(x)}</li>`)
          .join("") || "<li>结构检查通过；仍需人工核对事实与最终表达。</li>"
      }</ul>${btn("返回图文编辑", "step", "", `data-step="3"`)}</div>`;
    return review(t);
  }
  function review(t) {
    const issues = D.reviewIssues(data, t);
    return `<div class="card"><h2>内容审核 · 人工确认</h2><p>自动检查只校验数据结构、关联和标注状态；真实内容由审核人逐项确认。</p>${issues.length ? `<div class="notice warn"><strong>以下项目待完成</strong><ul>${issues.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : badge("结构检查通过，待人工确认", "green")}${["活动事实及出处已逐项核实", "肖像与素材公开使用授权已核实", "第三方商标及隐私问题已处理", "最终发布稿 / 最终视频已人工确认"].map((x, i) => `<label class="check"><input type="checkbox" data-model="task" data-path="checks.c${i}" ${t.checks["c" + i] ? "checked" : ""}>${x}</label>`).join("")}${field("审核人", "task", "reviewer", t.reviewer || "")}${t.finalAssetId ? `<video class="media" style="height:300px" data-blob="${t.finalAssetId}" controls></video>` : ""}<div class="actions">${btn(t.kind === "video" ? "导出字幕草稿" : "导出 HTML 图文包", t.kind === "video" ? "export-srt" : "export-article")}${t.kind === "article" ? btn("导出正文 TXT", "export-text") : ""}</div></div>`;
  }
  function publish() {
    const t = tBy(route.task);
    return (
      flow(4) +
      pageHead(
        "PUBLISHING CENTER",
        "统一发布中心",
        "规格适配、内容导出与人工发布记录。六个平台均未接入自动发布 API。",
      ) +
      `<div class="platforms">${["视频号", "公众号", "腾讯公益", "抖音", "小红书", "支付宝"].map((p) => btn(p, "platform", platform === p ? "active" : "", `data-name="${p}"`)).join("")}</div><div class="section-title"><h2>选择已审核内容</h2></div><div class="card">${
        data.tasks
          .filter((t) => t.status === "approved")
          .map(
            (x) =>
              `<div class="row"><span>${esc(x.article.title || x.topic || aBy(x.activityId)?.name)} · ${x.kind === "video" ? "短视频" : "公众号"}</span>${btn(x.id === t?.id ? "当前内容" : "选择内容", "choose-publish", "mini", `data-id="${x.id}"`)}</div>`,
          )
          .join("") ||
        empty(
          "暂无已审核内容",
          "完成六步创作与人工审核后，即可在此进行辅助发布。",
        )
      }</div>${t && t.status === "approved" ? publishEditor(t) : ""}<div class="section-title"><h2>发布记录</h2></div><div class="card">${data.publishes.map((p) => `<div class="row"><div><strong>${esc(p.platform)} · ${esc(aBy(p.activityId)?.name)}</strong><small>${p.status === "published" ? "人工确认已发布" : "待人工发布"} · ${esc(p.url || "暂无发布链接")}</small>${p.url ? `<a href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer">查看发布内容 ↗</a>` : ""}</div>${p.status === "published" ? btn("去社群分发", "distribute-record", "", `data-id="${p.id}"`) : btn("继续发布", "choose-publish", "", `data-id="${p.taskId}"`)}</div>`).join("") || empty("还没有发布记录")}</div>`
    );
  }
  function publishEditor(t) {
    const p = data.publishes.find(
        (p) =>
          p.taskId === t.id &&
          p.platform === platform &&
          p.taskRevision === (t.contentRevision || 0),
      ),
      article = t.kind === "article";
    const hints = {
      视频号: "视频内容：在平台上传精剪成片，检查画幅、封面、字幕与音乐授权。",
      公众号:
        "图文内容：将导出包中的正文与图片人工排版到公众号后台，HTML 文件不保证可直接导入。",
      腾讯公益:
        "按具体项目反馈字段人工填写，核实数据、资金用途及授权；不自动生成项目事实。",
      抖音: "视频内容：人工核对成片画幅、音乐授权与平台公益内容规则。",
      小红书: "图文 / 视频：调整标题、封面、段落和图片顺序后人工发布。",
      支付宝: "进入机构实际后台核对支持的内容类型及项目反馈字段。",
    };
    return `<div class="card" style="margin-top:20px"><h2>${esc(platform)} · ${esc(t.article.title || t.topic || "活动内容")}</h2><div class="notice">${hints[platform]}<br>这里提供人工适配提示，未读取平台最新限制或自动转码。</div>${article && ["视频号", "抖音"].includes(platform) ? '<div class="notice warn">当前是公众号图文稿，不能直接作为短视频发布；请回到同一活动新建短视频任务。</div>' : !article && platform === "公众号" ? '<div class="notice warn">视频可作为公众号视频素材；正文需人工补充，或为该活动新建公众号任务。</div>' : ""}<label>发布文案<textarea id="publish-copy">${esc(p?.copy ?? (t.article.title || t.topic))}</textarea></label><div class="actions">${btn("保存平台草稿", "save-publish")}${btn("复制文案", "copy-publish")}${btn(article ? "导出图文 ZIP" : "导出视频与交接包", article ? "export-article" : "export-zip")}${!article ? btn("保存最终视频", "asset-download", "", `data-id="${t.finalAssetId}"`) : ""}</div><label>实际已发布链接<input id="publish-url" type="url" value="${esc(p?.url || "")}" placeholder="https://…"></label><label>实际发布账号 / 操作人<input id="publisher" value="${esc(p?.publisher || "")}"></label><label class="check"><input type="checkbox" id="published-confirm">我已在平台完成人工发布，并核对以上链接</label>${btn("记录人工发布确认", "confirm-publish", "primary")}<p class="editor-note">保存草稿不会标记发布成功；只有人工确认并录入有效链接才会生成已发布记录。</p></div>`;
  }
  function distribution() {
    const p = data.publishes.find(
      (p) => p.id === route.publish && p.status === "published",
    );
    return (
      flow(5) +
      pageHead(
        "COMMUNITY DISTRIBUTION",
        "智能社群分发中心",
        "将已发布的内容送到关心它的人手中。",
      ) +
      `<div class="card"><h2>选择已发布内容</h2>${
        data.publishes
          .filter((p) => p.status === "published")
          .map(
            (x) =>
              `<div class="row"><span>${esc(aBy(x.activityId)?.name)} · ${esc(x.platform)}</span>${btn(x.id === p?.id ? "已选择" : "选择", "distribute-record", "mini", `data-id="${x.id}"`)}</div>`,
          )
          .join("") ||
        empty("暂无已发布链接", "先到统一发布中心记录真实的人工发布链接。")
      }</div><div class="grid three" style="margin-top:20px"><div class="card"><h2>${icon("messages-square")} 微信社群</h2>${badge("当前版本", "green")}<p>辅助人工转发，不自动发送消息。</p>${p ? `<label>转发文案<textarea id="distribution-copy">${esc(p.copy || aBy(p.activityId)?.name)}\n${esc(p.url)}</textarea></label><div class="actions">${btn("复制文案", "copy-distribution")}${btn("复制链接", "copy-link")}</div><label>社群 / 朋友圈名称<input id="group-name" placeholder="填写实际转发位置"></label>${select("保存已授权宣传图片", "local", "poster", "", [["", "选择图片"], ...data.assets.filter((x) => x.activityId === p.activityId && x.type.startsWith("image/") && x.authorization === "approved").map((x) => [x.id, x.name])])}<label class="check"><input type="checkbox" id="forward-confirm">我已完成人工转发</label>${btn("保存人工转发记录", "confirm-distribution", "primary")}` : "<p>选择已发布内容后可复制文案与链接、保存图片。</p>"}</div><div class="card"><h2>${icon("bot")} WorkBuddy</h2>${badge("外部工具 · 待验证", "amber")}<p>保存外部测试配置；当前工作台不会发送任何消息。</p>${btn("配置外部测试清单", "workbuddy")}<ul><li>定时图片发送</li><li>多群发送测试</li><li>文章链接测试</li><li>视频号卡片测试</li></ul></div><div class="card"><h2>${icon("building-2")} 企业微信</h2>${badge("后续拓展", "purple")}<p>机构账号授权、群机器人、企业群发任务及发送状态确认。</p><div class="notice">当前均未接入，等待后端及机构账号授权。</div>${btn("查看接入框架", "wecom")}</div></div><div class="section-title"><h2>真实分发记录</h2>${btn("进入内容档案 →", "nav-archive")}</div><div class="card">${data.distributions.map((d) => `<div class="row"><div><strong>${esc(d.group)}</strong><small>${esc(aBy(d.activityId)?.name)} · 微信人工转发 · ${new Date(d.createdAt).toLocaleString("zh-CN")}</small></div>${badge("人工确认", "green")}</div>`).join("") || empty("尚无人工确认记录")}</div>`
    );
  }
  function archive() {
    return (
      flow(6) +
        pageHead(
          "CONTENT ARCHIVE",
          "内容档案",
          "以活动整理原始资料、创作历史、审核、发布链接和分发记录。",
          btn("导出完整本机备份", "backup"),
        ) +
        data.activities
          .map(
            (a) =>
              `<div class="card" style="margin-bottom:20px"><div class="row"><div><h2>${esc(a.name)}</h2><span class="id">${a.id}</span><p>${assets(a).length} 份原始素材 · ${tasks(a).length} 项创作 · ${data.reviews.filter((r) => r.activityId === a.id).length} 次历史审核 · ${data.publishes.filter((p) => p.activityId === a.id && p.status === "published").length} 条已发布 · ${data.distributions.filter((d) => d.activityId === a.id).length} 条分发</p></div>${btn("查看原始活动资料", "activity", "", `data-id="${a.id}"`)}</div>${taskRows(tasks(a))}<details><summary>查看历史审核与发布分发记录</summary><ul>${data.reviews
                .filter((r) => r.activityId === a.id)
                .map(
                  (r) =>
                    `<li>审核人 ${esc(r.reviewer)} · ${new Date(r.createdAt).toLocaleString("zh-CN")} · 内容快照 ${esc(r.taskSnapshot?.topic || r.taskId)}</li>`,
                )
                .join("")}${data.publishes
                .filter((p) => p.activityId === a.id)
                .map(
                  (p) =>
                    `<li>${esc(p.platform)} · ${p.status === "published" ? `人工发布 <a href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener">查看链接</a>` : "待发布"} · ${esc(p.publisher || "")}</li>`,
                )
                .join("")}${data.distributions
                .filter((d) => d.activityId === a.id)
                .map(
                  (d) =>
                    `<li>微信人工转发至 ${esc(d.group)} · ${esc(d.createdAt)}</li>`,
                )
                .join("")}</ul></details></div>`,
          )
          .join("") || empty("暂无活动档案")
    );
  }
  function render() {
    const t = tBy(route.task),
      a = aBy(route.activity || t?.activityId);
    let html;
    switch (route.page) {
      case "home":
        html = home();
        break;
      case "projects":
        html = projects();
        break;
      case "activity":
        html = a ? activity(a) : empty("活动不存在");
        break;
      case "library":
        html =
          pageHead(
            "SHARED LIBRARY",
            "共享资料库",
            "按活动组织；两条创作流程引用同一份资料。",
          ) + activityList(data.activities);
        break;
      case "tasks":
        html =
          pageHead(
            "MY CREATIONS",
            "我的创作",
            "保存的草稿和创作任务可在这里继续。",
          ) + `<div class="card">${taskRows(data.tasks)}</div>`;
        break;
      case "workflow":
        html = t && a ? workflow(t) : empty("创作任务不存在");
        break;
      case "publish":
        html = publish();
        break;
      case "distribution":
        html = distribution();
        break;
      case "archive":
        html = archive();
        break;
      default:
        html = empty("页面不存在") + btn("返回首页", "nav-home");
    }
    const active = ["activity"].includes(route.page)
      ? "library"
      : route.page === "workflow"
        ? "tasks"
        : route.page;
    $("#app").innerHTML =
      `<aside><div class="brand"><img src="assets/brand-mark.svg" alt="七彩"> <div>QICAI Studio<small>七彩慈善 · AI 内容创作工作台</small></div></div><div class="nav-label">WORKSPACE</div><nav>${nav.map(([id, name, ico]) => btn(icon(ico) + name, "nav-" + id, active === id ? "active" : "")).join("")}</nav><div class="aside-bottom"><strong>${icon("hard-drive")} 本机工作空间</strong>数据仅保存在当前浏览器<br>AI 与外部平台尚未接入<br>${btn("数据与备份", "settings", "mini")}</div></aside><div class="shell"><header><div class="crumb">${btn(icon("menu"), "menu", "mobile-menu")}工作台 ${icon("chevron-right")} <strong>${nav.find((x) => x[0] === active)?.[1] || "创作工作区"}</strong></div><div class="workspace-tag"><span class="dot"></span>本机存储 <span class="avatar">七</span></div></header><main>${saveError ? '<div class="notice warn">保存失败。请导出备份，当前更改尚未安全写入。</div>' : ""}${html}<div class="footer-note">QICAI Studio V3.0 · 让善意有迹可循</div></main></div>`;
    lucide.createIcons();
    hydrate();
  }
  async function hydrate() {
    for (const el of document.querySelectorAll("[data-blob]")) {
      try {
        const id = el.dataset.blob;
        if (!urls.has(id)) {
          const f = await S.file("get", id);
          if (f) urls.set(id, URL.createObjectURL(f));
        }
        if (urls.has(id)) el.src = urls.get(id);
        else {
          el.insertAdjacentHTML(
            "afterend",
            '<small class="error">本机文件缺失，请重新上传</small>',
          );
        }
      } catch (e) {
        toast("素材读取失败：" + e.message);
      }
    }
  }
  function modal(title, html) {
    const d = $("#dialog");
    d.innerHTML = `<div class="row"><h2>${title}</h2>${btn("关闭", "close", "mini")}</div>${html}`;
    d.showModal();
    lucide.createIcons();
  }
  function formActivity(a) {
    modal(
      a ? "编辑活动" : "新建具体活动",
      `<form id="activity-form"><label>活动名称<input name="name" required value="${esc(a?.name || "")}" placeholder="例如：某日期某地点福满院饺子宴"></label><div class="grid two"><label>活动日期<input name="date" type="date" value="${esc(a?.date || "")}"></label><label>活动地点<input name="location" value="${esc(a?.location || "")}"></label></div><label>活动基本信息<textarea name="info">${esc(a?.info || "")}</textarea></label><p>未知信息可以留空，将在审核时提示补充。</p><button class="primary">保存活动</button></form>`,
    );
    $("#activity-form").onsubmit = (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      if (!f.name.trim()) return toast("请填写活动名称");
      if (a) {
        Object.assign(a, f);
        D.invalidate(data, a.id);
      } else {
        a = {
          id: C.uid("activity"),
          categoryId: category,
          typeId: type,
          ...f,
          facts: [],
          createdAt: new Date().toISOString(),
        };
        data.activities.push(a);
      }
      if (save()) {
        $("#dialog").close();
        go("activity", { activity: a.id });
        render();
      }
    };
  }
  function factForm(a, f) {
    modal(
      f ? "编辑活动事实" : "添加活动事实",
      `<form id="fact-form"><label>已确认事实<textarea name="text" required>${esc(f?.text || "")}</textarea></label><label>事实出处<input name="source" required value="${esc(f?.source || "")}" placeholder="例如：现场签到表 / 原始采访记录及时间点"></label><button class="primary">保存事实</button></form>`,
    );
    $("#fact-form").onsubmit = (e) => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(e.target));
      if (!values.text.trim() || !values.source.trim())
        return toast("请填写事实和出处");
      if (f) Object.assign(f, values);
      else a.facts.push({ id: C.uid("fact"), ...values });
      D.invalidate(data, a.id);
      if (save()) {
        $("#dialog").close();
        render();
      }
    };
  }
  function assetForm(a, x) {
    modal(
      x ? "编辑资料与人工标注" : "添加文字资料",
      `<form id="asset-form"><label>资料名称<input name="name" required value="${esc(x?.name || "")}"></label><label>资料分类<select name="group">${["图片", "视频", "采访记录", "授权信息", "补充资料"].map((v) => `<option ${x?.group === v ? "selected" : ""}>${v}</option>`).join("")}</select></label><label>描述 / 采访记录 / 授权信息<textarea name="description">${esc(x?.description || "")}</textarea></label><label>公开使用授权<select name="authorization">${[
        ["pending", "待核实"],
        ["approved", "已确认公开使用授权"],
        ["restricted", "限制使用"],
      ]
        .map(
          ([v, n]) =>
            `<option value="${v}" ${x?.authorization === v ? "selected" : ""}>${n}</option>`,
        )
        .join(
          "",
        )}</select></label><label>授权依据 / 凭证说明<input name="authorizationNote" value="${esc(x?.authorizationNote || "")}" placeholder="授权记录出处与使用范围；不能仅选择已授权"></label><label class="check"><input type="checkbox" name="faceChecked" ${x?.faceChecked ? "checked" : ""}>已人工检查人脸、肖像与隐私，并处理风险</label><label class="check"><input type="checkbox" name="logoChecked" ${x?.logoChecked ? "checked" : ""}>已人工检查第三方商标，并处理风险</label><button class="primary">保存人工标注</button></form>`,
    );
    $("#asset-form").onsubmit = (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      f.faceChecked = !!f.faceChecked;
      f.logoChecked = !!f.logoChecked;
      if (!f.name.trim()) return toast("请填写资料名称");
      if (f.authorization === "approved" && !f.authorizationNote.trim())
        return toast("已授权素材须填写授权依据");
      if (x) Object.assign(x, f);
      else
        data.assets.push({
          id: C.uid("asset"),
          activityId: a.id,
          type: "text/plain",
          hasFile: false,
          ...f,
        });
      D.invalidate(data, a.id);
      if (save()) {
        $("#dialog").close();
        render();
      }
    };
  }
  async function upload(a, shotIndex) {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = "image/png,image/jpeg,image/webp,image/gif,video/*";
    input.onchange = async () => {
      toast("正在保存素材到本机…");
      for (const f of input.files) {
        if (
          !/^image\/(png|jpeg|webp|gif)$|^video\//.test(f.type) ||
          f.size > 100 * 1024 * 1024
        ) {
          toast("仅支持图片 / 视频，单文件不得超过 100 MB");
          continue;
        }
        const x = {
          id: C.uid("asset"),
          activityId: a.id,
          name: f.name,
          type: f.type,
          size: f.size,
          group: f.type.startsWith("image/") ? "图片" : "视频",
          authorization: "pending",
          authorizationNote: "",
          description: "",
          hasFile: true,
          faceChecked: false,
          logoChecked: false,
        };
        try {
          await S.file("put", x.id, f);
          if (f.type.startsWith("video/")) {
            const video = document.createElement("video"),
              u = URL.createObjectURL(f);
            video.src = u;
            await new Promise((resolve) => {
              const timer = setTimeout(resolve, 3000);
              video.onloadedmetadata = () => {
                x.duration = Number.isFinite(video.duration)
                  ? video.duration
                  : null;
                clearTimeout(timer);
                resolve();
              };
              video.onerror = () => {
                clearTimeout(timer);
                resolve();
              };
            });
            URL.revokeObjectURL(u);
          }
          data.assets.push(x);
          const t = tBy(route.task),
            shot = t?.shots[shotIndex];
          if (shot) {
            shot.assetIds = [x.id];
            shot.primaryAssetId = x.id;
            shot.status = "已有素材";
          }
          D.invalidate(data, a.id);
          if (!save(true)) {
            data.assets.pop();
            await S.file("delete", x.id);
            break;
          }
        } catch (e) {
          toast("素材保存失败：" + e.message);
        }
      }
      render();
      toast(
        saveError
          ? "素材保存未完成，请导出备份"
          : "上传处理完成，请核对素材与授权",
      );
    };
    input.click();
  }
  function download(name, blob, type = "text/plain") {
    const u = URL.createObjectURL(
        blob instanceof Blob ? blob : new Blob([blob], { type }),
      ),
      a = document.createElement("a");
    a.href = u;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 10000);
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast("已复制；请在外部平台人工操作");
    } catch {
      modal("请手动复制", `<textarea readonly>${esc(text)}</textarea>`);
    }
  }
  async function videoZip(t) {
    const issues = C.issues(t.shots, data.assets);
    if (issues.length) throw Error("交接包导出受阻：" + issues.join("；"));
    const entries = [
      ["subtitles.srt", D.srt(t, data)],
      ["shots.csv", D.csv(t, data)],
      [
        "timeline.json",
        JSON.stringify(
          C.draftSkeleton(t.shots, data.assets, {
            activityId: t.activityId,
            taskId: t.id,
          }),
          null,
          2,
        ),
      ],
      [
        "README.txt",
        "QICAI V3 人工精剪交接包。JSON 为未经剪映导入验证的骨架。素材位于 media/<Asset ID>.<扩展名>，请按 shots.csv 中 Asset ID 人工对应。SRT 仅为字幕。此包不含自动渲染或自动发布。",
      ],
    ];
    for (const id of new Set(t.shots.map((s) => s.primaryAssetId))) {
      const x = data.assets.find((a) => a.id === id);
      if (!x?.authorizationNote) throw Error("素材缺少授权依据");
      const f = await S.file("get", id);
      if (!f) throw Error("本机素材文件缺失：" + x.name);
      entries.push([
        "media/" +
          id +
          "." +
          x.name
            .split(".")
            .pop()
            .replace(/[^a-zA-Z0-9]/g, ""),
        f,
      ]);
    }
    download("qicai-video-handoff.zip", await zipStore(entries));
  }
  async function articleExport(t) {
    const entries = [];
    let body = `<h1>${esc(t.article.title)}</h1>`;
    for (const b of t.article.blocks) {
      if (b.type === "image") {
        const x = data.assets.find((a) => a.id === b.assetId);
        if (x?.authorization !== "approved" || !x.authorizationNote)
          throw Error("文章图片缺少公开使用授权");
        const f = await S.file("get", x.id);
        if (!f) throw Error("本机图片文件缺失");
        const path =
          "images/" +
          x.id +
          "." +
          x.name
            .split(".")
            .pop()
            .replace(/[^a-zA-Z0-9]/g, "");
        entries.push([path, f]);
        body += `<figure><img src="${path}" alt="${esc(b.caption || "活动图片")}"><figcaption>${esc(b.caption)}</figcaption></figure>`;
      } else
        body +=
          b.type === "heading"
            ? `<h2>${esc(b.text)}</h2>`
            : `<p>${esc(b.text).replaceAll("\n", "<br>")}</p>`;
    }
    entries.push(
      [
        "article.html",
        `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>${esc(t.article.title)}</title><style>body{max-width:720px;margin:40px auto;padding:20px;font:16px/1.9 system-ui;color:#182b26}img{max-width:100%}p{margin:${t.article.layout === "compact" ? "12" : "24"}px 0}figcaption{font-size:13px;color:#697b75}</style>${body}</html>`,
      ],
      [
        "sources.json",
        JSON.stringify({ activity: aBy(t.activityId), task: t }, null, 2),
      ],
      [
        "README.txt",
        "图文 HTML + 原始图片。请在公众号或其他实际平台后台人工排版发布；未验证直接导入。未经内容审核时此文件为草稿。",
      ],
    );
    download("qicai-article.zip", await zipStore(entries));
  }
  async function backup() {
    const entries = [
      ["state.json", JSON.stringify(data, null, 2)],
      [
        "README.txt",
        "本机完整备份，含活动、素材、创作、审核与记录，可能包含隐私，请妥善保管。恢复：在原浏览器以外的新工作空间，解压此 ZIP，通过“数据与备份”选择整个解压文件夹恢复。恢复只允许空工作空间，避免覆盖。",
      ],
    ];
    for (const x of data.assets.filter((a) => a.hasFile)) {
      const f = await S.file("get", x.id);
      if (!f) throw Error("备份中止：素材缺失 " + x.name);
      entries.push(["files/" + x.id, f]);
    }
    download("qicai-local-backup.zip", await zipStore(entries));
  }
  function touch(t) {
    if (!t) return;
    t.status = "draft";
    t.checks = {};
    t.contentRevision = (t.contentRevision || 0) + 1;
    t.updatedAt = new Date().toISOString();
  }
  async function act(action, b) {
    const t = tBy(route.task),
      a = aBy(route.activity || t?.activityId);
    if (action.startsWith("nav-")) {
      go(action.slice(4));
      return;
    }
    switch (action) {
      case "menu":
        document.body.classList.toggle("menu");
        return;
      case "close":
        $("#dialog").close();
        return;
      case "save":
        save();
        return;
      case "start":
        kind = b.dataset.kind;
        category = "";
        type = "";
        go("projects", { kind });
        return;
      case "category":
        category = b.dataset.id;
        type = "";
        render();
        return;
      case "categories":
        category = "";
        type = "";
        render();
        return;
      case "type":
        type = b.dataset.id;
        render();
        return;
      case "new-type":
        modal(
          "自定义活动类型",
          `<form id="type-form"><label>活动类型名称<input name="name" required></label><p>自定义类型属于当前项目分类，具体活动另行创建。</p><button class="primary">创建类型</button></form>`,
        );
        $("#type-form").onsubmit = (e) => {
          e.preventDefault();
          const name = new FormData(e.target).get("name").trim();
          if (!name) return;
          if (
            data.activityTypes.some(
              (t) => t.categoryId === category && t.name === name,
            )
          )
            return toast("此类型已存在");
          const x = {
            id: C.uid("type"),
            categoryId: category,
            name,
            custom: true,
          };
          data.activityTypes.push(x);
          type = x.id;
          if (save()) {
            $("#dialog").close();
            render();
          }
        };
        return;
      case "new-activity":
        formActivity();
        return;
      case "edit-activity":
        formActivity(a);
        return;
      case "activity":
        go("activity", { activity: b.dataset.id });
        return;
      case "new-fact":
        factForm(a);
        return;
      case "edit-fact":
        factForm(
          a,
          a.facts.find((f) => f.id === b.dataset.id),
        );
        return;
      case "delete-fact":
        if (!confirm("删除此事实？引用它的内容需重新核对。")) return;
        a.facts = a.facts.filter((f) => f.id !== b.dataset.id);
        D.invalidate(data, a.id);
        break;
      case "new-note":
        assetForm(a);
        return;
      case "edit-asset":
        assetForm(
          a,
          data.assets.find((x) => x.id === b.dataset.id),
        );
        return;
      case "delete-asset": {
        const x = data.assets.find((x) => x.id === b.dataset.id);
        if (!confirm("删除此素材及本机文件？引用它的内容将需要重新关联。"))
          return;
        await S.file("delete", x.id);
        data.assets = data.assets.filter((y) => y.id !== x.id);
        for (const t of tasks(a)) {
          for (const s of t.shots) {
            s.assetIds = s.assetIds.filter((id) => id !== x.id);
            if (s.primaryAssetId === x.id) {
              s.primaryAssetId = null;
              s.status = "待补拍";
            }
          }
          if (t.finalAssetId === x.id) t.finalAssetId = null;
        }
        D.invalidate(data, a.id);
        if (urls.has(x.id)) {
          URL.revokeObjectURL(urls.get(x.id));
          urls.delete(x.id);
        }
        break;
      }
      case "upload":
        await upload(aBy(b.dataset.activity), b.dataset.shot);
        return;
      case "create-task": {
        const x = D.task(a.id, b.dataset.kind);
        data.tasks.push(x);
        if (save()) go("workflow", { task: x.id });
        return;
      }
      case "resume":
        go("workflow", { task: b.dataset.id });
        return;
      case "step":
        t.step = Number(b.dataset.step);
        break;
      case "prev":
        t.step = Math.max(0, t.step - 1);
        break;
      case "next":
        t.step = Math.min(5, t.step + 1);
        break;
      case "topic-template":
        touch(t);
        t.topic = D.creativeBrief(a).topic;
        break;
      case "topic-detail":
        touch(t);
        t.topic = "用一个现场细节，讲述本次活动";
        break;
      case "analyze":
        try {
          const r = C.analyze(t.reference);
          t.analysis =
            "本地文本结构：" +
            r.sentences.map((s, i) => `${i + 1}. ${s}`).join(" / ") +
            "。拍摄建议需人工核对，不代表视频画面分析。";
        } catch (e) {
          t.analysis = e.message;
          toast(e.message);
        }
        break;
      case "new-shot":
        touch(t);
        t.shots.push({
          id: C.uid("shot"),
          assetIds: [],
          primaryAssetId: null,
          visual: D.creativeBrief(a).visual,
          question: D.creativeBrief(a).question,
          duration: 4,
          sourceStart: 0,
          narration: "",
          subtitle: "",
          status: "待拍摄",
          factIds: [],
        });
        break;
      case "delete-shot":
        touch(t);
        t.shots.splice(Number(b.dataset.index), 1);
        break;
      case "move-shot": {
        touch(t);
        const i = Number(b.dataset.index),
          j = i + Number(b.dataset.delta);
        [t.shots[i], t.shots[j]] = [t.shots[j], t.shots[i]];
        break;
      }
      case "script-template":
        touch(t);
        t.shots.forEach((s, i) => {
          if (!s.narration && !s.subtitle && a.facts[i]) {
            s.narration = a.facts[i].text;
            s.subtitle = a.facts[i].text;
            s.factIds = [a.facts[i].id];
          }
        });
        break;
      case "article-topic":
        touch(t);
        t.topic = D.creativeBrief(a).articleTopic;
        break;
      case "article-template":
        if (t.article.blocks.length)
          return toast("已有正文，为避免覆盖请继续在编辑器修改");
        touch(t);
        t.article.title ||= a.name;
        t.article.blocks = D.template(a);
        break;
      case "insert-image":
        touch(t);
        t.article.blocks.push({
          id: C.uid("block"),
          type: "image",
          assetId: b.dataset.id,
          caption: "",
        });
        break;
      case "add-paragraph":
      case "add-heading":
        touch(t);
        t.article.blocks.push({
          id: C.uid("block"),
          type: action === "add-heading" ? "heading" : "paragraph",
          text: "",
          factIds: [],
        });
        break;
      case "delete-block":
        touch(t);
        t.article.blocks.splice(Number(b.dataset.index), 1);
        break;
      case "move-block": {
        touch(t);
        const i = Number(b.dataset.index),
          j = i + Number(b.dataset.delta);
        [t.article.blocks[i], t.article.blocks[j]] = [
          t.article.blocks[j],
          t.article.blocks[i],
        ];
        break;
      }
      case "article-check":
        toast(
          D.reviewIssues(data, t).join("；") || "结构检查通过，仍需人工核对",
        );
        return;
      case "approve": {
        const issues = D.reviewIssues(data, t);
        if (
          issues.length ||
          ![0, 1, 2, 3].every((i) => t.checks["c" + i]) ||
          !t.reviewer?.trim()
        ) {
          toast("审核未完成：" + (issues[0] || "请逐项勾选确认并填写审核人"));
          return;
        }
        const ids =
          t.kind === "video"
            ? [t.finalAssetId, ...t.shots.map((s) => s.primaryAssetId)]
            : t.article.blocks
                .filter((b) => b.type === "image")
                .map((b) => b.assetId);
        for (const id of ids)
          if (!(await S.file("get", id)))
            throw Error("本机文件缺失，请重新上传");
        t.status = "approved";
        t.updatedAt = new Date().toISOString();
        data.reviews.push({
          id: C.uid("review"),
          activityId: t.activityId,
          taskId: t.id,
          reviewer: t.reviewer,
          checks: { ...t.checks },
          createdAt: t.updatedAt,
          taskSnapshot: JSON.parse(JSON.stringify(t)),
        });
        if (save()) go("publish", { task: t.id });
        return;
      }
      case "export-srt":
        if (!t.shots.length) throw Error("请先添加镜头");
        download("subtitles-draft.srt", D.srt(t, data));
        return;
      case "export-csv":
        download("shots.csv", D.csv(t, data));
        return;
      case "export-json":
        download(
          "draft-skeleton-unverified.json",
          JSON.stringify(
            C.draftSkeleton(t.shots, data.assets, {
              activityId: t.activityId,
              taskId: t.id,
            }),
            null,
            2,
          ),
          "application/json",
        );
        return;
      case "export-zip":
        await videoZip(t);
        return;
      case "export-article":
        await articleExport(t);
        return;
      case "export-text":
        download(
          "article-draft.txt",
          t.article.title +
            "\n\n" +
            t.article.blocks.map((b) => b.text || b.caption || "").join("\n\n"),
        );
        return;
      case "asset-download": {
        const x = data.assets.find((x) => x.id === b.dataset.id);
        if (!x || x.authorization !== "approved" || !x.authorizationNote)
          throw Error("请先核对素材公开使用授权");
        const f = await S.file("get", x.id);
        if (!f) throw Error("本机文件缺失");
        download(x.name, f);
        return;
      }
      case "platform":
        platform = b.dataset.name;
        render();
        return;
      case "choose-publish":
        go("publish", { task: b.dataset.id });
        return;
      case "save-publish":
      case "confirm-publish": {
        if (t?.status !== "approved") throw Error("内容需要重新审核");
        const copyText = $("#publish-copy").value;
        let p = data.publishes.find(
          (p) =>
            p.taskId === t.id &&
            p.platform === platform &&
            p.taskRevision === (t.contentRevision || 0),
        );
        const isConfirm = action === "confirm-publish";
        let url = "";
        if (isConfirm) {
          try {
            const u = new URL($("#publish-url").value);
            if (!["https:", "http:"].includes(u.protocol)) throw Error();
            url = u.href;
          } catch {
            throw Error("请输入有效的 http / https 发布链接");
          }
          if (!$("#published-confirm").checked || !$("#publisher").value.trim())
            throw Error("请填写操作人并确认已人工发布");
          if (p?.status === "published")
            throw Error("此内容在该平台已有发布记录，请勿重复确认");
        }
        if (!p) {
          p = {
            id: C.uid("publish"),
            activityId: t.activityId,
            taskId: t.id,
            taskRevision: t.contentRevision || 0,
            platform,
            status: "draft",
          };
          data.publishes.push(p);
        }
        if (!isConfirm && p.status === "published")
          throw Error(
            "此版本已有发布记录。请返回创作编辑并重新审核，保留历史记录。",
          );
        p.copy = copyText;
        if (isConfirm)
          Object.assign(p, {
            status: "published",
            url,
            publisher: $("#publisher").value.trim(),
            publishedAt: new Date().toISOString(),
            taskSnapshot: JSON.parse(JSON.stringify(t)),
          });
        break;
      }
      case "copy-publish":
        await copy($("#publish-copy").value);
        return;
      case "distribute-record":
        go("distribution", { publish: b.dataset.id });
        return;
      case "copy-distribution":
        await copy($("#distribution-copy").value);
        return;
      case "copy-link":
        await copy(data.publishes.find((p) => p.id === route.publish).url);
        return;
      case "confirm-distribution": {
        const p = data.publishes.find(
          (p) => p.id === route.publish && p.status === "published",
        );
        if (!p) throw Error("请选择真实已发布内容");
        const group = $("#group-name").value.trim();
        if (!group || !$("#forward-confirm").checked)
          throw Error("请填写实际转发位置，并确认已经人工转发");
        data.distributions.push({
          id: C.uid("distribution"),
          activityId: p.activityId,
          taskId: p.taskId,
          publishId: p.id,
          channel: "wechat-manual",
          group,
          copy: $("#distribution-copy").value,
          createdAt: new Date().toISOString(),
        });
        break;
      }
      case "workbuddy":
        modal(
          "WorkBuddy 外部测试配置 · 待验证",
          `<p>以下仅保存测试计划，不会执行发送。</p><form id="buddy-form"><label>测试类型<select name="type"><option>定时图片发送</option><option>多群发送测试</option><option>文章链接测试</option><option>视频号卡片测试</option></select></label><label>计划时间<input name="time" type="datetime-local"></label><label>目标群 / 测试资料 / 验证备注<textarea name="note">${esc(data.workbuddy?.note || "")}</textarea></label><button>保存待验证配置</button></form>`,
        );
        $("#buddy-form").onsubmit = (e) => {
          e.preventDefault();
          data.workbuddy = {
            ...Object.fromEntries(new FormData(e.target)),
            status: "unverified",
          };
          if (save()) $("#dialog").close();
        };
        return;
      case "wecom":
        modal(
          "企业微信 · 后续接入框架",
          '<p>机构账号授权 → 后端凭据管理 → 群机器人或企业群发任务 → 回执确认。</p><div class="notice">四项能力均未接入。需要真实后端、机构授权和平台能力验证后再启用。</div>',
        );
        return;
      case "backup":
        await backup();
        return;
      case "settings":
        modal(
          "本机数据与备份",
          `<p>结构化数据保存在 localStorage，图片与视频保存在 IndexedDB。不会云端同步；不同浏览器、端口或设备的数据相互独立。</p><p>请保持固定预览端口。单文件 100 MB；实际总容量由浏览器与磁盘决定，写入失败会明确提示。</p><div class="actions">${btn("导出完整备份 ZIP", "backup")}${btn("从解压的备份文件夹恢复", "restore")}</div><p>媒体不会存入 localStorage。V2 原有本机草稿保留，未自动迁入新数据模型。</p><a href="v2.html" target="_blank" rel="noopener">打开保留的 V2 界面对照 ↗</a>`,
        );
        return;
      case "restore": {
        if (data.activities.length || data.tasks.length || data.assets.length)
          throw Error(
            "只允许恢复到空工作空间，请使用新浏览器工作空间，防止覆盖现有数据",
          );
        const input = document.createElement("input");
        input.type = "file";
        input.multiple = true;
        input.webkitdirectory = true;
        input.onchange = async () => {
          const written = [];
          try {
            const fs = [...input.files],
              stateFile = fs.find((f) => f.name === "state.json");
            if (!stateFile) throw Error("文件夹缺少 state.json");
            const restored = JSON.parse(await stateFile.text());
            if (
              restored.version !== 3 ||
              ![
                "activities",
                "tasks",
                "assets",
                "activityTypes",
                "reviews",
                "publishes",
                "distributions",
              ].every((k) => Array.isArray(restored[k]))
            )
              throw Error("备份格式无效");
            for (const x of restored.assets.filter((x) => x.hasFile)) {
              const f = fs.find((f) => f.name === x.id);
              if (!f) throw Error("备份缺少媒体 " + x.name);
              await S.file("put", x.id, f);
              written.push(x.id);
            }
            D.migrate(restored);
            S.save(restored);
            data = restored;
            $("#dialog").close();
            render();
            toast("已从本机备份恢复");
          } catch (e) {
            for (const id of written) await S.file("delete", id);
            toast("恢复失败：" + e.message);
          }
        };
        input.click();
        return;
      }
      default:
        throw Error("操作不可用");
    }
    if (t) t.updatedAt = new Date().toISOString();
    save(true);
    render();
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-action]");
    if (!b || b.disabled) return;
    const wasDisabled = b.disabled;
    b.disabled = true;
    try {
      await act(b.dataset.action, b);
    } catch (err) {
      toast(err.message || "操作失败，请重试");
    } finally {
      if (b.isConnected) b.disabled = wasDisabled;
    }
  });
  function updateInput(el) {
    const { model, path, array } = el.dataset;
    if (!path) return;
    const t = tBy(route.task);
    if (model === "local") {
      if (path === "poster" && el.value) {
        act("asset-download", { dataset: { id: el.value } }).catch((e) =>
          toast(e.message),
        );
      }
      return;
    }
    const target = model === "task" ? t : null;
    if (!target) return;
    const parts = path.split(".");
    let obj = target;
    for (const k of parts.slice(0, -1)) obj = obj[k];
    const k = parts.at(-1);
    if (!path.startsWith("checks.") && path !== "reviewer") touch(t);
    if (array) {
      const current = obj[k] || [];
      obj[k] = el.checked
        ? [...new Set([...current, array])]
        : current.filter((x) => x !== array);
    } else
      obj[k] =
        el.type === "checkbox"
          ? el.checked
          : el.type === "number"
            ? Number(el.value)
            : el.value;
    if (path.endsWith(".primaryAssetId")) {
      const shot = t.shots[Number(parts[1])];
      shot.assetIds = el.value ? [el.value] : [];
      shot.status = el.value ? "已有素材" : "待拍摄";
    }
    t.updatedAt = new Date().toISOString();
    save(true);
  }
  document.addEventListener("input", (e) => {
    if (e.target.matches("[data-model]")) updateInput(e.target);
  });
  document.addEventListener("change", (e) => {
    if (e.target.matches("select[data-model],input[type=checkbox][data-model]"))
      updateInput(e.target);
  });
  window.addEventListener("hashchange", readRoute);
  window.addEventListener("beforeunload", (e) => {
    if (saveError) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  try {
    data = S.load();
    readRoute();
    S.open().catch((e) => toast("媒体数据库不可用：" + e.message));
  } catch (e) {
    $("#app").innerHTML =
      `<div class="card" style="margin:40px"><h1>本机数据读取异常</h1><p>${esc(e.message)}</p><p>原数据未被覆盖；请保留浏览器数据并联系维护人员。</p></div>`;
  }
})();

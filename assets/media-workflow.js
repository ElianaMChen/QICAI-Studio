/* Local-only media registry. File bytes/object URLs never enter persistent state. */
(() => {
  const C = WorkflowCore,
    $ = (id) => document.getElementById(id),
    esc = escapeHtml;
  formatSRTTime = C.srtTime;
  const files = new Map(),
    urls = new Map();
  let activeShotId = null,
    returnFocus;
  state.mediaAssets = [];
  const changed = () => window.dispatchEvent(new Event("qicai:changed"));
  const asset = (id) => state.mediaAssets.find((a) => a.id === id);
  const shot = (id) => state.shots.find((s) => s.id === id);
  const authName = (a) =>
    a.authorization === "approved"
      ? "已确认公开使用授权"
      : a.authorization === "restricted"
        ? "限制使用"
        : "授权待核实";
  const url = (id) => urls.get(id);
  function notice(message) {
    state.selectedOutline = null;
    $("outline-title").textContent = "未分析：无法获取有效内容";
    $("outline-content").textContent =
      "请提供字幕、口播文案或内容描述后重新分析。";
    $("btn-send-to-script").disabled = true;
    $("btn-copy-outline").disabled = true;
    $("analysis-error").textContent = message;
    $("analysis-error").hidden = false;
    showToast(message);
  }
  analyzeExternalViral = function () {
    let result;
    try {
      result = C.analyze($("external-viral-input").value);
    } catch (e) {
      notice(e.message);
      return;
    }
    $("analysis-error").hidden = true;
    state.selectedOutline = {
      id: C.uid("outline"),
      category: result.category,
      title: "规则拆解：" + result.sentences[0].slice(0, 28),
      tag: "仅依据输入文本 · 非视频解析",
      hook3s: "原文开头（未核验）：" + result.sentences[0],
      beats: result.sentences
        .slice(0, 6)
        .map((x, i) => `输入片段 ${i + 1}：${x}`),
      shots: result.sentences
        .slice(0, 5)
        .map(
          (x) =>
            `拍摄建议（不是已识别画面）：围绕「${x.slice(0, 70)}」确认是否有对应实拍素材。`,
        ),
      questions: result.sentences
        .slice(0, 3)
        .map(
          (x) =>
            `核实「${x.slice(0, 45)}」的来源、时间与原声记录；缺失时补充采访。`,
        ),
      bgm: "未分析音频。配乐须另行确认版权。",
    };
    renderViralList();
    renderOutlineCard();
    $("outline-badge").textContent = "本地规则分析 · 文本结构建议";
    changed();
    showToast("已按输入文本生成建议；未读取链接视频或验证内容事实");
  };
  function normalize() {
    state.mediaAssets = Array.isArray(state.mediaAssets)
      ? state.mediaAssets
      : [];
    C.normalize(state.shots);
  }
  function progress() {
    return `${state.shots.filter((s) => asset(s.primaryAssetId) && asset(s.primaryAssetId).type !== "description").length} / ${state.shots.length} 镜已匹配`;
  }
  function mediaPreview(a, small = false) {
    const source = url(a.id);
    if (!source)
      return `<div class="media-placeholder">文件未连接 · 请重新选择本地文件<br><small>已保留素材 ID、授权记录和镜头关系</small></div>`;
    return a.type.startsWith("image/")
      ? `<img class="media-preview ${small ? "small" : ""}" src="${source}" alt="${esc(a.name)}">`
      : `<video class="media-preview ${small ? "small" : ""}" src="${source}" controls preload="metadata" playsinline aria-label="${esc(a.name)}"></video>`;
  }
  function openDrawer(id) {
    normalize();
    activeShotId = id;
    returnFocus = document.activeElement;
    const d = $("media-drawer");
    d.showModal();
    renderDrawer();
  }
  function renderDrawer() {
    const s = shot(activeShotId);
    $("binding-title").textContent = s
      ? `关联素材 · 镜 ${state.shots.indexOf(s) + 1}`
      : "本地素材库";
    $("binding-shot").textContent = s
      ? `${s.id} · ${s.duration}s · ${s.status}`
      : "选择本地媒体或记录特色素材描述；文件不会上传。";
    $("binding-list").innerHTML = state.mediaAssets.length
      ? state.mediaAssets
          .map(
            (a) =>
              `<article class="media-item"><div class="media-item-heading"><strong>${esc(a.name)}</strong><span class="permission ${a.authorization === "approved" ? "approved" : "pending"}">${authName(a)}</span></div>${mediaPreview(a, true)}<p class="media-meta">${a.id} · ${a.duration ? Number(a.duration).toFixed(1) + " 秒" : "图片 / 时长未知"} · ${files.has(a.id) ? "本次会话已连接" : "需重新选择文件"}</p><label class="field-label">素材描述 / 现场特色<input class="media-description" data-mid="${a.id}" value="${esc(a.description)}" placeholder="如：志愿者 包饺子 手部特写"></label><div class="media-item-actions">${s ? `<button class="secondary-btn" data-bind="${a.id}">${s.assetIds.includes(a.id) ? "已关联候选" : "关联为候选"}</button>${s.assetIds.includes(a.id) ? `<button class="secondary-btn" data-primary="${a.id}">${s.primaryAssetId === a.id ? "当前主素材" : "设为主素材"}</button><button class="text-danger" data-unbind="${a.id}">解除关联</button>` : ""}` : ""}<button class="secondary-btn" data-authorize="${a.id}">核对授权</button><button class="secondary-btn" data-reconnect="${a.id}">重新选择文件</button><button class="secondary-btn" data-suggest="${a.id}">特色素材建议</button></div></article>`,
          )
          .join("")
      : '<div class="media-empty">暂无本地媒体。选择已获准在本机处理的图片或视频，或先登记素材描述。</div>';
  }
  async function addFiles(inputFiles, reconnectId) {
    const targetShotId = activeShotId;
    const picker = $("shot-file-input");
    picker.disabled = true;
    try {
      for (const f of inputFiles) {
        const safe =
          /^video\//.test(f.type) ||
          /^image\/(png|jpeg|webp|gif|avif)$/.test(f.type);
        if (!safe) {
          showToast("仅支持可预览的视频与 PNG/JPEG/WebP/GIF/AVIF 图片");
          continue;
        }
        if (
          f.size > 100 * 1024 * 1024 ||
          [...files.values()].reduce((n, f) => n + f.size, 0) + f.size >
            300 * 1024 * 1024
        ) {
          showToast("单文件上限 100MB，当前会话总量上限 300MB");
          continue;
        }
        const digest = crypto.subtle
          ? Array.from(
              new Uint8Array(
                await crypto.subtle.digest("SHA-256", await f.arrayBuffer()),
              ),
              (x) => x.toString(16).padStart(2, "0"),
            ).join("")
          : null;
        let a = reconnectId
          ? asset(reconnectId)
          : digest
            ? state.mediaAssets.find(
                (a) => a.sha256 === digest && a.type === f.type,
              )
            : null;
        if (a && !reconnectId)
          showToast("相同文件已存在，已复用原素材 ID，无需重复授权。");
        if (a?.sha256 && a.sha256 !== digest) {
          showToast(
            "文件内容校验不一致，不能继承旧素材授权。请作为新素材添加。",
          );
          continue;
        }
        if (a && !a.sha256) a.authorization = "pending";
        if (
          a &&
          !a.sha256 &&
          a.fingerprint &&
          a.fingerprint !== `${f.name}:${f.size}:${f.lastModified}`
        ) {
          showToast(
            "所选文件与登记文件不一致。请作为新素材添加，避免继承旧授权。",
          );
          continue;
        }
        if (!a) {
          a = {
            id: C.uid("asset"),
            name: f.name,
            type: f.type,
            size: f.size,
            fingerprint: `${f.name}:${f.size}:${f.lastModified}`,
            description: "",
            authorization: "pending",
            authorizationNote: "",
            duration: null,
          };
          state.mediaAssets.push(a);
        }
        if (urls.has(a.id)) URL.revokeObjectURL(urls.get(a.id));
        files.set(a.id, f);
        urls.set(a.id, URL.createObjectURL(f));
        a.sha256 = digest;
        a.name = f.name;
        a.type = f.type;
        a.size = f.size;
        a.fingerprint = `${f.name}:${f.size}:${f.lastModified}`;
        if (f.type.startsWith("video/")) {
          const v = document.createElement("video");
          v.preload = "metadata";
          v.src = url(a.id);
          await new Promise((resolve) => {
            const timer = setTimeout(resolve, 4000);
            v.onloadedmetadata = () => {
              a.duration = Number.isFinite(v.duration) ? v.duration : null;
              clearTimeout(timer);
              resolve();
            };
            v.onerror = () => {
              clearTimeout(timer);
              resolve();
            };
          });
          v.removeAttribute("src");
          v.load();
        }
        const s = shot(targetShotId);
        if (s && !s.assetIds.includes(a.id)) {
          s.assetIds.push(a.id);
          s.primaryAssetId ||= a.id;
          s.assetRef = asset(s.primaryAssetId)?.name || s.assetRef;
        }
      }
      changed();
      refresh();
      renderDrawer();
    } catch (error) {
      showToast(
        "素材读取失败。请检查文件是否可访问，重新选择后重试：" + error.message,
      );
    } finally {
      picker.disabled = false;
    }
  }
  function refresh() {
    normalize();
    renderScriptTable();
    if (state.activeTab === "roughcut") renderRoughCut();
    renderLibrary();
    renderMediaAudit();
  }
  function decorateScripts() {
    normalize();
    document.querySelectorAll("#script-shots-tbody tr").forEach((row, i) => {
      const s = state.shots[i];
      if (!s) return;
      row.dataset.shotId = s.id;
      const cell = row.children[2];
      cell.querySelector(".shot-binding")?.remove();
      const box = document.createElement("div");
      box.className = "shot-binding";
      const a = asset(s.primaryAssetId);
      box.innerHTML = `<button class="binding-button" data-shot-bind="${s.id}"><i data-lucide="paperclip"></i>${a ? "管理关联素材" : "上传 / 选择镜头素材"}</button><span>${s.assetIds.length} 个候选 · ${a ? esc(a.name) : "未绑定"}</span>${a ? `<span class="permission ${a.authorization === "approved" ? "approved" : "pending"}">${authName(a)}${files.has(a.id) ? "" : " · 文件需重连"}</span>` : ""}`;
      cell.append(box);
    });
    if ($("match-progress")) $("match-progress").textContent = progress();
    renderMediaAudit();
    lucide.createIcons();
  }
  function decorateInspector(s) {
    $("clip-inspector-body").querySelector(".inspector-binding")?.remove();
    const div = document.createElement("div");
    div.className = "inspector-binding";
    div.innerHTML = `<div><span class="field-label">稳定镜头标识</span><code>${s.id}</code></div><label class="field-label">源片起点（秒）<input id="source-start" type="number" min="0" step="0.1" value="${Number(s.sourceStart) || 0}"></label><button class="secondary-btn" data-shot-bind="${s.id}">管理本镜素材（${s.assetIds.length}）</button><p class="capability-note">此面板与脚本共用镜头数据；授权及待补拍状态会在制作包导出前检查。</p>`;
    $("clip-inspector-body").append(div);
    $("source-start").onchange = (e) => {
      s.sourceStart = Math.max(0, Number(e.target.value) || 0);
      changed();
      renderMediaAudit();
    };
  }
  function decoratePreview(s) {
    let box = $("bound-preview");
    if (!box) {
      box = document.createElement("div");
      box.id = "bound-preview";
      $("preview-visual").parentElement.after(box);
    }
    const a = asset(s.primaryAssetId);
    box.innerHTML = a
      ? `<span class="permission ${a.authorization === "approved" ? "approved" : "pending"}">${authName(a)} · 本地源片预览</span>${mediaPreview(a, true)}<small>此处播放源文件；上方节奏模拟不等于时间线成片渲染。</small>`
      : '<p class="capability-note">当前镜头未绑定媒体，仅显示文字节奏模拟。</p>';
    const video = box.querySelector("video");
    if (video)
      video.addEventListener(
        "loadedmetadata",
        () => {
          video.currentTime = Math.min(
            Number(s.sourceStart) || 0,
            video.duration || 0,
          );
        },
        { once: true },
      );
  }
  function renderLibrary() {
    const box = $("local-media-library");
    if (!box) return;
    box.innerHTML = `<div class="section-head"><div><h2>镜头媒体库</h2><p>与活动索引分开管理 · ${state.mediaAssets.length} 份本地媒体 · ${progress()}</p></div><button class="secondary-btn" id="open-library">选择本地素材</button></div><p class="capability-note">图片和视频只在当前会话连接。授权开启草稿保存时仅保存元数据；刷新后需重新选择文件，镜头关联 ID 保留。</p><div class="local-media-grid">${state.mediaAssets.map((a) => `<button class="library-tile" data-library-asset="${a.id}"><i data-lucide="${a.type.startsWith("image/") ? "image" : "film"}"></i><strong>${esc(a.name)}</strong><small>${authName(a)} · ${files.has(a.id) ? "已连接" : "待重连"}</small></button>`).join("") || '<span class="media-empty">尚未选择镜头媒体</span>'}</div>`;
    lucide.createIcons();
  }
  function renderMediaAudit() {
    const box = $("media-audit");
    if (!box) return;
    const issues = C.issues(state.shots, state.mediaAssets, state.compliance);
    box.innerHTML = `<h3>镜头素材与授权检查</h3><p>${progress()}。此检查补充原 R06，不能代替机构人工审核。</p>${issues.length ? `<ul>${issues.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : '<p class="approved">当前镜头绑定与已记录授权检查通过，发布前仍需人工终审。</p>'}`;
  }
  function authorize(id) {
    const a = asset(id);
    $("permission-dialog").showModal();
    $("permission-name").textContent = a.name;
    $("permission-note").value = a.authorizationNote || "";
    $("permission-source").checked = false;
    $("permission-use").checked = false;
    $("permission-privacy").checked = false;
    $("permission-restrict").onclick = () => {
      a.authorization = "restricted";
      a.authorizationNote = $("permission-note").value;
      changed();
      $("permission-dialog").close();
      refresh();
      renderDrawer();
    };
    $("permission-form").onsubmit = (e) => {
      e.preventDefault();
      if (
        !["permission-source", "permission-use", "permission-privacy"].every(
          (id) => $(id).checked,
        ) ||
        !$("permission-note").value.trim()
      )
        return;
      a.authorization = "approved";
      a.authorizationNote = $("permission-note").value.trim();
      a.authorizedAt = new Date().toISOString();
      changed();
      $("permission-dialog").close();
      refresh();
      renderDrawer();
      showToast("已记录人工授权核对结果");
    };
  }
  function suggestions(id) {
    const a = asset(id),
      rank = C.suggest(a, state.shots);
    $("suggestions-dialog").showModal();
    $("suggestion-list").innerHTML =
      `<p class="capability-note">本地关键词规则建议，不读取画面、不使用在线 AI。素材「${esc(a.name)}」的描述：${esc(a.description || "未填写")}。确认后仅添加候选，不替换原脚本或自动批准授权。</p>${rank
        .slice(0, 3)
        .map(
          (r) =>
            `<article class="suggestion"><strong>建议补充到镜 ${r.index + 1}</strong><p>${esc(r.reason)}</p><p>如现场内容超出原脚本，请补充事实和采访依据后人工决定插入新镜头。</p><button class="secondary-btn" data-apply-suggestion="${r.shotId}" data-asset="${a.id}" ${r.score ? "" : "disabled"}>确认加入本镜候选</button> <button class="secondary-btn" data-insert-suggestion="${r.shotId}" data-asset="${a.id}" ${a.description?.trim() ? "" : "disabled"}>确认在本镜后新增待核镜头</button></article>`,
        )
        .join("")}`;
  }
  const csvCell = (v) =>
    '"' +
    String(v ?? "")
      .replace(/^[=+@-]/, "'$&")
      .replace(/"/g, '""') +
    '"';
  const makeCSV = () =>
    "\uFEFF" +
    [
      [
        "Shot ID",
        "镜号",
        "起点秒",
        "时长秒",
        "源片起点秒",
        "Asset ID",
        "文件名",
        "授权状态",
        "镜头状态",
        "字幕",
      ],
      ...C.timeline(state.shots, state.mediaAssets).map((r) => [
        r.shotId,
        r.sequence,
        r.start,
        r.duration,
        r.sourceStart,
        r.assetId,
        r.filename,
        r.authorization,
        r.status,
        r.subtitle,
      ]),
    ]
      .map((r) => r.map(csvCell).join(","))
      .join("\n");
  const makeSRT = () =>
    C.timeline(state.shots, state.mediaAssets)
      .map(
        (r, i) =>
          `${i + 1}\n${formatSRTTime(r.start)} --> ${formatSRTTime(r.start + r.duration)}\n${r.subtitle || r.narration}\n`,
      )
      .join("\n");
  function exportIssues() {
    return C.reviewIssues(
      state.shots,
      state.mediaAssets,
      state.compliance,
      state.evidences,
      PROJECT_PLATFORM_RULES[state.task.project],
      state.activePlatformFeed,
    );
  }
  function gate() {
    const issues = exportIssues();
    if (issues.length) {
      openModal(
        "导出前请完成素材与风险核对",
        `<p>审核用 SRT / CSV / Markdown 仍可导出。媒体制作包与绑定素材的执行命令需先处理：</p><ul>${issues.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`,
      );
      return false;
    }
    return true;
  }
  exportTimecodeCSV = function () {
    normalize();
    downloadFile(
      `${state.task.date}_镜头素材对应.csv`,
      makeCSV(),
      "text/csv;charset=utf-8",
    );
    showToast("已导出镜号、稳定 ID、绑定文件及字幕对应表");
  };
  exportJianyingJSON = function () {
    normalize();
    if (state.shots.some((s) => s.assetIds.length) && !gate()) return;
    const skeleton = C.draftSkeleton(state.shots, state.mediaAssets, {
      app: "七彩慈善AI工作台",
      ...state.task,
    });
    skeleton.qicai_handoff = manifest();
    downloadFile(
      `draft_content_${state.task.date}.json`,
      JSON.stringify(skeleton, null, 2),
      "application/json",
    );
    showToast("已导出含稳定 ID 的草稿骨架；未验证剪映直接导入");
  };
  function manifest() {
    return {
      schema: "qicai.postproduction.v1",
      kind: "reviewed-handoff-not-jianying-draft",
      project: state.task,
      targetPlatform: state.activePlatformFeed,
      shots: C.timeline(state.shots, state.mediaAssets),
      media: state.mediaAssets
        .filter((a) => state.shots.some((s) => s.assetIds.includes(a.id)))
        .map((a) => ({ ...a, packagePath: `media/${a.id}${extension(a)}` })),
      compliance: state.compliance,
      limitations: [
        "不等于剪映可直接打开的完整草稿",
        "预览文件不跨刷新保存",
        "发布前需机构最终审核",
      ],
    };
  }
  const extension = (a) =>
    (
      a.name.match(/\.[A-Za-z0-9]{1,8}$/)?.[0] ||
      (a.type.startsWith("image/") ? ".png" : ".mp4")
    ).toLowerCase();
  const shellQuote = (v) => "'" + String(v).replace(/'/g, "'\\''") + "'";
  function makeFFmpeg() {
    const rows = C.timeline(state.shots, state.mediaAssets);
    const lines = [
      "#!/bin/sh",
      "set -eu",
      "# 在解压目录执行，需要本机 FFmpeg。只生成后期命令，不在网页执行。",
    ];
    rows.forEach((r, i) => {
      const a = asset(r.assetId);
      const input = `media/${a.id}${extension(a)}`;
      lines.push(
        `ffmpeg -y ${a.type.startsWith("image/") ? "-loop 1" : "-ss " + r.sourceStart} -i ${shellQuote(input)} -t ${r.duration} -vf 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,fps=30,setsar=1' -an -c:v libx264 -pix_fmt yuv420p seg_${i + 1}.mp4`,
      );
    });
    lines.push(
      `printf '%s\\n' ${rows.map((_, i) => shellQuote(`file 'seg_${i + 1}.mp4'`)).join(" ")} > concat.txt`,
      "ffmpeg -y -f concat -safe 0 -i concat.txt -c copy rough_merged.mp4",
      `ffmpeg -y -i rough_merged.mp4 -vf 'subtitles=subtitles.srt' rough_subtitled.mp4`,
      "# 此脚本明确输出无声预览，采访音轨与配乐请在剪映精修。",
    );
    return lines.join("\n");
  }
  const oldFFmpeg = openFFmpegModal;
  openFFmpegModal = function () {
    if (!state.shots.some((s) => s.assetIds?.length)) {
      oldFFmpeg();
      return;
    }
    if (!gate()) return;
    openModal(
      "已绑定素材的 FFmpeg 后期命令",
      `<p>相对路径与后期制作 ZIP 一致。输出无声预览，保留字幕；不表示已完成剪映联动。</p><pre class="ffmpeg-code">${esc(makeFFmpeg())}</pre><button class="secondary-btn" id="copy-media-ffmpeg">复制命令</button>`,
    );
    $("copy-media-ffmpeg").onclick = () =>
      copyText(makeFFmpeg(), "已复制实际绑定的媒体命令");
  };
  // ZIP store writer (no compression / no third-party dependency). Limited to 300MB.
  async function zipStore(entries) {
    const encoder = new TextEncoder(),
      local = [],
      central = [];
    let offset = 0;
    const table = Array.from({ length: 256 }, (_, n) => {
      for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
      return n >>> 0;
    });
    for (const [name, content] of entries) {
      const bytes =
          typeof content === "string"
            ? encoder.encode(content)
            : new Uint8Array(await content.arrayBuffer()),
        path = encoder.encode(name);
      let crc = 0xffffffff;
      for (const byte of bytes) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
      crc = (crc ^ 0xffffffff) >>> 0;
      const l = new Uint8Array(30 + path.length),
        v = new DataView(l.buffer);
      v.setUint32(0, 0x04034b50, true);
      v.setUint16(4, 20, true);
      v.setUint16(6, 0x800, true);
      v.setUint32(14, crc, true);
      v.setUint32(18, bytes.length, true);
      v.setUint32(22, bytes.length, true);
      v.setUint16(26, path.length, true);
      l.set(path, 30);
      local.push(l, bytes);
      const c = new Uint8Array(46 + path.length),
        w = new DataView(c.buffer);
      w.setUint32(0, 0x02014b50, true);
      w.setUint16(4, 20, true);
      w.setUint16(6, 20, true);
      w.setUint16(8, 0x800, true);
      w.setUint32(16, crc, true);
      w.setUint32(20, bytes.length, true);
      w.setUint32(24, bytes.length, true);
      w.setUint16(28, path.length, true);
      w.setUint32(42, offset, true);
      c.set(path, 46);
      central.push(c);
      offset += l.length + bytes.length;
    }
    const size = central.reduce((n, c) => n + c.length, 0),
      end = new Uint8Array(22),
      v = new DataView(end.buffer);
    v.setUint32(0, 0x06054b50, true);
    v.setUint16(8, entries.length, true);
    v.setUint16(10, entries.length, true);
    v.setUint32(12, size, true);
    v.setUint32(16, offset, true);
    return new Blob([...local, ...central, end], { type: "application/zip" });
  }
  async function exportPackage() {
    if (!gate()) return;
    const used = [...new Set(state.shots.map((s) => s.primaryAssetId))];
    const missing = used.filter((id) => !files.has(id));
    if (missing.length) {
      showToast("文件已断开。请重新选择全部主素材，媒体文件不长期保存。");
      return;
    }
    const btn = $("export-production-package");
    btn.disabled = true;
    btn.textContent = "正在打包实际文件…";
    try {
      const entries = [
        ["timeline.json", JSON.stringify(manifest(), null, 2)],
        ["subtitles.srt", makeSRT()],
        ["shots.csv", makeCSV()],
        ["ffmpeg.sh", makeFFmpeg()],
        [
          "README.txt",
          "七彩慈善后期制作交接包\n内含审核后的主素材、稳定镜头映射与字幕。候选只在 timeline.json 中登记，不作为最终媒体输出。\n不是剪映完整草稿。请使用本地工具或人工导入并复核。\nffmpeg.sh 在 macOS/Linux 的 shell 中运行，依赖 FFmpeg，输出无声预览，采访音轨和配乐需手工精修。\nWindows 可在 WSL/Git Bash 中调整命令使用。",
        ],
      ];
      for (const id of used) {
        const a = asset(id);
        entries.push([`media/${a.id}${extension(a)}`, files.get(id)]);
      }
      const blob = await zipStore(entries);
      downloadFile("qicai-postproduction.zip", blob, "application/zip");
      showToast("后期制作 ZIP 已生成，包含实际主素材与字幕");
    } catch (e) {
      showToast(
        "打包失败：" +
          e.message +
          "。请重新选择素材后重试；也可先导出 SRT / CSV 备份。",
      );
    } finally {
      btn.disabled = false;
      btn.textContent = "导出后期制作包 ZIP";
    }
  }
  function newDraft() {
    if (
      !confirm(
        "新建会替换当前创作草稿。请先导出需要保留的内容；素材库保留。继续？",
      )
    )
      return;
    state.task = {
      project: "福满院饺子宴",
      mode: "活动日新稿",
      date: new Date().toLocaleDateString("en-CA"),
      village: "",
      summary: "",
    };
    state.evidences = [];
    state.angles = [];
    state.selectedAngleId = null;
    state.shots = [
      {
        id: C.uid("shot"),
        duration: 5,
        visual: "待填写画面描述",
        assetRef: "待绑定",
        assetIds: [],
        primaryAssetId: null,
        status: "待补拍",
        audioType: "待录入",
        narration: "",
        subtitle: "",
        backup: "",
      },
    ];
    state.compliance = [
      {
        id: "new_review",
        title: "新草稿事实与授权待核实",
        desc: "请录入事实、原声与授权依据后重新生成或人工复核。",
        status: "待核",
      },
    ];
    syncTaskInputs();
    renderEvidenceList();
    renderAngles();
    renderPlatformRuleBox();
    renderCompliance();
    changed();
    refresh();
    switchTab("script");
    showToast("已新建空白创作草稿");
  }
  document.addEventListener(
    "click",
    (e) => {
      if (!state.shots.some((s) => s.assetIds?.length)) return;
      const destructive = e.target.closest(
        "#btn-load-a03-sample,#btn-send-to-script,.rework-asset-btn",
      );
      if (destructive) {
        e.preventDefault();
        e.stopImmediatePropagation();
        showToast(
          "当前草稿已有镜头素材绑定。为避免覆盖，请先导出或新建空白草稿。",
        );
      }
    },
    true,
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")
        document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    },
    true,
  );
  window.mediaWorkflow = {
    decorateScripts,
    decoratePreview,
    decorateInspector,
  };
  document.addEventListener("DOMContentLoaded", () => {
    normalize();
    const top = document.createElement("div");
    top.className = "script-workflow-toolbar";
    top.innerHTML =
      '<div><strong>镜头素材联动</strong><span id="match-progress"></span></div><div><button class="secondary-btn" id="new-creation">新建空白草稿</button><button class="secondary-btn" id="manage-media">本地素材库</button></div>';
    $("panel-script").prepend(top);
    const lib = document.createElement("section");
    lib.id = "local-media-library";
    lib.className = "bento";
    $("panel-assets").prepend(lib);
    const audit = document.createElement("section");
    audit.id = "media-audit";
    audit.className = "media-audit";
    $("compliance-list").after(audit);
    const exportBtn = document.createElement("button");
    exportBtn.id = "export-production-package";
    $("btn-export-jianying").parentElement.parentElement.id = "export-center";
    exportBtn.className = "primary-btn";
    exportBtn.textContent = "导出后期制作包 ZIP";
    $("btn-export-jianying").parentElement.after(exportBtn);
    exportBtn.onclick = exportPackage;
    const dialogs = document.createElement("div");
    dialogs.innerHTML = `<dialog id="media-drawer" class="media-drawer" aria-labelledby="binding-title"><div class="drawer-heading"><div><h2 id="binding-title">关联素材</h2><p id="binding-shot"></p></div><button class="icon-button" id="close-media" aria-label="关闭素材面板">×</button></div><div class="drawer-tools"><label class="primary-btn file-picker">选择本地图片 / 视频<input id="shot-file-input" type="file" accept="video/*,image/png,image/jpeg,image/webp,image/gif,image/avif" multiple></label><button class="secondary-btn" id="add-description">只登记特色描述</button><p class="capability-note">媒体仅在本机读取，不上传。授权默认待核实；仅明确授权后才允许进入媒体交接包。</p></div><div id="binding-list"></div></dialog><dialog id="permission-dialog" class="permission-dialog" aria-labelledby="permission-title"><form id="permission-form"><h2 id="permission-title">素材授权核对</h2><p id="permission-name"></p><label><input type="checkbox" id="permission-source" required> 已核实素材来源</label><label><input type="checkbox" id="permission-use" required> 已确认机构具有当前公开传播用途的许可</label><label><input type="checkbox" id="permission-privacy" required> 已核对肖像及未成年人隐私保护</label><label class="field-label">授权依据 / 核对记录<textarea id="permission-note" required rows="3"></textarea></label><p class="capability-note">这是人工记录，不是自动事实核验；不能替代正式授权文件。</p><div class="media-item-actions"><button class="primary-btn" type="submit">记录已核对授权</button><button class="secondary-btn" type="button" id="permission-restrict">标记限制使用</button><button class="secondary-btn" type="button" id="permission-cancel">取消</button></div></form></dialog><dialog id="suggestions-dialog" class="permission-dialog" aria-labelledby="suggestion-title"><h2 id="suggestion-title">特色素材匹配建议</h2><div id="suggestion-list"></div><button class="secondary-btn" id="close-suggestions">关闭建议</button></dialog><input id="reconnect-file" type="file" accept="video/*,image/png,image/jpeg,image/webp,image/gif,image/avif" hidden>`;
    document.body.append(dialogs);
    $("shot-file-input").onchange = (e) => {
      addFiles([...e.target.files]);
      e.target.value = "";
    };
    $("close-media").onclick = () => $("media-drawer").close();
    $("media-drawer").addEventListener("close", () => returnFocus?.focus());
    $("permission-cancel").onclick = () => $("permission-dialog").close();
    $("close-suggestions").onclick = () => $("suggestions-dialog").close();
    $("new-creation").onclick = newDraft;
    $("manage-media").onclick = () => openDrawer(null);
    $("add-description").onclick = () => {
      state.mediaAssets.push({
        id: C.uid("asset"),
        name: "特色素材描述",
        type: "description",
        description: "",
        authorization: "pending",
        authorizationNote: "",
      });
      changed();
      renderDrawer();
      renderLibrary();
    };
    let reconnectId = null;
    $("reconnect-file").onchange = (e) => {
      addFiles([...e.target.files], reconnectId);
      e.target.value = "";
    };
    document.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      let id;
      if ((id = b.dataset.shotBind)) openDrawer(id);
      else if (b.id === "open-library" || b.dataset.libraryAsset)
        openDrawer(null);
      else if ((id = b.dataset.bind)) {
        const s = shot(activeShotId);
        if (s && !s.assetIds.includes(id)) {
          s.assetIds.push(id);
          s.primaryAssetId ||= id;
          s.assetRef = asset(s.primaryAssetId)?.name || s.assetRef;
          changed();
          refresh();
          renderDrawer();
        }
      } else if ((id = b.dataset.primary)) {
        const s = shot(activeShotId);
        s.primaryAssetId = id;
        s.assetRef = asset(id).name;
        changed();
        refresh();
        renderDrawer();
      } else if ((id = b.dataset.unbind)) {
        const s = shot(activeShotId);
        s.assetIds = s.assetIds.filter((x) => x !== id);
        if (s.primaryAssetId === id) {
          s.primaryAssetId = s.assetIds[0] || null;
          s.assetRef = asset(s.primaryAssetId)?.name || "待绑定";
          if (!s.primaryAssetId) s.status = "待补拍";
        }
        changed();
        refresh();
        renderDrawer();
      } else if ((id = b.dataset.authorize)) authorize(id);
      else if ((id = b.dataset.reconnect)) {
        reconnectId = id;
        $("reconnect-file").click();
      } else if ((id = b.dataset.suggest)) suggestions(id);
      else if ((id = b.dataset.insertSuggestion)) {
        const a = asset(b.dataset.asset),
          index = state.shots.findIndex((s) => s.id === id),
          newId = C.uid("shot");
        state.shots.splice(index + 1, 0, {
          id: newId,
          duration: 5,
          visual: "特色素材描述（待核实）：" + a.description,
          assetRef: a.name,
          assetIds: [a.id],
          primaryAssetId: a.id,
          status: files.has(a.id) ? "已有素材" : "待补拍",
          audioType: "待补充采访",
          narration: "",
          subtitle: "",
          backup: "",
        });
        state.compliance.push({
          id: "C_SPECIAL_" + newId,
          title: "特色素材新增镜头事实与原声待核实",
          desc: a.description,
          status: "待核",
        });
        renderCompliance();
        changed();
        refresh();
        renderDrawer();
        $("suggestions-dialog").close();
        showToast("已新增镜头及待核事项，未自动编写事实或采访引语");
      } else if ((id = b.dataset.applySuggestion)) {
        const s = shot(id),
          a = b.dataset.asset;
        if (!s.assetIds.includes(a)) s.assetIds.push(a);
        s.primaryAssetId ||= a;
        s.assetRef = asset(s.primaryAssetId)?.name || s.assetRef;
        changed();
        refresh();
        renderDrawer();
        $("suggestions-dialog").close();
        showToast("已按人工确认加入候选，原脚本文字与授权状态保留");
      }
    });
    document.addEventListener("input", (e) => {
      if (e.target.matches(".media-description")) {
        asset(e.target.dataset.mid).description = e.target.value;
        changed();
      }
    });
    document.addEventListener("change", () => renderMediaAudit());
    decorateScripts();
    renderLibrary();
    renderMediaAudit();
  });
})();

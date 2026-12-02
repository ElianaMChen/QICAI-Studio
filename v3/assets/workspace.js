/* Application shell: preserves the original state, rules and event handlers. */
(() => {
  const $ = (id) => document.getElementById(id);
  const icon = (name) => `<i data-lucide="${name}"></i>`;
  const pages = {
    dashboard: ["工作台首页", "layout-dashboard"],
    viral: ["爆款雷达", "radar"],
    script: ["脚本与风控", "file-pen-line"],
    roughcut: ["智能粗剪", "clapperboard"],
    assets: ["素材索引", "folders"],
  };
  const KEYS = { ui: "qicai.ui.v2", draft: "qicai.draft.v2" };
  const read = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  };
  let prefs = read(KEYS.ui) || {},
    draftMeta = null,
    previousFocus,
    initialized = false;
  let demo = true,
    lastSignature = "",
    saveTimer;
  function savePrefs() {
    try {
      localStorage.setItem(KEYS.ui, JSON.stringify(prefs));
    } catch {
      showToast("界面偏好无法保存，当前操作仍可继续");
    }
  }
  function snapshot() {
    return {
      task: state.task,
      evidences: state.evidences,
      angles: state.angles,
      selectedAngleId: state.selectedAngleId,
      shots: state.shots,
      compliance: state.compliance,
      assets: state.assets,
      selectedOutline: state.selectedOutline,
      mediaAssets: state.mediaAssets || [],
    };
  }
  function persistDraft() {
    if (!prefs.saveDraft) return false;
    draftMeta ||= { modified: new Date().toISOString(), demo };
    try {
      localStorage.setItem(
        KEYS.draft,
        JSON.stringify({ version: 2, meta: draftMeta, data: snapshot() }),
      );
      return true;
    } catch {
      const message =
        "本机存储空间不足或不可写。请先导出 MD / CSV 备份，清理站点存储后重试；当前页面内容仍保留。";
      showToast(message);
      if ($("save-status")) $("save-status").textContent = message;
      return false;
    }
  }
  function detectEdit() {
    const signature = JSON.stringify(snapshot());
    if (signature === lastSignature) return;
    lastSignature = signature;
    draftMeta = { modified: new Date().toISOString(), demo };
    persistDraft();
  }
  window.addEventListener("qicai:changed", () => {
    demo = false;
    detectEdit();
  });
  function go(page) {
    if (!pages[page]) return;
    switchTab(page);
    document.querySelector(".workspace-scroll").scrollTop = 0;
  }
  window.syncShell = (page) => {
    if (!pages[page]) return;
    document.querySelectorAll("[data-go]").forEach((b) => {
      if (b.dataset.go === page) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    $("page-crumb").textContent = pages[page][0];
    $("business-title").textContent = pages[page][0];
    $("business-heading").hidden = page === "dashboard";
    $("pipeline-status").hidden = page === "dashboard";
    prefs.page = page;
    savePrefs();
    closeNav();
    if (page === "dashboard") renderDashboard();
  };
  const side = (id, label, ico) =>
    `<button class="side-link" data-go="${id}">${icon(ico)}<span>${label}</span></button>`;
  const pending = (label) =>
    `<div class="side-link" aria-disabled="true"><span>${label}</span><span class="coming">待接入</span></div>`;
  function buildNav() {
    $("rail-links").innerHTML =
      Object.entries(pages)
        .map(
          ([id, [label, ico]]) =>
            `<button class="rail-link" data-go="${id}" aria-label="${label}" data-tip="${label}">${icon(ico)}</button>`,
        )
        .join("") +
      `<button class="rail-link" data-action="compliance" aria-label="合规审核" data-tip="合规审核">${icon("shield-check")}</button><button class="rail-link" data-action="analytics" aria-label="传播数据" data-tip="传播数据">${icon("chart-no-axes-combined")}</button><button class="rail-link" data-action="settings" aria-label="设置" data-tip="设置">${icon("settings-2")}</button>`;
    $("sidebar-links").innerHTML =
      `<div class="nav-group"><div class="group-label">工作空间</div>${side("dashboard", "工作台首页", "layout-dashboard")}<div class="side-link" aria-disabled="true">${icon("layers-2")}<span>我的项目</span><span class="coming">规划中</span></div><a class="side-link" href="team-planner.html">${icon("calendar-days")}<span>团队任务排程</span></a></div><div class="nav-group"><div class="group-label">内容生产</div>${side("viral", "爆款雷达", "radar")}${side("script", "脚本与风控", "file-pen-line")}${side("roughcut", "智能粗剪", "clapperboard")}<button class="group-toggle" aria-expanded="${!!prefs.tree}" aria-controls="multi-tree" data-action="tree">${icon("git-branch")}<span>一源多创</span>${icon("chevron-right").replace("<i ", '<i class="chevron" ')}</button><div class="tree" id="multi-tree" ${prefs.tree ? "" : "hidden"}>${pending("公众号样稿")}${pending("抖音文案")}<button class="side-link" data-action="feedback">腾讯公益反馈稿</button>${pending("朋友圈文案")}${pending("微信群转发话术")}</div></div><div class="nav-group"><div class="group-label">素材与审核</div>${side("assets", "素材索引", "folders")}<div class="side-link" aria-disabled="true">${icon("table-2")}<span>事实出处表</span><span class="coming">待接入</span></div><button class="side-link" data-action="compliance">${icon("shield-check")}<span>合规审核</span></button></div><details class="nav-group nav-group-optional" open><summary class="group-label">运营管理</summary><button class="side-link" data-action="analytics">${icon("chart-no-axes-combined")}<span>传播数据</span><span class="coming">暂无数据</span></button><button class="side-link" data-action="settings">${icon("settings-2")}<span>设置</span></button></details>`;
  }
  function renderDashboard() {
    const hour = new Date().getHours(),
      greet = hour < 12 ? "早上好" : hour < 18 ? "下午好" : "晚上好";
    const edited = !!draftMeta && !draftMeta.demo;
    const risks =
      state.compliance.filter((c) => c.status !== "可用").length +
      state.shots.filter(
        (s) =>
          s.primaryAssetId &&
          (state.mediaAssets || []).find((a) => a.id === s.primaryAssetId)
            ?.authorization !== "approved",
      ).length;
    const sameDay =
      edited &&
      new Date(draftMeta.modified).toDateString() === new Date().toDateString();
    const stats = [
      ["今日任务", sameDay ? 1 : 0, "本机今日编辑草稿", "list-todo"],
      [
        "待审核内容",
        edited && risks ? 1 : 0,
        "当前草稿中有待核事项",
        "shield-check",
      ],
      ["进行中项目", "未接入", "项目管理尚未接入", "layers-2"],
      ["本周发布", "暂无记录", "发布记录未接入", "send"],
    ];
    const steps = [
      ["选题策划", "radar", "viral"],
      ["生成脚本", "file-pen-line", "script"],
      ["智能粗剪", "clapperboard", "roughcut"],
      ["事实核验", "scan-text", "compliance"],
      ["发布准备", "send", "feedback"],
    ];
    const quick = [
      ["生成创作脚本", "从活动事实开始创作", "file-pen-line", "script"],
      ["智能粗剪", "模拟预览与后期文件导出", "clapperboard", "roughcut"],
      ["公益平台反馈稿", "腾讯 / 字节公益规则适配", "git-branch", "feedback"],
      ["查看事实素材", "查看 R02 现场素材摘录", "scan-text", "evidence"],
      ["登记活动素材", "记录索引，不上传原始文件", "folder-plus", "import"],
    ];
    $("panel-dashboard").innerHTML =
      `<section class="welcome"><div class="welcome-copy"><div class="date-line">${icon("calendar-days")}${new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "long" }).format(new Date())}<span>·</span> 你的公益内容工作空间</div><h1>${greet}，七彩慈善团队。</h1><p>用 AI 提升公益内容的生产效率、传播影响与可信度，让善意被更多人看见。</p></div><svg class="welcome-art" viewBox="0 0 260 140" aria-hidden="true">${Array.from({ length: 13 }, (_, i) => `<path d="M ${5 + i * 4} 125 C ${75 + i * 3} ${120 - i * 9}, ${120 + i * 4} ${-30 + i * 2}, ${240 + i * 3} ${25 + i * 7}"/>`).join("")}</svg></section><div class="dashboard-grid">${stats.map(([label, value, note, ico]) => `<article class="overview"><span class="stat-icon">${icon(ico)}</span><div class="stat-copy"><div class="stat-top">${label}</div><div class="stat-number ${typeof value === "number" ? "" : "is-placeholder"}">${value}</div><div class="stat-foot">${note}</div></div></article>`).join("")}<section class="bento workflow-card"><div class="section-head"><div><h2>从灵感到发布</h2><p>有序推进每一步，让内容更可信。</p></div><span class="tag">内容工作流</span></div><div class="workflow-steps">${steps.map(([name, ico, dest], i) => `<button class="flow-step" ${pages[dest] ? `data-go="${dest}"` : `data-action="${dest}"`}><span class="step-icon">${icon(ico)}</span><span class="step-name">${name}</span><span class="step-state">${!edited ? "未开始" : i === 1 ? "进行中" : i === 3 ? (risks ? "待审核" : "待人工复核") : "未开始"}</span></button>`).join("")}</div><div class="workflow-foot"><span>从真实活动素材出发，开始一次创作。</span><button class="primary-btn" data-go="script">${icon("plus")}开始创作</button></div></section><section class="bento quick-card"><div class="section-head"><div><h2>快捷操作</h2><p>把时间留给更有价值的事。</p></div>${icon("zap")}</div><div class="quick-list">${quick.map(([name, note, ico, dest]) => `<button class="quick-action" ${pages[dest] ? `data-go="${dest}"` : `data-action="${dest}"`}><span class="step-icon">${icon(ico)}</span><span><strong>${name}</strong><small>${note}</small></span>${icon("chevron-right")}</button>`).join("")}</div><div class="quick-note">素材有出处，表达有依据。<br>发布前，请完成事实与肖像授权复核。</div></section><section class="bento recent-card"><div class="section-head"><div><h2>最近创作</h2><p>继续手边的工作，接住每一份灵感。</p></div><span class="tag">本机草稿</span></div>${edited ? `<div class="recent-row"><div><strong>${escapeHtml(state.task.project)} · ${escapeHtml(state.task.village)}</strong><small>分镜脚本 · ${risks ? "待审核" : "编辑中"} · ${new Date(draftMeta.modified).toLocaleString("zh-CN")}</small></div><div><button class="secondary-btn" data-go="script">继续编辑</button> <button class="secondary-btn" data-action="export">导出 MD</button></div></div>` : `<div class="empty-projects"><span class="empty-icon">${icon("files")}</span><div><strong>还没有创作记录</strong><p>从一份活动任务卡开始，记录值得被看见的故事。</p><button class="secondary-btn" data-go="script">打开创作工作区</button></div></div>`}</section><section class="bento analytics-card" id="analytics-overview"><div class="section-head"><div><h2>传播概览</h2><p>关注善意的抵达，也关注真实的反馈。</p></div><span class="tag">暂无数据</span></div><div class="analytics-empty"><span class="empty-icon">${icon("chart-no-axes-combined")}</span><p>还没有可核实的传播数据<br><small>数据录入与平台接入将在后续迭代提供。</small></p></div><div class="analytics-fields">${["曝光量", "播放量", "互动量", "转发量", "发布数量"].map((x) => `<span>${x}<strong>—</strong></span>`).join("")}</div></section><section class="bento trust-card">${icon("shield-check")}<h2>善意，也需要严谨</h2><p>让每个事实都有来源，<br>让每次传播都尊重被记录的人。</p><button class="subtle-link" data-action="compliance">查看当前风控清单 ${icon("chevron-right")}</button></section></div><div class="dashboard-footer"><span>七乐融融 · 兴隆县七彩慈善发展中心</span><span>本地规则辅助创作 · 发布前需人工审核</span></div>`;
    lucide.createIcons();
  }
  function closeNav() {
    document.body.classList.remove("nav-open");
    document.querySelector(".nav-scrim").hidden = true;
    document
      .querySelector('[data-action="mobile-open"]')
      .setAttribute("aria-expanded", "false");
  }
  function modal(title, html) {
    previousFocus = document.activeElement;
    closeNav();
    openModal(title, html);
    requestAnimationFrame(() => {
      (
        $("modal-body").querySelector("input,button,a") || $("btn-close-modal")
      ).focus();
    });
  }
  function search() {
    modal(
      "搜索工作空间",
      `<input id="global-search" class="search-input" aria-label="搜索功能、草稿或素材" placeholder="搜索功能、草稿、素材…"><div id="search-results"></div><p class="dialog-copy">↑ ↓ 选择结果 · Enter 打开 · Esc 关闭。内置素材标注为演示。</p>`,
    );
    const input = $("global-search");
    const update = () => {
      const q = input.value.trim().toLowerCase();
      const entries = Object.entries(pages).map(([id, [name]]) => ({
        name,
        type: "功能页面",
        run: () => go(id),
      }));
      if (draftMeta && !draftMeta.demo)
        entries.push({
          name: state.task.project + " " + state.task.village,
          type: "当前草稿",
          run: () => go("script"),
        });
      state.assets.forEach((a) =>
        entries.push({
          name: a.project + " · " + a.village,
          type: INITIAL_ASSETS.some((x) => x.id === a.id)
            ? "内置演示素材"
            : "本次登记素材",
          run: () => {
            go("assets");
            state.assetQuery = a.village;
            $("asset-nl-search").value = a.village;
            renderAssetGrid();
          },
        }),
      );
      $("search-results").replaceChildren();
      entries
        .filter((x) => x.name.toLowerCase().includes(q))
        .slice(0, 12)
        .forEach((x) => {
          const b = document.createElement("button");
          b.className = "search-result";
          b.innerHTML = `<span>${escapeHtml(x.name)}</span><small>${x.type}</small>`;
          b.onclick = () => {
            closeModal();
            x.run();
          };
          $("search-results").append(b);
        });
      if (!$("search-results").children.length)
        $("search-results").textContent = "没有找到匹配的功能或记录";
    };
    input.oninput = update;
    update();
  }
  function settings() {
    modal(
      "工作空间设置",
      `<p class="dialog-copy">界面偏好自动保存在本机。素材、采访原声与脚本默认仅在当前页面内存中，刷新会丢失。</p><label class="settings-row"><input type="checkbox" id="save-draft" ${prefs.saveDraft ? "checked" : ""}><span><strong>我已获授权，在这台设备保存当前草稿</strong><p>开启后自动保存并在下次恢复。仅在可信设备开启；不要保存未经授权的受助人隐私。关闭后会删除本机草稿。</p></span></label><button class="secondary-btn" id="clear-draft">删除本机已保存草稿</button><p class="dialog-copy" id="save-status">${prefs.saveDraft ? "本机自动保存已开启" : "未开启长期草稿保存"}</p>`,
    );
    $("save-draft").onchange = (e) => {
      prefs.saveDraft = e.target.checked;
      savePrefs();
      if (prefs.saveDraft && !persistDraft()) return;
      else localStorage.removeItem(KEYS.draft);
      $("save-status").textContent = prefs.saveDraft
        ? "已开启自动保存；刷新后可恢复"
        : "已关闭并删除本机存储的草稿";
      showToast(prefs.saveDraft ? "已开启本机草稿保存" : "已关闭本机草稿保存");
    };
    $("clear-draft").onclick = () => {
      localStorage.removeItem(KEYS.draft);
      prefs.saveDraft = false;
      savePrefs();
      $("save-draft").checked = false;
      $("save-status").textContent = "已删除本机持久化副本，当前页面编辑仍保留";
      showToast("本机已保存草稿已删除");
    };
  }
  const actions = {
    search,
    settings,
    collapse: () => {
      if (matchMedia("(min-width:1024px)").matches) {
        prefs.compact = !document.body.classList.contains("is-compact");
        document.body.classList.toggle("is-compact", prefs.compact);
        savePrefs();
      } else document.body.classList.toggle("is-expanded");
    },
    tree: () => {
      prefs.tree = !prefs.tree;
      document
        .querySelector('[data-action="tree"]')
        .setAttribute("aria-expanded", prefs.tree);
      $("multi-tree").hidden = !prefs.tree;
      savePrefs();
    },
    "mobile-open": () => {
      previousFocus = document.activeElement;
      document.body.classList.add("nav-open");
      document.querySelector(".nav-scrim").hidden = false;
      document
        .querySelector('[data-action="mobile-open"]')
        .setAttribute("aria-expanded", "true");
      document.querySelector(".expanded-sidebar button").focus();
    },
    "mobile-close": () => {
      closeNav();
      previousFocus?.focus();
    },
    notifications: () =>
      modal(
        "通知",
        `<div class="empty-projects"><span class="empty-icon">${icon("bell")}</span><div><strong>暂无通知</strong><p>通知系统尚未接入，操作结果会在工作区即时提示。</p></div></div>`,
      ),
    help: () =>
      modal(
        "使用帮助",
        `<p class="dialog-copy">1. 在爆款雷达选择模板，生成拍摄提纲。<br>2. 在脚本与风控填写真实事实，生成并编辑分镜。<br>3. 送入智能粗剪，查看模拟时间线并导出后期文件。<br>4. 在素材索引登记原文件位置与授权信息。</p><p class="dialog-copy">当前脚本采用本地规则模板；粗剪预览不播放原视频，剪映 JSON 为草稿骨架，需在剪映继续精修。内置素材与活动数据为演示，不代表机构已核实记录。</p><a class="secondary-btn" href="team-planner.html">打开团队任务排程</a>`,
      ),
    compliance: () => {
      go("script");
      $("compliance-list").scrollIntoView({ block: "center" });
    },
    feedback: () => {
      go("script");
      state.activePlatformFeed = "tencent";
      renderPlatformFeedback();
      $("platform-feedback-box").scrollIntoView({ block: "center" });
    },
    evidence: () => {
      go("script");
      $("evidence-list").scrollIntoView({ block: "center" });
    },
    import: () => {
      go("assets");
      openAddAssetModal();
    },
    export: () => exportScriptMarkdown(),
    analytics: () => {
      go("dashboard");
      $("analytics-overview").scrollIntoView({ block: "center" });
    },
  };
  document.addEventListener("DOMContentLoaded", () => {
    buildNav();
    document.body.classList.toggle("is-compact", !!prefs.compact);
    if (prefs.saveDraft) {
      const saved = read(KEYS.draft);
      if (
        saved?.version === 2 &&
        saved.data?.task &&
        PROJECT_PLATFORM_RULES[saved.data.task.project] &&
        ["evidences", "shots", "assets", "angles", "compliance"].every((k) =>
          Array.isArray(saved.data[k]),
        )
      ) {
        Object.assign(state, saved.data);
        draftMeta = saved.meta;
        demo = !!draftMeta?.demo;
        syncTaskInputs();
        renderEvidenceList();
        renderPlatformRuleBox();
        renderAngles();
        renderScriptTable();
        renderCompliance();
        renderAssetGrid();
        showToast("已恢复本机保存的草稿");
      }
    }
    lastSignature = JSON.stringify(snapshot());
    initialized = true;
    go(pages[prefs.page] ? prefs.page : "dashboard");
    $("toast").setAttribute("aria-live", "polite");
    document.querySelector(".nav-scrim").onclick = actions["mobile-close"];
    document.addEventListener("click", (e) => {
      const nav = e.target.closest("[data-go]");
      if (nav) go(nav.dataset.go);
      const action = e.target.closest("[data-action]");
      if (action) actions[action.dataset.action]?.();
    });
    ["input", "change", "click", "focusout"].forEach((type) =>
      document.addEventListener(type, (e) => {
        if (
          !initialized ||
          !e.target.closest(".tab-panel:not(#panel-dashboard),#modal-body")
        )
          return;
        const btn = e.target.closest("button");
        if (
          btn &&
          ["btn-load-a03-sample", "btn-fill-sample-viral"].includes(btn.id)
        ) {
          demo = true;
        } else if (
          e.target.matches(
            "#task-summary,#task-village,#task-date,.ev-input,.ev-flag,.editable-cell,.shot-input,.shot-select,#insp-ref,#insp-sub,#insp-dur,#insp-status",
          ) ||
          e.target.closest("#add-asset-form")
        ) {
          demo = false;
        }
        clearTimeout(saveTimer);
        saveTimer = setTimeout(detectEdit, 100);
      }),
    );
  });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      search();
      return;
    }
    const dialogOpen = !$("modal-backdrop").classList.contains("hidden");
    if (e.key === "Escape") {
      if (dialogOpen) {
        closeModal();
        previousFocus?.focus();
      } else if (document.body.classList.contains("nav-open"))
        actions["mobile-close"]();
      return;
    }
    const container = dialogOpen
      ? $("modal-backdrop")
      : document.body.classList.contains("nav-open")
        ? $("expanded-sidebar")
        : null;
    if (container && e.key === "Tab") {
      const els = [
        ...container.querySelectorAll("button,input,select,textarea,a[href]"),
      ].filter((x) => !x.disabled && x.getClientRects().length);
      if (!els.length) return;
      const first = els[0],
        last = els.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    if (
      dialogOpen &&
      $("global-search") &&
      ["ArrowDown", "ArrowUp"].includes(e.key)
    ) {
      e.preventDefault();
      const els = [
        $("global-search"),
        ...document.querySelectorAll(".search-result"),
      ];
      let i = els.indexOf(document.activeElement);
      els[
        (i + (e.key === "ArrowDown" ? 1 : -1) + els.length) % els.length
      ].focus();
    }
  });
  window.addEventListener("pagehide", () => {
    detectEdit();
    persistDraft();
  });
})();

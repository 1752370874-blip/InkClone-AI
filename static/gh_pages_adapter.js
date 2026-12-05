/**
 * GitHub Pages Official Website Adapter (v4.4.0 GPU Neural Cloning Edition) — 墨迹智仿 InkClone AI
 * Original Work © 2026 岁月在天河 (@1752370874-blip). All Rights Reserved.
 * Heavy offline engines (FontDiffuser RTX Neural Cloning, Compact Personal TTF Export, PDF Printed-to-Handwriting,
 * Handwritten PDF OCR, Multi-page PDF Export, 5-View TTA OCR, OpenCV Rectification) guide web visitors to download the Desktop Client.
 */
(function initGitHubPagesAdapter() {
  window.IS_GH_PAGES_STATIC = true;

  const RELEASE_EXE_URL = "https://github.com/1752370874-blip/InkClone-AI/releases/download/v4.4.0/InkCloneAI_Setup_v4.4.exe";
  const RELEASE_MAC_URL = "https://github.com/1752370874-blip/InkClone-AI/releases/download/v4.3.0/InkCloneAI_macOS_AppleSilicon_v4.3.dmg";
  const RELEASE_PAGE_URL = "https://github.com/1752370874-blip/InkClone-AI/releases/tag/v4.4.0";
  const INSTALLER_FILENAME = "InkCloneAI_Setup_v4.4.exe";
  const MACOS_FILENAME = "InkCloneAI_macOS_AppleSilicon_v4.3.dmg";
  const INSTALLER_SIZE_MB = 216.9;
  const MACOS_SIZE_MB = 162.5;
  const MEM_KEY = "inkclone_ghpages_membership_v44";
  const LEADS_KEY = "inkclone_ghpages_b2b_leads_v1";
  const KEYS_KEY = "inkclone_ghpages_api_keys_v1";
  const PROMO_WINDOW = 24 * 3600;
  let SEEDS_CACHE = null;

  // Sleek "Desktop Client Required" Modal for heavy local AI/PDF features on the static official website
  function openDesktopRequiredModal(featureTitle = "完整离线 AI / PDF 引擎", featureDesc = "") {
    let modal = document.getElementById("gh-desktop-required-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "gh-desktop-required-modal";
      modal.className = "fixed inset-0 z-[120] hidden items-center justify-center p-4 bg-black/55 backdrop-blur-xs";
      modal.innerHTML = `
        <div class="surface-card rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border-2 relative" style="border-color: var(--accent-vermilion);">
          <button type="button" id="gh-dr-close" class="absolute top-4 right-4 w-8 h-8 rounded-full btn-ghost text-sm font-bold">✕</button>
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white" style="background:var(--accent-vermilion);">v4.4 GPU 神经克隆版 · 客户端专属</span>
            <span class="text-xs font-semibold text-muted">需下载桌面客户端体验</span>
          </div>
          <h3 id="gh-dr-title" class="font-serif-cn text-xl font-bold leading-snug">下载客户端解锁完整功能</h3>
          <p id="gh-dr-desc" class="text-xs sm:text-sm text-muted leading-relaxed"></p>

          <div class="rounded-2xl p-3.5 space-y-1.5 text-xs subtle-box">
            <div class="font-bold text-main mb-1">💻 墨迹智仿 v4.4.0 桌面客户端内置完整引擎：</div>
            <div>✅ <strong>FontDiffuser RTX 神经字迹克隆</strong>：真实学习个人笔迹，100% 纯简体零繁体</div>
            <div>✅ <strong>一键导出专属紧凑手写字体 (.TTF)</strong>：按墨迹宽度比例裁剪字距，双击可安装到系统</div>
            <div>✅ <strong>PDF 打印体一键换手写</strong>：100% 保留原有插图、表格边框与排版</div>
            <div>✅ <strong>100% 本地离线运行</strong>：内置 5 视角 RapidOCR 与 OpenCV 矫正，隐私笔迹永不上云</div>
          </div>

          <div class="space-y-2 pt-1">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a href="${RELEASE_EXE_URL}" class="py-3 px-3 rounded-xl btn-vermilion text-xs font-bold text-center shadow-md">
                💻 Windows v4.4 安装包 (.exe · ${INSTALLER_SIZE_MB} MB)
              </a>
              <a href="${RELEASE_MAC_URL}" class="py-3 px-3 rounded-xl text-xs font-bold text-center text-white shadow-md" style="background:#1D1D1F;">
                🍎 macOS M芯片 v4.3 (.dmg · ${MACOS_SIZE_MB} MB)
              </a>
            </div>
            <a href="${RELEASE_PAGE_URL}" target="_blank" class="block w-full py-2 px-4 rounded-xl btn-ghost text-xs font-semibold text-center">
              查看 v4.4.0 完整版本说明与安装指引
            </a>
          </div>
          <div class="text-[11px] text-center text-muted">
            当前版本 <strong>v4.4.0 GPU 神经克隆版</strong> · 支持 Windows 10/11 (x64) 与 macOS Apple Silicon (M1–M4) · 原创：岁月在天河
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector("#gh-dr-close").onclick = () => {
        modal.classList.add("hidden");
        modal.classList.remove("flex");
      };
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          modal.classList.add("hidden");
          modal.classList.remove("flex");
        }
      });
    }

    document.getElementById("gh-dr-title").textContent = `${featureTitle} — 需下载客户端体验`;
    document.getElementById("gh-dr-desc").textContent =
      featureDesc ||
      "为了保护您的手写隐私并提供毫秒级本地算力，该功能已深度集成在 Windows 独立桌面客户端中，网页端仅提供基础在线预览与沙盒体验。";
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }
  window.openDesktopRequiredModal = openDesktopRequiredModal;

  const ENTITLEMENTS = {
    free: {
      max_glyph_bank: 10, max_text_chars: 80, allow_ocr: false, allow_sheet_import: false,
      allow_style_learn: false, allow_all_papers_pens: false, allow_seal: false,
      allow_export_hd: false, allow_json_backup: false, allow_backend_synth: false,
      allow_latex: false, allow_lighting: false, allow_svg: false, allow_server_export: false,
      preview_watermark: true
    },
    pro: {
      max_glyph_bank: 9999, max_text_chars: 50000, allow_ocr: true, allow_sheet_import: true,
      allow_style_learn: true, allow_all_papers_pens: true, allow_seal: true,
      allow_export_hd: true, allow_json_backup: true, allow_backend_synth: true,
      allow_latex: true, allow_lighting: true, allow_svg: true, allow_server_export: true,
      preview_watermark: false
    }
  };

  const REDEEM_MAP = { INK249: "creator", INK99: "creator", INKPRO: "pro_month", INKYEAR: "pro_year", INKFREE: "free" };

  function loadMem() {
    const now = Math.floor(Date.now() / 1000);
    try {
      const d = JSON.parse(localStorage.getItem(MEM_KEY) || "null");
      if (d && d.promo_started_at) return d;
    } catch (_) {}
    const init = { plan_id: "free", tier: "free", activated_at: 0, expires_at: 0, promo_started_at: now, orders: [] };
    localStorage.setItem(MEM_KEY, JSON.stringify(init));
    return init;
  }

  function saveMem(st) {
    localStorage.setItem(MEM_KEY, JSON.stringify(st));
  }

  function buildMemResponse() {
    const st = loadMem();
    const now = Math.floor(Date.now() / 1000);
    const rem = Math.max(0, (st.promo_started_at + PROMO_WINDOW) - now);
    const promoActive = rem > 0;
    const creatorPrice = promoActive ? 24.9 : 199.0;
    const isLifetime = st.plan_id === "creator";
    const isPro = st.tier === "pro" || isLifetime;
    const names = { free: "免费体验版", creator: "终身全能 Pro 版", pro_month: "全能会员 Pro（月卡）", pro_year: "全能会员 Pro（年卡）" };
    const vals = { free: "永久免费", creator: "99年365天（永久 Pro 会员）", pro_month: "30天", pro_year: "365天" };
    const prices = { free: 0, creator: creatorPrice, pro_month: 6.8, pro_year: 29.9 };
    return {
      plan_id: st.plan_id,
      tier: isPro ? "pro" : "free",
      is_lifetime: isLifetime,
      plan_name: names[st.plan_id] || "免费体验版",
      validity_label: vals[st.plan_id] || "永久免费",
      can_purchase_subscription: !isLifetime,
      price_rmb: prices[st.plan_id] ?? 0,
      promo_active: promoActive,
      promo_remaining_seconds: rem,
      promo_expires_at: st.promo_started_at + PROMO_WINDOW,
      creator_live_price: creatorPrice,
      creator_regular_price: 199.0,
      entitlements: isPro ? ENTITLEMENTS.pro : ENTITLEMENTS.free,
      recent_orders: st.orders || []
    };
  }

  function jsonRes(obj, status = 200) {
    return new Response(JSON.stringify(obj), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async function staticAwareFetch(input, init = {}) {
    const urlStr = typeof input === "string" ? input : (input && input.url ? input.url : "");
    if (!urlStr.startsWith("/api/")) {
      return nativeFetch(input, init);
    }

    const u = new URL(urlStr, window.location.origin);
    const path = u.pathname;
    const method = (init.method || "GET").toUpperCase();

    if (path === "/api/system/status") {
      return jsonRes({
        app: "墨迹智仿 · InkClone AI 官方网站（v4.4 GPU 神经克隆版）",
        version: "4.4-Web",
        runtime: {
          cuda_available: false,
          gpu_name: "Web 官网轻享版",
          vram_gb: 0,
          fontdiffuser_weights_ready: false,
          ocr_ready: true,
          default_engine: "web_canvas"
        },
        membership: buildMemResponse()
      });
    }

    if (path === "/api/download/windows-client/info") {
      return jsonRes({
        available: true,
        version: "4.4.0-GPU",
        filename: INSTALLER_FILENAME,
        size_mb: INSTALLER_SIZE_MB,
        sha256_short: "RELEASE-v4.4.0",
        download_url: RELEASE_EXE_URL,
        installer: {
          filename: INSTALLER_FILENAME,
          size_mb: INSTALLER_SIZE_MB,
          sha256_short: "RELEASE-v4.4.0",
          download_url: RELEASE_EXE_URL
        },
        macos: {
          filename: MACOS_FILENAME,
          size_mb: MACOS_SIZE_MB,
          sha256_short: "ARM64-v4.3.0",
          download_url: RELEASE_MAC_URL
        },
        portable: null,
        requirements: "Windows 10/11 (64位 · v4.4.0 GPU神经克隆版) & macOS 12+ Apple Silicon (v4.3.0)"
      });
    }

    if (path === "/api/seeds") {
      if (!SEEDS_CACHE) {
        const r = await nativeFetch("./static/seeds_static.json");
        SEEDS_CACHE = await r.json();
      }
      const tier = u.searchParams.get("tier") || "36";
      return jsonRes(SEEDS_CACHE[tier] || SEEDS_CACHE["36"]);
    }

    if (path === "/api/membership/status") {
      return jsonRes(buildMemResponse());
    }

    if (path === "/api/membership/reset" && method === "POST") {
      const st = loadMem();
      st.plan_id = "free"; st.tier = "free"; st.activated_at = 0; st.expires_at = 0;
      saveMem(st);
      return jsonRes(buildMemResponse());
    }

    if (path === "/api/membership/checkout" && method === "POST") {
      const body = JSON.parse(init.body || "{}");
      const st = loadMem();
      let planId = body.plan_id;
      if (body.redeem_code) {
        const code = String(body.redeem_code).trim().toUpperCase();
        if (!REDEEM_MAP[code]) return jsonRes({ detail: "无效的体验码（可用：INK249 / INKPRO / INKYEAR / INKFREE）" }, 400);
        planId = REDEEM_MAP[code];
      }
      if (st.plan_id === "creator" && planId !== "free") {
        return jsonRes({ detail: "您已是终身永久 Pro 会员（有效期 99年365天），已包含全部功能，无需且无法再购买月卡或年卡。" }, 400);
      }
      if (planId === "free") {
        st.plan_id = "free"; st.tier = "free";
      } else {
        st.plan_id = planId;
        st.tier = "pro";
        st.activated_at = Math.floor(Date.now() / 1000);
      }
      saveMem(st);
      return jsonRes(buildMemResponse());
    }

    if (path === "/api/b2b/leads") {
      const list = JSON.parse(localStorage.getItem(LEADS_KEY) || "[]");
      if (method === "GET") return jsonRes({ leads: list });
      if (method === "POST") {
        const b = JSON.parse(init.body || "{}");
        const lead = {
          lead_id: "LEAD_" + Math.random().toString(16).slice(2, 10).toUpperCase(),
          title: b.title || "官网商务咨询",
          company_name: b.company_name || "",
          contact: b.contact || "",
          notes: b.notes || "",
          status: "已登记(本地)",
          created_at: Math.floor(Date.now() / 1000)
        };
        list.unshift(lead);
        localStorage.setItem(LEADS_KEY, JSON.stringify(list));
        return jsonRes({ saved: true, lead });
      }
    }

    if (path.startsWith("/api/b2b/leads/") && method === "DELETE") {
      const id = path.split("/").pop();
      const list = JSON.parse(localStorage.getItem(LEADS_KEY) || "[]").filter(x => x.lead_id !== id);
      localStorage.setItem(LEADS_KEY, JSON.stringify(list));
      return jsonRes({ deleted: true });
    }

    if (path === "/api/b2b/keys") {
      const list = JSON.parse(localStorage.getItem(KEYS_KEY) || "[]");
      if (method === "GET") return jsonRes({ keys: list });
      if (method === "POST") {
        const b = JSON.parse(init.body || "{}");
        const key = {
          key_id: "KEY_" + Math.random().toString(16).slice(2, 10).toUpperCase(),
          name: b.name || "演示 API Key",
          token: "ik_web_demo_" + Math.random().toString(16).slice(2, 18),
          calls_used: 0,
          monthly_quota: b.monthly_quota || 1000,
          created_at: Math.floor(Date.now() / 1000)
        };
        list.unshift(key);
        localStorage.setItem(KEYS_KEY, JSON.stringify(list));
        return jsonRes({ key });
      }
    }

    if (path.startsWith("/api/b2b/keys/") && method === "DELETE") {
      const id = path.split("/").pop();
      const list = JSON.parse(localStorage.getItem(KEYS_KEY) || "[]").filter(x => x.key_id !== id);
      localStorage.setItem(KEYS_KEY, JSON.stringify(list));
      return jsonRes({ revoked: true });
    }

    // Desktop-exclusive heavy engines: pop up sleek download guide instead of silent failure!
    const featureNames = {
      "/api/pdf/replace-handwriting": "PDF 打印体一键替换手写体",
      "/api/pdf/recognize-handwriting": "PDF 手写文档识别与切字建库",
      "/api/render/export-pdf": "多页高清 PDF 手写文稿导出",
      "/api/ocr/": "5 视角 TTA 离线高精度手写识字",
      "/api/cv/": "OpenCV 四角锚点透视矫正",
      "/api/profiles/from-sheet": "A4 拍照手写采样表自动建库",
      "/api/glyphs/synthesize-batch": "FontDiffuser GPU 神经字迹克隆",
      "/api/render": "后端高清渲染与 CRC32 隐形水印",
      "/api/b2b/batch-cards": "B 端批量手写感谢卡 ZIP 生产"
    };
    if (path.endsWith("/export-ttf")) {
      openDesktopRequiredModal("专属个人紧凑手写字体 (.TTF) 导出");
      return jsonRes({ detail: "专属个人紧凑手写字体 (.TTF) 导出需要下载 Windows 桌面客户端（v4.4.0）后离线体验！" }, 503);
    }
    let matchedName = "离线高精度 AI / PDF 桌面引擎";
    for (const [prefix, label] of Object.entries(featureNames)) {
      if (path.startsWith(prefix)) { matchedName = label; break; }
    }
    openDesktopRequiredModal(matchedName);
    return jsonRes({
      detail: `${matchedName} 需要下载 Windows 桌面客户端（v4.4.0 GPU 神经克隆版）后离线体验！`
    }, 503);
  };

  window.addEventListener("load", () => {
    setTimeout(() => {
      const pill = document.getElementById("backend-status-pill");
      if (pill) {
        pill.innerHTML = `<span class="w-2 h-2 rounded-full shrink-0" style="background:var(--accent-emerald);"></span><span>官网 v4.4 GPU版</span>`;
        pill.title = "当前为网页轻享官网，点击下载 Windows v4.4.0 客户端解锁 FontDiffuser 神经克隆、专属 TTF 导出与 PDF 换手写";
      }

      // Add a clear client-exclusive notice bar at the top of Stage 4 on the static website
      const stage4 = document.getElementById("stage-4");
      if (stage4 && !document.getElementById("gh-stage4-banner")) {
        const banner = document.createElement("div");
        banner.id = "gh-stage4-banner";
        banner.className = "rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 border";
        banner.style.cssText = "background:rgba(184,59,42,0.08);border-color:rgba(184,59,42,0.32);";
        banner.innerHTML = `
          <div class="text-xs leading-relaxed">
            <strong style="color:var(--accent-vermilion);">💻 桌面客户端专属功能区（v4.4.0 GPU 神经克隆版）</strong>：
            FontDiffuser 个人真迹神经克隆、专属紧凑 .TTF 字库导出、PDF 打印体一键换手写与 PDF 识字建库需在本地离线引擎运行，请下载客户端体验完整能力！
          </div>
          <div class="flex items-center gap-2 shrink-0 flex-wrap">
            <a href="${RELEASE_EXE_URL}" class="px-3.5 py-2 rounded-xl btn-vermilion text-xs font-bold shadow-xs">
              💻 Windows v4.4
            </a>
            <a href="${RELEASE_MAC_URL}" class="px-3.5 py-2 rounded-xl text-xs font-bold text-white shadow-xs" style="background:#1D1D1F;">
              🍎 macOS M芯片 v4.3
            </a>
          </div>
        `;
        stage4.insertBefore(banner, stage4.firstChild);
      }

      // Footer copyright & beta notice
      const footers = document.querySelectorAll("footer");
      if (footers.length) {
        const f = footers[footers.length - 1];
        const notice = document.createElement("div");
        notice.className = "mt-4 pt-4 border-t text-center text-xs text-muted";
        notice.style.borderColor = "var(--border-ink)";
        notice.innerHTML = `© 2026 <strong style="color:var(--text-main);">岁月在天河 (<a href="https://github.com/1752370874-blip" target="_blank" class="underline">@1752370874-blip</a>)</strong> 原创作品 · All Rights Reserved · 当前版本 v4.4.0 GPU 神经克隆版 · 未经原作者书面许可严禁窃取内部代码 · <a href="${RELEASE_PAGE_URL}" target="_blank" class="underline font-semibold" style="color:var(--accent-vermilion);">下载 Windows v4.4.0 客户端</a>`;
        f.appendChild(notice);
      }

      const cardPdf = document.getElementById("seed-card-dl-pdf");
      if (cardPdf) {
        cardPdf.removeAttribute("href");
        cardPdf.style.cursor = "pointer";
        cardPdf.textContent = "⬇ 下载高清 A4 采样纸 (PNG)";
        cardPdf.onclick = (e) => { e.preventDefault(); if (typeof downloadA4Sheet === "function") downloadA4Sheet(); };
      }
    }, 400);
  });
})();

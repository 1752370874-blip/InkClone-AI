/**
 * GitHub Pages Static Official Website Adapter for 墨迹智仿 InkClone AI
 * Original Work © 2026 岁月在天河 (@1752370874-blip). All Rights Reserved.
 */
(function initGitHubPagesAdapter() {
  const RELEASE_EXE_URL = "https://github.com/1752370874-blip/InkClone-AI/releases/download/v4.2.0/InkCloneAI_Setup_v4.2.exe";
  const RELEASE_PAGE_URL = "https://github.com/1752370874-blip/InkClone-AI/releases/tag/v4.2.0";
  const MEM_KEY = "inkclone_ghpages_membership_v42";
  const LEADS_KEY = "inkclone_ghpages_b2b_leads_v1";
  const KEYS_KEY = "inkclone_ghpages_api_keys_v1";
  const PROMO_WINDOW = 24 * 3600;
  let SEEDS_CACHE = null;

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
        app: "墨迹智仿 · InkClone AI 官方网页版",
        version: "4.2-Web",
        runtime: {
          cuda_available: false,
          gpu_name: "Web 官方网站",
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
        version: "4.2.0",
        filename: "InkCloneAI_Setup_v4.2.exe",
        size_mb: 108.7,
        sha256_short: "GITHUB-RELEASE",
        download_url: RELEASE_EXE_URL,
        installer: {
          filename: "InkCloneAI_Setup_v4.2.exe",
          size_mb: 108.7,
          sha256_short: "RELEASE-v4.2.0",
          download_url: RELEASE_EXE_URL
        },
        portable: null,
        requirements: "Windows 10 / 11 (64位) · 选目录一键安装 · 100% 离线内置高精度 OCR 与桌面 UI"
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

    // Desktop-only heavy compute APIs gracefully guide users to download the Windows Installer!
    return jsonRes({
      detail: "该离线高精度计算（5视角 TTA OCR / OpenCV 四角矫正 / GPU 风格迁移 / B端批量 ZIP）由本地原生引擎驱动，请下载安装 Windows 客户端（108.7 MB，100% 离线运行）完整体验！"
    }, 503);
  };

  // Ensure direct download anchors & A4 sheet previews work cleanly on static GitHub Pages
  window.addEventListener("load", () => {
    setTimeout(() => {
      const pill = document.getElementById("backend-status-pill");
      if (pill) {
        pill.innerHTML = `<span class="w-2 h-2 rounded-full shrink-0" style="background:var(--accent-emerald);"></span><span>官方在线体验版</span>`;
        pill.title = "墨迹智仿 InkClone AI 官方网站（离线高精度 OCR 与桌面工作台请下载 Windows 客户端）";
      }
      // Update copyright footer notice clearly
      const footers = document.querySelectorAll("footer");
      if (footers.length) {
        const f = footers[footers.length - 1];
        const notice = document.createElement("div");
        notice.className = "mt-4 pt-4 border-t text-center text-xs text-muted";
        notice.style.borderColor = "var(--border-ink)";
        notice.innerHTML = `© 2026 <strong style="color:var(--text-main);">岁月在天河 (<a href="https://github.com/1752370874-blip" target="_blank" class="underline">@1752370874-blip</a>)</strong> 原创作品 · All Rights Reserved · 未经原作者书面许可，严禁窃取、反编译或商用内部代码 · <a href="${RELEASE_PAGE_URL}" target="_blank" class="underline font-semibold" style="color:var(--accent-vermilion);">下载 Windows v4.2 安装包</a>`;
        f.appendChild(notice);
      }
      // Rewrite local PDF sheet download links on static page to built-in canvas A4 generator
      const cardPdf = document.getElementById("seed-card-dl-pdf");
      if (cardPdf) {
        cardPdf.removeAttribute("href");
        cardPdf.style.cursor = "pointer";
        cardPdf.textContent = "⬇ 下载高清 A4 采样纸 (PNG)";
        cardPdf.onclick = (e) => { e.preventDefault(); if (typeof downloadA4Sheet === "function") downloadA4Sheet(); };
      }
    }, 350);
  });
})();

/**
 * InkClone AI Real Membership Entitlement Enforcement & RMB Checkout Center
 * Connects to /api/membership/* so pricing plans genuinely gate web & backend capabilities.
 */
(function initMembershipSystem() {
  const MEM = {
    plan_id: 'free',
    tier: 'free',
    is_lifetime: false,
    plan_name: '免费体验版',
    validity_label: '永久免费',
    entitlements: {
      max_glyph_bank: 10,
      max_text_chars: 80,
      allow_ocr: false,
      allow_sheet_import: false,
      allow_style_learn: false,
      allow_all_papers_pens: false,
      allow_seal: false,
      allow_export_hd: false,
      allow_json_backup: false,
      allow_backend_synth: false,
      allow_latex: false,
      allow_lighting: false,
      allow_svg: false,
      allow_server_export: false,
      preview_watermark: true,
    },
    recent_orders: [],
    promo_active: true,
    promo_expires_at: Math.floor(Date.now() / 1000) + 86400,
    creator_live_price: 24.9,
    creator_regular_price: 199.0,
    selectedCheckoutPlan: 'creator',
    payMethod: 'wechat',
  };

  window.MEMBERSHIP_STATE = MEM;

  function getCreatorPriceStr() {
    return `¥${Number(MEM.creator_live_price || 24.9).toFixed(1)}`;
  }

  function formatCountdown(sec) {
    const s = Math.max(0, Math.floor(sec));
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  function getPlanMeta(planId) {
    const cPrice = getCreatorPriceStr();
    const promoNote = MEM.promo_active ? '24h 限时 1.25 折（立省 ¥174.1，超时恢复常规价 ¥199）' : '常规终生买断价 ¥199';
    const map = {
      creator: {
        id: 'creator',
        name: '终身全能 Pro 版（永久买断）',
        price: cPrice,
        orig: '¥199',
        desc: `${promoNote} · 有效期 99年365天，永久解锁 Pro 全部功能（36/64/100字建模、5视角TTA识字、GPU风格合成、LaTeX公式、光影、印章、2x无水印PNG与矢量SVG）`,
      },
      pro_month: {
        id: 'pro_month',
        name: '全能会员 Pro（月卡）',
        price: '¥6.8',
        orig: '¥12.0',
        desc: '包含建档版全部权益 + Python/GPU 后端风格合成、LaTeX 公式、手机实拍光影、矢量 SVG 与 CRC32 导出',
      },
      pro_year: {
        id: 'pro_year',
        name: '全能会员 Pro（年卡）',
        price: '¥29.9',
        orig: '¥81.6',
        desc: '仅比限时买断多 ¥5！全年畅享全部 Pro 高级功能、GPU 风格合成、LaTeX 数学公式与写字机 SVG 导出',
      },
    };
    return map[planId] || map.creator;
  }

  function hasPerm(key) {
    return Boolean(MEM.entitlements && MEM.entitlements[key]);
  }

  function requirePerm(key, featureLabel, recommendedPlan = null) {
    if (hasPerm(key)) return true;
    const proOnly = new Set(['allow_backend_synth', 'allow_latex', 'allow_lighting', 'allow_svg', 'allow_server_export']);
    const plan = recommendedPlan || (proOnly.has(key) ? 'pro_month' : 'creator');
    openMembershipModal(plan, featureLabel);
    return false;
  }

  window.requireMembershipPerm = requirePerm;

  // 1. Fetch real membership status from backend
  async function syncMembershipFromServer() {
    try {
      const res = await fetch('/api/membership/status');
      if (!res.ok) return;
      const data = await res.json();
      applyMembershipPayload(data);
    } catch (_) {}
  }

  function applyMembershipPayload(data) {
    MEM.plan_id = data.plan_id || 'free';
    MEM.tier = data.tier || 'free';
    MEM.is_lifetime = Boolean(data.is_lifetime);
    MEM.plan_name = data.plan_name || '免费体验版';
    MEM.validity_label = data.validity_label || '永久免费';
    MEM.entitlements = { ...MEM.entitlements, ...(data.entitlements || {}) };
    MEM.recent_orders = data.recent_orders || [];
    if (typeof data.promo_active === 'boolean') MEM.promo_active = data.promo_active;
    if (data.promo_expires_at) MEM.promo_expires_at = data.promo_expires_at;
    if (data.creator_live_price) MEM.creator_live_price = data.creator_live_price;
    if (data.creator_regular_price) MEM.creator_regular_price = data.creator_regular_price;

    // Enforce free-tier defaults when downgraded to free
    if (!hasPerm('allow_seal') && state.seal) {
      state.seal.enabled = false;
      const sealCb = document.getElementById('toggle-seal');
      if (sealCb) sealCb.checked = false;
    }
    if (!hasPerm('allow_lighting')) {
      const lightCb = document.getElementById('toggle-lighting');
      if (lightCb) lightCb.checked = false;
    }
    if (!hasPerm('allow_backend_synth') && window.BACKEND_STATE) {
      window.BACKEND_STATE.useBackendSynth = false;
      const synthCb = document.getElementById('toggle-backend-synth');
      if (synthCb) synthCb.checked = false;
    }
    if (!hasPerm('allow_all_papers_pens')) {
      if (state.paperType !== 'lined' && state.paperType !== 'blank') setPaper('lined', false);
      if (state.penType !== 'gel') setPen('gel', false);
    }

    updateMembershipUI();
    if (typeof renderStudio === 'function' && state.appView === 'studio' && state.currentStage === 3) {
      renderStudio();
    }
  }

  // 2. Inject Topbar Membership Pill + Stage 3 Free Limit Banner + Lock Badges
  function injectMembershipPill() {
    const rightActions = document.getElementById('header-enter-studio-btn')?.parentElement;
    if (!rightActions || document.getElementById('membership-status-pill')) return;
    const btn = document.createElement('button');
    btn.id = 'membership-status-pill';
    btn.className = 'px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shrink-0';
    btn.onclick = () => openMembershipModal(MEM.tier === 'free' ? 'creator' : 'pro_month');
    rightActions.insertBefore(btn, rightActions.firstChild);
  }

  function injectStudioFreeBanner() {
    const stage3 = document.getElementById('stage-3');
    if (!stage3 || document.getElementById('free-tier-studio-banner')) return;
    const bar = document.createElement('div');
    bar.id = 'free-tier-studio-banner';
    bar.className = 'hidden rounded-xl px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 border';
    bar.style.background = 'rgba(184,59,42,0.07)';
    bar.style.borderColor = 'var(--accent-vermilion)';
    bar.innerHTML = `
      <div class="flex items-center gap-2">
        <span>🔒</span>
        <span><strong>当前为免费体验版：</strong>纸面排版限 <strong>80 字</strong>内预览且带体验水印；高清导出、多纸笔、印章、AI 识字与 GPU 合成需开通会员。</span>
      </div>
      <div class="flex items-center gap-2">
        <button id="free-banner-creator-btn" onclick="openMembershipModal('creator')" class="px-3 py-1 rounded-lg btn-vermilion text-xs font-bold">¥24.9 限时买断（24h）</button>
        <button onclick="openMembershipModal('pro_year')" class="px-3 py-1 rounded-lg btn-ink text-xs font-bold">¥29.9 Pro年卡</button>
      </div>
    `;
    stage3.insertBefore(bar, stage3.firstChild);
  }

  function setButtonLockStyle(el, locked, badgeText) {
    if (!el) return;
    const oldBadge = el.querySelector('.mem-lock-tag');
    if (oldBadge) oldBadge.remove();
    el.style.opacity = locked ? '0.88' : '';
    if (locked) {
      const isSolidBtn =
        el.classList.contains('btn-vermilion') ||
        el.classList.contains('btn-ink') ||
        el.classList.contains('btn-emerald');
      const span = document.createElement('span');
      span.className = 'mem-lock-tag ml-1 px-1.5 py-0.2 rounded text-[9px] font-bold whitespace-nowrap';
      span.style.background = isSolidBtn ? 'rgba(255,255,255,0.24)' : 'rgba(184,59,42,0.14)';
      span.style.color = isSolidBtn ? '#FFFFFF' : 'var(--accent-vermilion)';
      span.textContent = badgeText;
      el.appendChild(span);
    }
  }

  function updateMembershipUI() {
    injectMembershipPill();
    injectStudioFreeBanner();

    // Update topbar pill
    const pill = document.getElementById('membership-status-pill');
    if (pill) {
      if (MEM.is_lifetime) {
        pill.style.background = 'linear-gradient(135deg, #B83B2A, #D97706)';
        pill.style.color = '#fff';
        pill.style.border = 'none';
        pill.className = 'px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all shrink-0 whitespace-nowrap';
        pill.innerHTML = `<span>👑</span><span>永久 Pro</span><span class="hidden 2xl:inline opacity-90">· 99年365天</span>`;
        pill.title = '终身全能 Pro 会员 · 有效期：99年365天（已解锁全部功能）';
      } else if (MEM.tier === 'pro') {
        pill.style.background = 'linear-gradient(135deg, #223A59, #1B7A5A)';
        pill.style.color = '#fff';
        pill.style.border = 'none';
        pill.className = 'px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all shrink-0 whitespace-nowrap';
        pill.innerHTML = `<span>💎</span><span>Pro 会员</span>`;
        pill.title = `${MEM.plan_name} · 有效期：${MEM.validity_label}`;
      } else {
        pill.style.background = 'rgba(184,59,42,0.1)';
        pill.style.color = 'var(--accent-vermilion)';
        pill.style.border = '1px solid var(--accent-vermilion)';
        pill.className = 'px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all shrink-0 whitespace-nowrap';
        pill.innerHTML = `<span>🔒</span><span>免费版</span><span class="hidden sm:inline">·${getCreatorPriceStr()}</span>`;
        pill.title = '点击开通终身永久 Pro 会员或月/年卡';
      }
    }

    // Update free banner & landing page creator price dynamically (24h promo vs ¥49.9 regular)
    const freeBar = document.getElementById('free-tier-studio-banner');
    if (freeBar) freeBar.classList.toggle('hidden', MEM.tier !== 'free');
    const freeCreatorBtn = document.getElementById('free-banner-creator-btn');
    if (freeCreatorBtn) {
      freeCreatorBtn.textContent = MEM.promo_active ? `${getCreatorPriceStr()} 限时买断(24h)` : `${getCreatorPriceStr()} 常规买断`;
    }

    const cardPriceEl = document.getElementById('creator-card-price');
    const cardOrigEl = document.getElementById('creator-card-orig');
    const cardSaveEl = document.getElementById('creator-save-pill');
    const cardRibbon = document.getElementById('creator-promo-ribbon');
    const cardCountdown = document.getElementById('creator-countdown-box');
    if (cardPriceEl) cardPriceEl.textContent = MEM.promo_active ? Number(MEM.creator_live_price).toFixed(1) : '199';
    if (cardOrigEl) cardOrigEl.classList.toggle('hidden', !MEM.promo_active);
    if (cardSaveEl) cardSaveEl.classList.toggle('hidden', !MEM.promo_active);
    if (cardRibbon) {
      cardRibbon.textContent = MEM.promo_active ? '🔥 24h 限时 1.25 折 · 立省 ¥174.1' : '常规终生买断版 · 永久有效';
    }
    if (cardCountdown) {
      if (!MEM.promo_active) {
        cardCountdown.innerHTML = `<span class="font-semibold">⏰ 24小时限时特惠已结束，已恢复常规终生价 ¥199</span>`;
      }
    }

    // Update pricing card active indicators & disable monthly/yearly purchase for Lifetime Pro members!
    const ctaCreator = document.querySelector('[data-plan-cta="creator"]');
    const ctaProM = document.querySelector('[data-plan-cta="pro_month"]');
    const ctaProY = document.querySelector('[data-plan-cta="pro_year"]');
    if (ctaCreator) {
      if (MEM.is_lifetime) {
        ctaCreator.textContent = '✓ 已尊享永久 Pro（99年365天）';
        ctaCreator.disabled = true;
        ctaCreator.style.opacity = '0.78';
        ctaCreator.style.cursor = 'not-allowed';
      } else {
        ctaCreator.disabled = false;
        ctaCreator.style.opacity = '';
        ctaCreator.style.cursor = 'pointer';
        ctaCreator.textContent = MEM.promo_active
          ? `${getCreatorPriceStr()} 抢购永久 Pro（原价 ¥199）→`
          : '¥199 常规价永久 Pro 买断 →';
      }
    }
    if (ctaProM) {
      if (MEM.is_lifetime) {
        ctaProM.textContent = '已是永久 Pro · 无需购买';
        ctaProM.disabled = true;
        ctaProM.style.opacity = '0.48';
        ctaProM.style.cursor = 'not-allowed';
      } else {
        ctaProM.disabled = false;
        ctaProM.style.opacity = '';
        ctaProM.style.cursor = 'pointer';
        ctaProM.textContent = MEM.plan_id === 'pro_month' ? '✓ 月卡生效中' : '¥6.8 / 月开通';
      }
    }
    if (ctaProY) {
      if (MEM.is_lifetime) {
        ctaProY.textContent = '已是永久 Pro · 无需购买';
        ctaProY.disabled = true;
        ctaProY.style.opacity = '0.48';
        ctaProY.style.cursor = 'not-allowed';
      } else {
        ctaProY.disabled = false;
        ctaProY.style.opacity = '';
        ctaProY.style.cursor = 'pointer';
        ctaProY.textContent = MEM.plan_id === 'pro_year' ? '✓ 年卡生效中' : '¥29.9 / 年卡';
      }
    }

    // Visual lock badges on studio buttons
    const cTag = `🔒${getCreatorPriceStr()}`;
    setButtonLockStyle(document.getElementById('btn-batch-ocr'), !hasPerm('allow_ocr'), cTag);
    setButtonLockStyle(document.getElementById('btn-opencv-rectify'), !hasPerm('allow_sheet_import'), cTag);
    setButtonLockStyle(document.getElementById('btn-demo-fill-36'), !hasPerm('allow_sheet_import'), cTag);
    setButtonLockStyle(document.getElementById('btn-cv-ai-learn'), !hasPerm('allow_style_learn'), cTag);
    setButtonLockStyle(document.querySelector('button[onclick="exportCurrentPNG()"]'), !hasPerm('allow_export_hd'), cTag);
    setButtonLockStyle(document.querySelector('button[onclick="window.print()"]'), !hasPerm('allow_export_hd'), cTag);
    setButtonLockStyle(document.querySelector('button[onclick="exportVectorSVG()"]'), !hasPerm('allow_svg'), '🔒Pro');
    setButtonLockStyle(document.getElementById('btn-backend-export'), !hasPerm('allow_server_export'), '🔒Pro');
    setButtonLockStyle(document.getElementById('paper-grid'), !hasPerm('allow_all_papers_pens'), '🔒');
    setButtonLockStyle(document.getElementById('paper-vintage'), !hasPerm('allow_all_papers_pens'), '🔒');
    setButtonLockStyle(document.getElementById('pen-fountain'), !hasPerm('allow_all_papers_pens'), '🔒');
    setButtonLockStyle(document.getElementById('pen-pencil'), !hasPerm('allow_all_papers_pens'), '🔒');

    // Update modal active header & lifetime lock state if open
    const activeBadge = document.getElementById('mem-current-status-text');
    if (activeBadge) {
      activeBadge.textContent = `当前身份：${MEM.plan_name} · 有效期：${MEM.validity_label}`;
    }
    syncCheckoutModalLifetimeState();
  }

  function syncCheckoutModalLifetimeState() {
    const lifetimeBanner = document.getElementById('mem-lifetime-owned-banner');
    const checkoutBox = document.getElementById('mem-checkout-cashier-box');
    const planCards = document.getElementById('mem-plan-cards');
    const planDesc = document.getElementById('mem-plan-desc');
    if (!lifetimeBanner || !checkoutBox || !planCards) return;

    if (MEM.is_lifetime) {
      lifetimeBanner.classList.remove('hidden');
      checkoutBox.classList.add('hidden');
      planCards.classList.add('opacity-50', 'pointer-events-none');
      if (planDesc) planDesc.classList.add('hidden');
    } else {
      lifetimeBanner.classList.add('hidden');
      checkoutBox.classList.remove('hidden');
      planCards.classList.remove('opacity-50', 'pointer-events-none');
      if (planDesc) planDesc.classList.remove('hidden');
    }
  }

  // 3. RMB Checkout & Membership Center Modal (WeChat Pay / Alipay Simulation + Redeem Codes)
  function injectMembershipModal() {
    if (document.getElementById('membershipModal')) return;
    const modal = document.createElement('div');
    modal.id = 'membershipModal';
    modal.className = 'hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto';
    modal.innerHTML = `
      <div class="surface-card rounded-3xl max-w-2xl w-full p-5 sm:p-6 space-y-4 my-auto">
        <div class="flex items-start justify-between gap-3 border-b pb-3" style="border-color:var(--border-ink);">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-md text-[11px] font-bold text-white" style="background:var(--accent-vermilion);">墨迹智仿 · 会员中心</span>
              <span id="mem-current-status-text" class="text-xs font-semibold text-muted">当前身份：免费体验版</span>
            </div>
            <h3 class="font-serif-cn text-lg font-bold mt-1">开通亲民会员，立即解锁全部手写建模与导出权益</h3>
            <p id="mem-lock-reason" class="text-xs mt-1 hidden" style="color:var(--accent-vermilion);"></p>
          </div>
          <button id="mem-modal-close" class="w-8 h-8 rounded-xl btn-ghost text-xs font-bold shrink-0">✕</button>
        </div>

        <!-- 终身会员专属尊享提示（激活终身版后隐藏收银台，禁止再买月卡/年卡） -->
        <div id="mem-lifetime-owned-banner" class="hidden rounded-2xl p-5 border-2 text-center space-y-2" style="background:linear-gradient(135deg, rgba(184,59,42,0.08), rgba(217,119,6,0.08)); border-color:var(--accent-vermilion);">
          <div class="text-3xl">👑</div>
          <h4 class="font-serif-cn text-base sm:text-lg font-bold" style="color:var(--accent-vermilion);">您已尊享「终身全能 Pro 会员」</h4>
          <p class="text-xs font-semibold">当前有效期：<span class="font-mono px-2 py-0.5 rounded-md text-white" style="background:var(--accent-vermilion);">99年365天</span></p>
          <p class="text-xs text-muted leading-relaxed">已永久解锁全部 Pro 高阶功能（36/64/100字建模、5视角 TTA 识字、GPU 风格合成、LaTeX 公式、光影、SVG 与 CRC32 水印），系统已锁定月卡与年卡入口，防止重复付费。</p>
        </div>

        <!-- 3 套亲民人民币方案卡片（24小时买断锚点定价） -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5" id="mem-plan-cards">
          <button type="button" data-pick-plan="creator" class="mem-plan-opt text-left rounded-2xl border-2 p-3.5 space-y-1 transition-all">
            <div class="flex items-center justify-between text-[11px]">
              <span class="font-bold">终身全能 Pro</span>
              <span id="mem-modal-creator-tag" class="px-1.5 py-0.5 rounded text-[10px] font-bold text-white" style="background:var(--accent-vermilion);">1.25折</span>
            </div>
            <div class="flex items-baseline gap-1">
              <span id="mem-modal-creator-price" class="text-2xl font-serif-cn font-black" style="color:var(--accent-vermilion);">¥24.9</span>
              <span id="mem-modal-creator-orig" class="text-[11px] font-bold line-through text-muted">¥199</span>
            </div>
            <div class="text-[11px] text-muted">永久Pro(99年365天) · <span data-promo-timer class="font-mono font-bold" style="color:var(--accent-vermilion);">23:59:59</span></div>
          </button>

          <button type="button" data-pick-plan="pro_month" class="mem-plan-opt text-left rounded-2xl border-2 p-3.5 space-y-1 transition-all">
            <div class="flex items-center justify-between text-[11px]">
              <span class="font-bold">全能 Pro 月卡</span>
              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold text-white" style="background:var(--accent-ink);">全功能</span>
            </div>
            <div class="flex items-baseline gap-1">
              <span class="text-2xl font-serif-cn font-black">¥6.8</span>
              <span class="text-[11px] text-muted">/ 月</span>
            </div>
            <div class="text-[11px] text-muted">GPU合成+LaTeX+光影+SVG</div>
          </button>

          <button type="button" data-pick-plan="pro_year" class="mem-plan-opt text-left rounded-2xl border-2 p-3.5 space-y-1 transition-all">
            <div class="flex items-center justify-between text-[11px]">
              <span class="font-bold">全能 Pro 年卡</span>
              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold text-white" style="background:var(--accent-emerald);">仅多¥5</span>
            </div>
            <div class="flex items-baseline gap-1">
              <span class="text-2xl font-serif-cn font-black" style="color:var(--accent-emerald);">¥29.9</span>
              <span class="text-[11px] text-muted">/ 年</span>
            </div>
            <div class="text-[11px] text-muted">约 ¥2.49/月 · 全年全功能</div>
          </button>
        </div>

        <div id="mem-plan-desc" class="text-xs subtle-box rounded-xl px-3.5 py-2.5 text-muted"></div>

        <!-- 模拟收银台：微信支付 / 支付宝 + 二维码 + 一键模拟付款 -->
        <div id="mem-checkout-cashier-box" class="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center subtle-box rounded-2xl p-4">
          <div class="sm:col-span-5 flex flex-col items-center gap-2">
            <div class="bg-white p-2 rounded-xl border shadow-xs">
              <canvas id="memQrCanvas" width="132" height="132" class="block"></canvas>
            </div>
            <span id="mem-qr-caption" class="text-[11px] font-semibold" style="color:var(--accent-emerald);">微信扫码支付 ¥9.90 (CNY)</span>
          </div>
          <div class="sm:col-span-7 space-y-3">
            <div class="flex items-center gap-2">
              <button type="button" id="pay-tab-wechat" class="flex-1 py-2 rounded-xl text-xs font-bold border">💚 微信支付</button>
              <button type="button" id="pay-tab-alipay" class="flex-1 py-2 rounded-xl text-xs font-bold border">💙 支付宝</button>
            </div>
            <div class="flex items-baseline justify-between text-xs px-1">
              <span class="text-muted">应付金额（人民币）：</span>
              <strong id="mem-pay-amount" class="text-xl font-serif-cn font-black" style="color:var(--accent-vermilion);">¥9.90</strong>
            </div>
            <button type="button" id="btn-confirm-pay" class="w-full py-2.5 rounded-xl btn-vermilion text-xs sm:text-sm font-bold shadow-md">
              ✓ 模拟支付成功 · 立即开通生效
            </button>
            <div class="text-[10px] text-muted leading-relaxed">
              注：当前为本地演示版收银台，点击上方按钮将写入本地真实订单并立即解锁前后端全部受限接口（生产环境可直接替换为微信/支付宝官方 Native Pay 回调）。
            </div>
          </div>
        </div>

        <!-- 兑换码激活 & 测试切回免费版 -->
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t text-xs" style="border-color:var(--border-ink);">
          <div class="flex items-center gap-1.5">
            <input type="text" id="mem-redeem-input" placeholder="体验码：INK249 / INKPRO / INKYEAR" class="w-56 px-2.5 py-1.5 rounded-xl subtle-box text-xs focus:outline-none" />
            <button type="button" id="btn-redeem-code" class="px-3 py-1.5 rounded-xl btn-ink text-xs font-semibold">兑换激活</button>
          </div>
          <button type="button" id="btn-reset-free" class="text-[11px] text-muted hover:underline">切回免费体验版（测试功能锁）</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('mem-modal-close').onclick = () => modal.classList.add('hidden');
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });

    modal.querySelectorAll('.mem-plan-opt').forEach((btn) => {
      btn.addEventListener('click', () => selectCheckoutPlan(btn.dataset.pickPlan));
    });
    document.getElementById('pay-tab-wechat').onclick = () => selectPayMethod('wechat');
    document.getElementById('pay-tab-alipay').onclick = () => selectPayMethod('alipay');

    document.getElementById('btn-confirm-pay').onclick = async () => {
      const btn = document.getElementById('btn-confirm-pay');
      btn.disabled = true;
      btn.textContent = '⏳ 正在核验订单并下发权益...';
      try {
        const res = await fetch('/api/membership/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan_id: MEM.selectedCheckoutPlan, pay_method: MEM.payMethod }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || '开通失败');
        applyMembershipPayload(data);
        modal.classList.add('hidden');
        showToast(`🎉 开通成功！欢迎成为「${data.plan_name}」，对应功能已全部实时解锁`, 'success');
      } catch (err) {
        showToast(err.message, 'warn');
      } finally {
        btn.disabled = false;
        btn.textContent = '✓ 模拟支付成功 · 立即开通生效';
      }
    };

    document.getElementById('btn-redeem-code').onclick = async () => {
      const code = document.getElementById('mem-redeem-input').value.trim();
      if (!code) { showToast('请输入兑换码（如 INK99 或 INKPRO）', 'warn'); return; }
      try {
        const res = await fetch('/api/membership/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ redeem_code: code }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || '兑换失败');
        applyMembershipPayload(data);
        document.getElementById('mem-redeem-input').value = '';
        modal.classList.add('hidden');
        showToast(`✓ 兑换成功！当前身份：${data.plan_name}`, 'success');
      } catch (err) {
        showToast(err.message, 'warn');
      }
    };

    document.getElementById('btn-reset-free').onclick = async () => {
      const res = await fetch('/api/membership/reset', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        applyMembershipPayload(data);
        modal.classList.add('hidden');
        showToast('已切换回「免费体验版」，付费功能锁与体验水印已生效', 'info');
      }
    };
  }

  function drawPseudoQR(planId, method) {
    const c = document.getElementById('memQrCanvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const N = 21, cell = 6;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
    const col = method === 'wechat' ? '#07C160' : '#1677FF';
    const seedStr = `${planId}_${method}_RMB`;
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) h = Math.imul(h ^ seedStr.charCodeAt(i), 16777619);

    function drawFinder(ox, oy) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(ox * cell, oy * cell, 7 * cell, 7 * cell);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect((ox + 1) * cell, (oy + 1) * cell, 5 * cell, 5 * cell);
      ctx.fillStyle = col;
      ctx.fillRect((ox + 2) * cell, (oy + 2) * cell, 3 * cell, 3 * cell);
    }
    drawFinder(0, 0);
    drawFinder(14, 0);
    drawFinder(0, 14);

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue;
        h = Math.imul(h ^ (x * 31 + y * 17), 16777619);
        if ((h >>> 0) % 3 === 0) {
          ctx.fillStyle = '#1F2937';
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
      }
    }
    // Center payment badge
    ctx.fillStyle = col;
    ctx.fillRect(52, 52, 28, 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(method === 'wechat' ? '微' : '支', 66, 66);
  }

  function selectCheckoutPlan(planId) {
    MEM.selectedCheckoutPlan = ['creator', 'pro_month', 'pro_year'].includes(planId) ? planId : 'creator';
    const meta = getPlanMeta(MEM.selectedCheckoutPlan);
    const mp = document.getElementById('mem-modal-creator-price');
    const mo = document.getElementById('mem-modal-creator-orig');
    const mt = document.getElementById('mem-modal-creator-tag');
    if (mp) mp.textContent = getCreatorPriceStr();
    if (mo) mo.classList.toggle('hidden', !MEM.promo_active);
    if (mt) mt.textContent = MEM.promo_active ? '1.25折' : '常规价';

    document.querySelectorAll('.mem-plan-opt').forEach((b) => {
      const active = b.dataset.pickPlan === MEM.selectedCheckoutPlan;
      b.style.borderColor = active ? 'var(--accent-vermilion)' : 'var(--border-ink)';
      b.style.background = active ? 'rgba(184,59,42,0.06)' : 'var(--bg-surface)';
    });
    document.getElementById('mem-plan-desc').textContent = `权益说明：${meta.desc}`;
    document.getElementById('mem-pay-amount').textContent = `${meta.price} 元`;
    selectPayMethod(MEM.payMethod);
  }

  function selectPayMethod(method) {
    MEM.payMethod = method;
    const wBtn = document.getElementById('pay-tab-wechat');
    const aBtn = document.getElementById('pay-tab-alipay');
    if (wBtn) {
      wBtn.style.borderColor = method === 'wechat' ? '#07C160' : 'var(--border-ink)';
      wBtn.style.background = method === 'wechat' ? 'rgba(7,193,96,0.1)' : 'transparent';
    }
    if (aBtn) {
      aBtn.style.borderColor = method === 'alipay' ? '#1677FF' : 'var(--border-ink)';
      aBtn.style.background = method === 'alipay' ? 'rgba(22,119,255,0.1)' : 'transparent';
    }
    const meta = getPlanMeta(MEM.selectedCheckoutPlan);
    const cap = document.getElementById('mem-qr-caption');
    if (cap) {
      cap.textContent = `${method === 'wechat' ? '微信支付' : '支付宝'}扫码付款 ${meta.price} 元（人民币）`;
      cap.style.color = method === 'wechat' ? '#07C160' : '#1677FF';
    }
    drawPseudoQR(MEM.selectedCheckoutPlan, method);
  }

  // Live 1-second ticking 24h countdown timer across Landing Page & Checkout Modal
  function startPromoCountdownTick() {
    if (window.__promoTickHandle) clearInterval(window.__promoTickHandle);
    const tick = () => {
      const now = Math.floor(Date.now() / 1000);
      const rem = Math.max(0, (MEM.promo_expires_at || 0) - now);
      const txt = rem > 0 ? formatCountdown(rem) : '已结束';
      document.querySelectorAll('[data-promo-timer]').forEach((el) => {
        el.textContent = txt;
      });
      if (rem === 0 && MEM.promo_active) {
        MEM.promo_active = false;
        MEM.creator_live_price = MEM.creator_regular_price || 199.0;
        updateMembershipUI();
      }
    };
    tick();
    window.__promoTickHandle = setInterval(tick, 1000);
  }

  window.openMembershipModal = function openMembershipModal(planId = 'creator', reasonText = '') {
    injectMembershipModal();
    if (MEM.is_lifetime && (planId === 'pro_month' || planId === 'pro_year')) {
      showToast('您已是终身永久 Pro 会员（有效期 99年365天），无需再购买月卡或年卡！', 'info');
    }
    const reasonEl = document.getElementById('mem-lock-reason');
    if (reasonEl) {
      if (reasonText && !MEM.is_lifetime) {
        reasonEl.textContent = `🔒 「${reasonText}」为会员专属功能，请选择下方亲民方案开通后继续使用：`;
        reasonEl.classList.remove('hidden');
      } else {
        reasonEl.classList.add('hidden');
      }
    }
    document.getElementById('mem-current-status-text').textContent = `当前身份：${MEM.plan_name} · 有效期：${MEM.validity_label}`;
    selectCheckoutPlan(planId);
    syncCheckoutModalLifetimeState();
    document.getElementById('membershipModal').classList.remove('hidden');
  };

  // 4. Hook & Enforce Feature Gates Across Studio Functions!
  function installFeatureGates() {
    // Gate A: Glyph bank cap on Free tier (max 10 unique chars)
    const origAddGlyph = window.addGlyphVariantToBank;
    if (origAddGlyph) {
      window.addGlyphVariantToBank = function gatedAddGlyph(ch, v) {
        const curUnique = Object.keys(state.glyphBank || {}).length;
        if (!state.glyphBank[ch] && curUnique >= (MEM.entitlements.max_glyph_bank || 10)) {
          openMembershipModal('creator', `真迹字库超过免费版 ${MEM.entitlements.max_glyph_bank} 字上限`);
          return;
        }
        return origAddGlyph(ch, v);
      };
    }

    // Gate B: Stage 1 AI OCR (Creator+)
    const origBatchOcr = window.runBatchAIOcr;
    if (origBatchOcr) {
      window.runBatchAIOcr = async function gatedBatchOcr() {
        if (!requirePerm('allow_ocr', '5 视角 TTA 离线高精度识字与偏旁合并', 'creator')) return;
        return origBatchOcr();
      };
    }

    // Gate C: Stage 1 OpenCV Rectify & Direct A4 Sheet Upload & Demo 36 Fill (Creator+)
    const rectifyBtn = document.getElementById('btn-opencv-rectify');
    if (rectifyBtn) {
      const origClick = rectifyBtn.onclick;
      rectifyBtn.onclick = function () {
        if (!requirePerm('allow_sheet_import', 'OpenCV 四角锚点透视拉平', 'creator')) return;
        if (origClick) origClick();
      };
    }

    const demo36Btn = document.getElementById('btn-demo-fill-36');
    if (demo36Btn) {
      const clone = demo36Btn.cloneNode(true);
      demo36Btn.parentNode.replaceChild(clone, demo36Btn);
      clone.addEventListener('click', () => {
        if (!requirePerm('allow_sheet_import', '36 字完整个人建模样本导入', 'creator')) return;
        // Trigger backend demo-preset directly when entitled
        fetch('/api/profiles/demo-preset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ preset: 'xingkai_student' }),
        })
          .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
          .then(({ ok, d }) => {
            if (!ok) { openMembershipModal('creator', '36 字完整样本建模'); return; }
            Object.entries(d.rgba_glyphs || {}).forEach(([ch, url]) => {
              if (!state.glyphBank[ch]) addGlyphVariantToBank(ch, { dataUrl: url, confidence: 99, cx: 0.5, cy: 0.5, aspect: 1 });
            });
            showToast(`已成功导入 ${d.extraction.extracted_count} 个互不相同种子字！`, 'success');
            if (typeof window.runHybridCVAILearning === 'function') window.runHybridCVAILearning();
          });
      });
    }

    const directInput = document.getElementById('directSheetUploadInput');
    if (directInput) {
      directInput.addEventListener(
        'click',
        (e) => {
          if (!hasPerm('allow_sheet_import')) {
            e.preventDefault();
            openMembershipModal('creator', '拍照上传 A4 采样表自动切分入库');
          }
        },
        true
      );
    }

    // Gate D: Stage 2 CV+AI Style Learning (Creator+)
    const origLearn = window.runHybridCVAILearning;
    if (origLearn) {
      window.runHybridCVAILearning = async function gatedLearn() {
        if (!requirePerm('allow_style_learn', '个人笔迹生物特征建模与风格学习', 'creator')) return;
        return origLearn();
      };
    }

    // Gate E: Stage 3 Paper & Pen Selection (Creator+)
    const origSetPaper = window.setPaper;
    if (origSetPaper) {
      window.setPaper = function gatedSetPaper(t, r = true) {
        if ((t === 'grid' || t === 'vintage' || t === 'cornell' || t === 'letter') && !hasPerm('allow_all_papers_pens')) {
          if (r) openMembershipModal('creator', '方格纸 / 米黄宣纸等高阶纸张底纹');
          return;
        }
        return origSetPaper(t, r);
      };
    }
    const origSetPen = window.setPen;
    if (origSetPen) {
      window.setPen = function gatedSetPen(t, r = true) {
        if ((t === 'fountain' || t === 'pencil' || t === 'brush') && !hasPerm('allow_all_papers_pens')) {
          if (r) openMembershipModal('creator', '蓝黑钢笔 / 2B 铅笔材质渲染');
          return;
        }
        return origSetPen(t, r);
      };
    }

    // Gate F: Seal toggle (Creator+)
    const sealCb = document.getElementById('toggle-seal');
    if (sealCb) {
      sealCb.addEventListener(
        'change',
        (e) => {
          if (e.target.checked && !hasPerm('allow_seal')) {
            e.target.checked = false;
            state.seal.enabled = false;
            openMembershipModal('creator', '私人篆刻印章定制与拖拽');
            renderStudio();
          }
        },
        true
      );
    }

    // Gate G: Exports (2x PNG & Print -> Creator+; SVG & Backend CRC32 -> Pro)
    const origExportPng = window.exportCurrentPNG;
    if (origExportPng) {
      window.exportCurrentPNG = function gatedExportPng() {
        if (!requirePerm('allow_export_hd', '2x 超清无水印 PNG 导出', 'creator')) return;
        return origExportPng();
      };
    }
    const printBtn = document.querySelector('button[onclick="window.print()"]');
    if (printBtn) {
      printBtn.onclick = function () {
        if (!requirePerm('allow_export_hd', '高清无水印打印 / PDF 导出', 'creator')) return;
        window.print();
      };
    }
    const origExportJson = window.exportProfileJSON;
    if (origExportJson) {
      window.exportProfileJSON = function gatedExportJson() {
        if (!requirePerm('allow_json_backup', '个人字库 JSON 档案永久备份', 'creator')) return;
        return origExportJson();
      };
    }
    const origExportSvg = window.exportVectorSVG;
    if (origExportSvg) {
      window.exportVectorSVG = function gatedExportSvg() {
        if (!requirePerm('allow_svg', '矢量 SVG 导出（对接物理写字机）', 'pro_month')) return;
        return origExportSvg();
      };
    }
    const srvBtn = document.getElementById('btn-backend-export');
    if (srvBtn) {
      const origSrv = srvBtn.onclick;
      srvBtn.onclick = function () {
        if (!requirePerm('allow_server_export', '后端高精渲染与 CRC32 抗剥离数字水印导出', 'pro_month')) return;
        if (origSrv) origSrv();
      };
    }

    // Gate H: Pro Toggles (Backend GPU Synth, Camera Lighting, LaTeX Math)
    const synthCb = document.getElementById('toggle-backend-synth');
    if (synthCb) {
      synthCb.addEventListener(
        'click',
        (e) => {
          if (!hasPerm('allow_backend_synth')) {
            e.preventDefault();
            openMembershipModal('pro_month', 'Python/GPU 后端风格合成引擎');
          }
        },
        true
      );
    }
    const lightCb = document.getElementById('toggle-lighting');
    if (lightCb) {
      lightCb.addEventListener(
        'click',
        (e) => {
          if (!hasPerm('allow_lighting')) {
            e.preventDefault();
            openMembershipModal('pro_month', '手机实拍自然光影渲染');
          }
        },
        true
      );
    }
    const origInsertMath = window.insertMath;
    if (origInsertMath) {
      window.insertMath = function gatedInsertMath(sn) {
        if (!requirePerm('allow_latex', 'LaTeX 高数/物理手写公式渲染', 'pro_month')) return;
        return origInsertMath(sn);
      };
    }

    // Gate I: Text length limit (80 chars on Free) + Diagonal Preview Watermark on Canvas!
    const origOnText = window.onStudioTextInput;
    if (origOnText) {
      window.onStudioTextInput = function gatedOnText() {
        const ta = document.getElementById('studioText');
        const maxLen = MEM.entitlements.max_text_chars || 80;
        if (ta && ta.value.length > maxLen && MEM.tier === 'free') {
          ta.value = ta.value.slice(0, maxLen);
          showToast(`免费体验版限 ${maxLen} 字以内预览，${getCreatorPriceStr()} 买断建档版即可解除字数限制`, 'warn');
        }
        return origOnText();
      };
    }

    const origRenderStudio = window.renderStudio;
    if (origRenderStudio) {
      window.renderStudio = function gatedRenderStudio(targetPage = state.currentPage, customCanvas = null, exportScale = null) {
        // Enforce 80-char slice visually on free tier even for preloaded templates
        const ta = document.getElementById('studioText');
        const maxLen = MEM.entitlements.max_text_chars || 80;
        let savedFull = null;
        if (MEM.tier === 'free' && ta && ta.value.length > maxLen) {
          savedFull = ta.value;
          ta.value = savedFull.slice(0, maxLen) + `\n…（免费版仅预览前80字，开通 ${getCreatorPriceStr()} 建档版解锁全文）`;
        }
        const res = origRenderStudio(targetPage, customCanvas, exportScale);
        if (savedFull !== null && ta) {
          ta.value = savedFull;
        }

        // Stamp unmistakable free-preview diagonal watermark on canvas when on Free plan
        if (hasPerm('preview_watermark')) {
          const canvas = customCanvas || document.getElementById('studioCanvas');
          if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx.save();
            ctx.fillStyle = 'rgba(184, 59, 42, 0.13)';
            ctx.font = 'bold 26px "Noto Sans SC", sans-serif';
            ctx.textAlign = 'center';
            for (let y = 180; y < 1050; y += 220) {
              ctx.save();
              ctx.translate(397, y);
              ctx.rotate((-24 * Math.PI) / 180);
              ctx.fillText(`墨迹智仿 · 免费体验预览（${MEM.promo_active ? '24h特惠' : ''}${getCreatorPriceStr()}去水印）`, 0, 0);
              ctx.restore();
            }
            ctx.restore();
          }
        }
        return res;
      };
    }
  }

  window.addEventListener('load', () => {
    setTimeout(async () => {
      injectMembershipModal();
      installFeatureGates();
      await syncMembershipFromServer();
      startPromoCountdownTick();
    }, 160);
  });
})();

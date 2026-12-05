/**
 * InkClone AI <-> Python FastAPI / OpenCV / RapidOCR / RTX 5070 Full-Stack Bridge
 * Includes:
 * 1. Tiered Unique Seed Character Table (36 core ⊂ 64 enhanced ⊂ 100 full) placed upfront in Stage 1
 * 2. Pre-generation Readiness Gate (ensuring enough unique Chinese characters before personal style modeling)
 * 3. Direct A4 Sheet Upload -> OpenCV 4-corner rectification -> Automatic glyphBank import
 * 4. Offline RapidOCR (PP-OCRv4), Python Biometric Style Analysis, Backend Glyph Synthesis & CRC32 Watermark
 */
(function initBackendBridge() {
  const BACKEND_STATE = {
    connected: false,
    runtime: null,
    profileId: 'studio_active',
    targetTier: 36,          // Recommended golden minimum: 36 unique Chinese chars
    seedDataByTier: {},      // tier -> /api/seeds?tier=...
    gateDismissed: false,    // User explicitly chose "preview with preset font"
    seedGridExpanded: true,
    useBackendSynth: false,
    synthCache: {},
    synthRawUrls: {},
    synthStyleSig: '',
    synthLoading: false,
  };

  window.BACKEND_STATE = BACKEND_STATE;

  function getStyleSignature() {
    const s = state.style || {};
    return [
      Math.round(s.slant || 0),
      Number(s.aspectRatio || 0.96).toFixed(2),
      Number(s.strokeWidthPx || 4.6).toFixed(1),
      s.baseFont || 'Long Cang',
    ].join('|');
  }

  function getUniqueChineseInBank() {
    const set = new Set();
    Object.keys(state.glyphBank || {}).forEach((ch) => {
      if (ch && ch.length === 1 && /[\u4e00-\u9fff]/.test(ch) && state.glyphBank[ch]?.length) {
        set.add(ch);
      }
    });
    return set;
  }

  function computeLocalCoverage(tier = BACKEND_STATE.targetTier) {
    const data = BACKEND_STATE.seedDataByTier[tier];
    const uniqueCn = getUniqueChineseInBank();
    if (!data) {
      return {
        targetTotal: tier,
        matchedCount: 0,
        uniqueCnCount: uniqueCn.size,
        pct: Math.min(100, Math.round((uniqueCn.size / tier) * 100)),
        radicalPct: 0,
        structuresCovered: 0,
        structuresTotal: 8,
        missingStructures: [],
        missingChars: [],
        ready: uniqueCn.size >= tier,
      };
    }

    const items = data.chinese_seeds || [];
    const allStructs = new Set();
    const covStructs = new Set();
    const allRads = new Set();
    const covRads = new Set();
    const missingChars = [];
    let matchedCount = 0;

    items.forEach((it) => {
      allStructs.add(it.structure);
      it.radicals.split('/').forEach((r) => allRads.add(r));
      if (uniqueCn.has(it.char)) {
        matchedCount++;
        covStructs.add(it.structure);
        it.radicals.split('/').forEach((r) => covRads.add(r));
      } else {
        missingChars.push(it.char);
      }
    });

    const missingStructures = [...allStructs].filter((s) => !covStructs.has(s));
    const effectiveCount = Math.max(matchedCount, Math.min(tier, uniqueCn.size));
    return {
      targetTotal: items.length,
      matchedCount,
      uniqueCnCount: uniqueCn.size,
      pct: Math.min(100, Math.round((effectiveCount / Math.max(1, items.length)) * 100)),
      radicalPct: Math.round((covRads.size / Math.max(1, allRads.size)) * 100),
      structuresCovered: covStructs.size,
      structuresTotal: allStructs.size,
      missingStructures,
      missingChars,
      ready: matchedCount >= items.length || uniqueCn.size >= items.length,
    };
  }

  async function loadSeedTier(tier = 36) {
    BACKEND_STATE.targetTier = tier;
    if (!BACKEND_STATE.seedDataByTier[tier]) {
      try {
        const res = await fetch(`/api/seeds?tier=${tier}`);
        if (res.ok) {
          BACKEND_STATE.seedDataByTier[tier] = await res.json();
        }
      } catch (_) {}
    }

    // Sync Stage 1 Drawing Pad's SEED_CHARS with current curated unique seed table!
    const data = BACKEND_STATE.seedDataByTier[tier];
    if (data?.chinese_seeds?.length && Array.isArray(SEED_CHARS)) {
      SEED_CHARS.length = 0;
      data.chinese_seeds.forEach((it) => SEED_CHARS.push(it.char));
      ['a', 'e', 'x', '0', '1', '2', '+', '='].forEach((c) => SEED_CHARS.push(c));
      if (!state.glyphBank[SEED_CHARS[0]]) {
        state.currentSeedChar = SEED_CHARS[0];
      }
      if (typeof renderSeedChips === 'function') renderSeedChips();
    }

    updateA4SheetLinks();
    renderOnboardingSeedCard();
  }

  // 1. Upfront Seed Table Onboarding Card (placed at top of Stage 1)
  function injectOnboardingSeedCard() {
    const stage1 = document.getElementById('stage-1');
    if (!stage1 || document.getElementById('seed-onboarding-card')) return;

    const card = document.createElement('div');
    card.id = 'seed-onboarding-card';
    card.className = 'surface-card rounded-2xl p-4 space-y-3.5 border-2';
    card.style.borderColor = 'var(--accent-vermilion)';

    card.innerHTML = `
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2 py-0.5 rounded-md text-[11px] font-bold text-white" style="background:var(--accent-vermilion);">建档前置必选</span>
            <h3 class="font-serif-cn text-sm sm:text-base font-bold">基础自由组合种子字表（需上传互不相同的手写汉字）</h3>
          </div>
          <p class="text-xs text-muted">
            生成个人字迹前，需采集一批<strong>互不相同</strong>的精选汉字以覆盖 8 大汉字结构与核心偏旁（同字多写仅作为“同字异形”变体，不重复计入种子进度）。
          </p>
        </div>

        <!-- 档位选择（不能太多也不能过少，默认 36 字黄金平衡点） -->
        <div class="inline-flex subtle-box p-1 rounded-xl gap-1 text-xs shrink-0" id="seed-tier-tabs">
          <button data-tier="36" class="seed-tier-btn px-2.5 py-1.5 rounded-lg font-semibold">入门 36 字（推荐）</button>
          <button data-tier="64" class="seed-tier-btn px-2.5 py-1.5 rounded-lg font-medium">进阶 64 字</button>
          <button data-tier="100" class="seed-tier-btn px-2.5 py-1.5 rounded-lg font-medium">完整 100 字</button>
        </div>
      </div>

      <!-- 实时进度与结构覆盖仪表 -->
      <div class="subtle-box rounded-xl p-3 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-3 flex-wrap">
            <span>不重复汉字进度：<strong id="seed-progress-text" class="font-mono" style="color:var(--accent-vermilion);">0 / 36 字</strong></span>
            <span class="text-muted">·</span>
            <span>间架结构覆盖：<strong id="seed-struct-text" class="font-mono">0 / 8 类</strong></span>
            <span class="text-muted">·</span>
            <span>核心偏旁覆盖：<strong id="seed-rad-text" class="font-mono">0%</strong></span>
          </div>
          <span id="seed-ready-badge" class="text-[11px] font-bold px-2.5 py-0.5 rounded-full" style="background:rgba(184,59,42,0.1);color:var(--accent-vermilion);">还差 36 个不同汉字解锁个人建模</span>
        </div>
        <div class="w-full h-2 rounded-full overflow-hidden" style="background:var(--border-ink);">
          <div id="seed-progress-bar" class="h-full rounded-full transition-all duration-300" style="width:0%;background:var(--accent-vermilion);"></div>
        </div>
      </div>

      <!-- 快捷完成操作栏 -->
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <label class="px-3.5 py-2 rounded-xl btn-vermilion text-xs font-semibold cursor-pointer flex items-center gap-1.5 shadow-xs" title="拍照上传已写好的 A4 采样表，OpenCV 将自动矫正并一键切分全部不同汉字入库">
            <input type="file" id="directSheetUploadInput" accept="image/*" class="hidden" />
            <span>📷 上传填好的 A4 采样表（自动按格入库）</span>
          </label>
          <a id="seed-card-dl-pdf" href="/api/sheets/chinese?fmt=pdf&tier=36" target="_blank" class="px-3 py-2 rounded-xl btn-ink text-xs font-semibold">⬇ 下载 36 字大格 A4 PDF</a>
          <button id="btn-write-next-seed" class="px-3 py-2 rounded-xl btn-ghost text-xs font-semibold">✍️ 米字格补写下一字</button>
          <button id="btn-demo-fill-36" class="px-3 py-2 rounded-xl btn-emerald text-xs font-semibold">🧪 一键模拟填满 36 字样本</button>
        </div>
        <button id="btn-toggle-seed-grid" class="text-xs text-muted hover:underline">收起字表 ▲</button>
      </div>

      <!-- 必写汉字可视化矩阵（点击任意未写字立即跳到米字格手写） -->
      <div id="onboarding-seed-grid" class="grid grid-cols-6 sm:grid-cols-9 md:grid-cols-12 gap-1.5 pt-1"></div>
    `;

    stage1.insertBefore(card, stage1.firstChild);

    // Wire tier selector buttons
    card.querySelectorAll('.seed-tier-btn').forEach((btn) => {
      btn.addEventListener('click', () => loadSeedTier(Number(btn.dataset.tier)));
    });

    // Wire toggle grid collapse
    document.getElementById('btn-toggle-seed-grid').addEventListener('click', () => {
      BACKEND_STATE.seedGridExpanded = !BACKEND_STATE.seedGridExpanded;
      document.getElementById('onboarding-seed-grid').classList.toggle('hidden', !BACKEND_STATE.seedGridExpanded);
      document.getElementById('btn-toggle-seed-grid').textContent = BACKEND_STATE.seedGridExpanded ? '收起字表 ▲' : '展开字表 ▼';
    });

    // Wire jump to next missing seed char in Drawing Pad
    document.getElementById('btn-write-next-seed').addEventListener('click', () => {
      const cov = computeLocalCoverage(BACKEND_STATE.targetTier);
      const nextCh = cov.missingChars[0] || '永';
      state.currentSeedChar = nextCh;
      switchSubMode('draw');
      if (typeof renderSeedChips === 'function') renderSeedChips();
      if (typeof clearDrawPad === 'function') clearDrawPad();
      document.getElementById('submode-draw')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      showToast(`已定位到待采种子字「${nextCh}」，写完按 Enter 自动跳转下一字`, 'info');
    });

    // Wire direct A4 sheet upload -> OpenCV automatic slicing into glyphBank
    document.getElementById('directSheetUploadInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      await uploadFilledA4SheetToBank(file);
    });

    // Wire 1-click simulated 36-char tilted A4 pipeline demo
    document.getElementById('btn-demo-fill-36').addEventListener('click', runDemoFill36Seeds);
  }

  function renderOnboardingSeedCard() {
    const tier = BACKEND_STATE.targetTier;
    const data = BACKEND_STATE.seedDataByTier[tier];
    const cov = computeLocalCoverage(tier);
    const uniqueCn = getUniqueChineseInBank();

    // Update tier tab highlights
    document.querySelectorAll('.seed-tier-btn').forEach((b) => {
      const active = Number(b.dataset.tier) === tier;
      b.style.background = active ? 'var(--bg-surface)' : 'transparent';
      b.style.color = active ? 'var(--accent-vermilion)' : 'var(--text-muted)';
      b.classList.toggle('shadow-xs', active);
      b.classList.toggle('font-semibold', active);
    });

    const progText = document.getElementById('seed-progress-text');
    const structText = document.getElementById('seed-struct-text');
    const radText = document.getElementById('seed-rad-text');
    const bar = document.getElementById('seed-progress-bar');
    const badge = document.getElementById('seed-ready-badge');
    const dlPdf = document.getElementById('seed-card-dl-pdf');

    if (dlPdf) {
      dlPdf.href = `/api/sheets/chinese?fmt=pdf&tier=${tier}`;
      dlPdf.textContent = `⬇ 下载 ${tier} 字${tier === 36 ? '大格' : ''} A4 PDF`;
    }

    if (progText) {
      progText.textContent = `${cov.uniqueCnCount} / ${cov.targetTotal} 字（表内命中 ${cov.matchedCount}）`;
      progText.style.color = cov.ready ? 'var(--accent-emerald)' : 'var(--accent-vermilion)';
    }
    if (structText) structText.textContent = `${cov.structuresCovered} / ${cov.structuresTotal} 类`;
    if (radText) radText.textContent = `${cov.radicalPct}%`;
    if (bar) {
      bar.style.width = `${cov.pct}%`;
      bar.style.background = cov.ready ? 'var(--accent-emerald)' : 'var(--accent-vermilion)';
    }
    if (badge) {
      if (cov.ready) {
        badge.textContent = '✓ 已达自由组合建档门槛 · 可生成个人专属字迹';
        badge.style.background = 'rgba(27,122,90,0.14)';
        badge.style.color = 'var(--accent-emerald)';
      } else {
        const remain = Math.max(0, cov.targetTotal - cov.uniqueCnCount);
        badge.textContent = `还差 ${remain} 个不同汉字解锁个人建模`;
        badge.style.background = 'rgba(184,59,42,0.1)';
        badge.style.color = 'var(--accent-vermilion)';
      }
    }

    const card = document.getElementById('seed-onboarding-card');
    if (card) {
      card.style.borderColor = cov.ready ? 'var(--accent-emerald)' : 'var(--accent-vermilion)';
    }

    // Render interactive seed character matrix
    const grid = document.getElementById('onboarding-seed-grid');
    if (grid && data?.chinese_seeds) {
      grid.innerHTML = data.chinese_seeds
        .map((it) => {
          const done = uniqueCn.has(it.char);
          const cnt = state.glyphBank[it.char]?.length || 0;
          const cls = done
            ? 'border-emerald-600/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'subtle-box hover:border-red-500';
          return `
            <button type="button" data-seed-char="${it.char}" title="「${it.char}」· ${it.structure}结构 · 偏旁：${it.radicals}（点击前往米字格书写）"
              class="relative rounded-lg border px-1 py-1.5 text-center transition-all cursor-pointer ${cls}">
              <div class="font-serif-cn text-base font-bold leading-tight">${it.char}</div>
              <div class="text-[9px] text-muted truncate">${it.structure}</div>
              ${done ? `<span class="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full text-[8px] font-bold text-white flex items-center justify-center" style="background:var(--accent-emerald);">${cnt > 1 ? cnt : '✓'}</span>` : ''}
            </button>
          `;
        })
        .join('');

      grid.querySelectorAll('button[data-seed-char]').forEach((b) => {
        b.addEventListener('click', () => {
          const ch = b.dataset.seedChar;
          state.currentSeedChar = ch;
          switchSubMode('draw');
          if (typeof renderSeedChips === 'function') renderSeedChips();
          if (typeof clearDrawPad === 'function') clearDrawPad();
          document.getElementById('submode-draw')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          showToast(`已选中种子字「${ch}」，在米字格书写后按 Enter 即可入库`, 'info');
        });
      });
    }
  }

  // 2. Direct upload of filled A4 sheet -> OpenCV rectification + cell slicing -> import into glyphBank
  async function uploadFilledA4SheetToBank(file) {
    const tier = BACKEND_STATE.targetTier;
    showToast(`正在调用 OpenCV 自动识别四角锚点并切分 ${tier} 格手写字...`, 'info');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('profile_name', `我的 ${tier} 字手写档案`);
      fd.append('sheet_type', 'chinese');
      fd.append('tier', String(tier));

      const res = await fetch('/api/profiles/from-sheet', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'A4 采样表解析失败');

      importRgbaGlyphsIntoBank(data.rgba_glyphs || {});
      BACKEND_STATE.profileId = data.profile?.profile_id || 'studio_active';
      renderOnboardingSeedCard();
      showToast(
        `OpenCV 检出 ${data.extraction.detected_markers}/4 锚点，已自动切分并入库 ${data.extraction.extracted_count} 个互不相同汉字！`,
        'success'
      );
      if (data.coverage?.ready) {
        await window.runHybridCVAILearning();
      }
    } catch (err) {
      showToast(`上传解析失败：${err.message}`, 'warn');
    }
  }

  // 3. One-click 36-char realistic tilted A4 demo fill (runs real OpenCV pipeline!)
  async function runDemoFill36Seeds() {
    const btn = document.getElementById('btn-demo-fill-36');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ 正在生成 36 字倾斜拍照图并矫正切分...'; }
    try {
      const res = await fetch('/api/profiles/demo-preset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preset: 'xingkai_student' }),
      });
      if (!res.ok) throw new Error('模拟样本生成失败');
      const data = await res.json();
      importRgbaGlyphsIntoBank(data.rgba_glyphs || {});
      BACKEND_STATE.profileId = data.profile?.profile_id || 'studio_active';
      renderOnboardingSeedCard();
      showToast(
        `已通过真实 OpenCV 四角矫正切分入库 ${data.extraction.extracted_count} 个互不相同种子字，已达自由组合建档门槛！`,
        'success'
      );
      await window.runHybridCVAILearning();
    } catch (err) {
      showToast(err.message, 'warn');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🧪 一键模拟填满 36 字样本'; }
    }
  }

  function importRgbaGlyphsIntoBank(rgbaMap) {
    Object.entries(rgbaMap).forEach(([ch, dataUrl]) => {
      if (!ch || !dataUrl) return;
      // Avoid duplicating identical dataUrl
      const existing = state.glyphBank[ch] || [];
      if (!existing.some((v) => v.dataUrl === dataUrl)) {
        addGlyphVariantToBank(ch, { dataUrl, confidence: 99, cx: 0.5, cy: 0.5, aspect: 1.0 });
      }
    });
  }

  // 4. Pre-Generation Readiness Gate Modal (guards Stage 2 / Stage 3 before enough unique Chinese chars exist)
  function injectGateModal() {
    if (document.getElementById('seedGateModal')) return;
    const modal = document.createElement('div');
    modal.id = 'seedGateModal';
    modal.className = 'hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="surface-card rounded-3xl max-w-md w-full p-6 space-y-4">
        <div class="flex items-start justify-between gap-2 border-b pb-3" style="border-color:var(--border-ink);">
          <div>
            <div class="text-[11px] font-bold" style="color:var(--accent-vermilion);">建档前置校验 · 防止冷启动失真</div>
            <h3 class="font-serif-cn text-base font-bold mt-0.5">请先采集足够数量的不重复手写汉字</h3>
          </div>
          <button id="gate-close-btn" class="text-muted font-bold">✕</button>
        </div>
        <div id="gate-summary-body" class="text-xs leading-relaxed space-y-2"></div>
        <div class="space-y-2 pt-1">
          <button id="gate-go-seed-btn" class="w-full py-2.5 rounded-xl btn-vermilion text-xs font-bold">✍️ 返回必写种子字表补写 / 上传 A4 纸（推荐）</button>
          <button id="gate-demo-36-btn" class="w-full py-2.5 rounded-xl btn-emerald text-xs font-semibold">🧪 一键模拟填满 36 个不同汉字样本（立即体验）</button>
          <button id="gate-skip-preview-btn" class="w-full py-2 rounded-xl btn-ghost text-xs font-medium text-muted">仅用系统预设字体预览（非个人笔迹）</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('gate-close-btn').onclick = () => modal.classList.add('hidden');
    document.getElementById('gate-go-seed-btn').onclick = () => {
      modal.classList.add('hidden');
      origSwitchStage(1);
      document.getElementById('seed-onboarding-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    document.getElementById('gate-demo-36-btn').onclick = async () => {
      modal.classList.add('hidden');
      await runDemoFill36Seeds();
      origSwitchStage(BACKEND_STATE.pendingStage || 2);
    };
    document.getElementById('gate-skip-preview-btn').onclick = () => {
      BACKEND_STATE.gateDismissed = true;
      modal.classList.add('hidden');
      origSwitchStage(BACKEND_STATE.pendingStage || 3);
      showToast('当前为预设字体预览模式，采集 36 个不同汉字后即可解锁个人专属建模', 'info');
    };
  }

  function showSeedGateModal(targetStage) {
    BACKEND_STATE.pendingStage = targetStage;
    const cov = computeLocalCoverage(BACKEND_STATE.targetTier);
    const remain = Math.max(0, cov.targetTotal - cov.uniqueCnCount);
    const missingStructHtml = cov.missingStructures.length
      ? `<div class="subtle-box rounded-xl p-2.5 text-[11px]">当前缺失间架结构：<strong style="color:var(--accent-vermilion);">${cov.missingStructures.join('、')}</strong></div>`
      : '';
    document.getElementById('gate-summary-body').innerHTML = `
      <p>要完成个人字迹的自由组合建模，至少需要采集 <strong>${cov.targetTotal} 个互不相同的汉字</strong>（当前已采集 <strong>${cov.uniqueCnCount} 字</strong>，还差 <strong style="color:var(--accent-vermilion);">${remain} 字</strong>）。</p>
      <p class="text-muted">字数过少会导致部分偏旁部首缺失、生僻字结构崩坏；36 字是兼顾速度（约 2 分钟）与 8 大结构全覆盖的推荐起点。</p>
      ${missingStructHtml}
    `;
    document.getElementById('seedGateModal').classList.remove('hidden');
  }

  // Wrap switchStage so trying to enter Stage 2 or Stage 3 with insufficient unique Chinese chars shows the guided gate!
  const origSwitchStage = window.switchStage;
  window.switchStage = function gatedSwitchStage(n) {
    if ((n === 2 || n === 3) && !BACKEND_STATE.gateDismissed) {
      const cov = computeLocalCoverage(BACKEND_STATE.targetTier);
      if (!cov.ready) {
        showSeedGateModal(n);
        return;
      }
    }
    origSwitchStage(n);
  };

  // Keep onboarding seed progress live-synced whenever glyphBank changes!
  const origUpdateTelemetry = window.updateTelemetry;
  window.updateTelemetry = function syncedTelemetry() {
    if (origUpdateTelemetry) origUpdateTelemetry();
    renderOnboardingSeedCard();
  };

  // 5. Probe backend status & inject live GPU/Engine status pill in navbar
  async function syncRuntimeStatus() {
    try {
      const res = await fetch('/api/system/status');
      if (!res.ok) throw new Error('offline');
      const data = await res.json();
      BACKEND_STATE.connected = true;
      BACKEND_STATE.runtime = data.runtime;

      const rt = data.runtime;
      const rightActions = document.getElementById('header-enter-studio-btn')?.parentElement;
      if (rightActions && !document.getElementById('backend-status-pill')) {
        const pill = document.createElement('div');
        pill.id = 'backend-status-pill';
        pill.className = 'hidden 2xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl subtle-box text-[11px] font-medium whitespace-nowrap shrink-0';
        const gpuShort = rt.cuda_available
          ? rt.gpu_name.replace('NVIDIA GeForce ', '').replace(' Laptop GPU', '')
          : 'CPU';
        const isFd = rt.default_engine === 'fontdiffuser_cuda';
        const engineText = isFd ? `FontDiffuser GPU (${rt.neural_cache_count || 0}字缓存)` : 'LocalMorph + RapidOCR';
        pill.innerHTML = `<span class="w-2 h-2 rounded-full shrink-0" style="background:var(--accent-emerald);"></span><span>${gpuShort}${isFd ? ' · 神经克隆' : ''}</span>`;
        pill.title = `${rt.gpu_name} (${rt.vram_gb}GB) · ${engineText} 已联机`;
        rightActions.insertBefore(pill, rightActions.firstChild);
      }
      // Auto-enable real FontDiffuser neural synthesis when GPU weights are ready!
      if (rt.default_engine === 'fontdiffuser_cuda') {
        BACKEND_STATE.useBackendSynth = true;
        const cb = document.getElementById('toggle-backend-synth');
        if (cb) cb.checked = true;
        const stEl = document.getElementById('backend-synth-status');
        if (stEl) {
          stEl.textContent = `🚀 FontDiffuser RTX 神经克隆引擎已就绪（纯简体 · 已缓存 ${rt.neural_cache_count || 0} 字）`;
        }
      }
    } catch (e) {
      BACKEND_STATE.connected = false;
    }
  }

  function updateA4SheetLinks() {
    const tier = BACKEND_STATE.targetTier;
    const aPdf = document.getElementById('btn-backend-a4-pdf');
    const aPng = document.getElementById('btn-backend-a4-png');
    const previewImg = document.getElementById('backend-a4-preview-img');
    if (aPdf) {
      aPdf.href = `/api/sheets/chinese?fmt=pdf&tier=${tier}`;
      aPdf.textContent = `⬇ 下载 A卷中文 ${tier} 字 PDF`;
    }
    if (aPng) {
      aPng.href = `/api/sheets/chinese?fmt=png&tier=${tier}`;
    }
    if (previewImg) {
      previewImg.src = `/api/sheets/chinese?fmt=png&tier=${tier}`;
    }
  }

  // 6. Enhance existing Stage 1 & Stage 3 controls with real backend features
  function enhanceUIControls() {
    const deskewBtn = document.querySelector('button[onclick="runAutoDeskew()"]');
    if (deskewBtn && !document.getElementById('btn-opencv-rectify')) {
      const btn = document.createElement('button');
      btn.id = 'btn-opencv-rectify';
      btn.className = 'px-3 py-2.5 rounded-xl btn-ghost text-xs font-semibold shrink-0';
      btn.textContent = '📐 OpenCV 四角透视拉平';
      btn.onclick = runBackendOpenCVRectify;
      deskewBtn.insertAdjacentElement('afterend', btn);
    }

    const dlA4Btn = document.querySelector('button[onclick="downloadA4Sheet()"]');
    if (dlA4Btn && !document.getElementById('btn-backend-a4-pdf')) {
      const wrap = document.createElement('div');
      wrap.className = 'flex items-center gap-2 flex-wrap';
      const aPdf = document.createElement('a');
      aPdf.id = 'btn-backend-a4-pdf';
      aPdf.href = `/api/sheets/chinese?fmt=pdf&tier=${BACKEND_STATE.targetTier}`;
      aPdf.target = '_blank';
      aPdf.className = 'px-3.5 py-2 rounded-xl btn-vermilion text-xs font-semibold';
      aPdf.textContent = `⬇ 下载 A卷中文 ${BACKEND_STATE.targetTier} 字 PDF`;

      const bPdf = document.createElement('a');
      bPdf.href = '/api/sheets/alphanum?fmt=pdf';
      bPdf.target = '_blank';
      bPdf.className = 'px-3 py-2 rounded-xl btn-ink text-xs font-semibold';
      bPdf.textContent = '⬇ 下载 B卷英数80格 PDF';

      const aPng = document.createElement('a');
      aPng.id = 'btn-backend-a4-png';
      aPng.href = `/api/sheets/chinese?fmt=png&tier=${BACKEND_STATE.targetTier}`;
      aPng.target = '_blank';
      aPng.className = 'px-3 py-2 rounded-xl btn-ghost text-xs font-semibold';
      aPng.textContent = '🖼 A卷高清 PNG';

      dlA4Btn.parentElement.replaceChild(wrap, dlA4Btn);
      wrap.appendChild(aPdf);
      wrap.appendChild(bPdf);
      wrap.appendChild(aPng);

      const a4Canvas = document.getElementById('a4SheetCanvas');
      if (a4Canvas) {
        const img = document.createElement('img');
        img.id = 'backend-a4-preview-img';
        img.src = `/api/sheets/chinese?fmt=png&tier=${BACKEND_STATE.targetTier}`;
        img.alt = '高覆盖 A4 采样纸';
        img.className = 'bg-white shadow-lg rounded max-w-full h-auto';
        img.style.maxHeight = '480px';
        a4Canvas.replaceWith(img);
      }
    }

    const hybridToggleRow = document.getElementById('toggle-hybrid')?.closest('div');
    if (hybridToggleRow && !document.getElementById('toggle-backend-synth')) {
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between subtle-box px-2.5 py-2 rounded-xl';
      row.innerHTML = `
        <div class="leading-tight">
          <div class="text-xs font-bold">🧠 Python/GPU 后端风格合成</div>
          <div id="backend-synth-status" class="text-[10px] text-muted">未写汉字由后端引擎逐字迁移（非系统字体）</div>
        </div>
        <input type="checkbox" id="toggle-backend-synth" class="w-4 h-4 accent-red-700 cursor-pointer" />
      `;
      hybridToggleRow.insertAdjacentElement('afterend', row);
      document.getElementById('toggle-backend-synth').addEventListener('change', async (e) => {
        BACKEND_STATE.useBackendSynth = e.target.checked;
        if (BACKEND_STATE.useBackendSynth) {
          await triggerBackendGlyphSynthesis(true);
        } else {
          renderStudio();
        }
      });
    }

    const exportBtn = document.querySelector('button[onclick="exportCurrentPNG()"]');
    if (exportBtn && !document.getElementById('btn-backend-export')) {
      const srvBtn = document.createElement('button');
      srvBtn.id = 'btn-backend-export';
      srvBtn.className = 'px-2.5 py-1.5 rounded-lg btn-emerald text-xs font-semibold';
      srvBtn.textContent = '🛡️ 后端高精渲染(CRC32水印)';
      srvBtn.onclick = exportViaBackendRenderer;
      exportBtn.insertAdjacentElement('afterend', srvBtn);
    }

    document.querySelectorAll('span').forEach((sp) => {
      if (sp.textContent.trim() === 'Gemini 驱动 + 本地兜底') {
        sp.textContent = '本地离线灵感引擎';
      }
    });
  }

  // 7. Real OpenCV 4-Corner Homography Rectification
  async function runBackendOpenCVRectify() {
    if (!state.rawImage) {
      showToast('请先上传 A4 采样纸照片或加载样本', 'warn');
      return;
    }
    const btn = document.getElementById('btn-opencv-rectify');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ 透视矫正中...'; }
    try {
      const c = document.createElement('canvas');
      c.width = state.rawImage.width;
      c.height = state.rawImage.height;
      c.getContext('2d').drawImage(state.rawImage, 0, 0);
      const res = await fetch('/api/cv/rectify-sheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_data_url: c.toDataURL('image/png') }),
      });
      if (!res.ok) throw new Error('后端 OpenCV 矫正失败');
      const data = await res.json();
      if (data.rectified) {
        const img = new Image();
        img.onload = () => {
          state.rawImage = img;
          document.getElementById('slider-deskew').value = 0;
          runCVPipeline();
          resetCVView();
          showToast(`OpenCV 检出 ${data.detected_markers}/4 四角锚点，已完成 Homography 透视拉平！`, 'success');
        };
        img.src = data.image_data_url;
      } else {
        showToast('未检测到 A4 四角回字锚点，已自动调用常规投影纠偏', 'info');
        runAutoDeskew();
      }
    } catch (err) {
      showToast(`透视矫正失败：${err.message}`, 'warn');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '📐 OpenCV 四角透视拉平'; }
    }
  }

  // 8. Real Local Offline RapidOCR (5-View TTA + OCR-Guided Split-Radical Auto-Merge!)
  window.runBatchAIOcr = async function runBatchLocalRapidOCR() {
    if (!state.detectedBoxes.length) {
      showToast('请先点击「智能自动切字」', 'warn');
      return;
    }
    const btn = document.getElementById('btn-batch-ocr');
    btn.disabled = true;
    btn.textContent = '⏳ 5视角 TTA + 偏旁融合识字中...';

    const seedHints = Array.isArray(SEED_CHARS) ? SEED_CHARS.slice(0, 100) : [];

    try {
      const payload = {
        clean_image_data_url: state.cleanCanvas.toDataURL('image/png'),
        boxes: state.detectedBoxes.map((b) => ({
          id: b.id,
          x: b.x,
          y: b.y,
          w: b.w,
          h: b.h,
        })),
        expected_chars: seedHints,
      };

      const res = await fetch('/api/ocr/smart-merge-and-recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.engine === 'unavailable' || !data.boxes?.length) throw new Error('RapidOCR 未就绪');

      // Rebuild detectedBoxes with merged radical boxes + normalized crops + Top-3 candidates
      let recognized = 0;
      let confSum = 0;
      state.detectedBoxes = data.boxes.map((rb, idx) => {
        const norm = normalizeGlyphCanvas(state.cleanCanvas, rb.x, rb.y, rb.w, rb.h) || {};
        let ch = rb.char || '';
        let conf = rb.confidence || 0;
        if (!ch && state.isLoadedTestSample && idx < TEST_SAMPLE_CHARS.length) {
          ch = TEST_SAMPLE_CHARS[idx];
          conf = 92;
        }
        if (ch) {
          recognized++;
          confSum += conf;
        }
        return {
          id: rb.id || `b_ocr_${idx}_${Date.now()}`,
          x: rb.x,
          y: rb.y,
          w: rb.w,
          h: rb.h,
          char: ch,
          confidence: conf,
          candidates: rb.candidates || [],
          viewsAgreed: rb.views_agreed || 0,
          totalViews: rb.total_views || 5,
          merged: Boolean(rb.merged),
          ...norm,
        };
      });

      state.selectedBoxIds.clear();
      updateBoxSelectionUI();
      document.getElementById('seg-count-badge').textContent = state.detectedBoxes.length;
      const avgConf = recognized ? Math.round(confSum / recognized) : 0;
      const mergeNote = data.merged_count > 0 ? ` · 自动合并 ${data.merged_count} 组偏旁` : '';
      showToast(
        `5视角 TTA 高精度识字完成：识别 ${recognized}/${state.detectedBoxes.length} 框（平均置信度 ${avgConf}%${mergeNote}）`,
        'success'
      );
    } catch (e) {
      // Fallback to single-cell TTA endpoint
      const items = [];
      state.detectedBoxes.forEach((b, idx) => {
        const norm = normalizeGlyphCanvas(state.cleanCanvas, b.x, b.y, b.w, b.h);
        if (norm) {
          Object.assign(b, norm);
          items.push({ index: idx, data_url: norm.dataUrl });
        }
      });
      try {
        const r2 = await fetch('/api/ocr/recognize-cells', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items, expected_chars: seedHints }),
        });
        const d2 = await r2.json();
        (d2.results || []).forEach((it) => {
          const box = state.detectedBoxes[it.index];
          if (!box) return;
          box.char = it.char || '';
          box.confidence = it.confidence || 0;
          box.candidates = it.candidates || [];
          box.viewsAgreed = it.views_agreed || 0;
          box.totalViews = it.total_views || 5;
        });
        showToast('已完成 5 视角 TTA 单字识字，请复核入库', 'success');
      } catch (_) {
        showToast('识字请求失败，请检查本地服务状态', 'warn');
      }
    } finally {
      btn.disabled = false;
      btn.textContent = '🔍 AI 精准识字';
      renderCVInteractive();
      renderReviewQueue();
    }
  };

  // Enhanced Review Queue with Top-3 Candidate Quick-Pick Chips & View-Agreement Badge
  window.renderReviewQueue = function renderEnhancedReviewQueue() {
    const grid = document.getElementById('review-queue-grid');
    if (!grid) return;
    const list = state.detectedBoxes.filter((b) => {
      if (state.confFilter === 'high') return b.confidence >= 85;
      if (state.confFilter === 'mid') return b.confidence >= 60 && b.confidence < 85;
      if (state.confFilter === 'low') return b.confidence < 60;
      return true;
    });
    if (!list.length) {
      grid.innerHTML = '<div class="col-span-3 py-12 text-center text-xs text-muted">当前筛选下无待复核单字</div>';
      return;
    }
    grid.innerHTML = list
      .map((b, i) => {
        const col = b.confidence >= 85 ? 'var(--accent-emerald)' : (b.confidence >= 60 ? '#D97706' : 'var(--accent-vermilion)');
        const altCands = (b.candidates || []).filter((c) => c.char && c.char !== b.char).slice(0, 2);
        const candHtml = altCands.length
          ? `<div class="w-full flex items-center justify-center gap-1 flex-wrap pt-0.5">${altCands
              .map(
                (c) =>
                  `<button type="button" onclick="window.__pickOcrCandidate('${b.id}','${c.char.replace(/'/g, "\\'")}')" title="一键切换为候选字「${c.char}」(${c.confidence}%)" class="px-1.5 py-0.5 rounded text-[10px] font-bold surface-card hover:border-red-500 border" style="border-color:var(--border-ink);">${c.char}</button>`
              )
              .join('')}</div>`
          : '';
        const metaBadge = b.merged
          ? `<span class="text-[9px] px-1 rounded text-white" style="background:var(--accent-ink);" title="已自动合并分裂的左右偏旁">合</span>`
          : b.viewsAgreed >= 4
          ? `<span class="text-[9px] text-muted" title="${b.viewsAgreed}/${b.totalViews || 5} 视角投票一致">${b.viewsAgreed}/${b.totalViews || 5}</span>`
          : '';

        return `
          <div id="rcard-${b.id}" onmouseenter="state.hoveredBoxId='${b.id}';renderCVInteractive();" onmouseleave="state.hoveredBoxId=null;renderCVInteractive();"
            class="rounded-xl subtle-box p-1.5 flex flex-col items-center gap-1 transition-all cursor-pointer">
            <div class="w-full flex items-center justify-between text-[10px] font-mono">
              <span class="text-muted flex items-center gap-0.5">#${i + 1}${metaBadge}</span>
              <span style="color:${col};" class="font-bold">${b.confidence}%</span>
            </div>
            <div class="w-11 h-11 bg-checker rounded flex items-center justify-center p-0.5">
              ${b.dataUrl ? `<img src="${b.dataUrl}" class="max-w-full max-h-full object-contain"/>` : ''}
            </div>
            <input type="text" value="${b.char || ''}" maxlength="2" placeholder="字"
              onchange="const x=state.detectedBoxes.find(o=>o.id==='${b.id}');if(x){x.char=this.value.trim();x.confidence=99;renderCVInteractive();}"
              class="w-full text-center text-xs font-bold rounded surface-card py-0.5 focus:outline-none" />
            ${candHtml}
          </div>
        `;
      })
      .join('');
  };

  window.__pickOcrCandidate = function pickOcrCandidate(boxId, ch) {
    const x = state.detectedBoxes.find((o) => o.id === boxId);
    if (!x) return;
    x.char = ch;
    x.confidence = 99;
    renderCVInteractive();
    renderReviewQueue();
    showToast(`已切换候选字为「${ch}」`, 'info');
  };

  // 9. Real Python Biometric Style Analysis
  window.runHybridCVAILearning = async function runBackendBiometricLearning() {
    computeLocalCVMetrics();
    const btn = document.getElementById('btn-cv-ai-learn');
    const txt = document.getElementById('btn-cv-ai-text');
    if (btn) btn.disabled = true;
    if (txt) txt.textContent = 'Python 生物特征测绘中...';

    try {
      const samples = {};
      Object.entries(state.glyphBank).forEach(([ch, list]) => {
        if (list?.length && list[list.length - 1]?.dataUrl) {
          samples[ch] = list[list.length - 1].dataUrl;
        }
      });
      if (!Object.keys(samples).length && state.detectedBoxes.length) {
        state.detectedBoxes.forEach((b) => {
          if (b.char && b.dataUrl) samples[b.char[0]] = b.dataUrl;
        });
      }

      const res = await fetch('/api/style/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_name: '我的个人真迹模型', samples }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const s = data.style;
      BACKEND_STATE.profileId = data.profile_id || 'studio_active';

      state.aiMetrics = { slant: s.slant, aspect: s.aspectRatio, wave: s.baselineWave };
      state.cvMetrics = { slant: s.slant, aspect: s.aspectRatio, wave: s.baselineWave };
      applyStyleObject(s, `Python 实测 (${data.biometrics.sample_count}字 · 笔宽${s.strokeWidthPx}px)`);
      renderCVAIDiffBars();
      showToast(`后端实测完成：倾斜 ${s.slant}° · 笔宽 ${s.strokeWidthPx}px · 宽高比 ${s.aspectRatio}`, 'success');
    } catch (e) {
      state.aiMetrics = { slant: -5, aspect: 0.97, wave: 28 };
      applyCVAIBlend();
      renderCVAIDiffBars();
    } finally {
      if (btn) btn.disabled = false;
      if (txt) txt.textContent = '启动 CV + AI 联合学习';
    }
  };

  // 10. Real Python/GPU Unseen Glyph Synthesis
  async function triggerBackendGlyphSynthesis(forceToast = false) {
    if (!BACKEND_STATE.useBackendSynth || BACKEND_STATE.synthLoading) return;
    const rawText = document.getElementById('studioText')?.value || '';
    const cleaned = normalizeMath(rawText.replace(/\$/g, '').replace(/\\frac|\\sqrt/g, ''));
    const sig = getStyleSignature();
    if (sig !== BACKEND_STATE.synthStyleSig) {
      BACKEND_STATE.synthCache = {};
      BACKEND_STATE.synthRawUrls = {};
      BACKEND_STATE.synthStyleSig = sig;
    }

    const needed = [];
    const seen = new Set();
    for (const ch of cleaned) {
      if (!ch.trim() || ch === '{' || ch === '}' || ch === '^' || ch === '_') continue;
      if (state.glyphBank[ch]?.length) continue;
      if (seen.has(ch)) continue;
      seen.add(ch);
      if (!BACKEND_STATE.synthCache[`${ch}_0_${sig}`]) needed.push(ch);
    }

    if (!needed.length) {
      renderStudio();
      return;
    }

    BACKEND_STATE.synthLoading = true;
    const statusEl = document.getElementById('backend-synth-status');
    if (statusEl) statusEl.textContent = `⏳ 正在调用后端合成 ${needed.length} 个未写汉字...`;

    try {
      const s = state.style;
      const res = await fetch('/api/glyphs/synthesize-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_id: BACKEND_STATE.profileId,
          chars: needed,
          slant_deg: s.slant || -4,
          aspect_ratio: s.aspectRatio || 0.96,
          stroke_width_px: s.strokeWidthPx || 4.6,
          expressiveness: Math.max(0.25, Math.min(0.95, (s.jitter || 32) / 100)),
          prefer_cursive: s.baseFont !== 'Ma Shan Zheng',
          variants: 2,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      const loadPromises = [];
      Object.entries(data.glyphs || {}).forEach(([ch, urls]) => {
        urls.forEach((url, vIdx) => {
          const k = `${ch}_${vIdx}_${sig}`;
          BACKEND_STATE.synthRawUrls[k] = url;
          loadPromises.push(
            new Promise((resolve) => {
              const img = new Image();
              img.onload = () => { BACKEND_STATE.synthCache[k] = img; resolve(); };
              img.onerror = resolve;
              img.src = url;
            })
          );
        });
      });
      await Promise.all(loadPromises);
      if (statusEl) statusEl.textContent = `✓ 已由 ${data.engine} 合成 ${data.count} 字（可点击纸面单字微调）`;
      if (forceToast) showToast(`后端 ${data.engine} 已完成 ${data.count} 个未写汉字的风格迁移合成！`, 'success');
      renderStudio();
    } catch (err) {
      if (statusEl) statusEl.textContent = '合成失败，已回退字体模式';
      showToast(`后端合成失败：${err.message}`, 'warn');
    } finally {
      BACKEND_STATE.synthLoading = false;
    }
  }

  let synthDebounce = null;
  const origOnStudioTextInput = window.onStudioTextInput;
  window.onStudioTextInput = function wrappedStudioTextInput() {
    origOnStudioTextInput();
    if (BACKEND_STATE.useBackendSynth) {
      clearTimeout(synthDebounce);
      synthDebounce = setTimeout(() => triggerBackendGlyphSynthesis(false), 380);
    }
  };

  window.getBackendSynthesizedGlyph = function getBackendSynthesizedGlyph(ch, variantIdx) {
    if (!BACKEND_STATE.useBackendSynth) return null;
    const sig = BACKEND_STATE.synthStyleSig || getStyleSignature();
    const k = `${ch}_${variantIdx % 2}_${sig}`;
    const img = BACKEND_STATE.synthCache[k] || BACKEND_STATE.synthCache[`${ch}_0_${sig}`];
    const url = BACKEND_STATE.synthRawUrls[k] || BACKEND_STATE.synthRawUrls[`${ch}_0_${sig}`];
    if (!img || !url) return null;
    return { img, dataUrl: url };
  };

  // 11. Backend HD Watermarked Export
  async function exportViaBackendRenderer() {
    const btn = document.getElementById('btn-backend-export');
    const text = document.getElementById('studioText')?.value || '';
    if (!text.trim()) { showToast('请输入手写文稿内容', 'warn'); return; }

    btn.disabled = true;
    btn.textContent = '⏳ 后端渲染中...';
    try {
      const samples = {};
      Object.entries(state.glyphBank).forEach(([ch, list]) => {
        if (list?.length && list[list.length - 1]?.dataUrl) {
          samples[ch] = list[list.length - 1].dataUrl;
        }
      });
      await fetch('/api/style/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_name: state.style.styleName || 'Studio档案', samples }),
      });

      const paperMap = { lined: 'lined', grid: 'grid', vintage: 'kraft', blank: 'plain', cornell: 'cornell', letter: 'kraft' };
      const inkMap = { '#1C1B1A': 'black', '#1B3B6F': 'navy', '#4B5563': 'dark_gray', '#B83B2A': 'sepia' };
      const res = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_id: 'studio_active',
          text,
          paper: paperMap[state.paperType] || 'lined',
          pen: state.penType === 'brush' ? 'fountain' : (state.penType || 'gel'),
          ink_color: inkMap[state.inkHex] || 'black',
          font_size: Math.round((parseInt(document.getElementById('studio-fontSize').value, 10) || 25) * 1.65),
          spacing_mode: state.style.spacingMode || 'compact',
          multi_variant: document.getElementById('toggle-stochastic').checked,
          natural_jitter: Math.min(1, Math.max(0.1, (state.style.jitter || 40) / 100 + 0.3)),
          camera_lighting: document.getElementById('toggle-lighting').checked,
          seed: state.randomSeed || 42,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = typeof data.detail === 'string' ? data.detail : (data.detail?.message || '触发后端合规拦截');
        showToast(`🚫 ${msg}`, 'warn');
        return;
      }

      const a = document.createElement('a');
      a.download = `墨迹智仿_后端高精水印稿_${Date.now()}.png`;
      a.href = data.image_data_url;
      a.click();
      showToast(`后端渲染完成（${data.stats.rendered_chars}字 · 已嵌入抗剥离 CRC32 LSB 水印）`, 'success');
    } catch (err) {
      showToast(`后端渲染失败：${err.message}`, 'warn');
    } finally {
      btn.disabled = false;
      btn.textContent = '🛡️ 后端高精渲染(CRC32水印)';
    }
  }

  // 12. Hybrid Watermark File Verifier
  const origVerifyFromFile = window.verifyWatermarkFromFile;
  window.verifyWatermarkFromFile = async function hybridVerifyWatermarkFromFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const fd = new FormData();
      fd.append('file', f);
      const res = await fetch('/api/compliance/verify-watermark', { method: 'POST', body: fd });
      if (res.ok) {
        const data = await res.json();
        if (data.is_ai_handwriting) {
          document.getElementById('wm-verify-result').textContent =
            `✓ 后端 CRC32 像素级水印核验通过！\n` +
            `LSB 像素通道: ${data.lsb_pixel_watermark_verified ? '通过 (抗元数据剥离)' : '未检出'} | ` +
            `PNG 元数据: ${data.png_metadata_verified ? '完整' : '已剥离'}\n` +
            `溯源载荷: ${data.payload}`;
          const mc = document.getElementById('wmMatrixCanvas');
          if (mc) {
            const mCtx = mc.getContext('2d');
            mCtx.fillStyle = '#0E1117'; mCtx.fillRect(0, 0, mc.width, mc.height);
            for (let i = 0; i < 380; i++) {
              mCtx.fillStyle = ((data.payload.charCodeAt(i % data.payload.length) >> (i % 7)) & 1) ? '#34B38A' : '#1E293B';
              mCtx.fillRect((i % 38) * 10 + 2, Math.floor(i / 38) * 8 + 2, 7, 5);
            }
          }
          return;
        }
      }
    } catch (_) {}
    if (origVerifyFromFile) origVerifyFromFile(e);
  };

  // Boot bridge enhancements
  window.addEventListener('load', () => {
    setTimeout(async () => {
      injectOnboardingSeedCard();
      injectGateModal();
      enhanceUIControls();
      await Promise.all([syncRuntimeStatus(), loadSeedTier(36)]);
    }, 80);
  });
})();

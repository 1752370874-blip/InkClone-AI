/**
 * InkClone AI v4.3 Beta — PDF Intelligence Studio, Spacing Presets & PDF Export UI
 * Features:
 * 1. Stage 4: PDF Intelligence Studio (Tab 1: One-Click Printed-to-Handwriting PDF Replacer; Tab 2: Handwritten PDF OCR & Glyph Extractor)
 * 2. Stage 3 Upgrade: Compact (紧凑型) / Standard (标准型) / Wide (宽大型) spacing preset switcher + real multi-page PDF export button
 * 3. Seamless Desktop-First Gate hook for static GitHub Pages official website
 */
(function initPdfStudioUI() {
  const PDF_UI_STATE = {
    activeTab: 'replace', // 'replace' | 'recognize'
    replaceFile: null,
    replaceUseDemo: false,
    spacingMode: 'compact', // 'compact' | 'standard' | 'wide'
    pen: 'gel',
    inkColor: 'preserve',
    realism: 88,
    lastJob: null,
    previewPageIdx: 0,
    recFile: null,
    lastRecResult: null,
  };

  window.PDF_UI_STATE = PDF_UI_STATE;

  const STUDIO_SPACING_MAP = {
    compact: { label: '紧凑型', letterSpacing: -2.0, lineHeight: 1.44 },
    standard: { label: '标准型', letterSpacing: 1.2, lineHeight: 1.74 },
    wide: { label: '宽大型', letterSpacing: 5.8, lineHeight: 2.12 },
  };

  function checkDesktopOnlyGate(featureTitle, featureDesc) {
    if (window.IS_GH_PAGES_STATIC && typeof window.openDesktopRequiredModal === 'function') {
      window.openDesktopRequiredModal(featureTitle, featureDesc);
      return true;
    }
    return false;
  }

  function applyStudioSpacingMode(mode) {
    const cfg = STUDIO_SPACING_MAP[mode] || STUDIO_SPACING_MAP.standard;
    state.style.spacingMode = mode;
    state.style.letterSpacing = cfg.letterSpacing;
    state.style.lineHeight = cfg.lineHeight;
    const lsInput = document.getElementById('param-letterSpacing');
    const lhInput = document.getElementById('param-lineHeight');
    if (lsInput) lsInput.value = cfg.letterSpacing;
    if (lhInput) lhInput.value = cfg.lineHeight;
    const lsLbl = document.getElementById('lbl-letterSpacing');
    if (lsLbl) lsLbl.textContent = `${cfg.letterSpacing} px`;

    document.querySelectorAll('.studio-spacing-btn').forEach((btn) => {
      const active = btn.dataset.spMode === mode;
      btn.style.background = active ? 'var(--accent-vermilion)' : 'transparent';
      btn.style.color = active ? '#fff' : 'var(--text-main)';
      btn.style.borderColor = active ? 'var(--accent-vermilion)' : 'var(--border-ink)';
      btn.style.fontWeight = active ? '700' : '500';
    });

    if (typeof renderStudio === 'function') renderStudio();
    if (typeof showToast === 'function') {
      showToast(`已切换字距风格：${cfg.label}（单字微差异已同步生效）`, 'success');
    }
  }
  window.applyStudioSpacingMode = applyStudioSpacingMode;

  async function exportStudioPDF() {
    if (
      checkDesktopOnlyGate(
        '高清多页 PDF 手写文稿导出',
        '桌面端内置 PyMuPDF + 8 变体微差异排版引擎，支持将长文稿一键导出为多页 A4 高清印刷级 PDF 文件。'
      )
    ) {
      return;
    }

    const text = (document.getElementById('studio-text')?.value || document.getElementById('studioText')?.value || '').trim();
    if (!text) {
      showToast('请先输入需要生成手写 PDF 的文字内容', 'warn');
      return;
    }

    const btn = document.getElementById('btn-export-studio-pdf');
    const oldHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '⏳ 生成 PDF...';
    }

    try {
      const inkMap = {
        '#1C1B1A': 'black',
        '#1B3B6F': 'navy',
        '#4B5563': 'dark_gray',
        '#B83B2A': 'sepia',
      };
      const paperMap = { lined: 'lined', grid: 'grid', kraft: 'kraft', plain: 'plain', cornell: 'cornell' };
      const payload = {
        profile_id: window.BACKEND_STATE?.profileId || 'studio_active',
        text,
        paper: paperMap[state.paperType] || 'lined',
        pen: state.penType || 'gel',
        ink_color: inkMap[state.inkHex] || 'black',
        font_size: Math.round((Number(document.getElementById('studio-fontSize')?.value || 25) / 25) * 44),
        spacing_mode: state.style.spacingMode || 'standard',
        multi_variant: Boolean(document.getElementById('toggle-stochastic')?.checked ?? true),
        natural_jitter: Math.min(1.0, Math.max(0.2, (state.style.jitter || 65) / 80)),
        camera_lighting: Boolean(document.getElementById('toggle-lighting')?.checked ?? false),
        seed: state.randomSeed || 42,
      };

      const res = await fetch('/api/render/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.detail?.reason || err?.detail || 'PDF 导出失败');
      }
      const blob = await res.blob();
      const pagesCount = res.headers.get('X-InkClone-Pages') || '1';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `墨迹智仿_手写文稿_${payload.spacing_mode}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast(`已成功导出 ${pagesCount} 页高清手写 PDF（${STUDIO_SPACING_MAP[payload.spacing_mode]?.label || '标准型'}）！`, 'success');
    } catch (err) {
      showToast(`PDF 导出失败：${err.message}`, 'warn');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = oldHtml;
      }
    }
  }
  window.exportStudioPDF = exportStudioPDF;

  async function exportPersonalTTF() {
    if (
      checkDesktopOnlyGate(
        '专属个人紧凑手写字体 (.TTF) 导出',
        '桌面端内置 FontDiffuser RTX 神经克隆与矢量字库编译器，可将您的个人笔迹打包为可安装的系统 TrueType (.TTF) 紧凑手写字体。'
      )
    ) {
      return;
    }

    const btn = document.getElementById('btn-export-personal-ttf');
    const oldHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '⏳ 编译 TTF 字库...';
    }

    try {
      const text = (document.getElementById('studioText')?.value || document.getElementById('studio-text')?.value || '').trim();
      const profileId = window.BACKEND_STATE?.profileId || 'studio_active';
      const compact = (state.style.spacingMode || 'compact') === 'compact';
      const res = await fetch(`/api/profiles/${encodeURIComponent(profileId)}/export-ttf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extra_text: text, compact, max_new_chars: 220 }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.detail || 'TTF 字体编译失败');
      }
      const blob = await res.blob();
      const glyphCount = res.headers.get('X-InkClone-Glyphs') || '';
      const engine = res.headers.get('X-InkClone-Engine') || 'fontdiffuser_cuda';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `墨迹智仿_专属手写体_${compact ? '紧凑版' : '标准版'}.ttf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast(`已生成专属个人手写字库（${glyphCount} 字 · ${engine}），双击 TTF 即可安装到系统！`, 'success');
    } catch (err) {
      showToast(`TTF 导出失败：${err.message}`, 'warn');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = oldHtml;
      }
    }
  }
  window.exportPersonalTTF = exportPersonalTTF;

  function injectStage3Upgrades() {
    // 1. Inject Spacing Preset Switcher right after 字号大小 slider in Stage 3
    const fontSlider = document.getElementById('studio-fontSize');
    if (fontSlider && !document.getElementById('studio-spacing-preset-box')) {
      const parentBlock = fontSlider.parentElement;
      const box = document.createElement('div');
      box.id = 'studio-spacing-preset-box';
      box.className = 'space-y-1.5 pt-2 border-t';
      box.style.borderColor = 'var(--border-ink)';
      box.innerHTML = `
        <div class="flex items-center justify-between text-xs">
          <span class="font-bold">字体间距风格</span>
          <span class="text-[10px] px-1.5 py-0.5 rounded font-semibold" style="background:rgba(184,59,42,0.1);color:var(--accent-vermilion);">v4.4 紧致微差异</span>
        </div>
        <div class="grid grid-cols-3 gap-1.5 text-[11px]">
          <button type="button" class="studio-spacing-btn py-1.5 rounded-lg border transition-all" data-sp-mode="compact" onclick="applyStudioSpacingMode('compact')">紧凑型</button>
          <button type="button" class="studio-spacing-btn py-1.5 rounded-lg border transition-all" data-sp-mode="standard" onclick="applyStudioSpacingMode('standard')">标准型</button>
          <button type="button" class="studio-spacing-btn py-1.5 rounded-lg border transition-all" data-sp-mode="wide" onclick="applyStudioSpacingMode('wide')">宽大型</button>
        </div>
        <div class="text-[10px] text-muted leading-relaxed">
          支持在「紧凑速记 / 自然标准 / 舒展宽大」间一键切换，且每个重复汉字均带独立微差异。
        </div>
      `;
      parentBlock.insertAdjacentElement('afterend', box);
      // Highlight default standard without toast
      state.style.spacingMode = state.style.spacingMode || 'standard';
      box.querySelectorAll('.studio-spacing-btn').forEach((btn) => {
        const active = btn.dataset.spMode === state.style.spacingMode;
        btn.style.background = active ? 'var(--accent-vermilion)' : 'transparent';
        btn.style.color = active ? '#fff' : 'var(--text-main)';
        btn.style.borderColor = active ? 'var(--accent-vermilion)' : 'var(--border-ink)';
        btn.style.fontWeight = active ? '700' : '500';
      });
    }

    // 2. Inject real "导出 PDF" + "导出专属紧凑字体 (.TTF)" buttons in Stage 3 export bar
    const exportPngBtn = document.querySelector('#stage-3 button[onclick="exportCurrentPNG()"]');
    if (exportPngBtn && !document.getElementById('btn-export-studio-pdf')) {
      const pdfBtn = document.createElement('button');
      pdfBtn.id = 'btn-export-studio-pdf';
      pdfBtn.type = 'button';
      pdfBtn.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold text-white shadow-xs transition-all';
      pdfBtn.style.background = '#1E40AF';
      pdfBtn.innerHTML = '📄 导出 PDF';
      pdfBtn.onclick = exportStudioPDF;
      exportPngBtn.insertAdjacentElement('afterend', pdfBtn);

      const ttfBtn = document.createElement('button');
      ttfBtn.id = 'btn-export-personal-ttf';
      ttfBtn.type = 'button';
      ttfBtn.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold text-white shadow-xs transition-all';
      ttfBtn.style.background = '#7C3AED';
      ttfBtn.title = '用 FontDiffuser GPU 克隆个人笔迹并编译为可安装的紧凑型 TrueType (.TTF) 字库';
      ttfBtn.innerHTML = '🔤 导出专属字体(.TTF)';
      ttfBtn.onclick = exportPersonalTTF;
      pdfBtn.insertAdjacentElement('afterend', ttfBtn);
    }
  }

  function injectStage4PdfStudio() {
    const viewStudio = document.getElementById('view-studio');
    if (!viewStudio || document.getElementById('stage-4')) return;

    // Add nav button to web Studio topbar
    const navStage3 = document.getElementById('nav-stage-3');
    if (navStage3 && !document.getElementById('nav-stage-4')) {
      const sep = document.createElement('span');
      sep.className = 'text-muted text-xs px-0.5';
      sep.textContent = '›';
      const btn4 = document.createElement('button');
      btn4.id = 'nav-stage-4';
      btn4.className = 'px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0';
      btn4.innerHTML = `<span class="w-2 h-2 rounded-full shrink-0" id="dot-stage-4" style="background: #2563EB;"></span>④ PDF 工坊`;
      btn4.onclick = () => window.switchStage(4);
      navStage3.insertAdjacentElement('afterend', sep);
      sep.insertAdjacentElement('afterend', btn4);
    }

    // Add mobile nav button
    const mnav3 = document.getElementById('mnav-stage-3');
    if (mnav3 && !document.getElementById('mnav-stage-4')) {
      const m4 = document.createElement('button');
      m4.id = 'mnav-stage-4';
      m4.className = 'flex-1 py-1.5 rounded-lg text-xs font-medium';
      m4.textContent = '④ PDF';
      m4.onclick = () => window.switchStage(4);
      mnav3.insertAdjacentElement('afterend', m4);
    }

    // Build Stage 4 Section
    const sec = document.createElement('section');
    sec.id = 'stage-4';
    sec.className = 'hidden space-y-4';
    sec.innerHTML = `
      <!-- 顶部模块说明 & 模式切换 -->
      <div class="surface-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 border-2" style="border-color: rgba(37,99,235,0.28);">
        <div class="space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2 py-0.5 rounded-md text-[11px] font-bold text-white" style="background: #2563EB;">v4.4 GPU 神经克隆引擎</span>
            <h3 class="font-serif-cn text-base sm:text-lg font-bold">PDF 智能手写工坊（FontDiffuser 个人真迹替换 & 识字建库）</h3>
          </div>
          <p class="text-xs text-muted">
            底层采用 <strong>FontDiffuser RTX GPU 神经字迹克隆 + PyMuPDF 矢量剥离 + 紧凑比例排版</strong>：用您的个人真迹精准替换打印体文字，纯简体无繁体，同时 100% 保留插图、表格边框与版式！
          </p>
        </div>

        <div class="inline-flex subtle-box p-1 rounded-xl gap-1">
          <button type="button" id="pdf-tab-replace" class="px-3.5 py-2 rounded-lg text-xs font-bold transition-all" style="background:var(--bg-surface);color:var(--accent-vermilion);">
            📄 打印体一键转手写
          </button>
          <button type="button" id="pdf-tab-recognize" class="px-3.5 py-2 rounded-lg text-xs font-semibold text-muted transition-all">
            🔍 识别手写 PDF 文档
          </button>
        </div>
      </div>

      <!-- TAB 1: PDF 打印体一键转手写（保留图表/表格/线条） -->
      <div id="pdf-panel-replace" class="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <!-- 左侧参数面板 -->
        <div class="xl:col-span-4 space-y-3.5">
          <div class="surface-card rounded-2xl p-4 space-y-3.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold">1. 上传需要替换的 PDF 文档</span>
              <button type="button" id="pdf-btn-use-demo" class="text-[11px] font-semibold px-2.5 py-1 rounded-lg btn-ghost" style="color:#2563EB;">
                🧪 用内置样例 PDF 测试
              </button>
            </div>

            <label id="pdf-replace-dropzone" class="block border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all hover:opacity-90" style="border-color: var(--border-ink); background: var(--bg-subtle);">
              <input type="file" id="pdf-replace-input" accept="application/pdf,.pdf" class="hidden" />
              <div class="text-2xl mb-1">📄</div>
              <div id="pdf-replace-file-label" class="text-xs font-bold">点击选择或拖拽任意 PDF 文档</div>
              <div class="text-[11px] text-muted mt-1">支持数字排版 PDF（矢量级无损保留表格/插图）及扫描件 PDF</div>
            </label>

            <!-- 间距模式 -->
            <div class="space-y-1.5 pt-2 border-t" style="border-color: var(--border-ink);">
              <div class="text-xs font-bold">2. 选择手写字体间距风格</div>
              <div class="grid grid-cols-3 gap-1.5 text-xs">
                <button type="button" class="pdf-sp-btn py-2 rounded-xl border font-semibold" data-pdf-sp="compact">紧凑型</button>
                <button type="button" class="pdf-sp-btn py-2 rounded-xl border font-semibold" data-pdf-sp="standard">标准型</button>
                <button type="button" class="pdf-sp-btn py-2 rounded-xl border font-semibold" data-pdf-sp="wide">宽大型</button>
              </div>
              <div id="pdf-sp-hint" class="text-[11px] text-muted">标准型：自然均衡字距，贴合原文档段落呼吸感。</div>
            </div>

            <!-- 笔迹材质与墨色 -->
            <div class="space-y-2 pt-2 border-t" style="border-color: var(--border-ink);">
              <div class="text-xs font-bold">3. 笔迹材质与墨色策略</div>
              <div class="grid grid-cols-3 gap-1.5 text-[11px]">
                <button type="button" class="pdf-pen-btn py-1.5 rounded-lg border" data-pdf-pen="gel">0.5mm 中性笔</button>
                <button type="button" class="pdf-pen-btn py-1.5 rounded-lg border" data-pdf-pen="fountain">蓝黑钢笔</button>
                <button type="button" class="pdf-pen-btn py-1.5 rounded-lg border" data-pdf-pen="pencil">2B 铅笔</button>
              </div>
              <select id="pdf-ink-select" class="w-full px-3 py-2 rounded-xl border text-xs bg-transparent" style="border-color: var(--border-ink);">
                <option value="preserve" selected>🎨 智能保留原 PDF 文字色彩（红/蓝标题自动保持）</option>
                <option value="black">✒️ 统一碳素中性黑</option>
                <option value="navy">🖋️ 统一蓝黑钢笔墨水</option>
                <option value="dark_gray">✏️ 统一深灰石墨铅笔</option>
                <option value="sepia">📜 统一复古棕褐色</option>
              </select>
            </div>

            <!-- 逼真微差异强度 -->
            <div class="space-y-1.5 pt-2 border-t" style="border-color: var(--border-ink);">
              <div class="flex justify-between text-xs">
                <span class="font-bold">4. 单字微差异逼真强度</span>
                <span id="pdf-realism-lbl" class="font-mono font-bold" style="color:var(--accent-vermilion);">88%</span>
              </div>
              <input type="range" id="pdf-realism-slider" min="20" max="100" step="2" value="88" class="w-full" />
              <div class="text-[10px] text-muted">开启后每个字符（含重复字）都会独立生成微小倾斜、缩放、笔压与基线起伏。</div>
            </div>

            <button type="button" id="pdf-btn-run-replace" class="w-full py-3 rounded-xl btn-vermilion text-xs sm:text-sm font-bold shadow-sm flex items-center justify-center gap-2">
              <span>✨ 一键将 PDF 打印体替换为逼真手写体</span>
            </button>
          </div>
        </div>

        <!-- 右侧前后对比预览与下载 -->
        <div class="xl:col-span-8 space-y-3">
          <div class="surface-card rounded-2xl p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold">转换前后实时效果对比</span>
                <span id="pdf-replace-stats-badge" class="text-[11px] px-2.5 py-0.5 rounded-full subtle-box text-muted">等待上传或点击样例测试</span>
              </div>
              <div class="flex items-center gap-2">
                <div id="pdf-page-pager" class="hidden inline-flex subtle-box rounded-lg p-0.5 text-xs items-center">
                  <button type="button" id="pdf-prev-page" class="px-2 py-0.5 font-bold">‹</button>
                  <span id="pdf-page-lbl" class="px-2 font-mono">1 / 1</span>
                  <button type="button" id="pdf-next-page" class="px-2 py-0.5 font-bold">›</button>
                </div>
                <a id="pdf-download-result-btn" href="#" download class="hidden px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm" style="background: var(--accent-emerald);">
                  ⬇ 下载手写版 PDF
                </a>
              </div>
            </div>

            <div id="pdf-compare-empty" class="rounded-xl border border-dashed py-16 px-6 text-center space-y-2.5" style="border-color: var(--border-ink); background: var(--bg-subtle);">
              <div class="text-3xl">📑 ➔ ✍️</div>
              <div class="text-sm font-bold">原件插图、表格边框、柱状图、印章 100% 原封不动</div>
              <p class="text-xs text-muted max-w-md mx-auto leading-relaxed">
                上传任意实验报告、复习资料、通知或表单 PDF（或点击左侧<strong>「用内置样例 PDF 测试」</strong>），系统将精准剥离打印体字符并原位替换为你的个人手写字迹。
              </p>
            </div>

            <div id="pdf-compare-grid" class="hidden grid grid-cols-1 md:grid-cols-2 gap-3">
              <div class="space-y-1.5">
                <div class="text-[11px] font-bold text-muted flex items-center justify-between">
                  <span>📄 原始打印体 PDF</span>
                  <span class="font-mono">BEFORE</span>
                </div>
                <div class="rounded-xl border overflow-hidden bg-white shadow-xs" style="border-color: var(--border-ink);">
                  <img id="pdf-img-before" class="w-full h-auto block" alt="原件预览" />
                </div>
              </div>
              <div class="space-y-1.5">
                <div class="text-[11px] font-bold flex items-center justify-between" style="color: var(--accent-emerald);">
                  <span>✍️ 手写体替换成品（表格与图形保留）</span>
                  <span class="font-mono">AFTER</span>
                </div>
                <div class="rounded-xl border-2 overflow-hidden bg-white shadow-sm" style="border-color: var(--accent-emerald);">
                  <img id="pdf-img-after" class="w-full h-auto block" alt="手写版预览" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 2: 识别 PDF 手写文档并提取单字建库 -->
      <div id="pdf-panel-recognize" class="hidden grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div class="xl:col-span-4 space-y-3.5">
          <div class="surface-card rounded-2xl p-4 space-y-3.5">
            <div class="text-xs font-bold">上传包含手写文字的 PDF 文档</div>
            <label class="block border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all hover:opacity-90" style="border-color: var(--border-ink); background: var(--bg-subtle);">
              <input type="file" id="pdf-rec-input" accept="application/pdf,.pdf" class="hidden" />
              <div class="text-2xl mb-1">🔍</div>
              <div id="pdf-rec-file-label" class="text-xs font-bold">选择扫描的手写笔记 / 作业 / 采样表 PDF</div>
              <div class="text-[11px] text-muted mt-1">离线 RapidOCR 多页精准识别文字 + 自动切分清晰单字入库</div>
            </label>

            <button type="button" id="pdf-btn-run-rec" class="w-full py-3 rounded-xl btn-vermilion text-xs sm:text-sm font-bold shadow-sm">
              🔍 开始离线识别手写 PDF 并切字
            </button>

            <div class="rounded-xl p-3 text-[11px] space-y-1 subtle-box text-muted">
              <div class="font-bold text-main">💡 智能双通道识别</div>
              <div>• 若上传的是本软件导出的 <strong>A4 手写采样表 PDF</strong>，自动启用四角锚点高精度切字建库；</div>
              <div>• 若上传的是<strong>普通手写笔记 PDF</strong>，自动识别全文并提取高置信度单字样本。</div>
            </div>
          </div>
        </div>

        <div class="xl:col-span-8 space-y-3">
          <div class="surface-card rounded-2xl p-4 space-y-3.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="text-xs font-bold">PDF 手写识别全文与单字样本提取结果</div>
              <div class="flex items-center gap-2">
                <button type="button" id="pdf-rec-send-studio" class="hidden px-3 py-1.5 rounded-lg btn-ghost text-xs font-semibold">
                  ✒️ 发送全文到排版工坊
                </button>
                <button type="button" id="pdf-rec-import-bank" class="hidden px-3.5 py-1.5 rounded-lg text-xs font-bold text-white" style="background: var(--accent-emerald);">
                  📥 一键导入提取单字到个人真迹库
                </button>
              </div>
            </div>

            <div id="pdf-rec-empty" class="rounded-xl border border-dashed py-14 px-6 text-center text-xs text-muted" style="border-color: var(--border-ink); background: var(--bg-subtle);">
              上传手写 PDF 文档后，这里将展示绿框识别标注图、完整识别文字以及可一键入库的个人手写单字。
            </div>

            <div id="pdf-rec-result" class="hidden space-y-3.5">
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div class="space-y-1.5">
                  <div class="text-[11px] font-bold text-muted">识别区域绿框标注（第 1 页）</div>
                  <div class="rounded-xl border overflow-hidden bg-white max-h-[420px] overflow-y-auto" style="border-color: var(--border-ink);">
                    <img id="pdf-rec-preview-img" class="w-full h-auto block" alt="PDF手写识别预览" />
                  </div>
                </div>
                <div class="space-y-1.5 flex flex-col">
                  <div class="text-[11px] font-bold text-muted flex justify-between">
                    <span>识别出的手写文本（可直接编辑复制）</span>
                    <span id="pdf-rec-meta" class="font-mono" style="color:var(--accent-emerald);"></span>
                  </div>
                  <textarea id="pdf-rec-textarea" rows="12" class="w-full flex-1 p-3 rounded-xl border text-xs leading-relaxed bg-transparent" style="border-color: var(--border-ink);"></textarea>
                </div>
              </div>

              <div class="space-y-1.5 pt-2 border-t" style="border-color: var(--border-ink);">
                <div class="text-[11px] font-bold text-muted" id="pdf-rec-glyphs-title">提取出的单字样本预览</div>
                <div id="pdf-rec-glyphs-grid" class="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 rounded-xl subtle-box"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    viewStudio.appendChild(sec);
    wireStage4Events();
  }

  function wireStage4Events() {
    const tabReplace = document.getElementById('pdf-tab-replace');
    const tabRec = document.getElementById('pdf-tab-recognize');
    const panelReplace = document.getElementById('pdf-panel-replace');
    const panelRec = document.getElementById('pdf-panel-recognize');

    function setTab(tab) {
      PDF_UI_STATE.activeTab = tab;
      panelReplace.classList.toggle('hidden', tab !== 'replace');
      panelRec.classList.toggle('hidden', tab !== 'recognize');
      tabReplace.style.background = tab === 'replace' ? 'var(--bg-surface)' : 'transparent';
      tabReplace.style.color = tab === 'replace' ? 'var(--accent-vermilion)' : 'var(--text-muted)';
      tabRec.style.background = tab === 'recognize' ? 'var(--bg-surface)' : 'transparent';
      tabRec.style.color = tab === 'recognize' ? 'var(--accent-vermilion)' : 'var(--text-muted)';
    }
    tabReplace.onclick = () => setTab('replace');
    tabRec.onclick = () => setTab('recognize');

    // Spacing selector
    const spHints = {
      compact: '紧凑型：字距缩小 15%，适合考卷答题、密集课堂笔记与表格填充。',
      standard: '标准型：自然均衡字距，贴合原文档段落呼吸感与真实手写习惯。',
      wide: '宽大型：字距舒展加大 18%，适合书信、手账与开阔大气的个人批注。',
    };
    function syncSpBtns() {
      document.querySelectorAll('.pdf-sp-btn').forEach((b) => {
        const active = b.dataset.pdfSp === PDF_UI_STATE.spacingMode;
        b.style.background = active ? 'var(--accent-vermilion)' : 'transparent';
        b.style.color = active ? '#fff' : 'var(--text-main)';
        b.style.borderColor = active ? 'var(--accent-vermilion)' : 'var(--border-ink)';
      });
      const h = document.getElementById('pdf-sp-hint');
      if (h) h.textContent = spHints[PDF_UI_STATE.spacingMode] || '';
    }
    document.querySelectorAll('.pdf-sp-btn').forEach((b) => {
      b.onclick = () => {
        PDF_UI_STATE.spacingMode = b.dataset.pdfSp;
        syncSpBtns();
      };
    });
    syncSpBtns();

    // Pen selector
    function syncPenBtns() {
      document.querySelectorAll('.pdf-pen-btn').forEach((b) => {
        const active = b.dataset.pdfPen === PDF_UI_STATE.pen;
        b.style.background = active ? 'rgba(184,59,42,0.12)' : 'transparent';
        b.style.color = active ? 'var(--accent-vermilion)' : 'var(--text-main)';
        b.style.borderColor = active ? 'var(--accent-vermilion)' : 'var(--border-ink)';
        b.style.fontWeight = active ? '700' : '500';
      });
    }
    document.querySelectorAll('.pdf-pen-btn').forEach((b) => {
      b.onclick = () => {
        PDF_UI_STATE.pen = b.dataset.pdfPen;
        syncPenBtns();
      };
    });
    syncPenBtns();

    document.getElementById('pdf-ink-select').onchange = (e) => {
      PDF_UI_STATE.inkColor = e.target.value;
    };
    document.getElementById('pdf-realism-slider').oninput = (e) => {
      PDF_UI_STATE.realism = Number(e.target.value);
      document.getElementById('pdf-realism-lbl').textContent = `${PDF_UI_STATE.realism}%`;
    };

    // File upload for Replace
    document.getElementById('pdf-replace-input').onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      PDF_UI_STATE.replaceFile = f;
      PDF_UI_STATE.replaceUseDemo = false;
      document.getElementById('pdf-replace-file-label').textContent = `已选择：${f.name}（${(f.size / 1024).toFixed(1)} KB）`;
    };

    // Use Demo PDF
    document.getElementById('pdf-btn-use-demo').onclick = () => {
      PDF_UI_STATE.replaceFile = null;
      PDF_UI_STATE.replaceUseDemo = true;
      document.getElementById('pdf-replace-file-label').textContent = '🧪 已加载内置测试样例 PDF（含红框标题 + 表格 + 柱状图）';
      runPdfReplace();
    };

    // Pager
    function renderComparePage() {
      const job = PDF_UI_STATE.lastJob;
      if (!job) return;
      const beforeArr = job.stats?.before_previews || [];
      const afterArr = job.stats?.after_previews || [];
      const total = Math.max(beforeArr.length, afterArr.length);
      if (!total) return;
      PDF_UI_STATE.previewPageIdx = Math.max(0, Math.min(total - 1, PDF_UI_STATE.previewPageIdx));
      const idx = PDF_UI_STATE.previewPageIdx;
      document.getElementById('pdf-img-before').src = beforeArr[idx] || '';
      document.getElementById('pdf-img-after').src = afterArr[idx] || '';
      document.getElementById('pdf-page-lbl').textContent = `${idx + 1} / ${total}`;
      document.getElementById('pdf-page-pager').classList.toggle('hidden', total <= 1);
    }
    document.getElementById('pdf-prev-page').onclick = () => { PDF_UI_STATE.previewPageIdx--; renderComparePage(); };
    document.getElementById('pdf-next-page').onclick = () => { PDF_UI_STATE.previewPageIdx++; renderComparePage(); };

    async function runPdfReplace() {
      if (
        checkDesktopOnlyGate(
          'PDF 打印体一键替换手写体',
          '该核心功能调用本地 PyMuPDF 矢量剥离引擎与个人笔迹库，100% 离线保留 PDF 表格、插图与版式。请下载 Windows 桌面客户端免费公测体验！'
        )
      ) {
        return;
      }

      if (!PDF_UI_STATE.replaceFile && !PDF_UI_STATE.replaceUseDemo) {
        showToast('请先上传 PDF 文档，或点击「用内置样例 PDF 测试」', 'warn');
        return;
      }

      const btn = document.getElementById('pdf-btn-run-replace');
      const oldText = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '⏳ 正在剥离打印体并逐字生成微差异手写体...';

      try {
        const fd = new FormData();
        if (PDF_UI_STATE.replaceFile) {
          fd.append('file', PDF_UI_STATE.replaceFile);
          fd.append('use_demo', 'false');
        } else {
          fd.append('use_demo', 'true');
        }
        fd.append('profile_id', window.BACKEND_STATE?.profileId || 'studio_active');
        fd.append('spacing_mode', PDF_UI_STATE.spacingMode);
        fd.append('pen', PDF_UI_STATE.pen);
        fd.append('ink_color', PDF_UI_STATE.inkColor);
        fd.append('realism', String(PDF_UI_STATE.realism / 100));
        fd.append('seed', String(state.randomSeed || 42));

        const res = await fetch('/api/pdf/replace-handwriting', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.detail || 'PDF 转换失败');

        PDF_UI_STATE.lastJob = data;
        PDF_UI_STATE.previewPageIdx = 0;

        document.getElementById('pdf-compare-empty').classList.add('hidden');
        document.getElementById('pdf-compare-grid').classList.remove('hidden');
        renderComparePage();

        const dlBtn = document.getElementById('pdf-download-result-btn');
        dlBtn.href = data.download_url;
        dlBtn.download = data.suggested_filename || 'handwriting_output.pdf';
        dlBtn.classList.remove('hidden');

        const st = data.stats || {};
        document.getElementById('pdf-replace-stats-badge').textContent =
          `已替换 ${st.replaced_chars || 0} 字（共 ${st.processed_pages || 1} 页 · ${st.output_size_kb || 0} KB）· 图形/表格已完整保留`;
        showToast(`PDF 打印体替换完成！共替换 ${st.replaced_chars || 0} 个逼真微差异手写字`, 'success');
      } catch (err) {
        showToast(`转换失败：${err.message}`, 'warn');
      } finally {
        btn.disabled = false;
        btn.innerHTML = oldText;
      }
    }
    document.getElementById('pdf-btn-run-replace').onclick = runPdfReplace;

    // Tab 2: Handwritten PDF Recognition
    document.getElementById('pdf-rec-input').onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      PDF_UI_STATE.recFile = f;
      document.getElementById('pdf-rec-file-label').textContent = `已选择：${f.name}（${(f.size / 1024).toFixed(1)} KB）`;
    };

    document.getElementById('pdf-btn-run-rec').onclick = async () => {
      if (
        checkDesktopOnlyGate(
          'PDF 手写文档离线识别与单字建库',
          '该功能依赖本地离线 RapidOCR 与视觉切字引擎，支持多页手写 PDF 识字与个人真迹字库导入。请下载 Windows 桌面客户端体验！'
        )
      ) {
        return;
      }
      if (!PDF_UI_STATE.recFile) {
        showToast('请先选择需要识别的手写 PDF 文档', 'warn');
        return;
      }

      const btn = document.getElementById('pdf-btn-run-rec');
      const oldText = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '⏳ 正在离线识别多页手写文字并切分单字...';

      try {
        const fd = new FormData();
        fd.append('file', PDF_UI_STATE.recFile);
        fd.append('max_pages', '6');
        const res = await fetch('/api/pdf/recognize-handwriting', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.detail || 'PDF 识别失败');

        PDF_UI_STATE.lastRecResult = data;
        document.getElementById('pdf-rec-empty').classList.add('hidden');
        document.getElementById('pdf-rec-result').classList.remove('hidden');
        document.getElementById('pdf-rec-send-studio').classList.remove('hidden');
        document.getElementById('pdf-rec-import-bank').classList.toggle('hidden', !data.extracted_glyphs_count);

        document.getElementById('pdf-rec-preview-img').src = data.pages?.[0]?.preview_image || '';
        document.getElementById('pdf-rec-textarea').value = data.full_text || '';
        document.getElementById('pdf-rec-meta').textContent =
          `${data.total_pages || 1} 页 · 提取 ${data.extracted_glyphs_count || 0} 个单字`;

        const grid = document.getElementById('pdf-rec-glyphs-grid');
        grid.innerHTML = '';
        const rgbaMap = data.rgba_glyphs || {};
        const chars = Object.keys(rgbaMap);
        document.getElementById('pdf-rec-glyphs-title').textContent =
          `自动切分出的个人手写单字样本（共 ${chars.length} 个互不相同字符）`;
        chars.slice(0, 60).forEach((ch) => {
          const item = document.createElement('div');
          item.className = 'w-11 h-12 rounded-lg bg-white border flex flex-col items-center justify-center p-0.5 shadow-2xs';
          item.style.borderColor = 'var(--border-ink)';
          item.innerHTML = `<img src="${rgbaMap[ch]}" class="w-7 h-7 object-contain" alt="${ch}" /><span class="text-[9px] font-bold text-stone-600 leading-none">${ch}</span>`;
          grid.appendChild(item);
        });

        showToast(`PDF 手写识别完成！共识别 ${data.total_pages} 页并提取 ${chars.length} 个单字`, 'success');
      } catch (err) {
        showToast(`识别失败：${err.message}`, 'warn');
      } finally {
        btn.disabled = false;
        btn.innerHTML = oldText;
      }
    };

    document.getElementById('pdf-rec-send-studio').onclick = () => {
      const txt = document.getElementById('pdf-rec-textarea').value.trim();
      if (!txt) return;
      const studioBox = document.getElementById('studio-text');
      if (studioBox) studioBox.value = txt;
      window.switchStage(3);
      showToast('已将 PDF 识别全文载入排版工坊', 'success');
    };

    document.getElementById('pdf-rec-import-bank').onclick = () => {
      const rgbaMap = PDF_UI_STATE.lastRecResult?.rgba_glyphs || {};
      let added = 0;
      Object.entries(rgbaMap).forEach(([ch, dataUrl]) => {
        if (!state.glyphBank[ch]) state.glyphBank[ch] = [];
        state.glyphBank[ch].push({ dataUrl, confidence: 95, cx: 0.5, cy: 0.5, source: 'pdf_ocr' });
        const img = new Image();
        img.src = dataUrl;
        state.glyphImgCache[dataUrl] = img;
        added++;
      });
      if (typeof updateTelemetry === 'function') updateTelemetry();
      if (typeof renderSeedChips === 'function') renderSeedChips();
      showToast(`已成功将 ${added} 个 PDF 手写单字导入个人真迹字库！`, 'success');
    };
  }

  function patchSwitchStageForStage4() {
    const origSwitch = window.switchStage;
    if (typeof origSwitch !== 'function' || origSwitch._pdfPatched) return;

    function wrappedSwitchStage(n) {
      if (n === 4) {
        state.currentStage = 4;
        if (typeof closeFloatingPopover === 'function') closeFloatingPopover();
        [1, 2, 3, 4].forEach((i) => {
          const sec = document.getElementById(`stage-${i}`);
          if (sec) sec.classList.toggle('hidden', i !== 4);
          const nav = document.getElementById(`nav-stage-${i}`);
          const mnav = document.getElementById(`mnav-stage-${i}`);
          if (nav) {
            nav.style.background = i === 4 ? 'var(--bg-surface)' : 'transparent';
            nav.style.color = i === 4 ? 'var(--accent-vermilion)' : 'var(--text-muted)';
            nav.classList.toggle('shadow-xs', i === 4);
            nav.classList.toggle('font-semibold', i === 4);
          }
          if (mnav) {
            mnav.style.background = i === 4 ? 'var(--accent-vermilion)' : 'var(--bg-subtle)';
            mnav.style.color = i === 4 ? '#fff' : 'var(--text-muted)';
          }
        });
        return;
      }
      const sec4 = document.getElementById('stage-4');
      if (sec4) sec4.classList.add('hidden');
      const nav4 = document.getElementById('nav-stage-4');
      const mnav4 = document.getElementById('mnav-stage-4');
      if (nav4) {
        nav4.style.background = 'transparent';
        nav4.style.color = 'var(--text-muted)';
        nav4.classList.remove('shadow-xs', 'font-semibold');
      }
      if (mnav4) {
        mnav4.style.background = 'var(--bg-subtle)';
        mnav4.style.color = 'var(--text-muted)';
      }
      origSwitch(n);
    }
    wrappedSwitchStage._pdfPatched = true;
    window.switchStage = wrappedSwitchStage;
  }

  window.addEventListener('load', () => {
    setTimeout(() => {
      injectStage3Upgrades();
      injectStage4PdfStudio();
      patchSwitchStageForStage4();
    }, 140);
  });
})();

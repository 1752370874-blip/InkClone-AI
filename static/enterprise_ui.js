/**
 * InkClone AI Enterprise B2B Workbench:
 * 1. Real persistent B2B consultation leads (POST/GET/DELETE /api/b2b/leads + CSV export)
 * 2. Batch Handwritten Thank-You Card Generator with {{name}} / {{product}} variables & .zip download
 * 3. Real Developer API Key issuance, revocation, cURL/Python snippets & live POST /api/v1/handwrite tester
 */
(function initEnterpriseWorkbench() {
  let activeEntTab = 'batch';
  let latestLeads = [];
  let latestKeys = [];

  function fmtTime(ts) {
    if (!ts) return '-';
    const d = new Date(ts * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  // 1. Upgrade existing business consultation modal form to persist to real backend!
  window.submitBusinessForm = async function submitRealB2BLead(e) {
    e.preventDefault();
    const form = e.target;
    const inputs = form.querySelectorAll('input, textarea');
    const companyName = inputs[0]?.value?.trim() || '';
    const contact = inputs[1]?.value?.trim() || '';
    const notes = inputs[2]?.value?.trim() || '';
    const title = document.getElementById('biz-modal-title')?.textContent?.trim() || '商务合作预约';

    try {
      const res = await fetch('/api/b2b/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_name: companyName, contact, notes, title }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || '提交失败');
      document.getElementById('businessModal').classList.add('hidden');
      form.reset();
      showToast(`✓ 预约单 ${data.lead.lead_id} 已永久存入本地线索库！可在企业工作台查看`, 'success');
      await refreshLeadsCountBadge();
    } catch (err) {
      showToast(`预约保存失败：${err.message}`, 'warn');
    }
  };

  async function refreshLeadsCountBadge() {
    try {
      const res = await fetch('/api/b2b/leads');
      if (!res.ok) return;
      const data = await res.json();
      latestLeads = data.leads || [];
      const badge = document.getElementById('b2b-leads-count-pill');
      if (badge) badge.textContent = String(latestLeads.length);
    } catch (_) {}
  }

  // 2. Build 3-Tab Enterprise Workbench Modal
  function injectEnterpriseModal() {
    if (document.getElementById('enterpriseHubModal')) return;
    const modal = document.createElement('div');
    modal.id = 'enterpriseHubModal';
    modal.className = 'hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto';
    modal.innerHTML = `
      <div class="surface-card rounded-3xl max-w-5xl w-full p-5 sm:p-6 space-y-4 my-auto max-h-[92vh] flex flex-col">
        <div class="flex items-start justify-between gap-3 border-b pb-3 shrink-0" style="border-color:var(--border-ink);">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-md text-[11px] font-bold text-white" style="background:var(--accent-ink);">Enterprise & API</span>
              <span class="text-xs text-muted">真实后端落库 · 批量制卡 · 开放 API 鉴权</span>
            </div>
            <h3 class="font-serif-cn text-lg sm:text-xl font-bold mt-1">B 端批量感谢卡与开发者 API 工作台</h3>
          </div>
          <button id="ent-modal-close" class="w-8 h-8 rounded-xl btn-ghost text-xs font-bold shrink-0">✕</button>
        </div>

        <!-- Tabs -->
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button data-ent-tab="batch" class="ent-tab-btn px-3.5 py-2 rounded-xl text-xs font-bold">🎁 批量手写感谢卡（ZIP 打包）</button>
          <button data-ent-tab="api" class="ent-tab-btn px-3.5 py-2 rounded-xl text-xs font-bold">🔑 开发者 API Key 与在线调试</button>
          <button data-ent-tab="leads" class="ent-tab-btn px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5">
            <span>📋 商务预约线索库</span>
            <span id="b2b-leads-count-pill" class="px-1.5 py-0.2 rounded-full text-[10px] font-mono text-white" style="background:var(--accent-vermilion);">0</span>
          </button>
        </div>

        <!-- Scrollable Body -->
        <div class="flex-1 overflow-y-auto pr-1 space-y-4">
          <!-- TAB 1: Batch Handwritten Thank-You Cards -->
          <div id="ent-panel-batch" class="space-y-4">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div class="lg:col-span-5 space-y-3">
                <div class="space-y-1">
                  <label class="text-xs font-bold">感谢卡正文模板（支持 <code>{{name}}</code>、<code>{{product}}</code> 变量）</label>
                  <textarea id="b2b-template" rows="6" class="w-full rounded-xl subtle-box p-2.5 text-xs leading-relaxed focus:outline-none">亲爱的 {{name}}：

感谢您选购「{{product}}」。每一件器物都凝聚着匠人的耐心打磨，愿这份带着手写温度的小卡片，陪您开启一段舒心惬意的冬日时光。

品牌主理人亲笔致谢</textarea>
                </div>
                <div class="space-y-1">
                  <label class="text-xs font-bold">客户名单（每行一位：姓名, 购买商品）</label>
                  <textarea id="b2b-recipients" rows="4" class="w-full rounded-xl subtle-box p-2.5 text-xs font-mono leading-relaxed focus:outline-none">林清远先生, 明前龙井茶礼盒
苏晚晴女士, 桂花乌龙限定装
陈明轩先生, 景德镇手绘品茗杯</textarea>
                </div>
                <div class="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label class="block text-[11px] text-muted mb-1">信纸底纹</label>
                    <select id="b2b-paper" class="w-full px-2 py-1.5 rounded-lg subtle-box">
                      <option value="kraft">牛皮复古信纸</option>
                      <option value="lined">横线信纸</option>
                      <option value="plain">素描棉纸</option>
                      <option value="grid">方格手账纸</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[11px] text-muted mb-1">笔型</label>
                    <select id="b2b-pen" class="w-full px-2 py-1.5 rounded-lg subtle-box">
                      <option value="fountain">钢笔（压感）</option>
                      <option value="gel">0.5mm 中性笔</option>
                      <option value="pencil">2B 铅笔</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[11px] text-muted mb-1">墨色</label>
                    <select id="b2b-ink" class="w-full px-2 py-1.5 rounded-lg subtle-box">
                      <option value="navy">蓝黑墨水</option>
                      <option value="black">碳素黑</option>
                      <option value="sepia">复古棕褐</option>
                    </select>
                  </div>
                </div>
                <label class="flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" id="b2b-lighting" class="accent-red-700" />
                  <span>叠加桌面微光影与实拍质感</span>
                </label>
                <button id="btn-run-batch-cards" class="w-full py-2.5 rounded-xl btn-vermilion text-xs sm:text-sm font-bold shadow-md">
                  🎁 一键批量生成千人千面手写感谢卡
                </button>
              </div>

              <div class="lg:col-span-7 subtle-box rounded-2xl p-4 space-y-3">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="text-xs font-bold">批量出图预览（每张卡独立随机种子，绝无重复笔迹）</span>
                  <a id="btn-download-batch-zip" class="hidden px-3 py-1.5 rounded-xl btn-emerald text-xs font-bold">⬇ 打包下载全部 PNG (.zip)</a>
                </div>
                <div id="b2b-cards-gallery" class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 min-h-[280px]">
                  <div class="col-span-full flex flex-col items-center justify-center text-center text-xs text-muted py-16">
                    <div class="text-3xl mb-2">✉️</div>
                    <p>在左侧编辑模板与客户名单，点击「一键批量生成」即可实时渲染并导出印刷级 ZIP 卡包。</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- TAB 2: Developer API Key & Live Tester -->
          <div id="ent-panel-api" class="hidden space-y-4">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div class="lg:col-span-6 space-y-3">
                <div class="subtle-box rounded-2xl p-4 space-y-3">
                  <div class="text-xs font-bold">1. 签发开发者 API Key（调用 <code>POST /api/v1/handwrite</code>）</div>
                  <div class="flex gap-2">
                    <input id="b2b-new-key-name" type="text" value="电商 ERP 感谢卡接口" placeholder="应用名称" class="flex-1 px-3 py-1.5 rounded-xl surface-card text-xs focus:outline-none" />
                    <button id="btn-create-api-key" class="px-3.5 py-1.5 rounded-xl btn-ink text-xs font-bold shrink-0">+ 生成 API Key</button>
                  </div>
                  <div id="b2b-keys-list" class="space-y-2 text-xs"></div>
                </div>

                <div class="subtle-box rounded-2xl p-4 space-y-2">
                  <div class="text-xs font-bold">2. 接口调用示例（cURL）</div>
                  <pre id="b2b-curl-snippet" class="rounded-xl p-3 text-[11px] font-mono overflow-x-auto bg-[#141517] text-[#E5E7EB] leading-relaxed"></pre>
                </div>
              </div>

              <div class="lg:col-span-6 subtle-box rounded-2xl p-4 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold">3. 在线实测真实开放接口</span>
                  <button id="btn-test-public-api" class="px-3.5 py-1.5 rounded-xl btn-emerald text-xs font-bold">▶ 发送真实 API 请求</button>
                </div>
                <textarea id="b2b-api-test-text" rows="3" class="w-full rounded-xl surface-card p-2.5 text-xs focus:outline-none">致尊贵的 VIP 客户：感谢您一路同行，愿这份手写心意为您带去温暖与惊喜！</textarea>
                <div id="b2b-api-test-result" class="rounded-xl surface-card p-3 text-xs text-muted min-h-[220px] flex items-center justify-center text-center">
                  点击右上角「▶ 发送真实 API 请求」，系统将携带你的 <code>X-API-Key</code> 请求头真实调用 <code>POST /api/v1/handwrite</code> 并返回实时渲染图与配额扣减记录。
                </div>
              </div>
            </div>
          </div>

          <!-- TAB 3: Persisted B2B Leads -->
          <div id="ent-panel-leads" class="hidden space-y-3">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <p class="text-xs text-muted">所有通过官网「预约商务咨询」提交的企业留资均已永久保存在 <code>data/b2b_leads.json</code>。</p>
              <div class="flex gap-2">
                <button id="btn-export-leads-csv" class="px-3 py-1.5 rounded-xl btn-ghost text-xs font-semibold">⬇ 导出线索 CSV</button>
                <button onclick="openBusinessModal('新增 B 端商务定制预约')" class="px-3 py-1.5 rounded-xl btn-vermilion text-xs font-semibold">+ 新增测试线索</button>
              </div>
            </div>
            <div id="b2b-leads-table" class="space-y-2"></div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('ent-modal-close').onclick = () => modal.classList.add('hidden');
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });
    modal.querySelectorAll('.ent-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchEnterpriseTab(btn.dataset.entTab));
    });

    document.getElementById('btn-run-batch-cards').onclick = runBatchThankYouCards;
    document.getElementById('btn-create-api-key').onclick = createNewApiKey;
    document.getElementById('btn-test-public-api').onclick = runLivePublicApiTest;
    document.getElementById('btn-export-leads-csv').onclick = exportLeadsCsv;
  }

  function switchEnterpriseTab(tab) {
    activeEntTab = tab;
    ['batch', 'api', 'leads'].forEach((k) => {
      document.getElementById(`ent-panel-${k}`)?.classList.toggle('hidden', k !== tab);
      const b = document.querySelector(`.ent-tab-btn[data-ent-tab="${k}"]`);
      if (b) {
        b.style.background = k === tab ? 'var(--accent-ink)' : 'var(--bg-subtle)';
        b.style.color = k === tab ? '#FFFFFF' : 'var(--text-main)';
      }
    });
    if (tab === 'api') loadApiKeys();
    if (tab === 'leads') loadLeadsTable();
  }

  window.openEnterpriseHub = function openEnterpriseHub(tab = 'batch') {
    injectEnterpriseModal();
    document.getElementById('enterpriseHubModal').classList.remove('hidden');
    switchEnterpriseTab(tab);
    refreshLeadsCountBadge();
  };

  // --- Batch Thank-You Cards ---
  async function runBatchThankYouCards() {
    const template = document.getElementById('b2b-template').value.trim();
    const rawLines = document.getElementById('b2b-recipients').value.trim().split('\n').filter(Boolean);
    const recipients = rawLines.map((line) => {
      const parts = line.split(/[,，]/).map((s) => s.trim());
      return { name: parts[0] || '尊贵客户', product: parts[1] || '限定礼盒', extra: parts[2] || '' };
    });
    if (!recipients.length) { showToast('请至少填写一位客户名单', 'warn'); return; }

    const btn = document.getElementById('btn-run-batch-cards');
    btn.disabled = true;
    btn.textContent = `⏳ 正在为 ${recipients.length} 位客户独立生成手写感谢卡...`;

    try {
      const res = await fetch('/api/b2b/batch-cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          template,
          recipients,
          paper: document.getElementById('b2b-paper').value,
          pen: document.getElementById('b2b-pen').value,
          ink_color: document.getElementById('b2b-ink').value,
          camera_lighting: document.getElementById('b2b-lighting').checked,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail?.message || data.detail || '批量生成失败');

      const dl = document.getElementById('btn-download-batch-zip');
      dl.href = data.zip_download_url;
      dl.classList.remove('hidden');

      document.getElementById('b2b-cards-gallery').innerHTML = data.cards
        .map(
          (c) => `
          <div class="surface-card rounded-xl p-2 space-y-1.5">
            <img src="${c.preview_data_url}" class="w-full rounded-lg border" style="border-color:var(--border-ink);" />
            <div class="flex items-center justify-between text-[11px]">
              <strong class="truncate">${c.recipient}</strong>
              <span class="text-muted">${c.rendered_chars}字</span>
            </div>
            <div class="text-[10px] text-muted truncate">${c.product || c.filename}</div>
          </div>`
        )
        .join('');
      showToast(`✓ 已批量生成 ${data.count} 张独立手写感谢卡（使用档案：${data.profile_used}），可一键打包下载！`, 'success');
    } catch (err) {
      showToast(err.message, 'warn');
    } finally {
      btn.disabled = false;
      btn.textContent = '🎁 一键批量生成千人千面手写感谢卡';
    }
  }

  // --- API Keys & Live Tester ---
  async function loadApiKeys() {
    const res = await fetch('/api/b2b/keys');
    const data = await res.json();
    latestKeys = data.keys || [];
    const listEl = document.getElementById('b2b-keys-list');
    if (!latestKeys.length) {
      listEl.innerHTML = '<div class="text-muted py-3 text-center">暂无 API Key，点击上方「+ 生成 API Key」立即签发。</div>';
    } else {
      listEl.innerHTML = latestKeys
        .map(
          (k) => `
          <div class="surface-card rounded-xl p-2.5 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="font-bold truncate">${k.name} <span class="font-mono font-normal text-[10px] text-muted">(${k.calls_used}/${k.monthly_quota} 次)</span></div>
              <code class="text-[10.5px] text-muted break-all">${k.token}</code>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button onclick="navigator.clipboard.writeText('${k.token}');showToast('API Key 已复制','success')" class="px-2 py-1 rounded-lg btn-ghost text-[10px]">复制</button>
              <button onclick="window.__revokeB2BKey('${k.key_id}')" class="px-2 py-1 rounded-lg btn-ghost text-[10px]" style="color:var(--accent-vermilion);">吊销</button>
            </div>
          </div>`
        )
        .join('');
    }
    const sampleToken = latestKeys[0]?.token || 'ik_live_请先点击上方生成Key';
    document.getElementById('b2b-curl-snippet').textContent =
`curl -X POST http://127.0.0.1:8000/api/v1/handwrite \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${sampleToken}" \\
  -d '{"text":"亲爱的林先生，感谢选购冬日茶礼！","paper":"kraft","pen":"fountain"}'`;
  }

  async function createNewApiKey() {
    const name = document.getElementById('b2b-new-key-name').value.trim() || '电商感谢卡 API';
    const res = await fetch('/api/b2b/keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, monthly_quota: 1000 }),
    });
    if (res.ok) {
      showToast('✓ 新开发者 API Key 已签发并持久化', 'success');
      await loadApiKeys();
    }
  }

  window.__revokeB2BKey = async function revokeKey(keyId) {
    const res = await fetch(`/api/b2b/keys/${keyId}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('已吊销该 API Key', 'info');
      await loadApiKeys();
    }
  };

  async function runLivePublicApiTest() {
    if (!latestKeys.length) {
      await createNewApiKey();
    }
    const token = latestKeys[0]?.token;
    if (!token) return;
    const btn = document.getElementById('btn-test-public-api');
    btn.disabled = true;
    btn.textContent = '⏳ 请求中...';
    try {
      const res = await fetch('/api/v1/handwrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': token },
        body: JSON.stringify({
          text: document.getElementById('b2b-api-test-text').value,
          paper: 'kraft',
          pen: 'fountain',
          ink_color: 'navy',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail?.message || data.detail || 'API 调用失败');
      document.getElementById('b2b-api-test-result').innerHTML = `
        <div class="w-full space-y-2 text-left">
          <div class="flex items-center justify-between text-[11px]">
            <span style="color:var(--accent-emerald);" class="font-bold">✓ HTTP 200 OK · ${data.api_key_name}</span>
            <span class="font-mono">已用 ${data.calls_used} / ${data.monthly_quota} 次</span>
          </div>
          <img src="${data.image_data_url}" class="max-h-56 mx-auto rounded-lg border shadow-sm" />
          <div class="text-[10px] font-mono text-muted truncate">水印载荷：${data.watermark_payload}</div>
        </div>
      `;
      await loadApiKeys();
    } catch (err) {
      document.getElementById('b2b-api-test-result').innerHTML = `<div style="color:var(--accent-vermilion);">✕ ${err.message}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = '▶ 发送真实 API 请求';
    }
  }

  // --- Leads Table ---
  async function loadLeadsTable() {
    await refreshLeadsCountBadge();
    const box = document.getElementById('b2b-leads-table');
    if (!latestLeads.length) {
      box.innerHTML = '<div class="subtle-box rounded-2xl p-10 text-center text-xs text-muted">暂未收到商务预约线索。点击官网「预约商务咨询」提交后将自动保存于此。</div>';
      return;
    }
    box.innerHTML = latestLeads
      .map(
        (l) => `
        <div class="surface-card rounded-2xl p-3.5 flex flex-wrap items-start justify-between gap-3 text-xs">
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <span class="font-mono text-[10px] px-1.5 py-0.5 rounded subtle-box">${l.lead_id}</span>
              <strong>${l.company_name}</strong>
              <span class="text-muted">· ${l.contact}</span>
            </div>
            <p class="text-muted">${l.notes || '无备注说明'}</p>
            <div class="text-[10px] text-muted">提交时间：${fmtTime(l.created_at)} · 来源：${l.title}</div>
          </div>
          <button onclick="window.__deleteB2BLead('${l.lead_id}')" class="px-2.5 py-1 rounded-lg btn-ghost text-[11px]" style="color:var(--accent-vermilion);">删除</button>
        </div>`
      )
      .join('');
  }

  window.__deleteB2BLead = async function delLead(id) {
    const res = await fetch(`/api/b2b/leads/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('已删除该条预约线索', 'info');
      await loadLeadsTable();
    }
  };

  function exportLeadsCsv() {
    if (!latestLeads.length) { showToast('当前没有可导出的线索', 'warn'); return; }
    const header = 'ID,称呼/企业,联系方式,来源,需求说明,提交时间\n';
    const rows = latestLeads
      .map((l) => [l.lead_id, l.company_name, l.contact, l.title, (l.notes || '').replace(/\n/g, ' '), fmtTime(l.created_at)]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const a = document.createElement('a');
    a.download = `inkclone_b2b_leads_${Date.now()}.csv`;
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8' }));
    a.click();
    showToast('已导出商务线索 CSV', 'success');
  }

  // --- Windows Desktop Client Download Modal ---
  function injectWindowsDownloadModal() {
    if (document.getElementById('winDownloadModal')) return;
    const modal = document.createElement('div');
    modal.id = 'winDownloadModal';
    modal.className = 'hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="surface-card rounded-3xl max-w-xl w-full p-6 space-y-4">
        <div class="flex items-start justify-between gap-3 border-b pb-3" style="border-color:var(--border-ink);">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded-md text-[11px] font-bold text-white" style="background:var(--accent-ink);">Windows + macOS M芯片双端</span>
              <span id="win-dl-ver" class="text-xs font-mono text-muted">v4.3.0-Beta</span>
            </div>
            <h3 class="font-serif-cn text-lg font-bold mt-1">下载 墨迹智仿 InkClone AI 桌面客户端</h3>
          </div>
          <button id="win-dl-close" class="w-8 h-8 rounded-xl btn-ghost text-xs font-bold shrink-0">✕</button>
        </div>

        <div id="win-dl-body" class="space-y-3 text-xs leading-relaxed">
          <div class="subtle-box rounded-2xl p-4 text-center text-muted">正在获取安装包校验信息...</div>
        </div>

        <ul class="space-y-1.5 text-xs text-muted pl-1">
          <li>✓ <strong>Windows 版 (.exe)</strong>：双击自选安装目录一键安装，自动生成桌面快捷方式与卸载项</li>
          <li>✓ <strong>macOS 苹果 M 芯片版 (.dmg)</strong>：原生 ARM64 编译（M1/M2/M3/M4），打开后拖入应用程序即可</li>
          <li>✓ <strong>100% 离线本地运行</strong>：内置 PDF 打印体换手写、PDF 手写识别、OpenCV 矫正与 RapidOCR</li>
        </ul>

        <div class="space-y-2 pt-1" id="dl-buttons-stack">
          <a id="win-dl-action-btn" href="/api/download/windows-installer" download class="block w-full py-3 rounded-2xl btn-vermilion text-sm font-bold text-center shadow-md">
            💻 下载 Windows 一键安装包 (.exe)
          </a>
          <a id="mac-dl-action-btn" href="/api/download/macos-dmg" download class="hidden block w-full py-3 rounded-2xl text-sm font-bold text-center text-white shadow-md" style="background:#1D1D1F;">
            🍎 下载 macOS 苹果 M 芯片版 (.dmg · ARM64)
          </a>
          <a id="win-dl-portable-btn" href="/api/download/windows-client" download class="hidden block w-full py-2 rounded-xl btn-ghost text-xs font-semibold text-center">
            📦 备选：下载 Windows 免安装绿色压缩包 (.zip)
          </a>
        </div>
        <div id="mac-gatekeeper-tip" class="hidden text-[11px] text-muted rounded-xl p-2.5 subtle-box leading-relaxed">
          🍎 <strong>macOS 首次打开提示</strong>：公测版暂未购置苹果开发者公证，若系统提示“无法验证开发者”，请右键图标点击「打开」或在终端执行 <code class="font-mono">xattr -cr /Applications/InkCloneAI.app</code> 放行。
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    document.getElementById('win-dl-close').onclick = () => modal.classList.add('hidden');
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });
  }

  window.openWindowsDownloadModal = async function openWindowsDownloadModal() {
    injectWindowsDownloadModal();
    const modal = document.getElementById('winDownloadModal');
    const body = document.getElementById('win-dl-body');
    const dlBtn = document.getElementById('win-dl-action-btn');
    const macBtn = document.getElementById('mac-dl-action-btn');
    const macTip = document.getElementById('mac-gatekeeper-tip');
    const portBtn = document.getElementById('win-dl-portable-btn');
    const stack = document.getElementById('dl-buttons-stack');
    const isMacVisitor = /Mac|Macintosh/i.test(navigator.platform || navigator.userAgent || '');
    modal.classList.remove('hidden');

    try {
      const res = await fetch('/api/download/windows-client/info');
      const info = await res.json();
      if (info.available) {
        const inst = info.installer;
        const port = info.portable;
        const mac = info.macos;
        const mainPkg = inst || port;
        document.getElementById('win-dl-ver').textContent = `v${info.version}`;
        body.innerHTML = `
          <div class="subtle-box rounded-2xl p-3.5 space-y-1.5">
            <div class="flex justify-between gap-2"><span class="text-muted">💻 Windows 10/11 (x64)</span><strong class="font-mono">${mainPkg.filename} (${mainPkg.size_mb} MB)</strong></div>
            ${mac ? `<div class="flex justify-between gap-2"><span class="text-muted">🍎 macOS M1/M2/M3/M4</span><strong class="font-mono" style="color:var(--accent-vermilion);">${mac.filename} (${mac.size_mb} MB)</strong></div>` : ''}
            <div class="flex justify-between gap-2"><span class="text-muted">版本说明</span><span>${info.requirements}</span></div>
          </div>
        `;
        dlBtn.href = mainPkg.download_url;
        dlBtn.textContent = inst
          ? `💻 下载 Windows 一键安装包 .exe (${inst.size_mb} MB)`
          : `💻 下载 Windows 绿色版 .zip (${port.size_mb} MB)`;
        dlBtn.style.pointerEvents = '';
        dlBtn.style.opacity = '';

        if (mac && macBtn) {
          macBtn.href = mac.download_url;
          macBtn.textContent = `🍎 下载 macOS 苹果 M 芯片版 .dmg (${mac.size_mb} MB · ARM64)`;
          macBtn.classList.remove('hidden');
          if (macTip) macTip.classList.remove('hidden');
          // Promote macOS button to top automatically for Mac visitors!
          if (isMacVisitor && stack) {
            stack.insertBefore(macBtn, dlBtn);
          }
        }

        if (inst && port && portBtn) {
          portBtn.href = port.download_url;
          portBtn.textContent = `📦 备选：下载 Windows 免安装绿色版 .zip (${port.size_mb} MB)`;
          portBtn.classList.remove('hidden');
        }
      } else {
        body.innerHTML = `<div class="subtle-box rounded-2xl p-4 text-center" style="color:var(--accent-vermilion);">安装包正在构建中，请稍候刷新重试。</div>`;
        dlBtn.style.pointerEvents = 'none';
        dlBtn.style.opacity = '0.5';
      }
    } catch (err) {
      body.innerHTML = `<div class="subtle-box rounded-2xl p-4 text-center" style="color:var(--accent-vermilion);">无法连接本地服务获取安装包信息。</div>`;
    }
  };

  window.addEventListener('load', () => {
    setTimeout(() => {
      injectEnterpriseModal();
      injectWindowsDownloadModal();
      refreshLeadsCountBadge();
    }, 200);
  });
})();

import DOMPurify from 'dompurify';
import { Capacitor } from '@capacitor/core';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { ZHIPU_API_BASE_URL, ZHIPU_DEFAULT_DAILY_LIMIT, ZHIPU_MODEL_NAME, claimZhipuRequest, explainProviderApiError, getProviderEndpoint, getZhipuDailyUsage, normalizeZhipuDailyLimit } from './provider-utils.js';
import './styles.css';

const CONFIG_KEY = 'qigou.settings.v1';
const HISTORY_KEY = 'qigou.history.v1';
const MAX_PROJECTS = 36;
const MAX_VERSIONS = 12;
const MAX_CODE_CHARS = 90000;
const SECURE_KEY_NAME = 'provider_api_key';
const browserSession = { apiKey: '' };
const isNative = Capacitor.isNativePlatform();
const isDesktop = Boolean(window.desktopBridge?.secureKey);
const state = {
  apiKey: '',
  apiConfig: { provider: 'openai', customProtocol: 'openai', baseUrl: 'https://api.openai.com/v1', model: '', zhipuDailyLimit: ZHIPU_DEFAULT_DAILY_LIMIT },
  projects: [],
  project: null,
  pendingPlan: null,
  pendingProposalRaw: '',
  activeController: null,
  busy: false,
  buildPreviewSkip: null,
  viewMode: 'desktop',
  editingProposal: false,
  showingHistory: false,
  showingWorkflow: false
};
let workflowStudio;
let workflowStudioPromise;

const $ = (id) => document.getElementById(id);
const elements = {
  brief: $('design-brief'), type: $('design-type'), style: $('design-style'), briefCount: $('brief-count'),
  generatePlan: $('generate-plan'), cancel: $('cancel-generation'), previewStatus: $('preview-status'),
  previewFrame: $('design-frame'), frameWrap: $('preview-frame-wrap'), emptyPreview: $('empty-preview'), buildOverlay: $('build-overlay'), buildStepLabel: $('build-step-label'), buildCursor: $('build-cursor'),
  proposalPanel: $('proposal-panel'), proposalContent: $('proposal-content'), proposalJson: $('proposal-json'),
  approvePlan: $('approve-plan'), editProposal: $('edit-proposal'), cancelProposal: $('cancel-proposal'),
  revisionBar: $('revision-bar'), revisionPrompt: $('revision-prompt'), revise: $('revise-design'),
  exportBar: $('export-bar'), versionButton: $('version-menu'), versionNumber: $('version-number'),
  historyVersion: $('history-version-label'), recentList: $('recent-list'), historyCount: $('history-count'),
  currentTitle: $('current-title'), settings: $('settings-modal'), settingsMessage: $('settings-message'),
  settingsNote: $('key-storage-note'), provider: $('provider'), customProtocol: $('custom-protocol'),
  customProtocolField: $('custom-protocol-field'), baseUrl: $('base-url'), model: $('model-name'), apiKey: $('api-key'),
  zhipuUsagePanel: $('zhipu-usage-panel'), zhipuUsageCount: $('zhipu-usage-count'), zhipuDailyLimit: $('zhipu-daily-limit'),
  connectionBadge: $('connection-badge'), workspaceView: $('workspace-view'), historyView: $('history-view'),
  historyGrid: $('history-grid'), historyEmpty: $('history-empty'), workflowView: $('workflow-view'), toast: $('toast-region')
};

function getStoredConfig() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}');
    return {
      provider: ['openai', 'anthropic', 'zhipu', 'custom'].includes(parsed.provider) ? parsed.provider : 'openai',
      customProtocol: parsed.customProtocol === 'anthropic' ? 'anthropic' : 'openai',
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : 'https://api.openai.com/v1',
      model: typeof parsed.model === 'string' ? parsed.model : '',
      zhipuDailyLimit: normalizeZhipuDailyLimit(parsed.zhipuDailyLimit)
    };
  } catch { return { provider: 'openai', customProtocol: 'openai', baseUrl: 'https://api.openai.com/v1', model: '', zhipuDailyLimit: ZHIPU_DEFAULT_DAILY_LIMIT }; }
}
function readProjects() {
  try {
    const items = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    return Array.isArray(items) ? items.filter((p) => p && typeof p.id === 'string' && Array.isArray(p.versions)).slice(0, MAX_PROJECTS) : [];
  } catch { return []; }
}
function saveProjects() {
  state.projects.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  state.projects = state.projects.slice(0, MAX_PROJECTS);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(state.projects)); }
  catch { toast('本机存储空间不足，部分较早历史可能无法保留。', 'error'); }
  renderRecent();
  $('history-count').textContent = String(state.projects.length);
}
function saveConfig() {
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify(state.apiConfig)); }
  catch { toast('无法保存 API 设置，请检查本机存储空间。', 'error'); }
  renderConnectionBadge();
}

async function initSecretStorage() {
  if (isDesktop) {
    try { state.apiKey = (await window.desktopBridge.secureKey.get()) || ''; }
    catch (error) { toast(error.message || '读取本机加密密钥失败。', 'error'); }
  } else if (isNative) {
    try {
      await SecureStorage.setKeyPrefix('qigou_ai_studio_');
      const saved = await SecureStorage.get(SECURE_KEY_NAME);
      state.apiKey = typeof saved === 'string' ? saved : '';
    } catch (error) { toast(`读取系统安全存储失败：${error.message || '未知错误'}`, 'error'); }
  } else {
    state.apiKey = browserSession.apiKey;
  }
  updateKeyStorageNote();
  renderConnectionBadge();
}
async function persistSecret(value) {
  const trimmed = value.trim();
  if (isDesktop) await window.desktopBridge.secureKey.set(trimmed);
  else if (isNative) await SecureStorage.set(SECURE_KEY_NAME, trimmed);
  else browserSession.apiKey = trimmed;
  state.apiKey = trimmed;
  updateKeyStorageNote();
}
async function deleteSecret() {
  if (isDesktop) await window.desktopBridge.secureKey.delete();
  else if (isNative) await SecureStorage.remove(SECURE_KEY_NAME);
  else browserSession.apiKey = '';
  state.apiKey = '';
  elements.apiKey.value = '';
  updateKeyStorageNote();
  renderConnectionBadge();
}
function updateKeyStorageNote() {
  const saved = Boolean(state.apiKey);
  const mode = isDesktop ? '已通过系统加密保存在本机' : isNative ? '已保存在设备系统安全存储中' : '浏览器调试模式：仅保留在当前会话，关闭页面后清除';
  elements.settingsNote.textContent = saved ? `${mode}。留空保存可继续使用已保存的 Key。` : mode;
  elements.apiKey.placeholder = saved ? '已安全保存；留空则继续使用' : '请输入 API Key';
}

function toast(message, type = '') {
  const item = document.createElement('div');
  item.className = `toast ${type}`;
  item.textContent = message;
  elements.toast.append(item);
  window.setTimeout(() => item.remove(), 3500);
}
function setSettingsMessage(message, type = '') {
  elements.settingsMessage.textContent = message;
  elements.settingsMessage.className = `settings-message ${type}`;
  elements.settingsMessage.classList.remove('hidden');
}
function clearSettingsMessage() { elements.settingsMessage.classList.add('hidden'); }
function renderConnectionBadge() {
  const connected = Boolean(state.apiKey && state.apiConfig.model && state.apiConfig.baseUrl);
  elements.connectionBadge.classList.toggle('connected', connected);
  elements.connectionBadge.innerHTML = connected ? '<i></i> AI 已就绪' : '<i></i> 未配置 AI';
}
function renderZhipuUsage(limit = state.apiConfig.zhipuDailyLimit) {
  if (!elements.zhipuUsagePanel) return;
  const visible = elements.provider.value === 'zhipu';
  elements.zhipuUsagePanel.classList.toggle('hidden', !visible);
  if (!visible) return;
  const normalizedLimit = normalizeZhipuDailyLimit(limit);
  elements.zhipuDailyLimit.value = String(normalizedLimit);
  try {
    const usage = getZhipuDailyUsage(localStorage, new Date(), normalizedLimit);
    elements.zhipuUsageCount.textContent = `${usage.count} / ${usage.limit} 次`;
    elements.zhipuUsagePanel.classList.toggle('at-limit', usage.count >= usage.limit);
  } catch {
    elements.zhipuUsageCount.textContent = '计数不可读取';
    elements.zhipuUsagePanel.classList.add('at-limit');
  }
}
function getProtocol(config = state.apiConfig) {
  if (config.provider === 'zhipu') return 'openai';
  return config.provider === 'custom' ? config.customProtocol : config.provider;
}
function effectiveConfigFromForm() {
  return {
    provider: elements.provider.value,
    customProtocol: elements.customProtocol.value,
    baseUrl: elements.baseUrl.value.trim(),
    model: elements.model.value.trim(),
    zhipuDailyLimit: normalizeZhipuDailyLimit(elements.zhipuDailyLimit.value),
    apiKey: elements.apiKey.value.trim() || state.apiKey
  };
}
function endpointFor(config) {
  const base = config.baseUrl.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(base)) throw new Error('Base URL 必须以 http:// 或 https:// 开头。生产环境建议使用 HTTPS。');
  return getProviderEndpoint(config);
}
function explainApiError(status, message = '') {
  return explainProviderApiError(status, message);
}
async function sendToProvider(config, messages, signal, maxTokens = 2400) {
  if (!config.apiKey) throw new Error('请先填写 API Key。');
  if (!config.model) throw new Error('请填写模型名称。');
  if (!config.baseUrl) throw new Error('请填写 Base URL。');
  const protocol = getProtocol(config);
  const url = endpointFor(config);
  const headers = { 'Content-Type': 'application/json' };
  let body;
  if (protocol === 'anthropic') {
    headers['x-api-key'] = config.apiKey;
    headers['anthropic-version'] = '2023-06-01';
    headers['anthropic-dangerous-direct-browser-access'] = 'true';
    body = JSON.stringify({ model: config.model, max_tokens: maxTokens, messages: messages.filter((m) => m.role !== 'system'), system: messages.find((m) => m.role === 'system')?.content });
  } else {
    headers.Authorization = `Bearer ${config.apiKey}`;
    body = JSON.stringify({ model: config.model, messages, temperature: 0.7, max_tokens: maxTokens });
  }
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  signal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeout = window.setTimeout(() => controller.abort('timeout'), 90000);
  try {
    if (config.provider === 'zhipu') {
      claimZhipuRequest(localStorage, new Date(), config.zhipuDailyLimit);
      renderZhipuUsage(config.zhipuDailyLimit);
    }
    let response;
    try {
      if (isDesktop) {
        const requestId = crypto.randomUUID();
        const cancelDesktopRequest = () => window.desktopBridge.cancelApiRequest(requestId);
        controller.signal.addEventListener('abort', cancelDesktopRequest, { once: true });
        try {
          const result = await window.desktopBridge.requestApi({ requestId, url, headers, body });
          response = { status: result.status, ok: result.status >= 200 && result.status < 300, json: async () => JSON.parse(result.body) };
        } finally { controller.signal.removeEventListener('abort', cancelDesktopRequest); }
      } else {
        response = await fetch(url, { method: 'POST', headers, body, signal: controller.signal, cache: 'no-store' });
      }
    }
    catch (error) {
      if (controller.signal.aborted) {
        if (signal?.aborted) throw new DOMException('请求已取消', 'AbortError');
        throw new Error('请求超时，请稍后重试或检查网络。');
      }
      if (isDesktop && error?.message) {
        if (/fetch failed|network|enotfound|econn|tls/i.test(error.message)) throw new Error('无法连接到服务商，请检查 HTTPS Base URL、DNS 或网络设置。');
        throw new Error(explainApiError(0, error.message));
      }
      throw new Error(explainApiError(0, error?.message || '网络错误'));
    }
    let data;
    try { data = await response.json(); } catch { data = {}; }
    if (!response.ok) {
      const message = data?.error?.message || data?.message || data?.error || '';
      throw new Error(explainApiError(response.status, typeof message === 'string' ? message : JSON.stringify(message)));
    }
    if (protocol === 'anthropic') {
      return (data.content || []).filter((part) => part.type === 'text').map((part) => part.text).join('\n').trim();
    }
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content === 'string') return content.trim();
    if (Array.isArray(content)) return content.map((part) => part.text || '').join('\n').trim();
    throw new Error('AI 响应格式无法识别，请确认当前模型支持对话接口。');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abortFromCaller);
  }
}
function startBusy(label = 'AI 正在思考…') {
  state.busy = true;
  state.buildPreviewSkip = null;
  state.activeController = new AbortController();
  elements.generatePlan.disabled = true;
  elements.approvePlan.disabled = true;
  elements.revise.disabled = true;
  elements.cancel.classList.remove('hidden');
  elements.previewStatus.textContent = label;
  return state.activeController;
}
function endBusy() {
  state.busy = false;
  state.activeController = null;
  elements.generatePlan.disabled = false;
  elements.approvePlan.disabled = false;
  elements.revise.disabled = false;
  elements.cancel.classList.add('hidden');
  if (state.project?.versions?.length) elements.previewStatus.textContent = '预览已就绪';
  else if (state.pendingPlan) elements.previewStatus.textContent = '方案待确认';
  else elements.previewStatus.textContent = '等待生成';
}
function cancelGeneration() {
  if (state.buildPreviewSkip) {
    state.buildPreviewSkip();
    toast('已跳过逐步搭建动画，完整网页仍会保存。');
    return;
  }
  if (!state.activeController) return;
  state.activeController.abort();
  elements.previewStatus.textContent = '正在停止…';
  toast('已发送取消请求。');
}
function stripFence(text) {
  return String(text).trim().replace(/^```(?:json|html|svg|xml)?\s*/i, '').replace(/\s*```$/, '').trim();
}
function parseJsonResponse(text) {
  let value = stripFence(text);
  const first = value.indexOf('{');
  const last = value.lastIndexOf('}');
  if (first >= 0 && last > first) value = value.slice(first, last + 1);
  return JSON.parse(value);
}
function validatePlan(plan) {
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) throw new Error('方案必须是 JSON 对象。');
  const palette = Array.isArray(plan.palette) ? plan.palette : plan.colors;
  if (!Array.isArray(palette) || palette.length < 3 || palette.length > 8) throw new Error('palette 需要包含 3–8 个颜色对象。');
  const normalizedPalette = palette.map((item) => {
    const color = typeof item === 'string' ? item : item.hex || item.color;
    if (!/^#[0-9a-fA-F]{6}$/.test(String(color || ''))) throw new Error('配色必须使用 #RRGGBB 十六进制颜色。');
    return { name: String(typeof item === 'object' ? item.name || '颜色' : '颜色').slice(0, 24), hex: color.toUpperCase() };
  });
  const font = String(plan.font || plan.typography || '').trim();
  const layout = String(plan.layout || plan.composition || '').trim();
  const elementsList = plan.elements || plan.elementList;
  if (!font || !layout || !Array.isArray(elementsList) || elementsList.length < 2) throw new Error('方案还缺少字体、布局或至少两项元素清单。');
  return {
    title: String(plan.title || '设计方案').slice(0, 80),
    summary: String(plan.summary || plan.concept || '围绕需求构建清晰、易用的视觉方案。').slice(0, 1200),
    palette: normalizedPalette,
    font: font.slice(0, 500),
    layout: layout.slice(0, 1000),
    elements: elementsList.slice(0, 16).map((item) => String(item).slice(0, 160)),
    notes: String(plan.notes || '').slice(0, 600)
  };
}
function validateAndSanitizeDesign(rawText) {
  let raw = stripFence(rawText);
  if (raw.length > MAX_CODE_CHARS) throw new Error('设计代码过长，请缩小需求后重试。');
  if (/<\s*script\b|\son[a-z]+\s*=|javascript\s*:|<\s*(iframe|object|embed|form)\b/i.test(raw)) throw new Error('检测到不允许的脚本、事件或交互元素，请重新生成静态设计稿。');
  const isSvg = /^\s*(?:<\?xml[^>]*>\s*)?<svg\b/i.test(raw);
  if (isSvg) {
    if (!/<\/svg\s*>/i.test(raw)) throw new Error('SVG 缺少闭合标签。');
    const cleaned = DOMPurify.sanitize(raw, { USE_PROFILES: { svg: true, svgFilters: true }, FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed'], FORBID_ATTR: ['onload', 'onclick', 'onerror'] });
    if (!/<svg\b/i.test(cleaned) || !/<\/svg\s*>/i.test(cleaned)) throw new Error('SVG 格式校验失败。');
    return { kind: 'svg', html: cleaned.slice(0, MAX_CODE_CHARS) };
  }
  if (!/<(?:!doctype\s+html|html\b|body\b)/i.test(raw)) throw new Error('请返回完整 HTML 文档。');
  const cleaned = DOMPurify.sanitize(raw, { WHOLE_DOCUMENT: true, FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'], FORBID_ATTR: ['onload', 'onclick', 'onerror', 'srcdoc'] });
  const parser = new DOMParser();
  const doc = parser.parseFromString(cleaned, 'text/html');
  if (!doc.documentElement || !doc.body || (!doc.body.children.length && !doc.body.textContent.trim())) throw new Error('HTML 文档为空或结构不完整。');
  if (!doc.head.querySelector('meta[http-equiv="Content-Security-Policy"]')) {
    const csp = doc.createElement('meta');
    csp.httpEquiv = 'Content-Security-Policy';
    csp.content = "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline' data:; font-src data:; connect-src 'none'; script-src 'none'; form-action 'none'; base-uri 'none'";
    doc.head.prepend(csp);
  }
  if (!doc.head.querySelector('meta[name="viewport"]')) {
    const viewport = doc.createElement('meta'); viewport.name = 'viewport'; viewport.content = 'width=device-width, initial-scale=1'; doc.head.prepend(viewport);
  }
  return { kind: 'html', html: `<!doctype html>\n${doc.documentElement.outerHTML}`.slice(0, MAX_CODE_CHARS) };
}

const planSystem = `你是栖构的视觉设计策略师。先准确理解用户要解决的问题、目标受众和使用场景，再提出具体、可执行的设计方案；不要生成代码，也不要展示内部推理。需求有歧义时优先采用最常见且风险较低的解释，不为小细节打断流程。方案应说明核心信息层级、视觉方向、色彩与字体选择、页面结构、关键组件和易用性注意事项。避免空泛形容词、重复内容和无法落地的建议。\n只输出一个符合下列结构的 JSON 对象，不添加 Markdown、前言或结尾：{"title":"简短标题","summary":"概念、目标用户与主要任务","palette":[{"name":"色彩名","hex":"#RRGGBB"},...至少3项最多8项],"font":"字体建议及中文系统字体替代方案","layout":"页面/画面结构与信息顺序","elements":["具体元素1","具体元素2",...至少2项],"notes":"设计细节、可访问性或合理假设"}。所有说明使用简体中文，颜色必须是 6 位十六进制值。`;
function makePlanPrompt() {
  return `请为以下需求制定设计方案。\n设计类型：${$('design-type').value}\n偏好风格：${$('design-style').value}\n用户需求：\n${$('design-brief').value.trim()}`;
}
function makeDesignSystem() {
  return `你是栖构的视觉设计与前端制作助手，擅长把已确认的创意方案变成精致、易读、可预览的作品。先把握方案中的核心信息、目标受众与使用场景，再确保布局、字体、色彩、留白和组件共同服务于同一个目标；不要输出内部推理。保留用户明确指定的内容与风格，不自行替换品牌信息。默认让页面简洁、层级清楚、移动端可用，避免重复卡片、空洞占位语和装饰压过内容。\n输出规则：网页、App 界面、海报必须返回完整 HTML 文档，包含 head、viewport、style 与 body；Logo、图标必须返回单个闭合且自包含的 SVG。所有可见中文使用简体中文。只使用静态 HTML/CSS、内联 SVG、CSS 渐变和系统字体；禁止 JavaScript、script、事件属性、表单、iframe、外链资源及第三方字体 CDN。使用语义化结构、可读对比度、合理焦点提示和响应式布局。不要用 Markdown 代码围栏，不要附加解释，严格遵循对应格式并输出完整文件。`;
}
function makeDesignRequest(plan) {
  return `用户需求：${$('design-brief').value.trim()}\n类型：${$('design-type').value}\n风格：${$('design-style').value}\n已确认方案 JSON：\n${JSON.stringify(plan, null, 2)}\n\n请根据方案制作实际设计稿。`;
}
async function requestValidated(makeMessages, validate, controller, label) {
  let lastError = '';
  let lastText = '';
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    if (controller.signal.aborted) throw new DOMException('请求已取消', 'AbortError');
    elements.previewStatus.textContent = attempt === 1 ? label : '格式校验未通过，自动修正中…';
    const config = { ...state.apiConfig, apiKey: state.apiKey };
    const messages = makeMessages(attempt, lastError, lastText);
    const text = await sendToProvider(config, messages, controller.signal, 6000);
    try { return validate(text); }
    catch (error) {
      lastError = error.message || '格式无效';
      lastText = text;
      if (attempt === 2) throw new Error(`AI 返回内容未通过格式校验（已自动重试一次）：${lastError}`);
    }
  }
}
async function generatePlan() {
  const brief = elements.brief.value.trim();
  if (!brief) { toast('先写下你想设计什么。', 'error'); elements.brief.focus(); return; }
  if (brief.length > 1200) { toast('需求描述请控制在 1200 字以内。', 'error'); return; }
  if (!state.apiKey || !state.apiConfig.model || !state.apiConfig.baseUrl) { openSettings(); toast('请先配置服务商、模型和 API Key。', 'error'); return; }
  const controller = startBusy('正在构思设计方案…');
  elements.proposalPanel.classList.add('hidden');
  state.pendingPlan = null;
  try {
    const plan = await requestValidated(
      (attempt, error, previous) => [{ role: 'system', content: planSystem }, { role: 'user', content: attempt === 1 ? makePlanPrompt() : `${makePlanPrompt()}\n\n上一轮未通过校验：${error}\n上一轮输出：\n${previous.slice(0, 10000)}\n\n请修正并只输出合法 JSON。` }],
      (text) => validatePlan(parseJsonResponse(text)), controller, '正在构思设计方案…'
    );
    state.pendingPlan = plan;
    state.pendingProposalRaw = JSON.stringify(plan, null, 2);
    elements.proposalJson.value = state.pendingProposalRaw;
    renderProposal(plan);
    elements.proposalPanel.classList.remove('hidden');
    elements.previewStatus.textContent = '方案待确认';
    toast('设计方案已生成，请确认或编辑后继续。', 'success');
  } catch (error) {
    if (error.name !== 'AbortError') toast(error.message || '生成方案失败。', 'error');
  } finally { endBusy(); }
}
function renderProposal(plan) {
  const safe = (value) => escapeHtml(value);
  const palette = plan.palette.map((color) => `<span class="color-swatch"><i class="color-dot" style="background:${color.hex}"></i>${safe(color.name)} <b>${color.hex}</b></span>`).join('');
  const list = plan.elements.map((item) => `<span>${safe(item)}</span>`).join('');
  elements.proposalContent.innerHTML = `<p class="proposal-summary">${safe(plan.summary)}</p><div class="palette-row">${palette}</div><div class="plan-meta"><span><b>字体</b><br>${safe(plan.font)}</span><span><b>布局</b><br>${safe(plan.layout)}</span></div><div class="palette-row">${list}</div>${plan.notes ? `<p class="proposal-summary">${safe(plan.notes)}</p>` : ''}`;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function createProjectIfNeeded() {
  if (state.project && state.projects.some((p) => p.id === state.project.id)) return;
  const now = Date.now();
  const title = $('design-brief').value.trim().replace(/\s+/g, ' ').slice(0, 42) || '未命名设计';
  state.project = { id: crypto.randomUUID(), title, prompt: $('design-brief').value.trim(), type: $('design-type').value, style: $('design-style').value, createdAt: now, updatedAt: now, plan: state.pendingPlan, versions: [], currentVersion: -1, nextVersion: 1 };
  state.projects.unshift(state.project);
}
function persistCurrentProject() {
  if (!state.project) return;
  state.project.updatedAt = Date.now();
  const at = state.projects.findIndex((p) => p.id === state.project.id);
  if (at >= 0) state.projects[at] = state.project; else state.projects.unshift(state.project);
  saveProjects();
  $('current-title').textContent = state.project.title;
}
async function makeDesign(plan, revision = '') {
  const controller = startBusy(revision ? '正在迭代设计…' : '正在生成设计稿…');
  try {
    const system = makeDesignSystem();
    const content = await requestValidated(
      (attempt, error, previousOutput) => {
        const userRequest = revision ? `基于上一版本继续修改。已确认方案：${JSON.stringify(plan)}\n用户修改要求：${revision}` : makeDesignRequest(plan);
        const prior = state.project?.versions?.[state.project.currentVersion]?.content || '';
        const priorLabel = prior ? `\n\n上一版设计代码（请在其基础上修改，仍需输出完整文件）：\n${prior.slice(0, 50000)}` : '';
        const retry = attempt > 1 ? `\n\n上一次代码校验错误：${error}。这是需要修正的上一轮输出：\n${previousOutput.slice(0, 50000)}\n请修正后仅输出符合要求的完整静态代码。` : '';
        return [{ role: 'system', content: system }, { role: 'user', content: `${userRequest}${priorLabel}${retry}` }];
      },
      validateAndSanitizeDesign,
      controller,
      revision ? '正在迭代设计…' : '正在生成设计稿…'
    );
    createProjectIfNeeded();
    const versionNo = state.project.nextVersion || 1;
    state.project.nextVersion = versionNo + 1;
    state.project.versions.push({ versionNo, content: content.html, kind: content.kind, createdAt: Date.now(), note: revision || '初版设计' });
    if (state.project.versions.length > MAX_VERSIONS) state.project.versions.splice(0, state.project.versions.length - MAX_VERSIONS);
    state.project.currentVersion = state.project.versions.length - 1;
    state.project.plan = plan;
    state.project.prompt = elements.brief.value.trim();
    state.project.type = elements.type.value;
    state.project.style = elements.style.value;
    persistCurrentProject();
    if (content.kind === 'html' && elements.type.value === '网页') await playBuildPreview(content.html);
    showProjectVersion(state.project, state.project.currentVersion);
    elements.proposalPanel.classList.add('hidden');
    elements.revisionBar.classList.remove('hidden');
    elements.exportBar.classList.remove('hidden');
    elements.revisionPrompt.value = '';
    toast(revision ? '新版本已生成，历史版本仍可回退。' : '设计稿生成完成。', 'success');
  } catch (error) {
    if (error.name !== 'AbortError') toast(error.message || '生成设计稿失败。', 'error');
  } finally { endBusy(); }
}

async function generateFromWorkflow(payload) {
  if (!state.apiKey || !state.apiConfig.model || !state.apiConfig.baseUrl) {
    openSettings();
    throw new Error('请先配置服务商、模型和 API Key。');
  }
  const brief = String(payload.brief || '').trim();
  if (!brief || brief.length > 1200) throw new Error('请填写 1–1200 字的网页需求描述。');
  $('design-brief').value = brief;
  $('design-type').value = '网页';
  $('design-style').value = payload.style || '简约现代';
  $('brief-count').textContent = `${brief.length} / 1200`;
  state.project = null;
  state.pendingPlan = null;
  const controller = startBusy('正在按可视化搭建稿生成网页…');
  const graphContext = JSON.stringify({ nodes: payload.nodes || [], connections: payload.edges || [] }).slice(0, 14000);
  const flowSequence = (payload.nodes || []).map((node, index) => `${index + 1}. ${node.title || '搭建步骤'}：${Object.values(node.properties || {}).join('；')}`.slice(0, 420)).join('\n') || '按网页需求规划信息顺序';
  const pageDraft = `拖放编辑器中的 HTML 草稿：\n${String(payload.pageHtml || '').slice(0, 18000)}\n\n拖放编辑器中的 CSS 草稿：\n${String(payload.pageCss || '').slice(0, 18000)}`;
  const userPrompt = `<网页需求>\n${brief}\n</网页需求>\n\n<视觉方向>\n${payload.style || '简约现代'}\n</视觉方向>\n\n<按连接方向排列的搭建步骤>\n${flowSequence}\n</按连接方向排列的搭建步骤>\n\n<节点与连线数据>\n${graphContext}\n</节点与连线数据>\n\n<用户拖放的页面草稿>\n${pageDraft}\n</用户拖放的页面草稿>\n\n请在尊重需求、节点顺序和现有草稿的基础上，完成一份完整、具体、响应式的中文网页。`;
  try {
    const system = `你是栖构的网页搭建助手，面向不写代码的创作者。把需求转成完成度高、可读、可继续迭代的网页；不要展示内部推理。\n\n工作原则：\n1. 先识别页面目标、受众和最重要的行动，再安排信息层级。\n2. 把用户连线代表的先后顺序作为网页结构依据；节点中的文字和组件草稿是用户意图，优先保留。出现分支时以明确连接为准，避免丢掉任一用户指定内容。\n3. 对缺失的次要细节作克制、合理的补全，不编造具体地址、价格、资质或统计数字。避免通用占位文案、重复卡片和无目的装饰。\n4. 默认采用栖构官网的暖白、炭黑与橄榄绿编辑风格，简洁克制并留白清楚；只有用户明确要求其他风格时才改变方向。\n5. 使用语义结构和简体中文，兼顾窄屏布局、文字对比度、可读字号及清晰的交互焦点。\n\n输出约定：只输出一个完整、可独立预览的 HTML 文档，含 viewport 与内嵌 CSS。禁止 JavaScript、script、事件属性、表单、iframe、外部图片/字体/脚本或其他远程依赖；使用 HTML/CSS、内联 SVG、渐变和系统字体。不要输出解释、Markdown 或围栏。`;
    const content = await requestValidated(
      (attempt, error, previous) => [{ role: 'system', content: system }, { role: 'user', content: attempt === 1 ? userPrompt : `${userPrompt}\n\n上一轮输出未通过安全或格式校验：${error}\n上一轮内容：\n${previous.slice(0, 12000)}\n请修正后只输出完整静态 HTML。` }],
      validateAndSanitizeDesign,
      controller,
      '正在按流程和组件草稿生成网页…'
    );
    const nodes = (payload.nodes || []).map((node) => node.title).filter(Boolean);
    const plan = {
      title: brief.replace(/\s+/g, ' ').slice(0, 80) || '可视化网页',
      summary: brief.slice(0, 1200),
      palette: [{ name: '炭黑', hex: '#20221E' }, { name: '暖白', hex: '#F7F7F2' }, { name: '橄榄绿', hex: '#717958' }],
      font: '系统中文无衬线字体，优先保证清晰易读。',
      layout: `遵循可视化流程与组件草稿：${nodes.join(' → ') || '需求、页面区块、网页组件、生成预览'}。`,
      elements: [...new Set([...nodes, '响应式网页布局', '清晰的行动入口'])].slice(0, 16),
      notes: `视觉风格：${payload.style || '简约现代'}。网页由可视化流程一键生成。`
    };
    state.pendingPlan = plan;
    createProjectIfNeeded();
    const versionNo = state.project.nextVersion || 1;
    state.project.nextVersion = versionNo + 1;
    state.project.plan = plan;
    state.project.prompt = brief;
    state.project.type = '网页';
    state.project.style = payload.style || '简约现代';
    state.project.versions.push({ versionNo, content: content.html, kind: content.kind, createdAt: Date.now(), note: '可视化搭建 · AI 一键生成' });
    if (state.project.versions.length > MAX_VERSIONS) state.project.versions.splice(0, state.project.versions.length - MAX_VERSIONS);
    state.project.currentVersion = state.project.versions.length - 1;
    persistCurrentProject();
    elements.proposalPanel.classList.add('hidden');
    elements.revisionBar.classList.remove('hidden');
    elements.exportBar.classList.remove('hidden');
    elements.revisionPrompt.value = '';
    showWorkspaceView();
    if (content.kind === 'html') await playBuildPreview(content.html);
    showProjectVersion(state.project, state.project.currentVersion);
    toast('网页已生成并保存在本机，可继续修改或导出。', 'success');
  } catch (error) {
    if (error.name !== 'AbortError') throw error;
    toast('网页生成已取消。');
  } finally { endBusy(); }
}

function currentVersion(project = state.project) {
  if (!project || project.currentVersion < 0) return null;
  return project.versions[project.currentVersion] || null;
}
function showProjectVersion(project, index) {
  if (!project?.versions?.[index]) return;
  project.currentVersion = index;
  const version = project.versions[index];
  elements.emptyPreview.classList.add('hidden');
  elements.frameWrap.classList.remove('hidden');
  elements.previewFrame.srcdoc = buildPreviewDocument(version.content, version.kind);
  elements.frameWrap.classList.toggle('mobile-mode', state.viewMode === 'mobile');
  elements.versionButton.disabled = false;
  elements.versionNumber.textContent = String(version.versionNo);
  elements.historyVersion.textContent = `版本 ${version.versionNo}`;
  elements.previewStatus.textContent = `版本 ${version.versionNo} · 预览已就绪`;
  elements.currentTitle.textContent = project.title;
  persistCurrentProject();
}
function buildPreviewDocument(content, kind) {
  if (kind === 'svg') {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; script-src 'none'"><style>html,body{margin:0;width:100%;height:100%;background:#fff}body{display:grid;place-items:center}svg{max-width:100%;max-height:100%;width:min(100%,800px);height:min(100%,800px)}</style></head><body>${content}</body></html>`;
  }
  return content;
}
function makeBuildSequenceDocument(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let targets = [...doc.querySelectorAll('body > header, body > nav, body > section, body > article, body > footer, main > header, main > nav, main > section, main > article, main > footer, body > main > header, body > main > nav, body > main > section, body > main > article, body > main > footer')];
  if (!targets.length) {
    const main = doc.querySelector('main');
    targets = [...(main?.children || doc.body.children)].filter((element) => !['SCRIPT', 'STYLE', 'TEMPLATE'].includes(element.tagName));
  }
  if (targets.length === 1) {
    const nested = [...targets[0].querySelectorAll('header, section, article, footer')];
    if (nested.length > 1) targets = nested;
  }
  targets = targets.filter((element) => !element.hasAttribute('hidden') && element.getAttribute('aria-hidden') !== 'true');
  if (targets.length > 7) targets = [...targets.slice(0, 6), targets.at(-1)];
  const labels = targets.map((element, index) => {
    const heading = element.querySelector('h1, h2, h3, [aria-label]')?.textContent || element.getAttribute('aria-label') || '';
    const text = heading.replace(/\s+/g, ' ').trim();
    return text ? text.slice(0, 32) : ['页面顶部', '主要内容', '信息区块', '特色内容', '行动入口', '补充信息', '页面结尾'][index] || `页面元素 ${index + 1}`;
  });
  if (!targets.length) return { html, labels: [] };
  const style = doc.createElement('style');
  const rules = targets.map((element, index) => {
    element.setAttribute('data-qigou-build-step', String(index + 1));
    return `[data-qigou-build-step="${index + 1}"]{animation:qigou-build-reveal .46s cubic-bezier(.2,.75,.25,1) ${index * 760}ms both}`;
  }).join('\n');
  style.textContent = `@keyframes qigou-build-reveal{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}${rules}@media(prefers-reduced-motion:reduce){[data-qigou-build-step]{animation:none!important;opacity:1!important;transform:none!important}}`;
  doc.head.append(style);
  return { html: `<!doctype html>\n${doc.documentElement.outerHTML}`, labels };
}
function playBuildPreview(html) {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  elements.emptyPreview.classList.add('hidden');
  elements.frameWrap.classList.remove('hidden');
  elements.frameWrap.classList.toggle('mobile-mode', state.viewMode === 'mobile');
  if (reducedMotion) {
    elements.previewFrame.srcdoc = html;
    elements.previewStatus.textContent = '网页已生成 · 已减少动态效果';
    return Promise.resolve();
  }
  const { html: stagedHtml, labels } = makeBuildSequenceDocument(html);
  if (!labels.length) {
    elements.previewFrame.srcdoc = html;
    return Promise.resolve();
  }
  const overlay = elements.buildOverlay;
  const cursor = elements.buildCursor;
  const frame = elements.previewFrame;
  const positions = [[18, 27], [70, 32], [40, 53], [77, 62], [24, 74], [61, 77], [46, 39]];
  overlay.classList.remove('hidden');
  elements.buildStepLabel.textContent = '准备页面结构…';
  return new Promise((resolve) => {
    let index = 0;
    let intervalId;
    let timeoutId;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearInterval(intervalId);
      clearTimeout(timeoutId);
      frame.onload = null;
      overlay.classList.add('hidden');
      cursor.classList.remove('is-clicking');
      state.buildPreviewSkip = null;
      resolve();
    };
    const showStep = (step) => {
      if (step >= labels.length) { finish(); return; }
      const [x, y] = positions[step % positions.length];
      cursor.style.left = `${x}%`;
      cursor.style.top = `${y}%`;
      cursor.classList.remove('is-clicking');
      void cursor.offsetWidth;
      cursor.classList.add('is-clicking');
      elements.buildStepLabel.textContent = `正在添加 ${labels[step]}（${step + 1}/${labels.length}）`;
      elements.previewStatus.textContent = `正在添加页面元素 ${step + 1}/${labels.length} · ${labels[step]}`;
    };
    state.buildPreviewSkip = () => { frame.onload = null; frame.srcdoc = html; finish(); };
    frame.onload = () => {
      showStep(0);
      intervalId = window.setInterval(() => { index += 1; showStep(index); }, 760);
    };
    timeoutId = window.setTimeout(() => { frame.onload = null; finish(); }, labels.length * 760 + 1200);
    frame.srcdoc = stagedHtml;
  });
}
function renderRecent() {
  elements.recentList.replaceChildren();
  if (!state.projects.length) {
    const empty = document.createElement('div'); empty.className = 'sidebar-empty'; empty.textContent = '生成的设计会保存在这里'; elements.recentList.append(empty); return;
  }
  for (const project of state.projects.slice(0, 8)) {
    const button = document.createElement('button');
    button.className = `recent-item${state.project?.id === project.id ? ' selected' : ''}`;
    button.textContent = project.title;
    button.title = project.title;
    button.addEventListener('click', () => openProject(project.id));
    elements.recentList.append(button);
  }
}
function openProject(id) {
  const project = state.projects.find((item) => item.id === id);
  if (!project) return;
  state.project = project;
  state.pendingPlan = project.plan || null;
  elements.brief.value = project.prompt || '';
  elements.type.value = project.type || '网页';
  elements.style.value = project.style || '简约现代';
  elements.briefCount.textContent = `${elements.brief.value.length} / 1200`;
  elements.workspaceView.classList.remove('hidden');
  elements.historyView.classList.add('hidden');
  elements.workflowView.classList.add('hidden');
  state.showingHistory = false;
  state.showingWorkflow = false;
  setActiveNavigation('nav-workspace');
  if (project.versions.length) {
    elements.proposalPanel.classList.add('hidden');
    elements.revisionBar.classList.remove('hidden');
    elements.exportBar.classList.remove('hidden');
    elements.versionButton.disabled = false;
    showProjectVersion(project, project.currentVersion >= 0 ? project.currentVersion : project.versions.length - 1);
  } else {
    elements.emptyPreview.classList.remove('hidden');
    elements.frameWrap.classList.add('hidden');
    elements.revisionBar.classList.add('hidden');
    elements.exportBar.classList.add('hidden');
  }
  renderRecent();
}
function newProject() {
  if (state.busy) cancelGeneration();
  state.project = null;
  state.pendingPlan = null;
  state.pendingProposalRaw = '';
  elements.brief.value = '';
  elements.type.value = '网页';
  elements.style.value = '简约现代';
  elements.briefCount.textContent = '0 / 1200';
  elements.emptyPreview.classList.remove('hidden');
  elements.frameWrap.classList.add('hidden');
  elements.proposalPanel.classList.add('hidden');
  elements.revisionBar.classList.add('hidden');
  elements.exportBar.classList.add('hidden');
  elements.versionButton.disabled = true;
  elements.versionNumber.textContent = '0';
  elements.currentTitle.textContent = '新建设计';
  elements.previewStatus.textContent = '等待生成';
  $('workspace-view').classList.remove('hidden');
  $('history-view').classList.add('hidden');
  elements.workflowView.classList.add('hidden');
  state.showingHistory = false;
  state.showingWorkflow = false;
  setActiveNavigation('nav-workspace');
  renderRecent();
}
function showHistory() {
  state.showingHistory = true;
  state.showingWorkflow = false;
  elements.workspaceView.classList.add('hidden');
  elements.workflowView.classList.add('hidden');
  elements.historyView.classList.remove('hidden');
  setActiveNavigation('nav-history');
  elements.historyGrid.replaceChildren();
  elements.historyEmpty.classList.toggle('hidden', Boolean(state.projects.length));
  for (const project of state.projects) {
    const card = document.createElement('article'); card.className = 'history-card';
    const thumb = document.createElement('div'); thumb.className = 'history-thumb';
    const version = project.versions[project.currentVersion] || project.versions.at(-1);
    if (version) { const frame = document.createElement('iframe'); frame.setAttribute('sandbox', ''); frame.title = `${project.title} 预览`; frame.srcdoc = buildPreviewDocument(version.content, version.kind); thumb.append(frame); }
    const title = document.createElement('div'); title.className = 'history-title'; title.textContent = project.title;
    const meta = document.createElement('div'); meta.className = 'history-meta';
    const kind = document.createElement('span'); kind.textContent = project.type || '设计';
    const date = document.createElement('span'); date.textContent = new Date(project.updatedAt).toLocaleDateString('zh-CN');
    meta.append(kind, date); card.append(thumb, title, meta);
    card.addEventListener('click', () => openProject(project.id));
    elements.historyGrid.append(card);
  }
}
function setActiveNavigation(id) {
  document.querySelectorAll('.sidebar .nav-item').forEach((item) => item.classList.toggle('active', item.id === id));
}
function showWorkspaceView() {
  state.showingHistory = false;
  state.showingWorkflow = false;
  elements.historyView.classList.add('hidden');
  elements.workflowView.classList.add('hidden');
  elements.workspaceView.classList.remove('hidden');
  elements.currentTitle.textContent = state.project?.title || '新建设计';
  setActiveNavigation('nav-workspace');
}
async function showWorkflowView() {
  state.showingHistory = false;
  state.showingWorkflow = true;
  elements.historyView.classList.add('hidden');
  elements.workspaceView.classList.add('hidden');
  elements.workflowView.classList.remove('hidden');
  $('current-title').textContent = '可视化搭建';
  setActiveNavigation('nav-workflow');
  if (!workflowStudio) {
    if (!workflowStudioPromise) workflowStudioPromise = import('./workflow-view.js').then(({ createVisualBuilder }) => {
      workflowStudio = createVisualBuilder({ onGenerate: generateFromWorkflow, onToast: toast, onOpenSettings: openSettings, onCancel: cancelGeneration });
    }).catch((error) => {
      workflowStudioPromise = null;
      toast(`可视化编辑器暂时无法加载：${error.message || '未知错误'}`, 'error');
    });
    await workflowStudioPromise;
  }
  workflowStudio?.show();
}
function openSettings() {
  elements.provider.value = state.apiConfig.provider;
  elements.customProtocol.value = state.apiConfig.customProtocol;
  elements.baseUrl.value = state.apiConfig.baseUrl;
  elements.model.value = state.apiConfig.model;
  elements.zhipuDailyLimit.value = String(normalizeZhipuDailyLimit(state.apiConfig.zhipuDailyLimit));
  elements.apiKey.value = '';
  elements.apiKey.type = 'password';
  $('toggle-key').textContent = '显示';
  elements.customProtocolField.classList.toggle('hidden', state.apiConfig.provider !== 'custom');
  renderZhipuUsage(state.apiConfig.zhipuDailyLimit);
  clearSettingsMessage();
  updateKeyStorageNote();
  elements.settings.classList.remove('hidden');
}
function closeSettings() { elements.settings.classList.add('hidden'); }
function settingsConfigForTest() { return effectiveConfigFromForm(); }
async function testConnection() {
  const config = settingsConfigForTest();
  if (!config.apiKey) { setSettingsMessage('请输入 API Key，或保存一个 Key 后留空使用。', 'error'); return; }
  if (!config.model) { setSettingsMessage('请填写模型名称。', 'error'); return; }
  if (!config.baseUrl) { setSettingsMessage('请填写 Base URL。', 'error'); return; }
  const button = $('test-connection'); button.disabled = true; button.innerHTML = '<i class="loading-dot"></i> 正在测试…';
  setSettingsMessage('正在向所选服务商发起一次轻量对话请求…');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const result = await sendToProvider(config, [{ role: 'user', content: '请只回复：连接成功' }], controller.signal, 8);
    setSettingsMessage(`测试成功。服务商已返回响应：${result.slice(0, 90) || '连接成功'}`, 'success');
  } catch (error) {
    const msg = error.name === 'AbortError' ? '连接测试超时，请检查网络、Base URL 和服务状态。' : error.message;
    setSettingsMessage(msg || '连接测试失败，请检查设置。', 'error');
  } finally { clearTimeout(timeout); button.disabled = false; button.textContent = '测试连接'; }
}
async function saveSettingsFromForm() {
  const config = effectiveConfigFromForm();
  const newKey = elements.apiKey.value.trim();
  try {
    if (newKey) await persistSecret(newKey);
    state.apiConfig = { provider: config.provider, customProtocol: config.customProtocol, baseUrl: config.baseUrl, model: config.model, zhipuDailyLimit: config.zhipuDailyLimit };
    saveConfig();
    renderZhipuUsage(config.zhipuDailyLimit);
    elements.apiKey.value = '';
    clearSettingsMessage();
    updateKeyStorageNote();
    toast('API 设置已保存在本机。', 'success');
    closeSettings();
  } catch (error) { setSettingsMessage(error.message || '保存设置失败。', 'error'); }
}
function renderVersionPopover() {
  document.querySelector('.version-popover')?.remove();
  if (!state.project?.versions?.length) return;
  const popover = document.createElement('div'); popover.className = 'version-popover';
  state.project.versions.forEach((version, index) => {
    const row = document.createElement('button');
    row.className = `version-option${index === state.project.currentVersion ? ' current' : ''}`;
    const label = document.createElement('span'); label.textContent = `版本 ${version.versionNo}`;
    const note = document.createElement('small'); note.textContent = version.note || '';
    row.append(label, note);
    row.addEventListener('click', () => { showProjectVersion(state.project, index); popover.remove(); });
    popover.append(row);
  });
  const host = elements.versionButton.parentElement; host.style.position = 'relative'; host.append(popover);
  setTimeout(() => document.addEventListener('click', function close(event) { if (!popover.contains(event.target) && event.target !== elements.versionButton) { popover.remove(); document.removeEventListener('click', close); } }, { once: true }), 0);
}
function makeHtmlExport(version) {
  if (version.kind === 'html') return version.content;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(state.project?.title || '设计稿')}</title><style>html,body{margin:0;min-height:100%;display:grid;place-items:center;background:#f8f8fb}svg{max-width:100vw;max-height:100vh;width:100%;height:100%;}</style></head><body>${version.content}</body></html>`;
}
function makeSvgExport(version) {
  if (version.kind === 'svg') return version.content;
  const doc = new DOMParser().parseFromString(version.content, 'text/html');
  doc.documentElement.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  const xhtml = new XMLSerializer().serializeToString(doc.documentElement);
  const width = state.viewMode === 'mobile' ? 393 : 1440;
  const height = state.viewMode === 'mobile' ? 852 : 1000;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><foreignObject x="0" y="0" width="100%" height="100%">${xhtml}</foreignObject></svg>`;
}
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = filename; link.rel = 'noopener';
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 20000);
}
async function shareOrDownload(blob, filename, type) {
  if (isNative) {
    try {
      const base64 = await blobToBase64(blob);
      const file = await Filesystem.writeFile({ path: filename, data: base64, directory: Directory.Cache, recursive: true });
      await Share.share({ title: '栖构 AI 设计稿', text: '由栖构 AI 设计工坊导出', files: [file.uri], dialogTitle: '分享设计文件' });
      toast(`${type} 已打开系统分享面板。`, 'success');
      return;
    } catch (error) {
      if (error?.message?.toLowerCase().includes('cancel')) { toast('已取消分享。'); return; }
      toast(`系统分享暂不可用，改为下载文件：${error.message || ''}`, 'error');
    }
  }
  downloadBlob(blob, filename);
  toast(`${type} 文件已导出。`, 'success');
}
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.onerror = reject; reader.readAsDataURL(blob);
  });
}
async function exportDesign(format) {
  const version = currentVersion();
  if (!version) { toast('请先生成一份设计稿。', 'error'); return; }
  const slug = (state.project?.title || '设计稿').replace(/[\\/:*?"<>|]/g, '-').slice(0, 40);
  try {
    if (format === 'html') {
      const blob = new Blob([makeHtmlExport(version)], { type: 'text/html;charset=utf-8' });
      await shareOrDownload(blob, `${slug}.html`, 'HTML');
    } else if (format === 'svg') {
      const blob = new Blob([makeSvgExport(version)], { type: 'image/svg+xml;charset=utf-8' });
      await shareOrDownload(blob, `${slug}.svg`, 'SVG');
    } else if (format === 'png') {
      const svg = makeSvgExport(version);
      const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const image = new Image();
      image.onload = async () => {
        try {
          const width = state.viewMode === 'mobile' ? 393 : 1440;
          const height = state.viewMode === 'mobile' ? 852 : 1000;
          const canvas = document.createElement('canvas'); canvas.width = width * 2; canvas.height = height * 2;
          const context = canvas.getContext('2d'); context.scale(2, 2); context.drawImage(image, 0, 0, width, height);
          const png = await new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG 图像转换失败。')), 'image/png'));
          await shareOrDownload(png, `${slug}.png`, 'PNG');
        } catch (error) { toast(`PNG 导出失败：${error.message || '无法转换设计画布。'}`, 'error'); }
        finally { URL.revokeObjectURL(url); }
      };
      image.onerror = () => { URL.revokeObjectURL(url); toast('PNG 转换失败。若设计含复杂 HTML，请尝试导出 HTML 或 SVG。', 'error'); };
      image.src = url;
    }
  } catch (error) { toast(`导出失败：${error.message || '未知错误'}`, 'error'); }
}

function bindEvents() {
  elements.brief.addEventListener('input', () => { elements.briefCount.textContent = `${elements.brief.value.length} / 1200`; });
  document.querySelectorAll('.prompt-chip').forEach((button) => button.addEventListener('click', () => { elements.brief.value = button.dataset.prompt; elements.brief.dispatchEvent(new Event('input')); }));
  elements.generatePlan.addEventListener('click', generatePlan);
  elements.cancel.addEventListener('click', cancelGeneration);
  $('skip-build-animation').addEventListener('click', () => state.buildPreviewSkip?.());
  elements.approvePlan.addEventListener('click', () => {
    let plan;
    try { plan = validatePlan(JSON.parse(elements.proposalJson.value)); }
    catch (error) { toast(`方案 JSON 无效：${error.message}`, 'error'); state.editingProposal = true; elements.proposalJson.classList.remove('hidden'); return; }
    state.pendingPlan = plan;
    makeDesign(plan);
  });
  elements.editProposal.addEventListener('click', () => {
    state.editingProposal = !state.editingProposal;
    elements.proposalJson.classList.toggle('hidden', !state.editingProposal);
    elements.proposalContent.classList.toggle('hidden', state.editingProposal);
    elements.editProposal.textContent = state.editingProposal ? '查看方案' : '编辑 JSON';
    if (state.editingProposal) elements.proposalJson.value = JSON.stringify(state.pendingPlan, null, 2);
    else { try { state.pendingPlan = validatePlan(JSON.parse(elements.proposalJson.value)); renderProposal(state.pendingPlan); } catch {} }
  });
  elements.cancelProposal.addEventListener('click', () => { elements.proposalPanel.classList.add('hidden'); state.pendingPlan = null; });
  elements.revise.addEventListener('click', () => {
    const prompt = elements.revisionPrompt.value.trim();
    if (!prompt) { toast('请写下希望修改的内容。', 'error'); elements.revisionPrompt.focus(); return; }
    if (!state.project?.plan) { toast('当前设计没有可供迭代的方案。', 'error'); return; }
    makeDesign(state.project.plan, prompt);
  });
  elements.revisionPrompt.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); elements.revise.click(); } });
  elements.versionButton.addEventListener('click', renderVersionPopover);
  $('view-desktop').addEventListener('click', () => setViewMode('desktop'));
  $('view-mobile').addEventListener('click', () => setViewMode('mobile'));
  document.querySelectorAll('.export-button').forEach((button) => button.addEventListener('click', () => exportDesign(button.dataset.export)));
  $('open-settings').addEventListener('click', openSettings); $('mobile-settings').addEventListener('click', openSettings);
  $('close-settings').addEventListener('click', closeSettings);
  elements.settings.addEventListener('click', (event) => { if (event.target === elements.settings) closeSettings(); });
  $('test-connection').addEventListener('click', testConnection);
  $('save-settings').addEventListener('click', saveSettingsFromForm);
  $('toggle-key').addEventListener('click', () => { const showing = elements.apiKey.type === 'text'; elements.apiKey.type = showing ? 'password' : 'text'; $('toggle-key').textContent = showing ? '显示' : '隐藏'; });
  $('delete-api-key').addEventListener('click', async () => {
    if (!state.apiKey) { toast('当前没有已保存的 API Key。'); return; }
    try { await deleteSecret(); setSettingsMessage('已从本机安全存储删除 API Key。', 'success'); }
    catch (error) { setSettingsMessage(error.message || '删除 Key 失败。', 'error'); }
  });
  elements.zhipuDailyLimit.addEventListener('change', () => {
    elements.zhipuDailyLimit.value = String(normalizeZhipuDailyLimit(elements.zhipuDailyLimit.value));
    renderZhipuUsage(elements.zhipuDailyLimit.value);
  });
  elements.provider.addEventListener('change', () => {
    const custom = elements.provider.value === 'custom';
    elements.customProtocolField.classList.toggle('hidden', !custom);
    const knownDefaults = ['', 'https://api.openai.com/v1', 'https://api.anthropic.com', ZHIPU_API_BASE_URL.replace(/\/$/, '')];
    if (elements.provider.value === 'zhipu') {
      elements.baseUrl.value = ZHIPU_API_BASE_URL;
      elements.model.value = ZHIPU_MODEL_NAME;
    } else {
      if (!custom && knownDefaults.includes(elements.baseUrl.value.trim())) elements.baseUrl.value = elements.provider.value === 'anthropic' ? 'https://api.anthropic.com' : 'https://api.openai.com/v1';
      if (elements.model.value === ZHIPU_MODEL_NAME) elements.model.value = '';
    }
    renderZhipuUsage(elements.zhipuDailyLimit.value);
  });
  elements.customProtocol.addEventListener('change', () => {
    const knownDefaults = ['', 'https://api.openai.com/v1', 'https://api.anthropic.com', ZHIPU_API_BASE_URL.replace(/\/$/, '')];
    if (elements.provider.value === 'custom' && knownDefaults.includes(elements.baseUrl.value.trim())) elements.baseUrl.value = elements.customProtocol.value === 'anthropic' ? 'https://api.anthropic.com' : 'https://api.openai.com/v1';
  });
  $('new-project').addEventListener('click', newProject); $('history-new').addEventListener('click', newProject);
  $('nav-workspace').addEventListener('click', showWorkspaceView);
  $('nav-workflow').addEventListener('click', showWorkflowView);
  $('open-workflow').addEventListener('click', showWorkflowView);
  $('nav-history').addEventListener('click', showHistory);
  $('back-to-workspace').addEventListener('click', showWorkspaceView);
  window.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !elements.settings.classList.contains('hidden')) closeSettings(); });
}
function setViewMode(mode) {
  state.viewMode = mode;
  $('view-desktop').classList.toggle('selected', mode === 'desktop');
  $('view-mobile').classList.toggle('selected', mode === 'mobile');
  elements.frameWrap.classList.toggle('mobile-mode', mode === 'mobile');
}

async function bootstrap() {
  state.apiConfig = getStoredConfig();
  state.projects = readProjects();
  $('custom-protocol').value = state.apiConfig.customProtocol;
  renderRecent();
  bindEvents();
  await initSecretStorage();
}
bootstrap();

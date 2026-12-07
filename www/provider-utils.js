export const ZHIPU_API_BASE_URL = 'https://open.bigmodel.cn/api/paas/v4/';
export const ZHIPU_MODEL_NAME = 'glm-4.7-flash';
export const ZHIPU_DAILY_USAGE_KEY = 'qigou.zhipu-usage.v1';
export const ZHIPU_DEFAULT_DAILY_LIMIT = 30;
export const ZHIPU_MAX_DAILY_LIMIT = 30;

export function normalizeZhipuDailyLimit(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return ZHIPU_DEFAULT_DAILY_LIMIT;
  return Math.min(ZHIPU_MAX_DAILY_LIMIT, Math.max(1, Math.floor(parsed)));
}

export function getLocalDayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getZhipuDailyUsage(storage, date = new Date(), requestedLimit = ZHIPU_DEFAULT_DAILY_LIMIT) {
  const today = getLocalDayKey(date);
  let saved = {};
  const raw = storage.getItem(ZHIPU_DAILY_USAGE_KEY);
  try {
    saved = JSON.parse(raw || '{}') || {};
  } catch { saved = {}; }
  const count = saved.day === today && Number.isFinite(saved.count) ? Math.max(0, Math.floor(saved.count)) : 0;
  return { day: today, count, limit: normalizeZhipuDailyLimit(requestedLimit) };
}

export function claimZhipuRequest(storage, date = new Date(), requestedLimit = ZHIPU_DEFAULT_DAILY_LIMIT) {
  const usage = getZhipuDailyUsage(storage, date, requestedLimit);
  if (usage.count >= usage.limit) {
    throw new Error(`已达到本机智谱每日上限（${usage.limit} 次）。今天不会继续发送请求；明天本机计数会自动重置，智谱账户套餐额度以官方实际用量为准。`);
  }
  const next = { day: usage.day, count: usage.count + 1 };
  storage.setItem(ZHIPU_DAILY_USAGE_KEY, JSON.stringify(next));
  return { ...usage, count: next.count };
}

export function getProviderEndpoint(config) {
  const base = String(config.baseUrl || '').trim().replace(/\/+$/, '');
  if (config.provider === 'zhipu') {
    return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
  }
  const protocol = config.provider === 'custom' ? config.customProtocol : config.provider;
  if (protocol === 'anthropic') {
    if (/\/v1\/messages$/i.test(base)) return base;
    if (/\/v1$/i.test(base)) return `${base}/messages`;
    return `${base}/v1/messages`;
  }
  if (/\/chat\/completions$/i.test(base)) return base;
  if (/\/v1$/i.test(base)) return `${base}/chat/completions`;
  return `${base}/v1/chat/completions`;
}

export function explainProviderApiError(status, message = '') {
  const lower = String(message).toLowerCase();
  if (/cors|cross-origin|failed to fetch|networkerror|load failed/.test(lower)) return '连接失败：网络不可达或服务商未允许浏览器/移动 WebView 跨域请求（CORS）。请检查网络与 Base URL，或使用 Electron 桌面端本机直连通道测试。';
  if (status === 401) return 'API Key 无效或已过期，请检查密钥并重新保存。';
  if (status === 402 || /insufficient_quota|billing|balance|credit balance|quota exceeded/.test(lower)) return '服务商账户余额不足或额度已用完，请检查账户账单与用量。';
  if (status === 403) return '请求被拒绝：请检查模型权限、账户权限或服务商的区域限制。';
  if (status === 404) return '接口或模型不存在，请核对 Base URL、接口格式和模型名称。';
  if (status === 408 || /timeout|timed out/.test(lower)) return '请求超时，请重试或检查网络状况。';
  if (status === 429) return '请求过于频繁或服务商额度已达到限制，请稍后重试并检查用量。';
  if (status >= 500) return `AI 服务暂时异常（${status}），请稍后重试。`;
  if (message) return `AI 服务返回错误：${message.slice(0, 260)}`;
  return '连接失败，请检查 API 配置与网络后重试。';
}

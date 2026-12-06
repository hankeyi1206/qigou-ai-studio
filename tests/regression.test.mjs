import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { claimZhipuRequest, explainProviderApiError, getProviderEndpoint, getZhipuDailyUsage, normalizeZhipuDailyLimit, ZHIPU_API_BASE_URL, ZHIPU_DEFAULT_DAILY_LIMIT, ZHIPU_MODEL_NAME, ZHIPU_DAILY_USAGE_KEY } from '../www/provider-utils.js';

const [app, workflow, html, appStyles, workflowStyles, readme] = await Promise.all([
  readFile(new URL('../www/app.js', import.meta.url), 'utf8'),
  readFile(new URL('../www/workflow-view.js', import.meta.url), 'utf8'),
  readFile(new URL('../www/index.html', import.meta.url), 'utf8'),
  readFile(new URL('../www/styles.css', import.meta.url), 'utf8'),
  readFile(new URL('../www/workflow.css', import.meta.url), 'utf8'),
  readFile(new URL('../README.md', import.meta.url), 'utf8')
]);

test('流程画布按有向连接排序，并显示 LiteGraph 原生箭头', () => {
  assert.match(workflow, /render_connection_arrows\s*=\s*true/);
  assert.match(workflow, /const links = \(snapshot\.links \|\| \[\]\)\.map\(\(link\) => \(\{ from: link\[1\], to: link\[3\] \}\)\)/);
  assert.match(workflow, /while \(queue\.length\)/);
  for (const label of ['01 · 描述需求', '02 · 安排页面区块', '03 · 挑选网页组件', '04 · 检查并生成']) assert.ok(workflow.includes(label));
});

test('网页预览逐区块显现，且允许跳过并遵从减少动态效果偏好', () => {
  assert.match(app, /data-qigou-build-step/);
  assert.match(app, /prefers-reduced-motion: reduce/);
  assert.match(app, /state\.buildPreviewSkip\s*=\s*\(\)\s*=>/);
  assert.match(html, /id="skip-build-animation"/);
  assert.match(html, /role="status" aria-live="polite"/);
  assert.match(appStyles, /@media\(prefers-reduced-motion:reduce\)/);
});

test('网页生成继续直接请求用户选定的服务商，密钥不写入画布', () => {
  assert.match(app, /fetch\(url, \{ method: 'POST'/);
  assert.match(app, /window\.desktopBridge\.requestApi/);
  assert.match(app, /SecureStorage\.set\(SECURE_KEY_NAME/);
  assert.match(workflow, /filter\(\(\[key, value\]\) => key !== 'apiKey'/);
});

test('智谱预设使用官方 OpenAI 兼容路径和 Flash 模型，不额外添加服务端代理', () => {
  assert.equal(ZHIPU_API_BASE_URL, 'https://open.bigmodel.cn/api/paas/v4/');
  assert.equal(ZHIPU_MODEL_NAME, 'glm-5.3-flash');
  assert.equal(getProviderEndpoint({ provider: 'zhipu', baseUrl: ZHIPU_API_BASE_URL }), 'https://open.bigmodel.cn/api/paas/v4/chat/completions');
  assert.equal(getProviderEndpoint({ provider: 'zhipu', baseUrl: 'https://open.bigmodel.cn/api/paas/v4/chat/completions' }), 'https://open.bigmodel.cn/api/paas/v4/chat/completions');
  assert.match(app, /claimZhipuRequest\(localStorage, new Date\(\), config\.zhipuDailyLimit\)/);
  assert.match(app, /fetch\(url, \{ method: 'POST'/);
  assert.match(app, /const planSystem = `你是栖构的视觉设计策略师/);
  assert.match(app, /function makeDesignSystem\(\)/);
});

test('智谱本机每日调用上限最多 30 次，已用完后拒绝并在本地日期变化时重置', () => {
  const data = new Map();
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };
  const today = new Date(2026, 11, 6, 12);
  const tomorrow = new Date(2026, 11, 7, 0, 1);
  assert.equal(ZHIPU_DEFAULT_DAILY_LIMIT, 30);
  assert.equal(normalizeZhipuDailyLimit(99), 30);
  assert.equal(normalizeZhipuDailyLimit(0), 1);
  assert.equal(getZhipuDailyUsage(storage, today, 2).count, 0);
  assert.equal(claimZhipuRequest(storage, today, 2).count, 1);
  assert.equal(claimZhipuRequest(storage, today, 2).count, 2);
  assert.throws(() => claimZhipuRequest(storage, today, 2), /已达到本机智谱每日上限/);
  assert.equal(getZhipuDailyUsage(storage, tomorrow, 2).count, 0);
  assert.equal(JSON.parse(data.get(ZHIPU_DAILY_USAGE_KEY)).count, 2);
  assert.throws(() => claimZhipuRequest({ getItem() { throw new Error('storage unavailable'); }, setItem() {} }, today, 30), /storage unavailable/);
});

test('连接错误映射准确，并且连接测试和自动校验重试都会计入本机调用额度', () => {
  assert.match(explainProviderApiError(401), /API Key 无效/);
  assert.match(explainProviderApiError(404), /接口或模型不存在/);
  assert.match(explainProviderApiError(429), /额度已达到限制/);
  assert.match(explainProviderApiError(0, 'Failed to fetch'), /CORS/);
  assert.match(explainProviderApiError(503), /服务暂时异常/);
  assert.match(app, /function explainApiError\(status, message = ''\)[\s\S]*?explainProviderApiError\(status, message\)/);
  assert.match(app, /async function testConnection\(\)[\s\S]*?sendToProvider\(config/);
  assert.match(app, /for \(let attempt = 1; attempt <= 2; attempt \+= 1\)[\s\S]*?sendToProvider\(config/);
});

test('界面使用暖白/炭黑/橄榄绿，且文档明确提示词为原创', () => {
  assert.match(appStyles, /--accent:#717958/);
  assert.match(appStyles, /background:#f7f7f2/);
  assert.match(workflowStyles, /\.workflow-flow-overview/);
  assert.doesNotMatch(`${appStyles}\n${workflowStyles}\n${workflow}`, /#6d5ce8|#7868ed|#7061df|#7768e8/i);
  assert.match(readme, /栖构原创编写/);
  assert.match(readme, /claude-fable-5-2/);
});

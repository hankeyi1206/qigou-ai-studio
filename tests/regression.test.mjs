import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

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

test('界面使用暖白/炭黑/橄榄绿，且文档明确提示词为原创', () => {
  assert.match(appStyles, /--accent:#717958/);
  assert.match(appStyles, /background:#f7f7f2/);
  assert.match(workflowStyles, /\.workflow-flow-overview/);
  assert.doesNotMatch(`${appStyles}\n${workflowStyles}\n${workflow}`, /#6d5ce8|#7868ed|#7061df|#7768e8/i);
  assert.match(readme, /栖构原创编写/);
  assert.match(readme, /claude-fable-5-2/);
});

import grapesjs from 'grapesjs';
import { LGraph, LGraphCanvas, LGraphNode, LiteGraph } from 'litegraph.js/build/litegraph_mini.min.js';
import 'grapesjs/dist/css/grapes.min.css';
import './workflow.css';

const STORAGE_KEY = 'qigou.visual-builder.v1';
let graph;
let graphCanvas;
let editor;
let saveTimer;
let lastSnapshot = '';

const byId = (id) => document.getElementById(id);

function readSavedState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return saved && typeof saved === 'object' ? saved : {};
  } catch { return {}; }
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(saveState, 250);
}

function saveState() {
  if (!graph) return;
  try {
    const saved = {
      graph: graph.serialize(),
      brief: byId('workflow-brief').value.slice(0, 1200),
      style: byId('workflow-style').value,
      editor: editor?.getProjectData() || null
    };
    const encoded = JSON.stringify(saved);
    if (encoded !== lastSnapshot) {
      localStorage.setItem(STORAGE_KEY, encoded);
      lastSnapshot = encoded;
    }
    byId('workflow-save-state').textContent = '已保存在本机';
  } catch {
    byId('workflow-save-state').textContent = '本机空间不足，草稿可能未保存';
  }
}

function styleNode(node, tint = '#20221e') {
  node.color = tint;
  node.bgcolor = '#fafaf6';
  node.boxcolor = tint;
  node.shape = LiteGraph.BOX_SHAPE;
  node.size = [270, 126];
}

class BriefNode extends LGraphNode {
  constructor() {
    super('01 · 描述需求');
    this.addOutput('去规划页面', 'string');
    this.properties = { topic: '先写一句：给谁做什么网页？' };
    this.addWidget('text', '页面目标', this.properties.topic, (value) => { this.properties.topic = value; scheduleSave(); });
    styleNode(this, '#20221e');
  }
}
BriefNode.title = '01 · 描述需求';

class SectionNode extends LGraphNode {
  constructor() {
    super('02 · 安排页面区块');
    this.addInput('来自需求', 'string');
    this.addOutput('去挑选组件', 'string');
    this.properties = { section: '主视觉', note: '首屏标题、介绍与主要行动' };
    this.addWidget('combo', '区块类型', this.properties.section, (value) => { this.properties.section = value; scheduleSave(); }, { values: ['主视觉', '功能介绍', '作品展示', '用户评价', '页脚'] });
    this.addWidget('text', '内容提示', this.properties.note, (value) => { this.properties.note = value; scheduleSave(); });
    styleNode(this, '#717958');
  }
}
SectionNode.title = '02 · 安排页面区块';

class ComponentNode extends LGraphNode {
  constructor() {
    super('03 · 挑选网页组件');
    this.addInput('来自页面区块', 'string');
    this.addOutput('去生成预览', 'string');
    this.properties = { component: '卡片', note: '选择合适的标题、按钮、图片或卡片' };
    this.addWidget('combo', '组件类型', this.properties.component, (value) => { this.properties.component = value; scheduleSave(); }, { values: ['导航栏', '标题', '文本', '图片', '按钮', '卡片', '双栏布局'] });
    this.addWidget('text', '布局提示', this.properties.note, (value) => { this.properties.note = value; scheduleSave(); });
    styleNode(this, '#9a8056');
  }
}
ComponentNode.title = '03 · 挑选网页组件';

class PreviewNode extends LGraphNode {
  constructor() {
    super('04 · 检查并生成');
    this.addInput('来自网页组件', 'string');
    this.properties = { note: '查看预览；AI 会逐步搭建完整网页' };
    this.addWidget('text', '检查提示', this.properties.note, (value) => { this.properties.note = value; scheduleSave(); });
    styleNode(this, '#68705b');
  }
}
PreviewNode.title = '04 · 检查并生成';

function registerNodeTypes() {
  const entries = [
    ['qigou/brief', BriefNode],
    ['qigou/section', SectionNode],
    ['qigou/component', ComponentNode],
    ['qigou/preview', PreviewNode]
  ];
  for (const [name, ctor] of entries) {
    if (!LiteGraph.registered_node_types?.[name]) LiteGraph.registerNodeType(name, ctor);
  }
}

function createDefaultGraph() {
  const idea = LiteGraph.createNode('qigou/brief');
  const section = LiteGraph.createNode('qigou/section');
  const component = LiteGraph.createNode('qigou/component');
  const preview = LiteGraph.createNode('qigou/preview');
  idea.pos = [45, 100];
  section.pos = [385, 75];
  component.pos = [735, 125];
  preview.pos = [1085, 90];
  for (const node of [idea, section, component, preview]) graph.add(node);
  idea.connect(0, section, 0);
  section.connect(0, component, 0);
  component.connect(0, preview, 0);
}

function graphDescription(snapshot = graph?.serialize()) {
  if (!snapshot) return [];
  const nodes = (snapshot.nodes || []).map((node, index) => ({
    id: node.id,
    index,
    type: node.type?.split('/').at(-1) || 'node',
    title: node.title || '流程节点',
    position: Array.isArray(node.pos) ? node.pos.map((value) => Math.round(value)) : [],
    properties: Object.fromEntries(Object.entries(node.properties || {}).filter(([key, value]) => key !== 'apiKey' && typeof value !== 'object').map(([key, value]) => [key, String(value).slice(0, 300)]))
  }));
  const links = (snapshot.links || []).map((link) => ({ from: link[1], to: link[3] }));
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const incoming = new Map(nodes.map((node) => [node.id, 0]));
  const outgoing = new Map(nodes.map((node) => [node.id, []]));
  for (const link of links) {
    if (!byId.has(link.from) || !byId.has(link.to)) continue;
    incoming.set(link.to, incoming.get(link.to) + 1);
    outgoing.get(link.from).push(link.to);
  }
  const compare = (left, right) => left.position[0] - right.position[0] || left.position[1] - right.position[1] || left.index - right.index;
  const queue = nodes.filter((node) => incoming.get(node.id) === 0).sort(compare);
  const ordered = [];
  while (queue.length) {
    const node = queue.shift();
    ordered.push(node);
    for (const nextId of outgoing.get(node.id) || []) {
      incoming.set(nextId, incoming.get(nextId) - 1);
      if (incoming.get(nextId) === 0) queue.push(byId.get(nextId));
    }
    queue.sort(compare);
  }
  const included = new Set(ordered.map((node) => node.id));
  ordered.push(...nodes.filter((node) => !included.has(node.id)).sort(compare));
  return ordered.map(({ index, ...node }) => node);
}

function activateTab(name) {
  const flowMode = name === 'flow';
  byId('workflow-flow-panel').classList.toggle('hidden', !flowMode);
  byId('workflow-page-panel').classList.toggle('hidden', flowMode);
  byId('workflow-flow-tab').classList.toggle('selected', flowMode);
  byId('workflow-page-tab').classList.toggle('selected', !flowMode);
  byId('workflow-flow-tab').setAttribute('aria-pressed', String(flowMode));
  byId('workflow-page-tab').setAttribute('aria-pressed', String(!flowMode));
  if (!flowMode) {
    initializePageEditor();
    requestAnimationFrame(() => editor?.refresh());
  } else {
    requestAnimationFrame(() => graphCanvas?.resize());
  }
}

function initializePageEditor() {
  if (editor) return;
  editor = grapesjs.init({
    container: '#workflow-gjs',
    height: '100%',
    width: 'auto',
    fromElement: false,
    noticeOnUnload: false,
    storageManager: false,
    panels: { defaults: [] },
    blockManager: { appendTo: '#workflow-blocks', blocks: [] },
    styleManager: { appendTo: '#workflow-style-manager', sectors: [
      { name: '尺寸与间距', open: true, buildProps: ['width', 'height', 'margin', 'padding', 'border-radius'] },
      { name: '颜色', open: false, buildProps: ['background-color', 'color'] },
      { name: '文字', open: false, buildProps: ['font-size', 'font-weight', 'line-height', 'text-align'] }
    ] },
    selectorManager: { componentFirst: true },
    canvas: { styles: [] }
  });

  const blocks = [
    { id: 'hero', label: '主视觉', category: '页面区块', content: '<section class="hero"><p class="eyebrow">把一句想法变成页面</p><h1>让灵感有形，<br>让设计成形。</h1><p>用简洁清晰的内容，讲好你的品牌故事。</p><a class="cta" href="#features">开始了解</a></section>' },
    { id: 'navbar', label: '导航栏', category: '基础组件', content: '<nav class="site-nav"><strong>品牌名称</strong><span>关于我们　 产品服务　 联系方式</span></nav>' },
    { id: 'heading', label: '标题', category: '基础组件', content: '<h2 class="section-heading">在这里写下一个标题</h2>' },
    { id: 'text', label: '说明文字', category: '基础组件', content: '<p class="copy">添加一段清楚、友好的介绍文字。</p>' },
    { id: 'button', label: '行动按钮', category: '基础组件', content: '<a class="cta" href="#">了解更多</a>' },
    { id: 'feature-card', label: '功能卡片', category: '页面区块', content: '<article class="feature-card"><span class="icon">✦</span><h3>卡片标题</h3><p>用简短文字介绍这个特点。</p></article>' },
    { id: 'two-column', label: '双栏布局', category: '页面区块', content: '<section class="two-column"><div><h2>重点内容</h2><p>在这里介绍更多细节。</p></div><div class="visual-placeholder">图片 / 插图区域</div></section>' },
    { id: 'footer', label: '页脚', category: '页面区块', content: '<footer class="site-footer"><strong>品牌名称</strong><p>© 2026 保留所有权利</p></footer>' }
  ];
  for (const block of blocks) editor.BlockManager.add(block.id, block);

  const defaults = {
    components: '<main class="site"><nav class="site-nav"><strong>栖构工作室</strong><span>作品　 服务　 联系</span></nav><section class="hero"><p class="eyebrow">从一句想法开始</p><h1>让灵感有形，<br>让设计成形。</h1><p>拖入左侧的组件，搭出你心中的网页。</p><a class="cta" href="#features">开始探索</a></section><section id="features" class="features"><article class="feature-card"><span class="icon">✦</span><h3>清晰表达</h3><p>把最重要的信息，放在最恰当的位置。</p></article><article class="feature-card"><span class="icon">◈</span><h3>轻松搭建</h3><p>拖拽组件，快速拼出页面结构。</p></article><article class="feature-card"><span class="icon">⌁</span><h3>继续创作</h3><p>让 AI 帮你把草稿润色成完整网页。</p></article></section><footer class="site-footer"><strong>栖构工作室</strong><p>© 2026 保留所有权利</p></footer></main>',
    styles: '.site{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif;color:#20221e;max-width:1080px;margin:0 auto;padding:24px}.site-nav{display:flex;justify-content:space-between;align-items:center;padding:12px 0;color:#596347}.hero{padding:72px 7%;border-radius:8px;background:linear-gradient(130deg,#faf8f1,#eff1e7);margin:24px 0 38px}.eyebrow{color:#717958;font-size:13px;letter-spacing:.08em}.hero h1{font-size:clamp(36px,6vw,64px);line-height:1.14;margin:15px 0;color:#20221e}.hero p{line-height:1.8;color:#73766d}.cta{display:inline-block;background:#20221e;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;margin-top:12px}.features{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:26px 0}.feature-card{background:#fff;border:1px solid #e5e6dc;border-radius:8px;padding:22px;box-shadow:0 8px 26px #20221e0a}.feature-card h3{margin:14px 0 8px}.feature-card p,.copy{color:#73766d;line-height:1.8}.icon{color:#20221e;font-size:22px}.section-heading{font-size:28px}.two-column{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:center;padding:32px}.visual-placeholder{min-height:200px;border-radius:8px;background:linear-gradient(145deg,#eceee5,#dfe8ce);display:grid;place-items:center;color:#596347}.site-footer{border-top:1px solid #e5e6dc;margin-top:38px;padding:24px 0;color:#73766d;font-size:13px}@media(max-width:650px){.site{padding:12px}.hero{padding:42px 24px}.features{grid-template-columns:1fr}.two-column{grid-template-columns:1fr;padding:16px}.site-nav span{font-size:12px}}'
  };
  const saved = readSavedState();
  if (saved.editor && typeof saved.editor === 'object') {
    try { editor.loadProjectData(saved.editor); }
    catch { editor.setComponents(defaults.components); editor.setStyle(defaults.styles); }
  } else {
    editor.setComponents(defaults.components);
    editor.setStyle(defaults.styles);
  }
  let editorSaveTimer;
  editor.on('update', () => {
    clearTimeout(editorSaveTimer);
    editorSaveTimer = window.setTimeout(saveState, 400);
  });
  editor.on('component:selected', (component) => {
    const title = component?.getName?.() || '网页元素';
    byId('workflow-editor-hint').textContent = `已选中「${title}」：可拖动调整，双击文字可直接编辑。`;
    byId('workflow-style-tools').open = true;
  });
  editor.on('component:deselected', () => { byId('workflow-editor-hint').textContent = '从左侧拖入组件；双击文字即可编辑，点击元素可调整样式。'; });
  scheduleSave();
}

export function createVisualBuilder({ onGenerate, onToast, onOpenSettings, onCancel }) {
  const saved = readSavedState();
  const briefInput = byId('workflow-brief');
  const styleSelect = byId('workflow-style');
  if (typeof saved.brief === 'string') briefInput.value = saved.brief;
  if (typeof saved.style === 'string') styleSelect.value = saved.style;
  registerNodeTypes();

  graph = new LGraph();
  if (saved.graph && typeof saved.graph === 'object' && Array.isArray(saved.graph.nodes)) {
    try { graph.configure(saved.graph); }
    catch { graph.clear(); createDefaultGraph(); }
  } else createDefaultGraph();
  for (const node of graph._nodes) {
    const tint = { brief: '#20221e', section: '#717958', component: '#9a8056', preview: '#68705b' }[node.type?.split('/').at(-1)] || '#68705b';
    styleNode(node, tint);
    if (!node.title || /^(需求起点|页面区块|网页组件|生成预览)$/.test(node.title)) node.title = { brief: '01 · 描述需求', section: '02 · 安排页面区块', component: '03 · 挑选网页组件', preview: '04 · 检查并生成' }[node.type?.split('/').at(-1)] || node.title;
  }

  LiteGraph.LINK_COLOR = '#717958';
  LiteGraph.CONNECTING_LINK_COLOR = '#9bb36b';
  const canvasEl = byId('workflow-graph');
  graphCanvas = new LGraphCanvas(canvasEl, graph, { autoresize: false });
  graphCanvas.clear_background = true;
  graphCanvas.clear_background_color = '#f7f7f2';
  graphCanvas.background_image = null;
  graphCanvas.render_connection_arrows = true;
  graphCanvas.connections_width = 3;
  graphCanvas.ds.scale = 0.58;
  graphCanvas.ds.offset = [34, 28];
  graphCanvas.onNodeSelected = (node) => {
    const name = node.title || '流程节点';
    const props = Object.entries(node.properties || {}).filter(([key]) => key !== 'apiKey').map(([key, value]) => `${key}：${String(value).slice(0, 90)}`);
    byId('workflow-node-info').textContent = `${name}${props.length ? ` · ${props.join(' · ')}` : ''}`;
  };
  graphCanvas.onNodeDeselected = () => { byId('workflow-node-info').textContent = '点选节点可查看；拖动节点、连接圆点，或从左侧添加节点。'; };
  graph.onNodeAdded = scheduleSave;
  graph.onNodeRemoved = scheduleSave;
  graph.onConnectionChange = scheduleSave;
  graphCanvas.resize();
  graphCanvas.setDirty(true, true);
  canvasEl.addEventListener('pointerup', scheduleSave);
  window.addEventListener('resize', () => graphCanvas?.resize(), { passive: true });
  if (!saved.graph) scheduleSave();

  byId('workflow-flow-tab').addEventListener('click', () => activateTab('flow'));
  byId('workflow-page-tab').addEventListener('click', () => activateTab('page'));
  briefInput.addEventListener('input', () => { byId('workflow-brief-count').textContent = `${briefInput.value.length} / 1200`; scheduleSave(); });
  styleSelect.addEventListener('change', scheduleSave);
  byId('workflow-blocks-help').addEventListener('click', () => onToast('左侧区块可拖到页面中，选中后可在画布里编辑内容与样式。'));
  byId('workflow-cancel-generation').addEventListener('click', () => onCancel?.());

  const addNode = (type) => {
    const node = LiteGraph.createNode(`qigou/${type}`);
    if (!node) return;
    const index = graph._nodes.length;
    node.pos = [140 + (index % 3) * 310, 130 + Math.floor(index / 3) * 170];
    graph.add(node);
    graphCanvas.setDirty(true, true);
  };
  document.querySelectorAll('[data-workflow-node]').forEach((button) => button.addEventListener('click', () => addNode(button.dataset.workflowNode)));

  byId('workflow-generate').addEventListener('click', async () => {
    const brief = briefInput.value.trim();
    if (!brief) { onToast('先写下你想制作的网页，再让 AI 一键生成。', 'error'); briefInput.focus(); return; }
    if (brief.length > 1200) { onToast('网页需求请控制在 1200 字以内。', 'error'); return; }
    const button = byId('workflow-generate');
    button.disabled = true;
    byId('workflow-cancel-generation').classList.remove('hidden');
    button.querySelector('.workflow-generate-label').textContent = 'AI 正在生成…';
    byId('workflow-save-state').textContent = '生成请求只发往已配置的 AI 服务商';
    try {
      initializePageEditor();
      const graphData = graph.serialize();
      const payload = {
        brief,
        style: styleSelect.value,
        nodes: graphDescription(),
        edges: graphData.links || [],
        pageHtml: editor.getHtml().slice(0, 18000),
        pageCss: editor.getCss().slice(0, 18000)
      };
      await onGenerate(payload);
    } catch (error) {
      onToast(error?.message || 'AI 生成失败，请检查配置后重试。', 'error');
    } finally {
      button.disabled = false;
      byId('workflow-cancel-generation').classList.add('hidden');
      button.querySelector('.workflow-generate-label').textContent = 'AI 一键生成网页';
      byId('workflow-save-state').textContent = '已保存在本机';
      saveState();
    }
  });

  return {
    show() {
      requestAnimationFrame(() => {
        graphCanvas?.resize();
        graphCanvas?.setDirty(true, true);
        if (editor && !byId('workflow-page-panel').classList.contains('hidden')) editor.refresh();
      });
    },
    openPageEditor() { activateTab('page'); },
    save: saveState
  };
}

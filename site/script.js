const translations = {
  'zh-CN': {
    skip: '跳到主要内容',
    'brand.word': '栖构',
    'brand.caption': 'NESTFORM AI DESIGN STUDIO',
    'brand.aria': '栖构 AI 设计工坊（Nestform AI Design Studio）首页',
    'nav.aria': '主导航',
    'nav.workflow': '创作流程',
    'nav.features': '产品能力',
    'nav.privacy': '隐私与安全',
    'nav.github': '查看 GitHub',
    'hero.kicker': '面向全球创作者持续建设的 AI 设计工坊',
    'hero.title': '让灵感有形，<br><em>让设计成形。</em>',
    'hero.lede': '从一句自然语言开始。先看懂设计方案，再决定如何生成；在预览中继续打磨，把想法带到画布上。',
    'hero.github': '探索项目',
    'hero.workflow': '看看它如何工作',
    'hero.note': 'AI 请求由应用直接发送至你配置的服务商<br><strong>没有项目后端，也不经过第三方代理。</strong>',
    'art.aria': '设计工作台概念画面：方案卡片、颜色样本和网页预览',
    'art.plan': '先有方案',
    'art.create': '再去创造',
    'art.boardBrand': '栖构工作台',
    'art.boardMeta': '品牌主页 <span>· 概念预览</span>',
    'art.boardTitle': '留一点时间，<br><span>给一杯好咖啡。</span>',
    'art.boardCopy': '慢一点，也能抵达喜欢的地方。<br>本周风味 · 日晒耶加雪菲',
    'art.boardButton': '探索本周豆单',
    'art.tone': '温暖 · 克制',
    'art.miniPlan': '设计方案',
    'art.confirmed': '已确认',
    'art.caption': '从想法到作品 · 一步一步，由你决定',
    'manifesto.eyebrow': '设计，不该从黑箱开始。',
    'manifesto.statement': '先把方向说清楚，<br class="mobile-break">再让每一步创作<strong>都在你手里。</strong>',
    'manifesto.aside': '可编辑 · 可预览 · 可回退',
    'workflow.eyebrow': 'A CLEAR CREATIVE PROCESS',
    'workflow.title': '每一步，都看得见。',
    'workflow.intro': '不是一句提示词之后的黑箱。<br>从构想到成稿，你始终知道接下来会发生什么。',
    'step1.top': '01 / 描述',
    'step1.title': '说出你的想法',
    'step1.body': '写下目标、场景和重点。选择网页、App 界面、海报等设计类型，以及你喜欢的视觉风格。',
    'step1.label': '你的设计需求',
    'step1.quote': '“为一间独立咖啡馆，设计温暖、克制的品牌主页……”',
    'step1.tag1': '网页',
    'step1.tag2': '温暖自然',
    'step2.top': '02 / 确认',
    'step2.title': '先审阅设计方案',
    'step2.body': 'AI 先给出可编辑的 JSON 方案。检查配色、字体、布局和元素清单，确认之后才生成设计稿。',
    'step2.plan': '方案提案',
    'step2.pending': '待你确认',
    'step2.color': '色彩',
    'step2.layout': '布局',
    'step2.layoutValue': '留白 · 编辑式',
    'step2.mood': '氛围',
    'step2.moodValue': '温暖、安静',
    'step2.confirm': '确认方案并生成',
    'step3.top': '03 / 打磨',
    'step3.title': '预览、修改、再导出',
    'step3.body': '桌面或手机尺寸预览。用自然语言继续修改，在版本历史中回看或回退，最后导出设计稿。',
    'step3.revision': '标题再柔和一些',
    'step3.version': '版本 03',
    'features.eyebrow': 'MADE FOR YOUR WORKFLOW',
    'features.title': '工具归你掌控。',
    'features.intro': '需要的能力，一目了然。<br>不夸大承诺，只专注让创作更清晰。',
    'feature1.title': '连接你选择的服务',
    'feature1.body': '支持 OpenAI 兼容格式、Anthropic 和自定义接口；可测试连接，错误信息以中文提示。',
    'feature2.title': '方案与设计分步进行',
    'feature2.body': '先生成可编辑 JSON 设计方案，经过你的确认后，再生成 HTML 或 SVG 设计稿。',
    'feature3.title': '迭代有迹可循',
    'feature3.body': '桌面和手机预览、自然语言续改、版本历史与回退，让修改过程更从容。',
    'feature4.title': '以常用格式带走',
    'feature4.body': '支持导出 HTML、SVG、PNG；Capacitor 原生端可通过系统分享面板分享文件。',
    'platform.shared': '一套共享界面',
    'platform.electron': 'Electron 桌面端',
    'platform.native': 'Android / iOS 工程',
    'privacy.eyebrow': 'PRIVACY, BY DESIGN',
    'privacy.title': '你的密钥，<br><em>应该由你掌控。</em>',
    'privacy.body': '应用将 API 请求直接发送至你配置的服务商。设计历史保存在本机，API Key 不会写进设计历史、普通设置或仓库。',
    'privacy.link': '阅读项目隐私说明',
    'privacy.panelTitle': '本地与连接边界',
    'privacy.badge': '由你配置',
    'privacy.apiTitle': 'API 请求',
    'privacy.apiBody': '应用直连你选择的服务商',
    'privacy.keyTitle': '密钥存储',
    'privacy.keyBody': '桌面与原生端使用系统安全存储',
    'privacy.historyTitle': '设计历史',
    'privacy.historyBody': '留在当前设备本地',
    'privacy.footnote': '浏览器开发模式仅在当前会话暂存 Key；浏览器不提供与系统密钥链等同的安全保障。请使用可信服务商与 HTTPS Base URL。',
    'closing.eyebrow': '面向全球创作者，持续建设',
    'closing.title': '让下一份灵感，<br><em>从一个好问题开始。</em>',
    'closing.body': '栖构从简体中文与英文起步，正朝着服务全球创作者的 AI 设计工坊持续建设。了解实现方式、平台要求与项目说明。',
    'closing.github': '前往公开仓库',
    'footer.note': '一套简体中文设计工具源码 · 以项目 README 为准',
    'footer.github': 'GitHub',
    title: '栖构 AI 设计工坊 · Nestform AI Design Studio — 让灵感有形',
    description: '栖构 AI 设计工坊（Nestform AI Design Studio）：从一句想法出发，先确认可编辑的设计方案，再生成、预览和迭代属于你的设计。',
    socialDescription: '从简体中文与英文起步，面向全球创作者持续建设的 AI 设计工坊。',
    languageButton: 'EN',
    languageAria: '切换为英文',
    menuOpen: '打开导航菜单',
    menuClose: '关闭导航菜单'
  },
  en: {
    skip: 'Skip to main content',
    'brand.word': 'Nestform',
    'brand.caption': 'AI DESIGN STUDIO',
    'brand.aria': 'Nestform AI Design Studio home',
    'nav.aria': 'Main navigation',
    'nav.workflow': 'How it works',
    'nav.features': 'Features',
    'nav.privacy': 'Privacy & security',
    'nav.github': 'View on GitHub',
    'hero.kicker': 'An AI design studio building for creators everywhere',
    'hero.title': 'Turn ideas into form,<br><em>make design real.</em>',
    'hero.lede': 'Start with a plain-language brief. Review a clear design plan before anything is generated, then refine the result in a live preview.',
    'hero.github': 'Explore the project',
    'hero.workflow': 'See how it works',
    'hero.note': 'AI requests go directly from the app to the provider you configure<br><strong>No project backend or third-party proxy.</strong>',
    'art.aria': 'A concept design workspace with a plan card, color swatches, and a webpage preview',
    'art.plan': 'Plan first',
    'art.create': 'Create next',
    'art.boardBrand': 'Nestform workspace',
    'art.boardMeta': 'Brand homepage <span>· Concept preview</span>',
    'art.boardTitle': 'Make room for a moment,<br><span>and a really good coffee.</span>',
    'art.boardCopy': 'Take the slower route to something lovely.<br>This week · Natural-process Yirgacheffe',
    'art.boardButton': 'Explore this week’s beans',
    'art.tone': 'Warm · considered',
    'art.miniPlan': 'Design plan',
    'art.confirmed': 'Confirmed',
    'art.caption': 'From first thought to finished work · one step at a time',
    'manifesto.eyebrow': 'DESIGN SHOULD NOT BEGIN IN A BLACK BOX.',
    'manifesto.statement': 'Set the direction first,<br class="mobile-break">then keep every creative decision <strong>in your hands.</strong>',
    'manifesto.aside': 'Editable · Previewable · Reversible',
    'workflow.eyebrow': 'A CLEAR CREATIVE PROCESS',
    'workflow.title': 'See every step.',
    'workflow.intro': 'No black box after a single prompt.<br>From concept to final design, you know what happens next.',
    'step1.top': '01 / DESCRIBE',
    'step1.title': 'Put your idea into words',
    'step1.body': 'Describe the goal, context, and essentials. Choose a design type—webpage, app interface, poster—and a visual style you like.',
    'step1.label': 'YOUR DESIGN BRIEF',
    'step1.quote': '“Create a warm, understated brand homepage for an independent coffee shop…”',
    'step1.tag1': 'Web design',
    'step1.tag2': 'Warm & natural',
    'step2.top': '02 / REVIEW',
    'step2.title': 'Review the plan first',
    'step2.body': 'AI drafts an editable JSON plan. Review the colors, type, layout, and elements; the design is generated only after you confirm.',
    'step2.plan': 'DESIGN PROPOSAL',
    'step2.pending': 'Awaiting review',
    'step2.color': 'Color',
    'step2.layout': 'Layout',
    'step2.layoutValue': 'Open · Editorial',
    'step2.mood': 'Mood',
    'step2.moodValue': 'Warm, unhurried',
    'step2.confirm': 'Approve plan & create',
    'step3.top': '03 / REFINE',
    'step3.title': 'Preview, refine, export',
    'step3.body': 'Preview at desktop or phone sizes. Refine with natural language, revisit or restore earlier versions, then export your design.',
    'step3.revision': 'Make the headline softer',
    'step3.version': 'Version 03',
    'features.eyebrow': 'MADE FOR YOUR WORKFLOW',
    'features.title': 'Your tools, your choices.',
    'features.intro': 'The essentials, clearly explained.<br>No inflated promises—just a clearer creative process.',
    'feature1.title': 'Connect your preferred AI',
    'feature1.body': 'Supports OpenAI-compatible, Anthropic, and custom endpoints. Test your connection and get clear error messages.',
    'feature2.title': 'Plan first, design second',
    'feature2.body': 'Review and edit a JSON design plan first. Once you approve it, generate an HTML or SVG design.',
    'feature3.title': 'A clear path to iterate',
    'feature3.body': 'Desktop and phone previews, natural-language edits, version history, and rollback keep changes easy to follow.',
    'feature4.title': 'Export in useful formats',
    'feature4.body': 'Export HTML, SVG, or PNG. On Capacitor native apps, share files through the system share sheet.',
    'platform.shared': 'One shared interface',
    'platform.electron': 'Electron desktop app',
    'platform.native': 'Android / iOS apps',
    'privacy.eyebrow': 'PRIVACY, BY DESIGN',
    'privacy.title': 'Your keys,<br><em>stay in your hands.</em>',
    'privacy.body': 'The app sends API requests directly to the provider you configure. Design history stays on your device; API keys are not stored in history, regular settings, or this repository.',
    'privacy.link': 'Read the project privacy notes',
    'privacy.panelTitle': 'Local data & connection boundaries',
    'privacy.badge': 'Your choice',
    'privacy.apiTitle': 'API requests',
    'privacy.apiBody': 'Sent directly to your chosen provider',
    'privacy.keyTitle': 'Key storage',
    'privacy.keyBody': 'System secure storage on desktop and native apps',
    'privacy.historyTitle': 'Design history',
    'privacy.historyBody': 'Stays on this device',
    'privacy.footnote': 'In browser development mode, a key is kept only for the current session. Browsers do not offer the same protection as a system keychain. Use a trusted provider and an HTTPS Base URL.',
    'closing.eyebrow': 'BUILDING FOR CREATORS EVERYWHERE',
    'closing.title': 'Make room for your next idea,<br><em>starting with a better question.</em>',
    'closing.body': 'Starting with Simplified Chinese and English, Nestform is growing toward an AI design studio for creators around the world. Explore the implementation, platform requirements, and project notes.',
    'closing.github': 'Visit the public repository',
    'footer.note': 'Open-source AI design studio · See the project README for details',
    'footer.github': 'GitHub',
    title: 'Nestform AI Design Studio — Turn ideas into form',
    description: 'Nestform AI Design Studio (栖构 AI 设计工坊) helps you plan, generate, preview, and refine designs with AI. Starting in Chinese and English, built for creators everywhere.',
    socialDescription: 'Starting in Chinese and English, Nestform is building toward an AI design studio for creators around the world.',
    languageButton: '简体中文',
    languageAria: 'Switch language to Simplified Chinese',
    menuOpen: 'Open navigation menu',
    menuClose: 'Close navigation menu'
  }
};

const storageKey = 'qigou-site-language-v1';
const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#site-nav');
const languageButton = document.querySelector('#language-toggle');
let currentLanguage = 'zh-CN';

function applyLanguage(language, persist = true) {
  currentLanguage = language === 'en' ? 'en' : 'zh-CN';
  const copy = translations[currentLanguage];
  document.documentElement.lang = currentLanguage;

  document.querySelectorAll('[data-i18n]').forEach((element) => {
    const translation = copy[element.dataset.i18n];
    if (translation !== undefined) element.innerHTML = translation;
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((element) => {
    const translation = copy[element.dataset.i18nAria];
    if (translation !== undefined) element.setAttribute('aria-label', translation);
  });

  document.title = copy.title;
  document.querySelector('meta[name="description"]').content = copy.description;
  document.querySelector('meta[property="og:title"]').content = copy.title;
  document.querySelector('meta[property="og:description"]').content = copy.socialDescription;
  document.querySelector('meta[property="og:site_name"]').content = 'Nestform AI Design Studio';
  languageButton.textContent = copy.languageButton;
  languageButton.setAttribute('aria-label', copy.languageAria);
  menuButton.setAttribute('aria-label', menuButton.getAttribute('aria-expanded') === 'true' ? copy.menuClose : copy.menuOpen);

  if (persist) {
    try { localStorage.setItem(storageKey, currentLanguage); } catch { /* Language switching still works if storage is unavailable. */ }
  }
}

let savedLanguage = 'zh-CN';
try { savedLanguage = localStorage.getItem(storageKey) === 'en' ? 'en' : 'zh-CN'; } catch { /* Use Simplified Chinese by default. */ }
applyLanguage(savedLanguage, false);

languageButton.addEventListener('click', () => {
  applyLanguage(currentLanguage === 'zh-CN' ? 'en' : 'zh-CN');
  if (window.matchMedia('(max-width: 640px)').matches) {
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', translations[currentLanguage].menuOpen);
    navigation.classList.remove('open');
  }
});

menuButton.addEventListener('click', () => {
  const expanded = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!expanded));
  menuButton.setAttribute('aria-label', expanded ? translations[currentLanguage].menuOpen : translations[currentLanguage].menuClose);
  navigation.classList.toggle('open', !expanded);
});

navigation.addEventListener('click', (event) => {
  if (event.target.closest('a') && window.matchMedia('(max-width: 640px)').matches) {
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', translations[currentLanguage].menuOpen);
    navigation.classList.remove('open');
  }
});

window.addEventListener('resize', () => {
  if (window.matchMedia('(min-width: 641px)').matches) {
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', translations[currentLanguage].menuOpen);
    navigation.classList.remove('open');
  }
});

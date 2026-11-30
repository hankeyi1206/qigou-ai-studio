# 项目结构

```text
qigou-ai-studio/
├── .github/workflows/build.yml
├── android/                    # `npx cap add android` 生成的 Gradle 工程
├── ios/                        # `npx cap add ios` 生成的 Xcode 工程
├── electron/
│   ├── main.cjs                # BrowserWindow、IPC、safeStorage
│   └── preload.cjs             # 最小权限前端桥接
├── scripts/
│   ├── build-android.mjs
│   └── build-ios.mjs
├── www/
│   ├── index.html
│   ├── styles.css
│   ├── app.js
│   ├── workflow-view.js          # LiteGraph 节点流程与 GrapesJS 页面搭建
│   └── workflow.css              # 可视化搭建页样式
├── capacitor.config.ts
├── package.json
├── vite.config.js
└── README.md
```

`android/` 与 `ios/` 是平台原生工程，由 Capacitor CLI 根据配置和已安装插件生成，首次生成后已随交付目录一并提供。若需要重新生成，可在项目根目录执行 `npx cap add android` 与 `npx cap add ios`，之后运行 `npx cap sync`。

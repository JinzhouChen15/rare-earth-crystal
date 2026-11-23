# 智汇沃土 · 创新驱动｜魔方展项 B 版

中国稀土集团展厅的 2160 × 3840 竖屏互动演示。B 版在魔方左侧提供一级菜单，右侧提供当前主题的重点专题。内容区顶部可直接切换一级主题，每个专题的三条精选资讯联动左侧配图、右侧标题和正文。「查看详情」进入可滚动的完整图文内页。

[WorkBuddy 演示](https://rare-earth-crystal-folders.app.workbuddy.host/?sharecode=IJDYCR332Z) · [A 版源码](https://github.com/zerOne4yyt/rare-earth-crystal-r02/tree/codex/folders-preview)

## 界面截图

| B 版首页 · 创新激励 | B 版内页 · 创新激励 |
| --- | --- |
| <img src="docs/screenshots/b-home.png" alt="魔方、双侧菜单及联动资讯" width="320"> | <img src="docs/screenshots/b-detail.png" alt="创新激励完整图文内页" width="320"> |

## 本机运行

- 双击 `index.html` 可以预览构建时保存的资料。
- 执行 `python3 -B serve_exhibit.py` 后打开 [本机预览](http://localhost:4187/)。刷新时会读取最新资料。
- 修改交互代码后先运行 `npm ci` 安装依赖，再运行 `npm run build` 更新浏览器脚本和资料快照。构建需 Node.js 与 Python 3。
- 交互源码在 `src/`，展项图文位于 `展项资料/`。修改精选资讯及配图的方法见 [资料放置说明](资料放置说明.md)。`npm run test:gesture` 检查魔方手势。

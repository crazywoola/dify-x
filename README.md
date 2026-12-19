# Dify X

[中文演示目录](https://crazywoola.github.io/dify-x/?lang=zh) · [English library](https://crazywoola.github.io/dify-x/?lang=en)

Dify 技术演讲、行业案例、工作坊和实践笔记。可按主题筛选，也可用中英文搜索标题、摘要和合作伙伴。新加坡场次仅提供英文版。

Browse talks, case studies, workshops and field notes on building AI applications with Dify. Search in either language, even when viewing the other one.

## 推荐起点 · Start here

| Topic | 中文 | English |
| --- | --- | --- |
| Getting started | [Dify 101 工作坊](hongkong-oss/index.html) | [Dify 101 workshop](hongkong-oss/index_en.html) |
| Retrieval | [RAG 与 Milvus](milvus/index.html) | [Agentic RAG with Milvus](milvus/index_en.html) |
| Production | [生产级 Agent 系统](agent-systems/index.html) | [Agent systems in production](agent-systems/index_en.html) |
| Risk | [跨境支付风控](paypal/index.html) | [Payment risk](paypal/index_en.html) |

## 浏览和收藏 · Browse and save

点击卡片打开演示，或用眼睛图标在当前页预览。书签、视图偏好和语言保存在当前浏览器。

Select a card to open a deck, or use the eye button to preview it in place. Use the bookmark button to save a talk and **Saved** to filter the library. Bookmarks and the grid or list preference stay in this browser.

## 演示引擎 · Playback engines

首页默认使用 01，并在本机记住后续选择。点底栏引擎名或按 **M** 切换，保留当前页和已展开的分步内容。原有直链继续使用经典模式。

| Engine | 操作 | Controls |
| --- | --- | --- |
| [01 滚动叙事 · Story](https://crazywoola.github.io/dify-x/agent-systems/index.html?engine=story) | 滚动或单指滑动，每次手势前进或后退一步 | Scroll, swipe vertically or use arrow keys to advance through slides and fragments |
| [02 三维画布 · Space](https://crazywoola.github.io/dify-x/milvus/index.html?engine=space) | 按 O 查看全景，拖动或双指缩放。点击节点或用方向键选择，按回车进入，Esc 取消 | Press O for the map. Drag to pan and pinch or scroll to zoom. Click a node or use the arrow keys and Enter. Esc cancels |
| [经典放映 · Classic](https://crazywoola.github.io/dify-x/milvus/index.html) | 保留 Reveal 的放映和阅读模式 | Standard Reveal playback with continuous reading on phones |

The library starts in Story and remembers your selection. Use the engine name on the bottom bar or press **M** to switch in place, keeping the current slide and fragment. A Space URL with a slide hash opens the slide directly. Both engines respect reduced motion.

两种引擎都可以悬停或拖动底栏进度条查看页面，松手跳转。向上移开再松手或按 **Esc** 取消。用 **Tab** 聚焦进度条后，方向键预览，**Enter** 确认。页码下的细线表示当前页的分步进度。按 **O** 打开总览，02 的右上角可以在缩略图与标题之间切换。

In either engine, hover or drag along the timeline to preview a slide. Release to jump, or drag up and release to cancel. With the timeline focused, use arrows to preview, **Enter** to jump and **Esc** to cancel. The short line below the counter shows progress within the slide. Press **O** for an overview. In Space, use the top-right toolbar to switch between images and titles.

## 放映与阅读 · Present and read

每份演示左下角的目录按钮可以搜索正文、跳转页码、复制当前页链接或切换阅读模式。经典模式在手机上默认连续滚动，点目录中的「逐页放映」可以恢复单页浏览。只有中英文使用相同页面标识的演示会在切换语言时保留位置。

| Key | 中文 | English |
| --- | --- | --- |
| M or Ctrl/⌘ K | 打开目录，搜索正文或输入页码 | Find a slide by text or number |
| O, then Enter | 浏览缩略图并打开选中页 | Open the overview and confirm a slide |
| S | 打开演讲者视图，查看已有备注 | Open speaker view with available notes |
| A | 进入或退出观众模式 | Toggle audience view with speaker-only controls |
| Alt + click | 放大局部 | Zoom into a detail |

Use [scroll view](https://crazywoola.github.io/dify-x/marketplace-partners/index_en.html?view=scroll#/workflow) for continuous reading. The menu can switch back to slides at the current position. Append `?print-pdf` to a deck URL for Reveal's printable layout. On tablets without a keyboard, use browser Back to leave audience mode.

## 本地预览 · Local preview

Run from the repository root and open <http://localhost:3000/>. The homepage needs no build step. All presentations share [Reveal.js 6.0.2](assets/reveal/) and the [player](assets/deck.js). Some decks still fetch fonts, Tailwind, MathJax or other resources from a CDN.

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Use `?lang=zh` or `?lang=en` to override the saved language. On a first visit, the library uses Chinese for a Chinese browser locale and English otherwise. Press `/` to search, `1` or `2` to change views, and `?` for all shortcuts.

### 播放器架构 · Player architecture

[The shared controller](assets/deck.js) uses Reveal for slide and fragment state, language links, notes and printing. It loads each [engine](assets/engines/) on demand and cleans up the previous one before activating it. Failed downloads keep the current player active, with classic playback as the initial fallback. The homepage preview, continuous reader and PDF view skip both engines.

Story uses GSAP and ScrollTrigger under the [GSAP standard license](https://gsap.com/standard-license/). Space uses [Three.js](assets/engines/vendor/three-LICENSE) for path geometry and an adapted [impress.js](assets/engines/vendor/impress.js-LICENSE) camera for CSS 3D. The host controls keyboard input, URL and viewport settings. To rebuild the two local bundles from pinned npm packages, run `node assets/engines/vendor/build.mjs`.

### 页面缩略图 · Slide previews

目录、时间轴和三维画布共用当前课件的静态缩略图。截图使用默认主题，分步内容全部展开。修改课件后，运行以下命令更新对应的 WebP 文件。省略路径可更新全部课件。新加坡场次直接复用现有图片。

The navigator, timeline and map load one local sheet per deck and language on demand. Images show the default theme with fragments revealed. A missing sheet falls back to titles. Regenerate previews after editing slides using Python, Playwright, Chromium and Pillow. Run without paths to rebuild all sheets. The Singapore deck uses its existing images.

```sh
python3 scripts/thumbnails.py milvus/index.html milvus/index_en.html
```

### 回归检查 · Regression check

Run `python3 tests/slides.py` with Playwright for Python and Chromium installed. The test starts a local server, visits each slide at 1440 × 810, checks navigation and text bounds, then switches to a phone viewport and tests the slide navigator. Run `python3 tests/engines.py` to check both additional engines across all library entries. Run `python3 tests/switching.py` with normal animation timing to check live switching, fragments, map visibility, wheel input, the library, mobile controls, timeline cancellation and preview fallback.

## 添加演示 · Add a presentation

1. Create a folder with `index.html` (Chinese) and `index_en.html` (English). Keep shared files in place, including the [vendored Reveal.js runtime](assets/reveal/).
2. Add one entry to [assets/decks.js](assets/decks.js). The ID matches the folder name. For an English-only deck, use `index.html` and set `englishOnly: true`.
3. Add a matching SVG group in [covers.svg](assets/library/covers.svg) using the folder name as its ID. The illustrations share a 400 × 240 view box.
4. Check the category, search results and destination links in both languages. See the [deck authoring guide](.agents/skills/new-slide-deck/SKILL.md) for templates.

The homepage uses [index.html](index.html), [home.css](assets/home.css) and [home.js](assets/home.js). The [legal workflow sample](legalai/demo/) is a standalone import, outside the presentation catalog.

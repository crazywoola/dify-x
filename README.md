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

## 本地预览 · Local preview

Run from the repository root and open <http://localhost:3000/>. The homepage needs no build step. Some presentations load Reveal.js or fonts from a CDN.

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Use `?lang=zh` or `?lang=en` to override the saved language. On a first visit, the library uses Chinese for a Chinese browser locale and English otherwise. Press `/` to search, `1` or `2` to change views, and `?` for all shortcuts.

## 添加演示 · Add a presentation

1. Create a folder with `index.html` (Chinese) and `index_en.html` (English). Keep shared files in place, including the [vendored Reveal.js runtime](agent-plugin-governance/assets/reveal/).
2. Add one entry to [assets/decks.js](assets/decks.js). The ID matches the folder name. For an English-only deck, use `index.html` and set `englishOnly: true`.
3. Add a matching SVG group in [covers.svg](assets/library/covers.svg) using the folder name as its ID. The illustrations share a 400 × 240 view box.
4. Check the category, search results and destination links in both languages. See the [deck authoring guide](.agents/skills/new-slide-deck/SKILL.md) for templates.

The homepage uses [index.html](index.html), [home.css](assets/home.css) and [home.js](assets/home.js). The [legal workflow sample](legalai/demo/) is a standalone import, outside the presentation catalog.

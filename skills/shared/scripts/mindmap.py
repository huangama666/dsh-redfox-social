#!/usr/bin/env python3
"""将 Markdown 标题和列表渲染为可离线展开的 HTML 树图。

HTML 生成使用标准库。导出 PNG 需要本机的 Playwright 和 Chromium。

子命令：
    make       Markdown 大纲 → 思维导图 HTML（--png 追加渲染 PNG）
    selftest   自检（HTML 生成 + 可选 PNG）

用法举例：
    mindmap.py make -i outline.md -o outputs/mindmap/mm.html
    mindmap.py make -i outline.md -o outputs/mindmap/mm.html --png
    echo "# 主题\\n## 分支A\\n- 点1" | mindmap.py make -i - -o mm.html
"""
from __future__ import annotations

import argparse
import re
import sys
from dataclasses import dataclass, field
from html import escape
from pathlib import Path

_HEADING = re.compile(r"^(#{1,6})\s+(.+?)(?:\s+#+)?$")
_ITEM = re.compile(r"^([ \t]*)(?:[-*+]\s+|\d+[.)]\s+)(.+)$")
_TEMPLATE = """<!DOCTYPE html>
<html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<style>
  body{{margin:0;background:{bg};color:#212936;font:16px/1.6 system-ui,sans-serif;}}
  main{{max-width:75rem;margin:auto;padding:clamp(1rem,4vw,3rem);}}
  ul{{list-style:none;margin:0;padding:0;}}
  li{{margin:.45em 0;}}
  li ul{{margin:.45em 0 0 .65em;padding-left:1rem;border-left:1px solid #8b9ab1;}}
  summary,.leaf{{display:inline-block;max-width:100%;box-sizing:border-box;padding:.25em .65em;
    border:1px solid #cbd5e1;border-radius:.4rem;background:#f8fafc;overflow-wrap:anywhere;}}
  summary{{cursor:pointer;color:#26477c;}}
  summary::before{{content:"▸ ";}}
  details[open]>summary::before{{content:"▾ ";}}
</style>
</head><body>
<main aria-label="{title}">{tree}</main>
</body></html>
"""


@dataclass
class Node:
    text: str
    children: list[Node] = field(default_factory=list)


def _outline(markdown: str) -> list[Node]:
    root = Node("")
    headings = [(0, root)]
    items: list[tuple[int, Node]] = []
    for line in markdown.splitlines():
        if not line.strip():
            continue
        heading = _HEADING.fullmatch(line.strip())
        item = _ITEM.fullmatch(line)
        if item:
            indent = len(item[1].expandtabs(4))
            while items and items[-1][0] >= indent:
                items.pop()
            parent = items[-1][1] if items else headings[-1][1]
            node = Node(item[2])
            items.append((indent, node))
        elif heading:
            level = len(heading[1])
            while headings[-1][0] >= level:
                headings.pop()
            parent = headings[-1][1]
            node = Node(heading[2])
            headings.append((level, node))
            items.clear()
        else:
            parent = items[-1][1] if items else headings[-1][1]
            node = Node(line.strip())
        parent.children.append(node)
    return root.children


def _tree(nodes: list[Node]) -> str:
    children = []
    for node in nodes:
        text = escape(node.text)
        if node.children:
            children.append(f"<li><details open><summary>{text}</summary>{_tree(node.children)}</details></li>")
        else:
            children.append(f'<li><span class="leaf">{text}</span></li>')
    return "<ul>" + "".join(children) + "</ul>"


def _die(msg: str, code: int = 1) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(code)


def _prep_out(path: str) -> Path:
    p = Path(path).expanduser().resolve()
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def build_html(markdown: str, title: str = "思维导图", bg: str = "#ffffff") -> str:
    """生成包含转义后的大纲和本地样式的 HTML。"""
    md = (markdown or "").strip()
    if not md:
        _die("Markdown 大纲为空")
    if not re.fullmatch(r"#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?|[a-zA-Z]+", bg):
        _die("背景色必须为颜色名称或十六进制颜色")
    return _TEMPLATE.format(title=escape(title), bg=bg, tree=_tree(_outline(md)))


def _render_png(html_path: Path, png_path: Path) -> bool:
    """用本机 Chromium 将 HTML 树图渲染为 PNG。"""
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:
        print(f"  (未装 playwright，跳过 PNG：{e})", file=sys.stderr)
        return False
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(headless=True)
            page = b.new_page(viewport={"width": 1600, "height": 1000},
                              device_scale_factor=2)
            page.goto(html_path.as_uri(), wait_until="load", timeout=30000)
            page.screenshot(path=str(png_path), full_page=True)
            b.close()
        return png_path.is_file()
    except Exception as e:
        print(f"  (PNG 渲染失败：{e})", file=sys.stderr)
        return False


def cmd_make(a) -> int:
    if a.input == "-":
        md = sys.stdin.read()
    else:
        p = Path(a.input).expanduser()
        if not p.is_file():
            _die(f"输入不存在：{p}")
        md = p.read_text(encoding="utf-8")
    title = a.title or (md.strip().splitlines()[0].lstrip("# ").strip() if md.strip() else "思维导图")
    html = build_html(md, title=title, bg=a.bg)
    out = _prep_out(a.output)
    if out.suffix.lower() != ".html":
        out = out.with_suffix(".html")
    out.write_text(html, encoding="utf-8")
    kb = out.stat().st_size / 1024
    print(f"✅ {out} ({kb:.0f} KB) 思维导图 HTML（浏览器打开可交互）")
    if a.png:
        png = out.with_suffix(".png")
        if _render_png(out, png):
            print(f"✅ {png} ({png.stat().st_size/1024:.0f} KB) PNG")
        else:
            print("  PNG 未生成（HTML 可用）。如需 PNG：检查本机 Playwright 和 Chromium。",
                  file=sys.stderr)
    return 0


def cmd_selftest(a) -> int:
    print("mindmap 自检 ...", file=sys.stderr)
    import tempfile
    sample = ("# 内容策略\n## 选题\n- 热点\n- 痛点\n## 形式\n- 图文\n- 视频\n"
              "## 渠道\n- 小红书\n- 抖音\n")
    # HTML 生成
    html = build_html(sample, title="测试")
    assert "<details open>" in html, "缺少可折叠分支"
    assert "内容策略" in html and "小红书" in html, "Markdown 大纲缺失"
    assert "<title>测试</title>" in html
    assert "&lt;/script&gt;" in build_html("# a\n- </script>"), "节点文本未转义"

    with tempfile.TemporaryDirectory() as td:
        src = Path(td) / "o.md"; src.write_text(sample, encoding="utf-8")
        out = Path(td) / "mm.html"
        cmd_make(argparse.Namespace(input=str(src), output=str(out), title=None,
                                    bg="#ffffff", png=a.png_in_selftest))
        assert out.is_file() and "<details open>" in out.read_text(encoding="utf-8")
        if a.png_in_selftest:
            png = out.with_suffix(".png")
            print(f"  PNG 存在：{png.is_file()}", file=sys.stderr)
    print("✅ selftest 通过（离线树图、标题及节点文字转义）")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Markdown 大纲 → 思维导图（离线 HTML + 可选 PNG）",
        formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd")

    p = sub.add_parser("make", help="生成思维导图")
    p.add_argument("-i", "--input", required=True, help="Markdown 大纲文件（- 为 stdin）")
    p.add_argument("-o", "--output", required=True, help="输出 HTML 路径")
    p.add_argument("--title", help="页面标题（默认取首行标题）")
    p.add_argument("--bg", default="#ffffff", help="背景色（默认白）")
    p.add_argument("--png", action="store_true", help="额外渲染 PNG（需本机 Playwright 和 Chromium）")
    p.set_defaults(func=cmd_make)

    ps = sub.add_parser("selftest", help="自检")
    ps.add_argument("--png-in-selftest", action="store_true", help="自检也测 PNG 渲染")
    ps.set_defaults(func=cmd_selftest)

    a = ap.parse_args()
    if not getattr(a, "func", None):
        ap.print_help()
        return 1
    return a.func(a)


if __name__ == "__main__":
    sys.exit(main())

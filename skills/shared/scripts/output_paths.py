#!/usr/bin/env python3
"""Validate generated files against the current DSH workspace."""

from __future__ import annotations

import argparse
import os
from pathlib import Path


PROJECT_ROOT = Path.cwd().resolve()
OUTPUTS_DIR = PROJECT_ROOT / "outputs"
GENERIC_PROJECT_NAMES = {
    "output", "outputs", "result", "results", "temp", "tmp", "test", "demo",
    "xhs", "douyin", "video", "audio", "image", "images", "project", "untitled",
    "主题", "主题名", "项目", "测试", "临时",
}
SYSTEM_DIRS = {
    "_analytics", "_debug", "_inbox", "_login", "_probe", "_profile_build",
    "_publish", "_scratch", "_sessions",
}
SYSTEM_FILES = {"_ideas.json", "_publish.log", "_schedule.json"}


class OutputPathError(ValueError):
    """Raised when a path falls outside the workspace output layout."""


def validate_output_path(
    value: str | os.PathLike[str], *, allow_system: bool = False, create_parent: bool = False,
) -> Path:
    """Return an absolute safe output path following the project layout.

    Content must be below ``outputs/<human-readable-topic>/``. System writers
    must opt in and may only use the registered underscore-prefixed locations.
    """
    raw = Path(value).expanduser()
    resolved = raw.resolve() if raw.is_absolute() else (PROJECT_ROOT / raw).resolve()
    root = OUTPUTS_DIR.resolve()
    if root != OUTPUTS_DIR:
        raise OutputPathError(f"工作区 outputs 目录不能是符号链接: {OUTPUTS_DIR}")
    try:
        rel = resolved.relative_to(root)
    except ValueError as exc:
        raise OutputPathError(f"输出必须位于 {OUTPUTS_DIR}内: {value}") from exc
    if not rel.parts:
        raise OutputPathError("不能把 outputs/ 根目录作为输出目标")

    top = rel.parts[0]
    if top.startswith("."):
        raise OutputPathError("不能写入 outputs/ 下的隐藏路径")
    if top.startswith("_") or top in SYSTEM_FILES:
        if not allow_system:
            raise OutputPathError("内容产物不能写入系统路径")
        if top not in SYSTEM_DIRS and top not in SYSTEM_FILES:
            raise OutputPathError(f"未注册的系统输出项: {top}")
    else:
        if len(rel.parts) < 2:
            raise OutputPathError("内容产物必须写入 outputs/<具体主题>/，不能散落在根目录")
        if top.casefold() in GENERIC_PROJECT_NAMES:
            raise OutputPathError(f"项目目录名过于泛化: {top}")

    if create_parent:
        resolved.parent.mkdir(parents=True, exist_ok=True)
    return resolved


def validate_project_dir(value: str | os.PathLike[str], *, create: bool = False) -> Path:
    """Validate ``outputs/<human-readable-topic>/`` itself."""
    marker = Path(value) / ".output-path-check"
    path = validate_output_path(marker).parent
    if create:
        path.mkdir(parents=True, exist_ok=True)
    return path


def main() -> int:
    parser = argparse.ArgumentParser(description="校验 DSH 工作区输出路径")
    parser.add_argument("path")
    parser.add_argument("--system", action="store_true", help="允许已注册的系统路径")
    args = parser.parse_args()
    print(validate_output_path(args.path, allow_system=args.system))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

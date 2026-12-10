"""Create matching baseline and verified-experiment OpenMAIC classroom archives."""

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess
import sys
from zipfile import ZIP_DEFLATED, ZipFile

from physics import DEMO


def encode(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def text_block(key: str, top: int, height: int, text: str, size: int) -> dict:
    return {
        "id": key,
        "type": "text",
        "left": 68,
        "top": top,
        "width": 865,
        "height": height,
        "rotate": 0,
        "defaultFontName": "Microsoft YaHei",
        "defaultColor": "#183b31",
        "content": f'<p><span style="font-size:{size}px">{text}</span></p>',
    }


def slide() -> dict:
    canvas = {
        "id": "incline-intro",
        "viewportSize": 1000,
        "viewportRatio": 0.5625,
        "theme": {
            "backgroundColor": "#f2f7f4",
            "themeColors": ["#176950", "#61a690"],
            "fontColor": "#183b31",
            "fontName": "Microsoft YaHei",
        },
        "background": {"type": "solid", "color": "#f2f7f4"},
        "elements": [
            text_block("headline", 60, 85, "斜面摩擦 · 高一物理", 42),
            text_block("question", 160, 90, "物块已沿固定斜面向下滑动。摩擦力向上，速度一定减小吗？", 27),
            text_block("conditions", 264, 120, "坡度 30°，动摩擦系数 0.20，质量 2 kg，初速度 1 m/s，目标位移 2 m，g = 10 m/s²。", 24),
            text_block("assumption", 418, 95, "以沿斜面向下为正。先比较重力沿坡分量与摩擦力，再判断加速度方向。", 24),
        ],
    }
    return {"type": "slide", "title": "预测：速度会增大还是减小？", "order": 0,
            "content": {"type": "slide", "canvas": canvas}, "actions": []}


def quiz(order: int) -> dict:
    question = {
        "id": "incline-concept",
        "type": "single",
        "question": "摩擦力沿斜面向上时，已向下滑动的物块一定减速吗？",
        "options": [
            {"value": "A", "label": "一定减速"},
            {"value": "B", "label": "取决于沿斜面合力的方向"},
            {"value": "C", "label": "一定保持匀速"},
        ],
        "answer": ["B"],
        "analysis": "摩擦力向上。若沿斜面向下的重力分量更大，合力向下，向下的速度增加。",
        "hasAnswer": True,
        "points": 1,
    }
    return {"type": "quiz", "title": "检验：摩擦力和合力", "order": order,
            "content": {"type": "quiz", "questions": [question]}, "actions": []}


def build_experiment(root: Path) -> str:
    call = subprocess.run(
        [sys.executable, str(root / "engine.py")],
        input=DEMO.model_dump_json(),
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
        timeout=8,
    )
    evidence = json.loads(call.stdout)
    assert evidence["verification"]["passed"] is True
    template = (root / "experiment.html").read_text(encoding="utf-8")
    marker = "__PHYSICS_EVIDENCE__"
    if template.count(marker) != 1:
        raise ValueError("The experiment template needs one evidence slot.")
    return template.replace(marker, encode(evidence).replace("<", "\\u003c"))


def manifest(name: str, scenes: list[dict]) -> dict:
    now = datetime.now(timezone.utc)
    milliseconds = int(now.timestamp() * 1000)
    return {
        "formatVersion": 1,
        "exportedAt": now.isoformat(),
        "appVersion": "1.6.1",
        "stage": {
            "name": name,
            "description": "中国高中物理固定斜面上单质点的滑动阶段",
            "language": "zh-CN",
            "style": "professional",
            "createdAt": milliseconds,
            "updatedAt": milliseconds,
        },
        "agents": [],
        "scenes": scenes,
        "mediaIndex": {},
    }


def write_course(path: Path, course: dict) -> None:
    with ZipFile(path, "w", compression=ZIP_DEFLATED) as archive:
        archive.writestr("manifest.json", encode(course).encode("utf-8"))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("out_dir", type=Path)
    out = parser.parse_args().out_dir
    out.mkdir(parents=True, exist_ok=True)
    html = build_experiment(Path(__file__).resolve().parent)
    introduction = slide()
    baseline = manifest("斜面摩擦 · 讲解与练习", [introduction, quiz(1)])
    experiment = {
        "type": "interactive",
        "title": "实验：调坡度和动摩擦系数",
        "order": 1,
        "content": {"type": "interactive", "url": "", "widgetType": "simulation", "html": html},
        "actions": [],
    }
    integrated = manifest("斜面摩擦 · 含经验证的实验", [introduction, experiment, quiz(2)])
    write_course(out / "openmaic-incline-baseline.maic.zip", baseline)
    write_course(out / "openmaic-incline-experiment.maic.zip", integrated)
    (out / "openmaic-incline-experiment.html").write_text(html, encoding="utf-8", newline="\n")
    print("Wrote two classroom archives and one direct experiment preview.")


if __name__ == "__main__":
    main()

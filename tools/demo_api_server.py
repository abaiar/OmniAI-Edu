#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""OmniAI Edu local demo API server (standard library only).

Provides the endpoints the frontend needs so the whole app can run without
MongoDB or an LLM API key. All responses are clearly local demo data.
"""

import json
import sys
import threading
import time
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
LOG_DIR = ROOT / "logs"
LOG_DIR.mkdir(exist_ok=True)
LOG_FILE = LOG_DIR / "demo_api.log"

PORTS = [5000, 5010, 5011, 5020, 5021, 5022]
if "--include-digit" in sys.argv:
    PORTS.append(5005)

DEMO_USER = {
    "_id": "demo-student-001",
    "username": "演示同学",
    "role": "student",
    "avatar": "",
    "class_name": "AI 实验室演示班",
    "student_id": "DEMO-001"
}

RADAR_NAMES = ["算法理解能力", "代码实现能力", "问题分析能力", "模型应用能力", "创新思维能力"]

DEMO_QUESTIONS = [
    {
        "id": "demo_q1",
        "type": "choice",
        "difficulty": 1,
        "topic": "人工智能基础",
        "question": "人工智能的英文缩写是什么？",
        "options": [
            {"value": "A", "label": "AI"},
            {"value": "B", "label": "IT"},
            {"value": "C", "label": "CPU"},
            {"value": "D", "label": "VR"}
        ],
        "correct_answer": "A",
        "explanation": "AI 是 Artificial Intelligence 的缩写，即人工智能。",
        "scoring_criteria": "选择 A 得满分",
        "reference_answer": "A"
    },
    {
        "id": "demo_q2",
        "type": "choice",
        "difficulty": 2,
        "topic": "图像配准",
        "question": "图像配准的主要目标是什么？",
        "options": [
            {"value": "A", "label": "把两张图像的内容尽可能对齐"},
            {"value": "B", "label": "把图像变成黑白"},
            {"value": "C", "label": "删除图像中的背景"},
            {"value": "D", "label": "增加图像分辨率"}
        ],
        "correct_answer": "A",
        "explanation": "图像配准寻找两幅图像之间的空间变换，使相同内容落在相同位置。",
        "scoring_criteria": "选择 A 得满分",
        "reference_answer": "A"
    },
    {
        "id": "demo_q3",
        "type": "choice",
        "difficulty": 2,
        "topic": "机器学习",
        "question": "K-Means 算法中的 K 表示什么？",
        "options": [
            {"value": "A", "label": "聚类的数量"},
            {"value": "B", "label": "数据的维度"},
            {"value": "C", "label": "迭代次数"},
            {"value": "D", "label": "样本总数"}
        ],
        "correct_answer": "A",
        "explanation": "K 是预先设定的聚类簇数量。",
        "scoring_criteria": "选择 A 得满分",
        "reference_answer": "A"
    },
    {
        "id": "demo_q4",
        "type": "choice",
        "difficulty": 3,
        "topic": "三维重建",
        "question": "从多张二维图像恢复三维结构，通常需要先估计什么？",
        "options": [
            {"value": "A", "label": "相机在每一帧的位置和姿态"},
            {"value": "B", "label": "显示器的刷新率"},
            {"value": "C", "label": "图片的压缩格式"},
            {"value": "D", "label": "键盘的输入速度"}
        ],
        "correct_answer": "A",
        "explanation": "相机位姿是二维图像反投影到三维空间的关键。",
        "scoring_criteria": "选择 A 得满分",
        "reference_answer": "A"
    },
    {
        "id": "demo_q5",
        "type": "choice",
        "difficulty": 1,
        "topic": "数据安全",
        "question": "使用 AI 工具时，下面哪种做法更合适？",
        "options": [
            {"value": "A", "label": "不上传他人隐私信息"},
            {"value": "B", "label": "随意公开账号密码"},
            {"value": "C", "label": "直接照抄他人答案"},
            {"value": "D", "label": "关闭所有安全设置"}
        ],
        "correct_answer": "A",
        "explanation": "保护个人隐私和尊重他人成果是使用 AI 的基本规范。",
        "scoring_criteria": "选择 A 得满分",
        "reference_answer": "A"
    }
]


def log(message):
    line = "[%s] %s\n" % (datetime.now().strftime("%Y-%m-%d %H:%M:%S"), message)
    try:
        with LOG_FILE.open("a", encoding="utf-8") as fh:
            fh.write(line)
    except Exception:
        pass


def agent_answer(message):
    text = (message or "").lower()
    if "配准" in text or "registration" in text or "单应" in text:
        return (
            "**这是本地演示模式给出的规则化讲解（未调用大模型）。**\n\n"
            "1. **原理**：图像配准寻找一个空间变换，让两张图中的同一物体落在同一位置。"
            "实验里由粗到细依次修正平移、旋转/缩放、透视，最后得到 3×3 单应性矩阵。\n"
            "2. **操作建议**：先把透视参数调到 20% 以上，点击播放观察三条匹配连线如何缩短；"
            "再用滑块对比模式看叠加效果。\n"
            "3. **结果分析**：角点平均误差越接近 0、重叠相似度越接近 100%，配准效果越好。\n"
            "4. **拓展思考**：如果两张图拍摄角度差异非常大，单纯的单应性矩阵还够用吗？为什么？"
        )
    if "聚类" in text or "cluster" in text or "视图" in text:
        return (
            "**这是本地演示模式给出的规则化讲解（未调用大模型）。**\n\n"
            "1. **原理**：多视图聚类把同一批对象的不同描述（视图）结合起来；有数据缺失时，"
            "先补全缺失值，再对齐不同视图的特征，最后用 K-Means 形成簇。\n"
            "2. **操作建议**：把缺失率从 0% 拉到 60%，观察散点从清晰聚团变得分散，再看 ACC/NMI 如何变化。\n"
            "3. **结果分析**：缺失率越高，补全引入的不确定性越大，指标通常会下降。\n"
            "4. **拓展思考**：如果某个视图完全缺失，还能不能恢复原来的聚类结构？"
        )
    if "重建" in text or "三维" in text or "slam" in text or "3d" in text:
        return (
            "**这是本地演示模式给出的规则化讲解（未调用大模型）。**\n\n"
            "1. **原理**：三维重建先用相机投影把空间点变成二维图像，再用深度信息反投影回三维，"
            "多帧融合后逐步得到完整点云。\n"
            "2. **操作建议**：选择“校园建筑”，播放动画并拖动旋转，从背面观察点云如何补齐。\n"
            "3. **结果分析**：覆盖率随帧数增加而上升；单帧只能看到视角内的表面。\n"
            "4. **拓展思考**：为什么快速转动相机时容易出现重影？"
        )
    return (
        "**这是本地演示模式给出的规则化回复（未调用大模型）。**\n\n"
        "师小助 AI 实验室包含图像配准、不完全多视图聚类、三维场景重建三个高校科研成果教学实验，"
        "并保留了原手写数字识别实验。你可以问我某个实验的原理、参数怎么调、结果怎么看，"
        "我会在演示模式下结合实验状态给出指导。若需真正的大模型讲解，请在 `backend/.env` 中配置 "
        "`DASHSCOPE_API_KEY` 后使用完整后端模式。"
    )


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"

    def log_message(self, fmt, *args):
        log("%s - %s" % (self.address_string(), fmt % args))

    def _headers(self, content_type="application/json; charset=utf-8"):
        self.send_header("Content-Type", content_type)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,OPTIONS")

    def _json(self, payload, code=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self._headers()
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _body(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if not length:
            return {}
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:
            return {}

    def do_OPTIONS(self):
        self.send_response(204)
        self._headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        path = urlparse(self.path).path
        if path in ("/api/auth/me", "/api/user/me"):
            return self._json({"data": DEMO_USER})
        if path in ("/health", "/api/health"):
            return self._json({"status": "ok", "mode": "demo"})
        if path == "/api/digit/status":
            return self._json({
                "status": "ok",
                "gpu_info": {
                    "available": False,
                    "device_name": "Demo Mode (CPU)",
                    "cuda_version": "N/A",
                    "memory_total_gb": "N/A"
                }
            })
        if path == "/api/practice/history":
            return self._json({"success": True, "data": {"records": [], "total": 0}})
        if path == "/api/practice/wrong-questions":
            return self._json({"success": True, "data": {"questions": []}})
        if path == "/api/practice/radar":
            return self._json({"success": True, "data": {"indicators": [{"name": n} for n in RADAR_NAMES], "values": [0, 0, 0, 0, 0]}})
        if path == "/api/practice/stats":
            return self._json({"success": True, "data": {"total_practices": 0, "total_score": 0, "total_questions": 0, "total_correct": 0}})
        if path == "/api/practice/leaderboard":
            return self._json({"success": True, "data": {"entries": [{"username": "演示同学", "total_score": 0, "weekly_score": 0}]}})
        if path == "/api/config":
            return self._json({"success": True, "data": {"providers": [], "mode": "demo"}})
        if path.startswith("/api/providers"):
            return self._json({"success": True, "data": []})
        if path.startswith("/api/theme"):
            return self._json({"success": True, "data": {"theme": "light"}})
        return self._json({"success": True, "data": {}, "mode": "demo"})

    def do_POST(self):
        path = urlparse(self.path).path
        body = self._body()

        if path == "/api/agent/chat/stream":
            return self._stream(agent_answer(body.get("message", "")))
        if path in ("/api/auth/login", "/api/auth/register"):
            return self._json({"code": 200, "message": "演示模式已自动登录", "data": DEMO_USER})
        if path == "/api/auth/logout":
            return self._json({"code": 200, "message": "演示模式退出成功"})
        if path == "/api/auth/send-code":
            return self._json({"code": 200, "message": "演示模式验证码为 123456"})
        if path == "/api/auth/reset-password":
            return self._json({"code": 200, "message": "演示模式密码已重置"})
        if path == "/api/practice/generate":
            return self._json({"success": True, "data": {"questions": DEMO_QUESTIONS[:5]}})
        if path == "/api/practice/submit":
            questions = body.get("questions") or []
            answers = body.get("answers") or {}
            results = []
            correct = 0
            for idx, question in enumerate(questions):
                picked = answers.get(str(idx), answers.get(idx, ""))
                right = question.get("correct_answer", "")
                is_right = picked == right
                correct += 1 if is_right else 0
                results.append({
                    "question": question.get("question", ""),
                    "user_answer": picked,
                    "correct_answer": right,
                    "correct": is_right,
                    "explanation": question.get("explanation", "")
                })
            total = len(questions)
            return self._json({
                "success": True,
                "data": {
                    "total_score": correct,
                    "max_score": total,
                    "correct_count": correct,
                    "total_questions": total,
                    "accuracy": round(correct / total * 100) if total else 0,
                    "results": results,
                    "report": "本地演示模式评分结果，未写入数据库。"
                }
            })
        if path == "/api/digit/recognize":
            probs = [0.02] * 10
            probs[0] = 0.82
            return self._json({
                "digit": 0,
                "confidence": 0.82,
                "probabilities": probs,
                "inference_time_ms": 1,
                "device": "demo-simulation",
                "gpu_info": {"available": False, "device_name": "Demo Mode (CPU)"}
            })
        return self._json({"success": True, "code": 200, "data": {}, "mode": "demo"})

    def _stream(self, answer):
        self.send_response(200)
        self._headers("text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        chunks = [answer[i:i + 24] for i in range(0, len(answer), 24)] or [answer]
        try:
            for chunk in chunks:
                event = json.dumps({"type": "content", "content": chunk}, ensure_ascii=False)
                self.wfile.write(("data: %s\n\n" % event).encode("utf-8"))
                self.wfile.flush()
                time.sleep(0.02)
            self.wfile.write(b"data: [DONE]\n\n")
            self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass


def serve(port):
    try:
        server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    except OSError as exc:
        log("port %d unavailable: %s" % (port, exc))
        return False
    log("listening on 127.0.0.1:%d" % port)
    server.serve_forever()
    return True


def main():
    log("demo API server starting")
    threads = []
    for port in PORTS:
        thread = threading.Thread(target=serve, args=(port,), daemon=True)
        thread.start()
        threads.append(thread)
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        log("demo API server stopped")
        return 0


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""One-click launcher for OmniAI Edu on Windows.

Starts a local demo API server and the Vite frontend, then opens the browser.
No MongoDB, no LLM API key and no extra Python packages are required.
"""

import argparse
import shutil
import socket
import subprocess
import sys
import time
import webbrowser
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / "frontend"
LOG_DIR = ROOT / "logs"
LOG_DIR.mkdir(exist_ok=True)
LOG_FILE = LOG_DIR / "launcher.log"
APP_URL = "http://127.0.0.1:3000/practice"

CHILDREN = []


def log(message):
    line = "[%s] %s\n" % (datetime.now().strftime("%Y-%m-%d %H:%M:%S"), message)
    print(line.strip(), flush=True)
    try:
        with LOG_FILE.open("a", encoding="utf-8") as fh:
            fh.write(line)
    except Exception:
        pass


def port_open(port, host="127.0.0.1"):
    try:
        with socket.create_connection((host, port), timeout=0.4):
            return True
    except OSError:
        return False


def wait_url(url, timeout=90):
    import urllib.request
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as response:
                if response.status == 200:
                    return True
        except Exception:
            pass
        time.sleep(0.8)
    return False


def npm_command():
    return shutil.which("npm.cmd") or shutil.which("npm") or "npm"


def digit_service_available():
    try:
        result = subprocess.run(
            [sys.executable, "-c", "import torch, flask, flask_cors, PIL, numpy"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False, timeout=20
        )
        return result.returncode == 0
    except Exception:
        return False


def start_process(command, cwd, name):
    logfile = (LOG_DIR / ("%s.log" % name)).open("ab", buffering=0)
    kwargs = {
        "cwd": str(cwd),
        "stdin": subprocess.DEVNULL,
        "stdout": logfile,
        "stderr": subprocess.STDOUT
    }
    if sys.platform == "win32":
        kwargs["creationflags"] = getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
    process = subprocess.Popen(command, **kwargs)
    CHILDREN.append(process)
    (LOG_DIR / ("%s.pid" % name)).write_text(str(process.pid), encoding="utf-8")
    log("started %s (pid %d)" % (name, process.pid))
    return process


def _kill_pid(pid):
    if sys.platform == "win32":
        subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
    else:
        subprocess.run(["kill", str(pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)


def stop_children():
    for process in CHILDREN:
        if process.poll() is not None:
            continue
        _kill_pid(process.pid)
    for pid_file in LOG_DIR.glob("*.pid"):
        pid_file.unlink(missing_ok=True)
    log("all child processes stopped")


def stop_from_pidfiles():
    log("=== stop requested ===")
    found = False
    for pid_file in LOG_DIR.glob("*.pid"):
        found = True
        try:
            pid = int(pid_file.read_text(encoding="utf-8").strip())
        except (ValueError, OSError):
            pid_file.unlink(missing_ok=True)
            continue
        _kill_pid(pid)
        log("stopped pid %d (%s)" % (pid, pid_file.stem))
        pid_file.unlink(missing_ok=True)
    if not found:
        log("no running launcher PID files found")
    return 0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-browser", action="store_true", help="do not open a browser window")
    parser.add_argument("--stop", action="store_true", help="stop services started by the launcher")
    args = parser.parse_args()

    if args.stop:
        return stop_from_pidfiles()

    log("=== OmniAI Edu one-click launcher ===")
    log("project: %s" % ROOT)

    if not (FRONTEND / "node_modules").is_dir():
        log("frontend dependencies missing, running npm install (first time only)")
        result = subprocess.run([npm_command(), "install"], cwd=str(FRONTEND), check=False)
        if result.returncode != 0:
            log("ERROR: npm install failed, see terminal output")
            return 1

    real_digit = digit_service_available()
    log("real digit model available: %s" % real_digit)

    if port_open(5021) and port_open(5011):
        log("API services already running, reusing them")
    else:
        demo_args = [sys.executable, str(ROOT / "tools" / "demo_api_server.py")]
        if not real_digit:
            demo_args.append("--include-digit")
        start_process(demo_args, ROOT, "demo_api")

    if real_digit and not port_open(5005):
        digit_dir = ROOT / "backend" / "DigitRecognition"
        start_process([sys.executable, str(digit_dir / "app.py")], digit_dir, "digit_service")
    elif not real_digit:
        log("digit recognition will use the local demo endpoint")

    if port_open(3000):
        log("frontend already running on port 3000, reusing it")
    else:
        start_process(
            [npm_command(), "run", "dev", "--", "--host", "127.0.0.1", "--port", "3000", "--no-open"],
            FRONTEND,
            "frontend"
        )

    log("waiting for frontend to become ready ...")
    if not wait_url(APP_URL, timeout=90):
        log("ERROR: frontend did not start in time, see logs\\frontend.log")
        stop_children()
        return 1
    log("frontend ready: %s" % APP_URL)

    if not args.no_browser:
        webbrowser.open(APP_URL)
        log("browser opened")

    log("running. Press Ctrl+C to stop all services.")
    try:
        while True:
            time.sleep(1)
            for process in CHILDREN:
                if process.poll() is not None:
                    log("WARNING: a child process exited unexpectedly (pid %d, code %s)" %
                        (process.pid, process.returncode))
                    stop_children()
                    return 1
    except KeyboardInterrupt:
        log("shutdown requested")
    finally:
        stop_children()
    return 0


if __name__ == "__main__":
    sys.exit(main())

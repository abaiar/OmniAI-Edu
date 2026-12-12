"""Compatibility entry points for older clients, backed by the same accounts and sessions."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from AuthMulti.app import app, login, register
from flask import jsonify

app.add_url_rule("/login", "legacy_login", login, methods=["POST"])
app.add_url_rule("/register", "legacy_register", register, methods=["POST"])

@app.get("/health")
def health():
    return jsonify(status="ok")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)

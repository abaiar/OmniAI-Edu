"""Opaque browser sessions shared by the standalone Flask services."""
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from pathlib import Path
import os
import secrets

from dotenv import load_dotenv
from flask import g, jsonify, request
from pymongo import MongoClient

load_dotenv(Path(__file__).resolve().with_name(".env"))
client = MongoClient(os.getenv("MONGO_URI", "mongodb://localhost:27017/"), serverSelectionTimeoutMS=3000)
accounts = client[os.getenv("OMNI_ACCOUNT_DB", "omni_edu")]
COOKIE = "omni_session"
LIFETIME = timedelta(days=7)
PUBLIC_FIELDS = {"username": 1, "role": 1, "avatar": 1, "class_name": 1, "student_id": 1}


def token_hash():
    return sha256(request.cookies.get(COOKIE, "").encode()).hexdigest()


def public_user(user):
    return {"_id": str(user["_id"]), "role": user.get("role", "student"),
            **{k: user[k] for k in PUBLIC_FIELDS if k in user}}


def sign_in(user, response):
    # Old code-based accounts could share a display name. Name-indexed historic
    # messages and exercise records cannot safely be attributed in that case.
    if accounts.users.find_one({"username": user["username"], "_id": {"$ne": user["_id"]}}, {"_id": 1}):
        return jsonify(code=409, message="此历史账号存在重名，请联系管理员核实资料后登录"), 409
    token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    accounts.sessions.create_index("expires", expireAfterSeconds=0)
    accounts.sessions.insert_one({"_id": sha256(token.encode()).hexdigest(), "user_id": user["_id"],
                                 "expires": now + LIFETIME})
    if request.cookies.get(COOKIE):
        accounts.sessions.delete_one({"_id": token_hash()})
    response.set_cookie(COOKIE, token, httponly=True, samesite="Lax", path="/api",
                        secure=request.is_secure or os.getenv("OMNI_HTTPS") == "1",
                        max_age=int(LIFETIME.total_seconds()))
    response.headers["Cache-Control"] = "no-store"
    return response


def require_user(admin=False):
    session = None
    if request.cookies.get(COOKIE):
        session = accounts.sessions.find_one({"_id": token_hash(), "expires": {"$gt": datetime.now(timezone.utc)}})
    user = accounts.users.find_one({"_id": session["user_id"]}, PUBLIC_FIELDS) if session else None
    if not user:
        return jsonify(code=401, message="请重新登录"), 401
    g.user = public_user(user)
    if admin and g.user["role"] != "admin":
        return jsonify(code=403, message="需要管理员权限"), 403


def guard_service(app, public=(), admin=()):
    @app.before_request
    def authenticate():
        if request.method == "OPTIONS" or request.endpoint is None or request.endpoint in public:
            return None
        if request.method not in {"GET", "HEAD"} and request.headers.get("Sec-Fetch-Site") == "cross-site":
            return jsonify(code=403, message="请求来源无效"), 403
        return require_user(admin=request.endpoint in admin)

    @app.after_request
    def private_response(response):
        response.headers["Cache-Control"] = "private, no-store"
        return response

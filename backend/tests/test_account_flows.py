"""Run with the backend Python and a local MongoDB: python backend/tests/test_account_flows.py."""
import importlib
import os
from pathlib import Path
import secrets
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch
from uuid import uuid4

from pymongo import MongoClient
from werkzeug.test import Client
from werkzeug.wrappers import Response


class AccountFlows(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[1]
        sys.path.insert(0, str(root))
        cls.addClassCleanup(sys.path.remove, str(root))
        mongo = MongoClient("mongodb://127.0.0.1:27017/", serverSelectionTimeoutMS=2000)
        cls.addClassCleanup(mongo.close)
        mongo.admin.command("ping")
        suffix = uuid4().hex
        scratch = tempfile.TemporaryDirectory()
        cls.addClassCleanup(scratch.cleanup)
        accounts_db = "omni_test_accounts_" + suffix
        practice_db = "omni_test_practice_" + suffix
        env = patch.dict(os.environ, {
            "MONGO_URI": "mongodb://127.0.0.1:27017/", "OMNI_ACCOUNT_DB": accounts_db,
            "OMNI_PRACTICE_DB": practice_db, "OMNI_PROVIDER_ENV": str(Path(scratch.name) / ".env.providers"),
            "DASHSCOPE_API_KEY": "", "OMNI_HTTPS": "0", "OMNI_CONFIG_SERVICE_TOKEN": secrets.token_hex(32),
        })
        env.start()
        cls.addClassCleanup(env.stop)
        for db_name in (accounts_db, practice_db):
            cls.addClassCleanup(mongo.drop_database, db_name)
        cls.accounts = mongo[accounts_db]
        cls.practice = mongo[practice_db]
        cls.auth = importlib.import_module("AuthMulti.app")
        cls.config = importlib.import_module("API_management.app")
        routes = [(prefix, importlib.import_module(module).app) for prefix, module in [
            ("/api/auth", "AuthMulti.app"), ("/api/social", "Social.app"),
            ("/api/discussions", "Discussion.app"), ("/api/practice", "PracticeService.app"),
            ("/api/agent", "PracticeService.app")]]
        cls.addClassCleanup(importlib.import_module("session_auth").client.close)
        cls.addClassCleanup(importlib.import_module("PracticeService.app").client.close)

        def dispatch(environ, respond):
            app = next((app for prefix, app in routes if environ["PATH_INFO"].startswith(prefix)), cls.config.app)
            return app(environ, respond)
        cls.dispatch = staticmethod(dispatch)

    def account(self):
        client = Client(self.dispatch, Response)
        name, password = uuid4().hex, secrets.token_urlsafe(20)
        result = client.post("/api/auth/register", json={
            "username": name, "password": password, "student_id": "001", "class_name": "实验班"})
        self.assertEqual(result.json["code"], 200)
        return client, name, password

    def test_login_and_logout(self):
        client, name, password = self.account()
        profile = client.get("/api/auth/me").json["data"]
        self.assertEqual((profile["student_id"], profile["class_name"]), ("001", "实验班"))
        self.assertTrue(client.get("/api/social/profile/" + name).json["data"]["is_self"])
        client.post("/api/auth/logout")
        self.assertEqual(client.get("/api/auth/me").status_code, 401)
        result = client.post("/api/auth/login", json={"account": name, "password": password})
        self.assertEqual(result.json["data"]["_id"], profile["_id"])

    def test_code_registration_and_password_reset(self):
        client = Client(self.dispatch, Response)
        account, password = uuid4().hex + "@example.test", secrets.token_urlsafe(16)
        self.auth.save_code(account, "584936", "register")
        result = client.post("/api/auth/register", json={
            "method": "code", "account": account, "code": "584936", "password": password,
            "class_name": "初一", "student_id": "007"})
        self.assertEqual(result.json["data"]["student_id"], "007")
        self.auth.save_code(account, "841935", "reset")
        new_password = secrets.token_urlsafe(16)
        response = client.post("/api/auth/reset-password", json={
            "account": account, "code": "841935", "new_password": new_password})
        self.assertEqual(response.json["code"], 200)
        self.assertEqual(client.get("/api/auth/me").status_code, 401)
        self.assertEqual(client.post("/api/auth/login", json={"account": account, "password": new_password}).json["code"], 200)

    def test_private_records_and_messages(self):
        alice, a, _ = self.account()
        bob, b, _ = self.account()
        alice.post("/api/social/messages", json={"to_user": b, "content": "课堂讨论"})
        self.assertEqual(bob.get("/api/social/messages/unread/" + b).json["data"]["unread"], 1)
        self.assertEqual(bob.get(f"/api/social/messages/chat/{b}/{a}").json["data"]["messages"][0]["from_user"], a)
        self.assertEqual(bob.get("/api/social/messages/conversations/" + a).status_code, 403)
        post = alice.post("/api/discussions", json={"title": "笔记", "content": "私密内容", "is_private": True})
        thread = "/api/discussions/" + post.json["data"]["_id"]
        reply = alice.post(thread + "/reply", json={"content": "补充内容"})
        self.assertEqual(alice.get(thread).json["data"]["replies"][0]["content"], "补充内容")
        self.assertEqual(bob.get("/api/discussions/" + reply.json["data"]["_id"]).status_code, 404)
        self.assertFalse(bob.get("/api/social/posts/" + a).json["data"]["private"])
        record = self.practice.practice_records.insert_one({"username": a, "created_at": "test"})
        path = "/api/practice/history/" + str(record.inserted_id)
        self.assertEqual(alice.get(path).status_code, 200)
        self.assertEqual(bob.get(path).status_code, 404)

    def test_admin_keys_are_write_only(self):
        client, name, _ = self.account()
        path = "/api/config/llm/deepseek"
        self.assertEqual(Client(self.dispatch, Response).get(path).status_code, 401)
        self.assertEqual(client.get(path).status_code, 403)
        self.accounts.users.update_one({"username": name}, {"$set": {"role": "admin"}})
        key = secrets.token_urlsafe(24)
        response = client.put(path, json={"apiKey": key})
        self.assertTrue(response.json["provider"]["hasApiKey"])
        self.assertNotIn(key, response.text)
        self.assertNotIn(key, client.get("/api/config").text)
        client.put(path, json={"models": ["test"]})
        self.assertEqual(self.config.initial_config()["llm"]["deepseek"]["apiKey"], key)
        self.assertTrue(client.delete(path).json["success"])
        self.assertFalse(self.config.initial_config()["llm"]["deepseek"]["apiKey"])

    def test_offline_practice_and_assistant(self):
        client, _, _ = self.account()
        for kind in ("choice", "code", "short_answer", "mixed"):
            data = client.post("/api/practice/generate", json={"type": kind, "difficulty": 3, "count": 5}).json["data"]
            self.assertEqual(data["count"], len({q["question"] for q in data["questions"]}))
            self.assertGreater(data["count"], 0)
        stream = client.post("/api/agent/chat/stream", json={"message": "你好"})
        self.assertIn("model_unconfigured", stream.text)
        self.assertIn("[DONE]", stream.text)

    def test_model_stream_reports_upstream_errors(self):
        client, _, _ = self.account()
        model = Mock()
        service = importlib.import_module("PracticeService.app")
        credential_error = RuntimeError("provider denied request")
        credential_error.status_code = 401
        for error, category in [(credential_error, "model_auth"), (TimeoutError(), "model_network"),
                                (RuntimeError(), "model_unavailable")]:
            with self.subTest(category=category), patch.object(service, "llm", model), patch.object(service, "LANGCHAIN_AVAILABLE", True):
                model.bind_tools.return_value.stream.side_effect = error
                response = client.post("/api/agent/chat/stream", json={"message": "你好"})
                self.assertIn(category, response.text)
                self.assertIn("[DONE]", response.text)


if __name__ == "__main__":
    unittest.main()

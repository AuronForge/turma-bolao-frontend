"""Validate routing boundaries without a Vercel account, network or secrets."""
import json
import os
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


class VercelRouting(unittest.TestCase):
    def load_config(self, environment="preview", origin=None):
        env = {k: os.environ[k] for k in ("PATH", "SYSTEMROOT") if k in os.environ}
        env["VERCEL_ENV"] = environment
        if origin is not None:
            env["TB_API_ORIGIN"] = origin
        return subprocess.run(
            ["node", "--input-type=module", "-e",
             "import {config} from './vercel.mjs'; console.log(JSON.stringify(config));"],
            cwd=ROOT, env=env, capture_output=True, text=True, timeout=5, check=False,
        )

    @staticmethod
    def match(source, path):
        if source.endswith("/:path*"):
            base = source[:-len("/:path*")]
            return path == base or path.startswith(base + "/")
        return path == source

    def test_preview_supports_direct_page_navigation(self):
        r = self.load_config()
        self.assertEqual(r.returncode, 0, r.stderr)
        config = json.loads(r.stdout)
        for path in ("/cadastro", "/ativar", "/entrar", "/conta", "/recuperar", "/redefinir",
                     "/boloes", "/boloes/example/participacoes", "/bolao/example"):
            with self.subTest(path=path):
                match = [x for x in config["rewrites"] if self.match(x["source"], path)]
                self.assertEqual(len(match), 1)
                self.assertEqual(match[0]["destination"], "/index.html")

    def test_missing_api_never_returns_application_html_for_api_or_assets(self):
        r = self.load_config()
        self.assertEqual(r.returncode, 0, r.stderr)
        routes = json.loads(r.stdout)["rewrites"]
        for path in ("/api/v1/health", "/api/v1/auth/session", "/api/v2/auth/session",
                     "/assets/index-123.js", "/assets/index-123.css", "/unknown"):
            self.assertFalse(any(self.match(x["source"], path) for x in routes))

    def test_production_refuses_missing_or_invalid_origin(self):
        for origin in (None, "", "http://api.example.test", "https://api.example.test/",
                       "https://api.example.test/path", "https://api.example.test?x=1",
                       "https://secret:private@api.example.test", "not-a-url"):
            with self.subTest(origin_present=bool(origin)):
                r = self.load_config("production", origin)
                self.assertNotEqual(r.returncode, 0)
                self.assertEqual(r.stdout, "")
                self.assertNotIn("secret:private", r.stderr)

    def test_configured_origin_forwards_only_versioned_api_before_pages(self):
        for environment in ("preview", "production"):
            r = self.load_config(environment, "https://api.example.test")
            self.assertEqual(r.returncode, 0, r.stderr)
            config = json.loads(r.stdout)
            self.assertEqual(config["rewrites"][0], {
                "source": "/api/v1/:path*",
                "destination": "https://api.example.test/api/v1/:path*",
            })
            self.assertFalse(any(self.match(x["source"], "/api/v2/health") for x in config["rewrites"]))

    def test_automatic_git_publication_is_disabled(self):
        r = self.load_config()
        self.assertEqual(r.returncode, 0, r.stderr)
        config = json.loads(r.stdout)
        self.assertIs(config["git"]["deploymentEnabled"], False)
        self.assertEqual(config["framework"], "vite")
        self.assertEqual(config["outputDirectory"], "dist")

    def test_api_and_token_navigation_keep_private_headers(self):
        r = self.load_config()
        self.assertEqual(r.returncode, 0, r.stderr)
        headers = json.loads(r.stdout)["headers"]
        self.assertTrue(any(
            x["source"] == "/:path*" and {"key": "Referrer-Policy", "value": "no-referrer"} in x["headers"]
            for x in headers))
        self.assertTrue(any(
            x["source"] == "/api/v1/:path*" and {"key": "Cache-Control", "value": "no-store"} in x["headers"]
            for x in headers))


if __name__ == "__main__":
    unittest.main()

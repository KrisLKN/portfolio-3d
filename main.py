"""Petit lanceur du portfolio (facultatif).

    python main.py                       -> sert le site sur http://localhost:8000 et ouvre le navigateur
    python main.py --port 8080           -> autre port
    python main.py --screenshot out.png  -> capture du village (navigateur sans fenêtre) puis quitte
    python main.py --self-test out.json  -> balade automatique (rouler, ouvrir une fiche, interface) puis quitte

Le site lui-même n'a besoin d'aucun de ces outils : c'est un site statique (voir README.md).
Les captures utilisent Chrome, Edge ou Chromium en mode « headless » : rien ne s'affiche et
aucune fenêtre ne prend le focus.
"""
import argparse
import functools
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))


SELF_TEST_RESULT = {"data": None, "event": threading.Event()}


class QuietHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".json": "application/json"}

    def log_message(self, *args):
        pass

    def do_POST(self):  # la page envoie ici le résultat de ?selftest
        if self.path.split("?")[0] != "/__self-test":
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length") or 0)
        try:
            SELF_TEST_RESULT["data"] = json.loads(self.rfile.read(length).decode("utf-8"))
        except ValueError:
            SELF_TEST_RESULT["data"] = None
        SELF_TEST_RESULT["event"].set()
        self.send_response(204)
        self.end_headers()


def start_server(port):
    handler = functools.partial(QuietHandler, directory=HERE)
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def find_browser():
    env = os.environ.get("CHROME_PATH") or os.environ.get("BROWSER_PATH")
    candidates = [env] if env else []
    if sys.platform.startswith("win"):
        for base in (os.environ.get("PROGRAMFILES"), os.environ.get("PROGRAMFILES(X86)"), os.environ.get("LOCALAPPDATA")):
            if base:
                candidates += [
                    os.path.join(base, "Google", "Chrome", "Application", "chrome.exe"),
                    os.path.join(base, "Microsoft", "Edge", "Application", "msedge.exe"),
                    os.path.join(base, "Chromium", "Application", "chrome.exe"),
                ]
    elif sys.platform == "darwin":
        candidates += [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
        ]
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "msedge", "chrome"):
        found = shutil.which(name)
        if found:
            candidates.append(found)
    for c in candidates:
        if c and os.path.isfile(c):
            return c
    return None


def run_headless(browser, url, extra, timeout=150):
    profile = tempfile.mkdtemp(prefix="portfolio-headless-")
    args = [
        browser,
        "--headless=new",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--hide-scrollbars",
        "--mute-audio",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--ignore-gpu-blocklist",
        "--user-data-dir=" + profile,
        "--window-size=1280,800",
    ] + extra + [url]
    try:
        return subprocess.run(args, capture_output=True, timeout=timeout)
    finally:
        shutil.rmtree(profile, ignore_errors=True)


def screenshot(out, port):
    browser = find_browser()
    if not browser:
        print("Aucun navigateur Chrome/Edge/Chromium trouvé (variable CHROME_PATH possible).", file=sys.stderr)
        return 2
    server = start_server(port)
    out = os.path.abspath(out)
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    if os.path.exists(out):
        os.remove(out)
    url = "http://127.0.0.1:%d/index.html?screenshot" % server.server_address[1]
    try:
        run_headless(browser, url, ["--virtual-time-budget=9000", "--screenshot=" + out])
    finally:
        server.shutdown()
    if os.path.exists(out) and os.path.getsize(out) > 1000:
        print("Capture enregistrée :", out)
        return 0
    print("La capture n'a pas pu être enregistrée.", file=sys.stderr)
    return 1


def self_test(out, port):
    browser = find_browser()
    out = os.path.abspath(out)
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    result = None
    if browser:
        server = start_server(port)
        url = "http://127.0.0.1:%d/index.html?selftest" % server.server_address[1]
        profile = tempfile.mkdtemp(prefix="portfolio-headless-")
        proc = subprocess.Popen([
            browser, "--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-extensions",
            "--mute-audio", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
            "--user-data-dir=" + profile, "--window-size=1280,800", url,
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            if SELF_TEST_RESULT["event"].wait(timeout=120):
                result = SELF_TEST_RESULT["data"]
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
            server.shutdown()
            shutil.rmtree(profile, ignore_errors=True)
    if result is None:
        why = "aucun navigateur trouvé" if not browser else "le village 3D n'a pas répondu (WebGL ou CDN indisponible ?)"
        result = {"version": 1, "steps": [
            {"step": "move", "passed": False, "detail": why},
            {"step": "act", "passed": False, "detail": why},
            {"step": "hud", "passed": False, "detail": why},
        ]}
    with open(out, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    print(json.dumps(result))
    return 0 if all(s.get("passed") for s in result["steps"]) else 1


def serve(port):
    server = start_server(port)
    url = "http://localhost:%d/" % server.server_address[1]
    print("Le village est ouvert sur", url, "— Ctrl+C pour arrêter.")
    try:
        webbrowser.open(url)
    except Exception:  # noqa: BLE001
        pass
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        pass
    finally:
        server.shutdown()
    return 0


def main():
    p = argparse.ArgumentParser(description="Lanceur du village portfolio")
    p.add_argument("--screenshot", metavar="FICHIER.png")
    p.add_argument("--self-test", dest="self_test", metavar="FICHIER.json")
    p.add_argument("--port", type=int, default=None)
    a = p.parse_args()
    if a.screenshot:
        return screenshot(a.screenshot, a.port or 0)
    if a.self_test:
        return self_test(a.self_test, a.port or 0)
    return serve(a.port or 8000)


if __name__ == "__main__":
    sys.exit(main())

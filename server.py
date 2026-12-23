import datetime
import html as htmllib
import http.server
import json
import os
import re
import socket
import sys
import threading
import time
import urllib.parse
import urllib.request

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
DB_FILE = os.path.join(DATA_DIR, "database.json")
KNOWLEDGE_FILE = os.path.join(DATA_DIR, "knowledge_cache.json")
INDEX_FILE = os.path.join(BASE_DIR, "index.html")
PORT_FILE = os.path.join(DATA_DIR, "active_port.txt")

GOOGLE_DOC_ID = "1qyy9kzXapsypAjUpXzkA6nQ3ItUX40P60c9Y5hBB2Ts"
GOOGLE_DOC_EDIT_URL = f"https://docs.google.com/document/d/{GOOGLE_DOC_ID}/edit?tab=t.0"
GOOGLE_DOC_MOBILE_URL = f"https://docs.google.com/document/d/{GOOGLE_DOC_ID}/mobilebasic"

DEFAULT_DB = {
    "students": [
        {
            "id": "STU-1001",
            "name": "Demo Student",
            "email": "student@massbd.com",
            "mobile": "01700000001",
            "pin": "123456",
            "course": "AI Automation Mastery (90 Days)",
            "fee": 12500,
            "paid": 12500,
            "remuneration": "Active (Eligible)",
            "ebook": "Unlocked",
            "approved": True,
            "approvalStatus": "Approved",
            "date": "2026-11-30"
        }
    ],
    "payments": [
        {
            "id": "PAY-1001",
            "mobile": "01700000001",
            "amount": 12500,
            "method": "bKash",
            "note": "Full Admission Payment",
            "date": "2026-11-30"
        }
    ],
    "materials": [],
    "videoLectures": [],
    "customFaqs": [],
    "reminders": [],
    "aiMemory": {},
    "notice": "ALL TRAINEES WILL GET MONTHLY REMUNARATION DURING TRAINING PERIOD AND AI EBOOK FREE FOR ALL *** CONDITIONS FULL PAYMENT TO BE MADE DURING ADMISSION ***",
    "lastUpdated": ""
}


def ensure_db():
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(DB_FILE):
        with open(DB_FILE, "w", encoding="utf-8") as f:
            json.dump(DEFAULT_DB, f, ensure_ascii=False, indent=2)


def get_file_mtime(path):
    try:
        return int(os.path.getmtime(path) * 1000)
    except Exception:
        return 0


def load_knowledge_cache():
    ensure_db()
    if os.path.exists(KNOWLEDGE_FILE):
        try:
            with open(KNOWLEDGE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {
        "docUrl": GOOGLE_DOC_EDIT_URL,
        "lastScannedDate": "",
        "lastScannedIso": "",
        "status": "not_scanned",
        "docTitle": "AI BOOK FOR PROFESSIONALS: BANKER",
        "chunks": [],
        "dashboardSummary": {}
    }


def extract_doc_chunks(mb_html):
    idx = mb_html.find('class="doc-content"')
    body = mb_html[idx:] if idx != -1 else mb_html
    body = re.sub(r"<style[^>]*>.*?</style>", "", body, flags=re.S | re.I)
    body = re.sub(r"<script[^>]*>.*?</script>", "", body, flags=re.S | re.I)
    body = re.sub(r"^[^>]*>", "", body)
    text = htmllib.unescape(re.sub(r"<[^>]+>", "\n", body))
    lines = [re.sub(r"\s+", " ", ln).strip() for ln in text.splitlines() if ln.strip()]

    # Group lines into readable chunks of ~3-5 lines each (around headings / bullet points)
    chunks = []
    current_group = []
    for ln in lines:
        current_group.append(ln)
        joined_len = sum(len(x) for x in current_group)
        if len(current_group) >= 4 or joined_len >= 260:
            chunks.append({
                "title": current_group[0][:100],
                "text": " — ".join(current_group),
                "source": "Google Doc (AI Book)"
            })
            current_group = []
    if current_group:
        chunks.append({
            "title": current_group[0][:100],
            "text": " — ".join(current_group),
            "source": "Google Doc (AI Book)"
        })
    return chunks, len(lines)


def perform_daily_knowledge_scan(force=False):
    ensure_db()
    cache = load_knowledge_cache()
    today_str = datetime.date.today().isoformat()

    if not force and cache.get("lastScannedDate") == today_str and cache.get("chunks"):
        # Still refresh dashboard summary quickly
        try:
            with open(DB_FILE, "r", encoding="utf-8") as f:
                db = json.load(f)
            cache["dashboardSummary"] = {
                "studentCount": len(db.get("students", [])),
                "materialsCount": len(db.get("materials", [])),
                "customFaqCount": len(db.get("customFaqs", [])),
                "notice": db.get("notice", "")
            }
            with open(KNOWLEDGE_FILE, "w", encoding="utf-8") as kf:
                json.dump(cache, kf, ensure_ascii=False, indent=2)
        except Exception:
            pass
        return cache

    # Scan Dashboard database.json
    dash_summary = {}
    try:
        with open(DB_FILE, "r", encoding="utf-8") as f:
            db = json.load(f)
        dash_summary = {
            "studentCount": len(db.get("students", [])),
            "materialsCount": len(db.get("materials", [])),
            "customFaqCount": len(db.get("customFaqs", [])),
            "notice": db.get("notice", "")
        }
    except Exception:
        pass

    # Scan Google Doc
    doc_status = "offline_cached"
    chunks = cache.get("chunks", [])
    line_count = cache.get("lineCount", 0)
    try:
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        req = urllib.request.Request(
            GOOGLE_DOC_MOBILE_URL,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
        )
        res = opener.open(req, timeout=15)
        mb_html = res.read().decode("utf-8", errors="replace")
        parsed_chunks, parsed_lines = extract_doc_chunks(mb_html)
        if parsed_chunks:
            chunks = parsed_chunks
            line_count = parsed_lines
            doc_status = "synced_online"
    except Exception as exc:
        doc_status = f"offline_cached ({type(exc).__name__})"

    new_cache = {
        "docUrl": GOOGLE_DOC_EDIT_URL,
        "lastScannedDate": today_str if doc_status == "synced_online" else cache.get("lastScannedDate", ""),
        "lastScannedIso": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "status": doc_status,
        "docTitle": "AI BOOK FOR PROFESSIONALS: BANKER",
        "lineCount": line_count,
        "chunkCount": len(chunks),
        "chunks": chunks,
        "dashboardSummary": dash_summary
    }
    tmp_kf = KNOWLEDGE_FILE + ".tmp"
    with open(tmp_kf, "w", encoding="utf-8") as f:
        json.dump(new_cache, f, ensure_ascii=False, indent=2)
    os.replace(tmp_kf, KNOWLEDGE_FILE)
    return new_cache


def daily_scan_worker():
    # Runs on startup and checks every 6 hours so at least once per day scan is guaranteed
    while True:
        try:
            perform_daily_knowledge_scan(force=False)
        except Exception:
            pass
        time.sleep(21600)


def is_virtual_ip(ip):
    if ip.startswith("127.") or ip.startswith("169.254.") or ip == "0.0.0.0":
        return True
    if ip.startswith("192.168.56.") or ip.startswith("192.168.99."):
        return True
    if ip.startswith("172."):
        try:
            second = int(ip.split(".")[1])
            if 16 <= second <= 31:
                return True
        except Exception:
            pass
    return False


def get_lan_ips():
    ips = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        if ip and not is_virtual_ip(ip):
            ips.append(ip)
    except Exception:
        pass

    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip = info[4][0]
            if ip and not is_virtual_ip(ip) and ip not in ips:
                ips.append(ip)
    except Exception:
        pass

    ips.sort(key=lambda x: (0 if x.startswith("192.168.") else 1, x))
    return ips


class PortablePortalHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        "": "application/octet-stream",
        ".html": "text/html; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".ico": "image/x-icon",
        ".woff2": "font/woff2",
        ".ttf": "font/ttf",
        ".pdf": "application/pdf"
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Service-Worker-Allowed", "/")
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/":
            self.path = "/index.html"
            return super().do_GET()

        if parsed.path == "/get-data":
            ensure_db()
            try:
                with open(DB_FILE, "r", encoding="utf-8") as f:
                    raw = f.read().strip() or "{}"
                data = json.loads(raw)
                for k, v in DEFAULT_DB.items():
                    if k not in data:
                        data[k] = v
            except Exception:
                data = dict(DEFAULT_DB)
            data["_dbVersion"] = get_file_mtime(DB_FILE)
            data["_htmlVersion"] = get_file_mtime(INDEX_FILE)
            payload = json.dumps(data, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return

        if parsed.path == "/get-knowledge":
            cache = load_knowledge_cache()
            payload = json.dumps(cache, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return

        if parsed.path == "/scan-knowledge":
            qs = urllib.parse.parse_qs(parsed.query)
            force = qs.get("force", ["0"])[0] == "1"
            cache = perform_daily_knowledge_scan(force=force)
            payload = json.dumps(cache, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return

        if parsed.path == "/server-info":
            port = self.server.server_address[1]
            ips = get_lan_ips()
            kcache = load_knowledge_cache()
            info = {
                "status": "online",
                "mode": "external-disk-server",
                "dbPath": DB_FILE,
                "port": port,
                "htmlVersion": get_file_mtime(INDEX_FILE),
                "dbVersion": get_file_mtime(DB_FILE),
                "knowledgeLastScanned": kcache.get("lastScannedIso", ""),
                "knowledgeChunks": len(kcache.get("chunks", [])),
                "localUrl": f"http://localhost:{port}/",
                "mobileUrls": [f"http://{ip}:{port}/" for ip in ips]
            }
            payload = json.dumps(info, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return

        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/save":
            ensure_db()
            length = int(self.headers.get("Content-Length", "0"))
            body = self.rfile.read(length).decode("utf-8")
            try:
                data = json.loads(body)
                data.pop("_dbVersion", None)
                data.pop("_htmlVersion", None)
                tmp_file = DB_FILE + ".tmp"
                with open(tmp_file, "w", encoding="utf-8") as f:
                    json.dump(data, f, ensure_ascii=False, indent=2)
                os.replace(tmp_file, DB_FILE)
                resp = json.dumps({
                    "status": "saved",
                    "dbPath": DB_FILE,
                    "dbVersion": get_file_mtime(DB_FILE)
                }).encode("utf-8")
                self.send_response(200)
            except Exception as exc:
                resp = json.dumps({"status": "error", "message": str(exc)}).encode("utf-8")
                self.send_response(400)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(resp)))
            self.end_headers()
            self.wfile.write(resp)
            return

        if parsed.path == "/scan-knowledge":
            cache = perform_daily_knowledge_scan(force=True)
            payload = json.dumps(cache, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return

        self.send_response(404)
        self.end_headers()


def run_server():
    ensure_db()
    t = threading.Thread(target=daily_scan_worker, daemon=True)
    t.start()

    ports = [8080, 8081, 8888, 9090]
    httpd = None
    chosen_port = None
    for port in ports:
        try:
            httpd = http.server.ThreadingHTTPServer(("0.0.0.0", port), PortablePortalHandler)
            chosen_port = port
            break
        except OSError:
            continue

    if httpd is None:
        print("ERROR: Could not bind any port (8080, 8081, 8888, 9090).")
        sys.exit(1)

    try:
        with open(PORT_FILE, "w", encoding="utf-8") as pf:
            pf.write(str(chosen_port))
    except Exception:
        pass

    ips = get_lan_ips()
    print("==========================================================")
    print("  ANWAR AI PORTAL - PORTABLE MULTI-DEVICE SERVER")
    print("==========================================================")
    print(f"  Storage File : {DB_FILE}")
    print(f"  PC URL       : http://localhost:{chosen_port}/")
    if ips:
        for ip in ips:
            print(f"  Mobile/Tab   : http://{ip}:{chosen_port}/")
    else:
        print("  Mobile/Tab   : Connect PC & Mobile/Tab to same Wi-Fi/Hotspot")
    print("==========================================================")
    print("  Daily Google Doc & Dashboard AI Knowledge Auto-Scan ON.")
    print("  Keep this window open while using PC, Mobile, or Tablet.")
    sys.stdout.flush()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        httpd.server_close()


if __name__ == "__main__":
    run_server()

"""Start the local StudyOS development server in your default browser."""
# ===== START 01. SERVER SETTINGS — START =====
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

HOST = "127.0.0.1"
PORT = 8765
ROOT = Path(__file__).resolve().parent
URL = f"http://{HOST}:{PORT}/"
# ===== START 01. SERVER SETTINGS — END =====

# ===== START 02. OPEN AND SERVE — START =====
# Prevent stale source files when switching to a newly extracted version.
class StudyOSHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript", ".wasm": "application/wasm"}

    def send_head(self):
        for header in ("If-Modified-Since", "If-None-Match"):
            if header in self.headers:
                del self.headers[header]
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

def main():
    handler = partial(StudyOSHandler, directory=str(ROOT))
    try:
        server = ThreadingHTTPServer((HOST, PORT), handler)
    except OSError as error:
        print(f"Could not start StudyOS on {URL}: {error}")
        print("Close any other StudyOS server window, then try again.")
        return 1
    with server:
        print(f"StudyOS is available at {URL}")
        print("Keep this window open while studying. Press Ctrl+C to stop.")
        webbrowser.open(URL)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nStudyOS server stopped. Saved browser data remains on this device.")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
# ===== START 02. OPEN AND SERVE — END =====

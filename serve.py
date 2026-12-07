from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlparse

game_file = Path(__file__).with_name("meridiano-estelar.html")

class GameHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.respond()
    def do_HEAD(self):
        self.respond(send_body=False)
    def respond(self, send_body=True):
        requested = urlparse(self.path).path
        if requested not in ("/", "/star-trek-empires.html", "/meridiano-estelar.html", "/download"):
            self.send_error(404)
            return
        content = game_file.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-cache")
        if requested == "/download":
            self.send_header("Content-Disposition", 'attachment; filename="star-trek-empires.html"')
        self.end_headers()
        if send_body:
            self.wfile.write(content)

if __name__ == "__main__":
    if "--lan" in sys.argv[1:]:
        command = ["node", str(game_file.with_name("lan-server.js"))]
        try:
            if os.name == "nt":
                sys.exit(subprocess.run(command).returncode)
            os.execvp(command[0], command)
        except KeyboardInterrupt:
            sys.exit(130)
        except FileNotFoundError:
            sys.exit("Instale Node.js 18 ou superior para iniciar o servidor LAN.")
    ThreadingHTTPServer(("0.0.0.0", 3000), GameHandler).serve_forever()

#!/usr/bin/env python3
"""Show the site on this computer at http://localhost:8000.

    python3 tools/serve.py

Python's own `http.server` cannot send part of a file, so with it a song
restarts whenever someone moves its slider. This one can, as GitHub Pages does.
"""
import functools
import http.server
import os
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent


class Handler(http.server.SimpleHTTPRequestHandler):
    left = None  # how much of the file is still to send, when only part was asked for

    def end_headers(self):
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def send_head(self):
        self.left = None
        asked = re.fullmatch(r'bytes=(\d+)-(\d*)', self.headers.get('Range', ''))
        path = self.translate_path(self.path)
        if not asked or not os.path.isfile(path):
            return super().send_head()
        size = os.path.getsize(path)
        first = int(asked[1])
        last = min(int(asked[2] or size - 1), size - 1)
        if first > last:
            self.send_response(416)
            self.send_header('Content-Range', f'bytes */{size}')
            self.send_header('Content-Length', '0')
            self.end_headers()
            return None
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Content-Range', f'bytes {first}-{last}/{size}')
        self.send_header('Content-Length', str(last - first + 1))
        self.end_headers()
        self.left = last - first + 1
        file = open(path, 'rb')
        file.seek(first)
        return file

    def copyfile(self, source, outputfile):
        if self.left is None:
            super().copyfile(source, outputfile)
            return
        while self.left > 0:
            part = source.read(min(65536, self.left))
            if not part:
                return
            outputfile.write(part)
            self.left -= len(part)

    def send_error(self, code, message=None, explain=None):
        """A missing address gets the site's own 404 page, as it does live."""
        if code != 404:
            super().send_error(code, message, explain)
            return
        page = (ROOT / '404.html').read_bytes()
        self.send_response(404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(page)))
        self.end_headers()
        self.wfile.write(page)


def main():
    try:
        server = http.server.ThreadingHTTPServer(('localhost', 8000), functools.partial(Handler, directory=str(ROOT)))
    except OSError:
        raise SystemExit('Port 8000 is in use. Is the site already running in another window?')
    print('http://localhost:8000 (press Control-C to stop)')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()

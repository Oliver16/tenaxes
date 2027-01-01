"""Internal HTTP entrypoint. The Next.js API supplies validated, routed answers."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import hmac
import json
import os
from d8_runtime import EDITIONS, VERSION, is_modular, score

class handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, obj):
        data = json.dumps(obj, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'private, no-store')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        key = os.environ.get('D8_SCORER_SECRET', '')
        if len(key) < 32 or not hmac.compare_digest(self.headers.get('Authorization','').encode(), ('Bearer '+key).encode()):
            return self.reply(403, {})
        try:
            size = int(self.headers.get('Content-Length','0'))
            if not 0 < size <= 131072 or self.headers.get_content_type() != 'application/json':
                return self.reply(400,{})
            obj = json.loads(self.rfile.read(size))
            if not isinstance(obj,dict) or obj.get('version') != VERSION:
                return self.reply(409,{})
            edition = obj.get('edition')
            if 'edition' in obj and (not isinstance(edition, str) or edition not in EDITIONS):
                return self.reply(409,{})
            if is_modular(edition):
                order_index = obj.get('orderIndex')
                if type(order_index) is not int or not 0 <= order_index < 128:
                    return self.reply(400,{})
            elif 'orderIndex' in obj:
                return self.reply(400,{})
            results = score(obj.get('answers'), edition=edition)
        except (ValueError, RecursionError):
            return self.reply(400,{})
        except Exception:
            return self.reply(500,{})
        self.reply(200,dict(version=VERSION,scores=results))

if __name__ == '__main__':
    HTTPServer(('127.0.0.1',int(os.getenv('D8_PORT','8891'))),handler).serve_forever()

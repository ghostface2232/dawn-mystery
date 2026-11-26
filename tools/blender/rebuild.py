"""Send the reproducible generator to the job's dedicated Blender process."""
import argparse
import json
import socket
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--host", default="127.0.0.1")
parser.add_argument("--port", type=int, default=9877)
args = parser.parse_args()
path = Path(__file__).resolve().with_name("deck3.py")
code = f"exec(compile({path.read_text()!r}, {str(path)!r}, 'exec'), {{'__file__': {str(path)!r}}})"
with socket.create_connection((args.host, args.port), timeout=180) as sock:
    sock.sendall(json.dumps({"type": "execute_code", "params": {"code": code}}).encode())
    data = b""
    while chunk := sock.recv(65536):
        data += chunk
        try:
            result = json.loads(data)
            break
        except json.JSONDecodeError:
            continue
if result["status"] != "success":
    raise RuntimeError(result.get("message",result))
print(path.parents[2]/"public/assets/deck3.glb")

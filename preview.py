#!/usr/bin/env python3
"""Local static preview only; no business backend or data upload service."""
import argparse,http.server,os
from pathlib import Path
parser=argparse.ArgumentParser(description='七彩慈善工作台本地预览');parser.add_argument('--port',type=int,default=5173);args=parser.parse_args()
os.chdir(Path(__file__).resolve().parent)
try:
 server=http.server.ThreadingHTTPServer(('127.0.0.1',args.port),http.server.SimpleHTTPRequestHandler)
except OSError as error:
 parser.exit(1,f'无法启动：{error}。可使用 python3 preview.py --port 5174 选择其他端口。\n')
print(f'预览地址：http://127.0.0.1:{args.port}/\n仅本机访问；Ctrl+C 停止。',flush=True)
try: server.serve_forever()
except KeyboardInterrupt: server.server_close()

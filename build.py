"""Baut index.html aus src/app.html, src/calc.js und src/config.js.  Aufruf: python3 build.py"""
from pathlib import Path
root = Path(__file__).parent
s = (root / "src/app.html").read_text(encoding="utf-8")
s = s.replace("/*CALC*/", (root / "src/calc.js").read_text(encoding="utf-8"))
s = s.replace("/*CONFIG*/", (root / "src/config.js").read_text(encoding="utf-8"))
s = s.replace("/*LOGO*/", (root / "src/logo.js").read_text(encoding="utf-8"))
import json
s = s.replace("/*PROMPT*/", "const PROMPT_V2 = " + json.dumps((root / "src/prompt_v2.txt").read_text(encoding="utf-8"), ensure_ascii=False).replace("<", "\\u003c") + ";")
(root / "index.html").write_text(s, encoding="utf-8")
print("index.html gebaut")

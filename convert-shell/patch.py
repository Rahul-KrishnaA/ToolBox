"""Inject the Toolbox theme + menu bar into the built converter's index.html."""
import re
import sys

page, bar_file = sys.argv[1], sys.argv[2]
with open(page, encoding="utf-8") as f:
    html = f.read()
with open(bar_file, encoding="utf-8") as f:
    bar = f.read()

# theme last, so it wins over the converter's own styles
html = html.replace("</head>", '<link rel="stylesheet" href="toolbox-theme.css">\n</head>', 1)
html = re.sub(r"(<body[^>]*>)", lambda m: m.group(1) + "\n" + bar, html, count=1)
html = re.sub(r"<title>.*?</title>", "<title>Convert Anything · Toolbox</title>", html, count=1, flags=re.S)
html = re.sub(r'<meta name="theme-color"[^>]*>', '<meta name="theme-color" content="#e4e4e4">', html, count=1)

with open(page, "w", encoding="utf-8") as f:
    f.write(html)
print("patched", page)

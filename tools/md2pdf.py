import re, sys, html, subprocess, os

def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
    t = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', r'<a href="\2">\1</a>', t)
    t = re.sub(r'(?<!\*)\*([^*]+)\*(?!\*)', r'<em>\1</em>', t)
    return t

def convert(md):
    lines = md.split('\n'); out, i, n = [], 0, len(lines)
    while i < n:
        s = lines[i].strip()
        if s.startswith('```'):
            i += 1; buf = []
            while i < n and not lines[i].strip().startswith('```'):
                buf.append(lines[i]); i += 1
            i += 1
            out.append('<pre><code>' + html.escape('\n'.join(buf)) + '</code></pre>'); continue
        if not s:
            i += 1; continue
        m = re.match(r'^(#{1,6})\s+(.*)$', s)
        if m:
            lvl = len(m.group(1)); out.append(f'<h{lvl}>{inline(m.group(2))}</h{lvl}>'); i += 1; continue
        if s.startswith('|'):
            rows = []
            while i < n and lines[i].strip().startswith('|'):
                rows.append(lines[i].strip()); i += 1
            cells = [[c.strip() for c in r.strip('|').split('|')] for r in rows]
            if len(cells) >= 2 and all(re.fullmatch(r':?-{2,}:?', c) for c in cells[1]):
                head, body = cells[0], cells[2:]
                t = ['<table><thead><tr>' + ''.join(f'<th>{inline(c)}</th>' for c in head) + '</tr></thead><tbody>']
                for r in body:
                    t.append('<tr>' + ''.join(f'<td>{inline(c)}</td>' for c in r) + '</tr>')
                t.append('</tbody></table>'); out.append('\n'.join(t))
            else:
                out.append('<p>' + '<br>'.join(inline(r) for r in rows) + '</p>')
            continue
        if re.match(r'^[-*]\s+', s):
            out.append('<ul>')
            while i < n and re.match(r'^[-*]\s+', lines[i].strip()):
                out.append('<li>' + inline(re.sub(r'^[-*]\s+', '', lines[i].strip())) + '</li>'); i += 1
            out.append('</ul>'); continue
        if re.match(r'^\d+\.\s+', s):
            out.append('<ol>')
            while i < n and re.match(r'^\d+\.\s+', lines[i].strip()):
                out.append('<li>' + inline(re.sub(r'^\d+\.\s+', '', lines[i].strip())) + '</li>'); i += 1
            out.append('</ol>'); continue
        if s in ('---', '***'):
            out.append('<hr>'); i += 1; continue
        buf = [s]; i += 1
        while i < n and lines[i].strip() and not re.match(r'^(#{1,6}\s|```|\||[-*]\s|\d+\.\s|---)', lines[i].strip()):
            buf.append(lines[i].strip()); i += 1
        out.append('<p>' + ' '.join(inline(x) for x in buf) + '</p>')
    return '\n'.join(out)

CSS = """
@page { size: A4; margin: 18mm 16mm; @bottom-center { content: counter(page); font-size: 8pt; color: #666; } }
body { font-family: 'DejaVu Sans', Arial, sans-serif; font-size: 9.5pt; line-height: 1.45; color: #111; }
h1 { font-size: 20pt; border-bottom: 2px solid #1f4e5f; padding-bottom: 6px; }
h2 { font-size: 14pt; margin-top: 18px; color: #1f4e5f; border-bottom: 1px solid #ccc; padding-bottom: 3px; }
h3 { font-size: 11.5pt; margin-top: 14px; color: #333; }
h4 { font-size: 10pt; }
table { border-collapse: collapse; width: 100%; margin: 8px 0 12px; font-size: 8.4pt; }
th, td { border: 1px solid #bbb; padding: 3px 5px; text-align: left; vertical-align: top; }
th { background: #e8eef1; }
code { font-family: 'DejaVu Sans Mono', monospace; font-size: 8pt; background: #f2f2f2; padding: 0 2px; }
pre { background: #f6f8fa; border: 1px solid #ddd; padding: 7px; white-space: pre-wrap; word-break: break-word; font-size: 7.6pt; line-height: 1.3; }
pre code { background: none; padding: 0; }
hr { border: none; border-top: 1px solid #ccc; margin: 12px 0; }
ul, ol { margin: 4px 0 8px 18px; }
li { margin: 2px 0; }
p { margin: 5px 0; }
a { color: #1f4e5f; text-decoration: none; }
"""

def build(src, dst):
    body = convert(open(src, encoding='utf-8').read())
    html_doc = f"<!doctype html><html lang='pt-BR'><head><meta charset='utf-8'><style>{CSS}</style></head><body>{body}</body></html>"
    tmp = '/tmp/opencode/_render.html'
    os.makedirs('/tmp/opencode', exist_ok=True)
    open(tmp, 'w', encoding='utf-8').write(html_doc)
    subprocess.run(['google-chrome', '--headless', '--disable-gpu', '--no-sandbox',
        '--no-pdf-header-footer', '--virtual-time-budget=3000',
        f'--print-to-pdf={dst}', f'file://{tmp}'], check=True,
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(dst, os.path.getsize(dst))

if __name__ == '__main__':
    build(sys.argv[1], sys.argv[2])

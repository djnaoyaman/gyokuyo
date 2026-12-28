"""Run the existing normalization only in an isolated copy of the approved public edition."""
from pathlib import Path
assert Path.cwd().parent.name.startswith('mina-rebuild-') and Path.cwd().name in ('1','2')
assert not Path('.git').exists() and Path('docs').resolve().parent==Path.cwd()
# Pinned public workflow body
from pathlib import Path
import re
pages = sorted(Path('docs').rglob('*.html'))
assert pages
old = b'<meta name="robots" content="noindex,nofollow,noarchive">'
new = b'<meta name="robots" content="index,follow">'
changed = 0
for p in pages:
    data = p.read_bytes()
    updated = data.replace(old,new)
    if p == Path('docs/index.html'):
        updated = updated.replace('制作・校正用のプレビュー｜未公開'.encode(), '暫定公開・校正中｜未校了'.encode())
    assert new in updated, str(p)
    assert not re.search(rb'<meta[^>]+name=["\']robots["\'][^>]+noindex',updated,re.I), str(p)
    if updated != data:
        p.write_bytes(updated)
        changed += 1
print(f'Checked {len(pages)} public HTML pages; changed {changed}')

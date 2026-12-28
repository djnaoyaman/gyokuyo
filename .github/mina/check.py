"""Read the public edition only. Reject loss of an episode, rating, anchor or disclosure."""
import json,os,re,sys
from pathlib import Path
from risk import tree, read, Page, TRACK
here=Path(__file__).resolve().parent
cfg=json.loads((here/'publication.json').read_text())
base_url=cfg['site_url']
plan=json.loads((Path(os.environ['RUNNER_TEMP'])/'mina-risk.json').read_text())
level=plan['level']
assert str(level)==sys.argv[1] and level in range(1,5) and not plan['errors']
base=plan['base']
old,now=tree(base),tree('HEAD')
assert not old.keys()-now.keys(),'File removed'
for p in ['.github/workflows/normalize-public-indexing.yml','.github/workflows/verify-live.yml','docs/robots.txt']:
    assert old[p]==now[p],('Separate review required',p)
wf=Path('.github/workflows/normalize-public-indexing.yml').read_text()
script=wf.split("python3 - <<'PY'\n")[1].split('\n          PY')[0]
assert re.sub('^          ','',script,flags=re.M)+'\n'==(here/'normalize.py').read_text().split('# Pinned public workflow body\n',1)[1]
for p in now.keys()-old.keys():
    assert p.startswith('.github/') or re.fullmatch(r'docs/(episodes/[0-9]{3,6}\.html|assets/[\w.-]+\.(?:webp|js|css|svg|png|jpe?g))',p),('Unexpected handoff path',p)
def catalog(ref,files):
    ids=re.findall(r'href="episodes/(\d+)\.html"',read(ref,'docs/index.html').decode())
    assert len(ids)==len(set(ids))>=7193
    assert [int(k) for k in ids]==list(range(1,len(ids)+1)),'Contents sequence'
    assert {f'docs/episodes/{k}.html' for k in ids}=={x for x in files if x.startswith('docs/episodes/') and x.endswith('.html')}
    ratings=json.loads(read(ref,'docs/assets/importance.json'))['ratings']
    assert ratings.keys()<=set(ids) and len(ratings)>=7003
    assert all(type(v['stars']) is int and 1<=v['stars']<=5 for v in ratings.values())
    return ids,ratings
def preserve(before,after):
    ids,stars=before
    new,ratings=after
    assert ids==new[:len(ids)] and stars.keys()<=ratings.keys(),'Lost episode or rating'
def fixed_ids(s):
    return set(re.findall(r'\bid="((?:translation|note|original)-\d+)"',s))
def anchors(old,new):
    assert fixed_ids(old)<=fixed_ids(new),'Paragraph anchor removed'
def exercise():
    for test in (lambda:preserve((['001'],{}),([],{})),
                 lambda:preserve((['001'],{'001':1}),(['001'],{})),
                 lambda:anchors('<p id="translation-001">','<p>')):
        try:test()
        except AssertionError:continue
        raise RuntimeError('Injected loss went undetected')
    print('Rejected injected episode, rating and anchor loss')
exercise()
start=catalog(base,old)
end=catalog('HEAD',now)
preserve(start,end)
paths={p[5:] for p in now if p.startswith('docs/')}
previous={p[5:] for p in old if p.startswith('docs/')}
def css_refs(s,p,paths):
    page=Page('')
    page.refs=[v for v in re.findall(r"""url\(\s*['"]?([^)'"\s]+)""",s) if not v.startswith(('data:','#'))]
    return page.missing(p,base_url,paths)
def check_doc(rel):
    p='docs/'+rel
    raw=Path(p).read_text(encoding='utf-8-sig')
    changed=old.get(p)!=now[p]
    prev=read(base,p).decode('utf-8-sig') if changed and p in old else ''
    assert raw.strip() and not TRACK.search(raw),('Unexpected measurement',p)
    if changed or level==4:
        assert not re.search(r'gyokuyo-work|file://|/mnt/data/|/workspace/|/home/runner/|/private/|/drafts/|/preview/|/raw-scans/',raw,re.I),('Non-public reference',p)
    if p.endswith('.html'):
        cur=Page(raw)
        assert cur.canon==[base_url+('' if rel=='index.html' else rel)],('Canonical',p)
        if prev:
            prior=Page(prev)
            assert cur.robots==prior.robots and cur.private()==prior.private(),('Robots policy changed',p)
            anchors(prev,raw)
            assert not cur.missing(rel,base_url,paths)-prior.missing(rel,base_url,previous),p
            assert not (cur.fragments-cur.targets)-(prior.fragments-prior.targets),p
        elif changed:
            assert cur.robots==['index,follow'] and not cur.private()
            assert not cur.missing(rel,base_url,paths) and not cur.fragments-cur.targets,p
        else:
            missing=cur.missing(rel,base_url,paths)
            if missing:print('::warning::Pre-existing local reference in '+p)
        if rel.startswith('episodes/'):
            key=Path(p).stem
            assert 'translation' in cur.targets and f'data-episode="{key}"' in raw,p
            assert '未校了' in raw or (not changed or (prev and '未校了' not in prev)),('Disclosure',p)
            assert f'第{int(key)}話' in raw,p
    if changed:
        assert not css_refs(raw,rel,paths)-css_refs(prev,rel,previous),p
for rel in sorted(paths):
    if rel.endswith(('.html','.js','.css','.svg')) and (level==4 or old.get('docs/'+rel)!=now['docs/'+rel]):
        check_doc(rel)
if plan['images']:
    from PIL import Image
    for p in plan['images']:
        with Image.open(p) as im:im.verify()
        with Image.open(p) as im:im.load()
print('Protected public episodes:',len(end[0]),'ratings:',len(end[1]))

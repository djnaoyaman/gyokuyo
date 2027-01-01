"""Render local release files at their canonical URLs, with external traffic blocked."""
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit,unquote,quote
from pathlib import Path
import json,os
from risk import tree,HTML
cfg=json.loads(Path(__file__).with_name('publication.json').read_text())
plan=json.loads((Path(os.environ['RUNNER_TEMP'])/'mina-risk.json').read_text())
root=Path(cfg['public_root']).resolve()
prefix=cfg['site_url']
site=urlsplit(prefix)
def serve(route):
    u=urlsplit(route.request.url)
    if u.netloc!=site.netloc or not u.path.startswith(site.path):
        return route.abort()
    file=(root/unquote(u.path[len(site.path):])).resolve()
    if file.is_dir():file=file/'index.html'
    if not file.is_relative_to(root) or not file.is_file():return route.fulfill(status=404,body='Missing')
    if route.request.resource_type=='media':
        return route.fulfill(status=204,body='')
    route.fulfill(path=file)
def controls(page):
    assert page.locator('#gy-query').is_visible() and page.locator('#gy-year').is_visible()
    assert not page.locator('#gy-results').is_visible()
    catalog=page.locator('#gy-full-index ol li a')
    q=page.locator('#gy-query')
    q.fill('第1話')
    page.locator('.gy-search button').click()
    assert page.locator('.gy-result-list a').count()==1
    assert page.locator('.gy-result-list a[href="episodes/001.html"]').count()==1
    # Compare year-filter totals with the actual current catalogue, not fixed historical counts.
    selected_year=page.locator('#gy-year option').nth(2).get_attribute('value')
    expected_year=catalog.locator('.slot').evaluate_all('(slots,year)=>slots.filter(s=>s.textContent.endsWith("（"+year+"年、旧暦）")).length',selected_year)
    page.locator('#gy-year').select_option(selected_year)
    assert page.locator('#gy-count').inner_text()==f'該当 {expected_year:,}話'
    page.locator('.gy-result-head button').click()
    assert not page.locator('#gy-results').is_visible()
    page.locator('#gy-full-index summary').click()
    sel='.gy-rating-controls button'
    page.locator(sel).first.wait_for(timeout=30000)
    rows='.contents ol li:not([hidden]) a[href*="/episodes/"]'
    total=page.locator(rows).count()
    assert total>=7193,total
    expected=sum(r['stars']==5 for r in json.loads((root/'assets/importance.json').read_text())['ratings'].values())
    page.locator(sel).nth(3).click()
    assert page.locator(rows).count()==expected and expected>0
    page.locator(sel).first.click()
    assert page.locator(rows).count()==total
    response=page.goto(prefix+'episodes/001.html',wait_until='load',timeout=30000)
    assert response.ok
    page.locator('.gy-rating-article').wait_for(state='attached')
    button=page.locator('.bookmark[data-episode="001"] button')
    button.click()
    assert button.get_attribute('aria-pressed')=='true'
    page.goto(prefix,wait_until='domcontentloaded',timeout=30000)
    page.locator('.saved a[href="episodes/001.html"]').click(timeout=30000)
    page.wait_for_url(prefix+'episodes/001.html')
    assert button.get_attribute('aria-pressed')=='true'
    button.click()
    assert button.get_attribute('aria-pressed')=='false'
    print('Ratings and saved bookmark round trip',total,expected)
    page.goto(prefix,wait_until='load',timeout=30000)
pages=set(['index.html']+cfg['samples'])
for p in plan['html']:
    path=Path(p).resolve()
    if path.is_relative_to(root) and path.suffix.lower() in HTML:
        rel=path.relative_to(root)
        if rel.parts[0] not in cfg['exclude'] and not any(k.startswith('.') for k in rel.parts):
            pages.add(rel.as_posix())
with sync_playwright() as pw:
    for engine,width in [(pw.chromium,1366),(pw.webkit,390)]:
        browser=engine.launch()
        ctx=browser.new_context(viewport={'width':width,'height':860},service_workers='block',reduced_motion='reduce')
        ctx.route('**/*',serve)
        page=ctx.new_page()
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        for p in sorted(pages):
            url=prefix+quote(p.removesuffix('index.html') if Path(p).name=='index.html' else p)
            response=page.goto(url,wait_until='load',timeout=45000)
            assert response and response.ok,(p,response)
            if p=='index.html':controls(page)
            if p.startswith('episodes/'):
                assert page.locator('#translation').count()==1
                assert page.locator('.bookmark button').is_visible()
            assert page.title().strip() and page.locator('body').count(),p
            if p=='index.html' or p in cfg['samples']:
                assert page.locator('body').inner_text().strip(),p
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'),('overflow',width,p)
            assert not errors,(p,errors)
        print(engine.name,width,len(pages),'OK',flush=True)
        browser.close()

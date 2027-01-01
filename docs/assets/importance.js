/* Gyokuyo's homepage is a presentation of the existing, independently updated catalogue. */
;(() => {
  'use strict';
  const cover=document.querySelector('.series-cover'), contents=document.querySelector('.contents'), ol=contents?.querySelector(':scope > ol');
  if(!cover||!ol)return;
  const $=(s,root=document)=>root.querySelector(s);
  const add=(tag,cls='',value='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value)n.textContent=value;return n};
  const norm=s=>s.normalize('NFKC').replace(/[\s　]/g,'').replaceAll('條','条').replaceAll('應','応').replaceAll('實','実').replaceAll('攝','摂').replaceAll('曆','暦').toLowerCase();
  const nums=['','一','二','三','四','五','六','七','八','九','十'];
  const kan=n=>n<=10?nums[n]:(n<20?'':nums[Math.floor(n/10)])+'十'+nums[n%10];
  const rows=Array.from(ol.children).flatMap(li=>{
    const a=$('a[href^="episodes/"]',li),id=a?.getAttribute('href')?.match(/^episodes\/(\d+)\.html$/)?.[1];
    if(!id)return [];
    const date=$('.slot',a)?.textContent.trim()||'',year=Number(date.match(/（(\d{4})年、旧暦）$/)?.[1]||0);
    const dt=date.replace(/（\d{4}年、旧暦）$/,''),title=$('strong',a)?.textContent.trim()||'';
    return [{id,n:Number(id),href:a.getAttribute('href'),date,year,dt:norm(dt),name:norm(title),title,mo:dt.match(/閏?[正一二三四五六七八九十]+月/)?.[0]||'',status:$('small',a)?.textContent.trim()||''}];
  });
  if(!rows.length)return;
  const ys=rows.map(r=>r.year).filter(Boolean);
  const years=Array.from({length:Math.max(...ys)-Math.min(...ys)+1},(_,i)=>Math.min(...ys)+i);
  const normalDate=s=>s.replace(/(\d{1,2})([年月日])/g,(a,num,k,pos)=>{if((pos>0&&/\d/.test(s[pos-1]))||num>31||num<1)return a;return (+num===1&&k==='年'?'元':+num===1&&k==='月'?'正':kan(+num))+k}).replace(/(^|[^十])一月/g,'$1正月').replace(/^([^\d年月日]{2})一年/,'$1元年');
  function criterion(raw){
    let s=norm(raw);if(!s)return ()=>true;
    if(/^\d{4}年?$/.test(s)&&years.includes(parseInt(s)))return r=>r.year===parseInt(s);
    if(/^第?\d+話?$/.test(s))return r=>r.n===Number(s.replace(/\D/g,''));
    const ys=s.match(/^(\d{4})年/);if(ys)s=s.slice(5);
    const d=normalDate(s),moon=d.match(/閏?[正一二三四五六七八九十]+月/)?.[0],day=d.match(/([一二三四五六七八九十]+)日/)?.[0];
    return r=>{
      if(ys&&r.year!==+ys[1])return false;if(!s)return true;
      if(r.dt===d||(!moon&&!day&&r.name.includes(s)))return true;
      if(moon&&r.mo!==moon)return false;
      if(day&&r.dt.match(/([一二三四五六七八九十]+)日/)?.[0]!==day)return false;
      const a=r.dt.replace(/（?(?:暫定|日付暫定)）?/g,'').replace(/[()]/g,''),clean=d.replace(/[()]/g,'');
      if(moon&&clean.includes('年')){const era=clean.slice(0,clean.indexOf('年')+1);return a.includes(era)&&a.includes(clean.slice(era.length))}
      return a.includes(clean)||r.dt.includes(d);
    };
  }
  document.body.classList.add('gy-home');
  const header=$('.masthead-inner > a');if(header)header.textContent='現代語訳・史料閲覧';
  const mastNav=$('.masthead nav'), aboutLink=add('a','','凡例');aboutLink.href='#gy-about';
  if(mastNav)mastNav.replaceChildren(aboutLink);
  const series=$('.series-note',cover);if(series)series.textContent='九条兼実の日記';
  cover.append(add('p','gy-range','長寛二年（1164）― 正治二年（1200）'));

  const find=add('section','gy-find'), title=add('h2');
  const label=add('label','','目次を検索する');label.htmlFor='gy-query';title.append(label);
  const form=add('form','gy-search');form.setAttribute('role','search');
  const input=add('input');input.type='search';input.id='gy-query';input.placeholder='見出し・日付・話番号';input.autocomplete='off';
  const submit=add('button','','検索');submit.type='submit';form.append(input,submit);
  const examples=add('p','gy-examples','例　');for(const example of ['清盛','治承三年','第312話']){
    const button=add('button','',example);button.type='button';button.onclick=()=>{input.value=example;year.value='';show()};examples.append(button);
  }
  find.append(title,form,examples);
  const read=add('nav','gy-read');read.setAttribute('aria-label','読む');
  const first=add('a','gy-entry','第1話から読む');first.href=rows[0].href;
  const year=add('select','gy-entry');year.id='gy-year';year.setAttribute('aria-label','年代別目次');
  year.add(new Option('年代別目次',''));year.add(new Option('全話の目次','all'));
  for(const y of years)year.add(new Option(y+'年',String(y)));
  read.append(first,year);cover.after(find,read);

  const results=add('section','gy-results');results.id='gy-results';results.hidden=true;
  const head=add('div','gy-result-head'), count=add('h2');count.id='gy-count';count.tabIndex=-1;count.setAttribute('aria-live','polite');
  const close=add('button','','閉じる');close.type='button';head.append(count,close);
  const list=add('ol','gy-result-list'), pager=add('nav','gy-pager');
  pager.setAttribute('aria-label','検索結果のページ');const prev=add('button','','前へ'),number=add('span'),next=add('button','','次へ');
  prev.type=next.type='button';pager.append(prev,number,next);results.append(head,list,pager);read.after(results);
  let hits=[],page=0,limit=30;
  function show(){
    const query=input.value.trim(), tests=query.split(/\s+/).filter(Boolean).map(criterion);
    hits=rows.filter(r=>(!year.value||year.value==='all'||r.year===Number(year.value))&&tests.every(fn=>fn(r)));
    page=0;details.open=false;results.hidden=false;paint();count.focus();
  }
  function paint(){
    count.textContent='該当 '+hits.length.toLocaleString('ja-JP')+'話';
    list.replaceChildren();
    for(const r of hits.slice(page*limit,(page+1)*limit)){
      const item=add('li'),a=add('a');a.href=r.href;
      a.append(add('small','gy-date',r.date+'　 第'+r.id+'話'),add('strong','',r.title));
      if(r.status)a.append(add('small','gy-status',r.status));
      item.append(a);list.append(item);
    }
    if(!hits.length)list.append(add('li','gy-empty','現在の目次には該当する記事がありません。'));
    pager.hidden=hits.length<=limit;number.textContent=(page+1)+' / '+Math.max(1,Math.ceil(hits.length/limit));
    prev.disabled=page===0;next.disabled=(page+1)*limit>=hits.length;
  }
  form.addEventListener('submit',e=>{e.preventDefault();year.value='';show()});
  year.addEventListener('change',()=>{input.value='';if(year.value)show();else results.hidden=true});
  close.onclick=()=>{results.hidden=true;input.value='';year.value='';input.focus()};
  prev.onclick=()=>{if(page>0){page--;paint();count.focus()}};
  next.onclick=()=>{if((page+1)*limit<hits.length){page++;paint();count.focus()}};

  // Keep every original catalogue link, rating filter, bookmark and fallback reader path.
  const details=add('details','gy-full-index');details.id='gy-full-index';
  details.append(add('summary','','全話の目次・重要度'));
  const oldTitle=$(':scope > h2',contents);if(oldTitle)details.append(oldTitle);
  details.append(ol);contents.append(details);
  if(new URL(location.href).searchParams.has('importance'))details.open=true;
  // The existing rating loader still inserts its panel after the original h2.
  const footer=$('body > footer');
  if(footer){
    const status=$('body > .preview');if(status){status.textContent=rows.length.toLocaleString('ja-JP')+'話収載　暫定公開・未校了';footer.prepend(status)}
    const edition=add('p','gy-edition','国書刊行会版『玉葉』');
    if(status)status.after(edition);else footer.prepend(edition);
    const about=add('details','gy-about');about.id='gy-about';about.append(add('summary','','収載範囲と凡例'),add('p','','記事の区切りと収載範囲は照合中です。検索は見出し・日付・話番号を対象とします。各話の訳の状態と出典は本文をご覧ください。'));
    for(const a of Array.from(footer.querySelectorAll(':scope > a'))){const link=add('p');link.append(a);about.append(link)}
    footer.append(about);aboutLink.addEventListener('click',()=>{about.open=true});
  }
})();

'use strict';
(async()=>{const script=document.currentScript;if(!script)return;const base=new URL('.',script.src);let ratings;try{const res=await fetch(new URL('importance.json',base));if(!res.ok)return;ratings=(await res.json()).ratings}catch{return}if(!ratings)return;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const label=r=>r&&Number.isInteger(r.stars)&&r.stars>=1&&r.stars<=5?'★'.repeat(r.stars)+'☆'.repeat(5-r.stars):'未評価';
const valid=r=>r&&Number.isInteger(r.stars)&&r.stars>=1&&r.stars<=5;
const star=r=>{const n=el('span','gy-rating-stars',label(r));n.setAttribute('aria-label',valid(r)?'重要度 '+r.stars+' / 5、暫定評価':'未評価');if(valid(r))n.title=r.reason||'';return n};
const style=el('style');style.textContent='.gy-rating-stars{font-size:.85rem;letter-spacing:.08em;color:#333;white-space:nowrap}.gy-rating-panel{border-bottom:1px solid var(--rule,#bbb);padding:0 0 .85rem;margin-bottom:1rem}.gy-rating-panel button{font:inherit;font-size:.85rem;min-height:44px;background:transparent;color:inherit;border:1px solid #777;padding:.3rem .6rem;cursor:pointer}.gy-rating-panel button[aria-pressed=true]{background:#222;color:#fff}.gy-rating-controls{display:flex;flex-wrap:wrap;gap:.4rem}.gy-rating-count,.gy-rating-reason{font-size:.85rem!important;color:var(--muted,#555)}.contents li a>.gy-rating-stars{grid-column:2}.gy-rating-article{margin:.7rem auto;max-width:44rem;font-size:.9rem}.gy-rating-nav{display:flex;flex-wrap:wrap;gap:.65rem;justify-content:center;margin:1rem 0}.gy-rating-nav a{padding:.3rem}';document.head.append(style);
const rows=[...document.querySelectorAll('.contents ol li')];const entries=rows.map(li=>{const a=li.querySelector('a[href^="episodes/"]');const id=a?.getAttribute('href')?.match(/episodes\/(\d+)\.html$/)?.[1];if(!id)return null;const r=ratings[id];a.append(star(r));return{li,id,r}}).filter(Boolean);
const contents=document.querySelector('.contents');if(contents&&entries.length){const panel=el('div','gy-rating-panel');panel.append(el('p','gy-rating-reason','読書案内の暫定評価。史料自体の価値ではありません。未評価の話も順次評価します。'));const controls=el('div','gy-rating-controls');const count=el('p','gy-rating-count');count.setAttribute('aria-live','polite');const opts=[['all','全話'],['3','★★★以上'],['4','★★★★以上'],['5','★★★★★'],['unrated','未評価']];let active=new URL(location.href).searchParams.get('importance')||'all';if(!opts.some(o=>o[0]===active))active='all';const buttons=[];function render(){let n=0;for(const e of entries){const show=active==='all'||(active==='unrated'?!valid(e.r):valid(e.r)&&e.r.stars>=Number(active));e.li.hidden=!show;if(show)n++;const a=e.li.querySelector('a');const url=new URL(a.href);if(['3','4','5'].includes(active))url.searchParams.set('importance',active);else url.searchParams.delete('importance');a.href=url.href}for(const li of rows.filter(x=>x.classList.contains('chapter'))){let next=li.nextElementSibling,show=false;while(next&&!next.classList.contains('chapter')){if(!next.hidden)show=true;next=next.nextElementSibling}li.hidden=!show}for(const [b,v] of buttons)b.setAttribute('aria-pressed',String(v===active));count.textContent=n+' / '+entries.length+'話表示・評価済み '+entries.filter(e=>valid(e.r)).length+'話'}for(const [v,t] of opts){const b=el('button','',t);b.type='button';b.addEventListener('click',()=>{active=v;render()});buttons.push([b,v]);controls.append(b)}panel.append(controls,count);contents.querySelector('h2')?.after(panel);render()}
const id=document.querySelector('.bookmark')?.dataset.episode;if(id){const header=document.querySelector('.title-leaf');const r=ratings[id];if(header){const p=el('div','gy-rating-article');p.append(star(r));p.append(el('div','gy-rating-reason',valid(r)?'暫定評価　'+r.reason:'編集評価は準備中です。'));header.append(p)}const min=Number(new URL(location.href).searchParams.get('importance'));if([3,4,5].includes(min)){const ids=Object.keys(ratings).filter(k=>valid(ratings[k])&&ratings[k].stars>=min).sort((a,b)=>Number(a)-Number(b));const nav=el('nav','gy-rating-nav');nav.setAttribute('aria-label','重要話ダイジェスト');const mk=(href,t)=>{const a=el('a','',t);a.href=href;return a};const prev=ids.filter(k=>Number(k)<Number(id)).pop(),next=ids.find(k=>Number(k)>Number(id));if(prev)nav.append(mk(prev+'.html?importance='+min,'前の重要話'));nav.append(mk('../index.html?importance='+min,'重要話目次'));if(next)nav.append(mk(next+'.html?importance='+min,'次の重要話'));document.querySelector('.pager')?.before(nav)}}})();

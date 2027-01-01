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

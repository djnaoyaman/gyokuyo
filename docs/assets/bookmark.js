'use strict';
(() => {
  const prefix='kuranpo:gyokuyo:v1:', bookmarksKey=prefix+'bookmarks', resumeKey=prefix+'resume';
  const panel=document.querySelector('.bookmark'), state=document.querySelector('.reading-state');
  const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k))??fallback;}catch{return fallback;}};
  const validId=id=>typeof id==='string'&&/^[0-9]{3,6}$/.test(id);
  const raw=read(bookmarksKey,[]);
  let stored=Array.isArray(raw)?[...new Set(raw.filter(validId))]:[];
  let storageOk=true;
  try{localStorage.getItem(prefix+'check');}catch{storageOk=false;}
  const findLink=id=>validId(id)?document.querySelector(`.contents li a[href="episodes/${id}.html"]`):null;
  if(state&&storageOk){
    const resume=read(resumeKey,null), base=findLink(resume?.id);
    if(base){
      const p=state.querySelector('.continue'), a=p.querySelector('a');
      const paragraph=typeof resume.paragraph==='string'&&/^translation-[0-9]{3,}$/.test(resume.paragraph)?'#'+resume.paragraph:'';
      a.href=base.getAttribute('href')+paragraph;
      a.textContent='続きから読む：第'+Number(resume.id)+'話';p.hidden=false;state.hidden=false;
    }
    const list=state.querySelector('.saved');
    for(const id of stored){
      const base=findLink(id);
      if(!base)continue;
      const item=document.createElement('li'),a=document.createElement('a');
      a.href=base.getAttribute('href');a.textContent='しおり：第'+Number(id)+'話';
      item.append(a);list.append(item);
    }
    if(list.childElementCount){list.hidden=false;state.hidden=false;}
  }
  if(!panel||!storageOk||!validId(panel.dataset.episode))return;
  const id=panel.dataset.episode,button=panel.querySelector('button'),status=panel.querySelector('[role="status"]');
  function render(){
    button.textContent=stored.includes(id)?'しおりを外す':'この話にしおり';
    button.setAttribute('aria-pressed',String(stored.includes(id)));
  }
  button.addEventListener('click',()=>{
    const previous=stored.includes(id);
    const update=previous?stored.filter(value=>value!==id):[id,...stored];
    try{
      localStorage.setItem(bookmarksKey,JSON.stringify(update));stored=update;
      status.textContent=previous?'しおりを外しました。':'このブラウザにしおりを保存しました。';
      render();
    }catch{status.textContent='このブラウザではしおりを保存できません。';}
  });
  render();button.hidden=false;
  const section=document.querySelector('#translation');
  const paragraphs=section?[...section.querySelectorAll('p[id]')]:[];
  function savePosition(){
    let paragraph='';
    for(const p of paragraphs){
      if(p.getBoundingClientRect().top>innerHeight*.35)break;
      paragraph=p.id;
    }
    try{localStorage.setItem(resumeKey,JSON.stringify({id,paragraph}));}catch{}
  }
  let pending=false;
  window.addEventListener('scroll',()=>{
    if(pending)return;
    pending=true;
    setTimeout(()=>{pending=false;savePosition();},180);
  },{passive:true});
  window.addEventListener('pagehide',savePosition);
  savePosition();
})();

;(() => {
  const script=document.currentScript;
  if(!script)return;
  const src=new URL('importance.js',script.src).href;
  if(Array.from(document.scripts).some(tag=>tag.src===src))return;
  const ratings=document.createElement('script');
  ratings.src=src;
  ratings.defer=true;
  document.head.append(ratings);
})();

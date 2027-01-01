'use strict';

// Keep links to individual studies usable after switching to inline summaries.
const contact=document.getElementById('contacts');
function reveal(){
  const target=document.getElementById(location.hash.slice(1));
  if(target instanceof HTMLDetailsElement)target.open=true;
  if(target===contact&&!contact.open)contact.showModal();
}
reveal();
window.addEventListener('hashchange',reveal);
window.addEventListener('popstate',reveal);
for(const study of document.querySelectorAll('.study')){
  study.addEventListener('toggle',()=>{
    const url=new URL(location.href);
    if(study.open)url.hash=study.id;
    else if(url.hash==='#'+study.id)url.hash='';
    else return;
    history.replaceState(history.state,'',url);
  });
}
document.querySelector('[data-dialog="contacts"]').onclick=()=>contact.showModal();
contact.querySelector('.dismiss').onclick=()=>contact.close();
contact.addEventListener('click',event=>{
  if(event.target!==contact)return;
  const r=contact.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)contact.close();
});
contact.addEventListener('close',()=>{
  if(location.hash==='#contacts')history.replaceState(history.state,'',location.pathname+location.search);
});

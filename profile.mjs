import {options,matches} from './catalog-data.mjs';
// Preserve bookmarks to the earlier engineering studies after the career rebuild.
const legacy={"#routing-cost":"engineering/#routing-cost","#career":"#work","#results":"work/jpmorgan-chase/"};
if((location.pathname==='/'||location.pathname==='/index.html')&&legacy[location.hash])location.replace(legacy[location.hash]);
const section=document.querySelector('.catalog');
if(section){
 const revealCatalog=()=>{if(location.hash==='#projects'&&section.tagName==='DETAILS')section.open=true;};
 revealCatalog();window.addEventListener('hashchange',revealCatalog);
 const rows=[...section.querySelectorAll('.repo-grid li')];
 const filter=section.querySelector('.filter');
 const select=choice=>{
  let count=0;
  for(const row of rows){row.hidden=!matches(row.dataset.technologies,choice);if(!row.hidden)count++}
  for(const button of filter.children)button.setAttribute('aria-pressed',String(button.textContent===choice));
  section.querySelector('.count').textContent=count+' engineering '+(count===1?'component':'components')+(choice==='All'?'':' using '+choice);
 };
 for(const option of options){
  const button=document.createElement('button');
  button.type='button';button.textContent=option;
  button.addEventListener('click',()=>select(option));filter.append(button);
 }
 select('All');
}


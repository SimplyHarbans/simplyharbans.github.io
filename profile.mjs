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

// Keep the desktop index expanded. Native disclosure and anchors work without JS.
const contents = document.querySelector('.case-contents');
if (contents) {
  const compact = window.matchMedia('(max-width: 800px)');
  if (!compact.matches) contents.open = true;
  compact.addEventListener('change', () => {
    if (!compact.matches || !contents.contains(document.activeElement)) {
      contents.open = !compact.matches;
    }
  });
  contents.addEventListener('keydown', event => {
    if (event.key === 'Escape' && contents.open) {
      contents.open = false;
      contents.querySelector('summary').focus();
    }
  });
}


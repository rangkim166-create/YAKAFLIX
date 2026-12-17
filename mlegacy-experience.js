/* MlegacyTV-style discovery shelves. Uses only titles returned by the connected catalogue. */
(function(){
 "use strict";
 const $=id=>document.getElementById(id);
 function listValues(item,key){
  const value=item&&item[key];
  if(Array.isArray(value))return value.map(x=>String(x||"").trim()).filter(Boolean);
  return String(value||"").split(/[,|]/).map(x=>x.trim()).filter(Boolean);
 }
 function makeSection(id,title){
  let section=$(id);
  if(section)return section;
  const home=document.querySelector("#page-home .home-content");
  if(!home)return null;
  section=document.createElement("section");section.className="mlegacy-discovery row-section";section.id=id;
  section.innerHTML='<div class="row-title"><h2>'+title+'</h2></div><div class="mlegacy-filter-row" data-filters></div><div class="poster-row" data-posters></div>';
  home.appendChild(section);return section;
 }
 function drawFilterShelf(id,title,values,itemsForValue){
  const section=makeSection(id,title);if(!section)return;
  const filters=section.querySelector("[data-filters]"),posters=section.querySelector("[data-posters]");
  const unique=[...new Set(values)].filter(Boolean);
  section.hidden=!unique.length;
  if(!unique.length)return;
  const chosen=filters.dataset.chosen||unique[0];
  filters.innerHTML=unique.slice(0,24).map(v=>'<button class="mlegacy-filter-chip '+(v===chosen?"active":"")+'" type="button" data-value="'+encodeURIComponent(v)+'">'+v.replace(/[&<>"]/g,"")+'</button>').join("");
  const draw=value=>{
   filters.dataset.chosen=value;
   filters.querySelectorAll("button").forEach(b=>b.classList.toggle("active",decodeURIComponent(b.dataset.value)===value));
   const items=itemsForValue(value).slice(0,18);
   posters.innerHTML=items.map((item,i)=>cardMarkup(item,i)).join("");
   bindCards(posters);
  };
  filters.querySelectorAll("button").forEach(button=>button.addEventListener("click",()=>draw(decodeURIComponent(button.dataset.value))));
  draw(chosen);
 }
 function render(){
  if(typeof catalogue==="undefined"||typeof cardMarkup!=="function"||typeof bindCards!=="function")return;
  const titles=catalogue.filter(x=>x&&x.source==="MlegacyTV"&&x.img);
  if(!titles.length)return;
  const vjs=titles.map(x=>String(x.vj||"").replace(/^vj\\s*/i,"").trim()).filter(Boolean);
  const years=titles.map(x=>String(x.year||"").trim()).filter(x=>/^\\d{4}$/.test(x));
  const genres=titles.flatMap(x=>listValues(x,"genres").length?listValues(x,"genres"):listValues(x,"genre"));
  const countries=titles.map(x=>String(x.country||"").trim()).filter(Boolean);
  drawFilterShelf("mlegacyVjShelf","Browse by VJs",vjs,v=>titles.filter(x=>String(x.vj||"").replace(/^vj\\s*/i,"").trim()===v));
  drawFilterShelf("mlegacyYearShelf","Browse by Years",years.sort((a,b)=>Number(b)-Number(a)),v=>titles.filter(x=>String(x.year)===v));
  drawFilterShelf("mlegacyGenreShelf","Browse by Genres",genres,v=>titles.filter(x=>(listValues(x,"genres").length?listValues(x,"genres"):listValues(x,"genre")).some(g=>g.toLowerCase()===v.toLowerCase())));
  drawFilterShelf("mlegacyCountryShelf","Browse by Country",countries,v=>titles.filter(x=>String(x.country||"").toLowerCase()===v.toLowerCase()));
  const hero= titles.find(x=>x.backdrop||x.img);
  if(hero&&typeof renderEditorialHero==="function"&&!window.__mlegacyHeroSet){
   window.__mlegacyHeroSet=true;renderEditorialHero(hero);
  }
 }
 function addMobileTabs(){
  if(document.querySelector(".yaka-mobile-tabs"))return;
  const tabs=document.createElement("nav");tabs.className="yaka-mobile-tabs";tabs.setAttribute("aria-label","Quick navigation");
  tabs.innerHTML='<button type="button" data-href="#home" class="active"><span>⌂</span>Home</button><button type="button" data-href="#my-list"><span>♡</span>My List</button><button type="button" data-href="#live-tv"><span>▣</span>Live TV</button>';
  tabs.addEventListener("click",event=>{
   const button=event.target.closest("button[data-href]");if(!button)return;
   tabs.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===button));
   location.hash=button.dataset.href;
  });
  document.body.appendChild(tabs);
  window.addEventListener("hashchange",()=>{
   const current=location.hash||"#home";
   tabs.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x.dataset.href===current||(current==="#movies"&&x.dataset.href==="#home")));
  });
 }
 function start(){
  addMobileTabs();
  render();
  ["moviesRow","seriesRow","trendingRow"].forEach(id=>{
   const node=$(id);if(node&&!node.dataset.mlegacyObserver){
    node.dataset.mlegacyObserver="1";
    new MutationObserver(()=>render()).observe(node,{childList:true});
   }
  });
  const status=$("mlegacyStatus");
  if(status&&!status.dataset.experienceNote){
   status.dataset.experienceNote="1";
   status.insertAdjacentHTML("afterend",'<p class="mlegacy-status-note">Catalogue shelves display verified MlegacyTV titles when the provider connection succeeds.</p>');
  }
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
 window.addEventListener("yaka:mlegacy-updated",render);
})();

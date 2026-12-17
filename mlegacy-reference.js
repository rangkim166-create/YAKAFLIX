/* MlegacyTV screenshot-accurate home layout for YAKAFLIX.
   Uses the existing catalogue, auth, detail view, and player. No provider is changed here. */
(function(){
 "use strict";
 const $=id=>document.getElementById(id);
 const root=()=>document.querySelector("#page-home .home-content");
 const clean=s=>String(s||"").trim();
 const unique=a=>[...new Set(a.filter(Boolean))];
 function shelf(id,title,cls=""){
  let el=$(id);if(el)return el;
  el=document.createElement("section");el.id=id;el.className="row-section mlegacy-shelf "+cls;
  const head=document.createElement("div");head.className="row-title";
  const h=document.createElement("h2");h.textContent=title;
  const more=document.createElement("button");more.type="button";more.className="mlegacy-more";more.textContent="⋯";more.setAttribute("aria-label","More "+title);
  head.append(h,more);const row=document.createElement("div");row.className="poster-row";row.id=id+"Row";el.append(head,row);
  return el;
 }
 function card(item,progress){
  const title=clean(item.title),img=clean(item.img),vj=clean(item.vj||item.cast).replace(/^vj\s*/i,"");
  const el=document.createElement("article");el.className="poster-card vertical";el.tabIndex=0;el.setAttribute("role","button");el.dataset.key=encodeURIComponent(String(item.id||item.title));
  if(img&&/^https:\/\//i.test(img)){const image=document.createElement("img");image.className="poster-image";image.src=img;image.alt=title;image.loading="lazy";image.decoding="async";el.appendChild(image);}
  else{const ph=document.createElement("div");ph.className="poster-placeholder";const span=document.createElement("span");span.textContent=title.slice(0,1).toUpperCase()||"Y";ph.appendChild(span);el.appendChild(ph);}
  const by=document.createElement("p");by.className="poster-sub";by.textContent=vj?("VJ "+vj.toUpperCase()):clean(item.type).toUpperCase();el.appendChild(by);
  const name=document.createElement("div");name.className="poster-name";name.textContent=title;el.appendChild(name);
  if(Number(progress)>0){const bar=document.createElement("div");bar.className="poster-progress";const fill=document.createElement("span");fill.style.width=Math.max(0,Math.min(100,Number(progress)))+"%";bar.appendChild(fill);el.appendChild(bar);}
  return el;
 }
 function fill(row,items,progressFn){
  if(!row)return;row.replaceChildren();
  (items||[]).slice(0,30).forEach(item=>row.appendChild(card(item,progressFn?progressFn(item):0)));
  if(typeof bindCards==="function")bindCards(row);
 }
 function chips(host,values,kind){
  if(!host)return;host.replaceChildren();
  values.forEach((value,i)=>{const b=document.createElement("button");b.type="button";b.className="genre-chip"+(i===0?" active":"");b.textContent=value;b.addEventListener("click",()=>{
   host.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));
   if(kind==="genre"){if(typeof activeGenre!=="undefined")activeGenre=value;location.hash="#movies";if(typeof renderRows==="function")renderRows();}
   else if(kind==="country"){const input=$("searchInput");if(input)input.value=value;location.hash="#movies";if(typeof renderRows==="function")renderRows();}
   else if(kind==="vj"){fill($("mlegacyVjResultsRow"),(catalogue||[]).filter(x=>clean(x.vj||x.cast).replace(/^vj\s*/i,"").toLowerCase()===value.toLowerCase()));$("mlegacyVjResults").hidden=false;}
   else if(kind==="year"){fill($("mlegacyYearResultsRow"),(catalogue||[]).filter(x=>String(x.year||"")===value));$("mlegacyYearResults").hidden=false;}
  });host.appendChild(b);});
 }
 function build(){
  const target=root();if(!target||typeof catalogue==="undefined")return;
  const old=["newSection","comingSection","homeVjSection","homeYearsSection","trending"].map($).filter(Boolean);
  old.forEach(x=>x.hidden=true);
  const cont=$("continueSection");if(cont){cont.classList.add("mlegacy-continue");target.appendChild(cont);}
  const nonTv=catalogue.filter(x=>x.type!=="Live TV");
  const movies=nonTv.filter(x=>x.type==="Movie");
  const series=nonTv.filter(x=>x.type==="Series");
  const ordered=arr=>arr.slice().sort((a,b)=>{const da=Date.parse(a.addedAt||"")||0,db=Date.parse(b.addedAt||"")||0;return db-da;});
  const movieShelf=shelf("mlegacyLatestMovies","Latest Movies");
  const tvShelf=shelf("mlegacyLatestShows","Latest TvShows");
  const genreShelf=shelf("mlegacyGenres","Browse By Genres");
  const countryShelf=shelf("mlegacyCountries","Browse By Country");
  const vjShelf=shelf("mlegacyVjs","Browse By VJs");
  const yearShelf=shelf("mlegacyYears","Browse By Years");
  const vjResults=shelf("mlegacyVjResults","Selected VJ titles");vjResults.hidden=true;
  const yearResults=shelf("mlegacyYearResults","Selected year");yearResults.hidden=true;
  [movieShelf,tvShelf,genreShelf,countryShelf,vjShelf,yearShelf,vjResults,yearResults].forEach(x=>target.appendChild(x));
  fill($("mlegacyLatestMoviesRow"),ordered(movies));
  fill($("mlegacyLatestShowsRow"),ordered(series));
  const genreValues=unique(nonTv.flatMap(x=>String(x.genre||x.category||"").split(/[|,\/]/).map(clean))).filter(x=>x.length<35).slice(0,18);
  const countryValues=unique(nonTv.flatMap(x=>[x.country,x.origin,x.region].flatMap(v=>String(v||"").split(/[,;|/]/).map(clean)))).filter(x=>x.length<36).slice(0,22);
  const vjValues=unique(nonTv.map(x=>clean(x.vj||x.cast).replace(/^vj\s*/i,"").toUpperCase())).filter(x=>x&&x.length<35).sort();
  const yearValues=unique(nonTv.map(x=>String(x.year||""))).filter(x=>/^\d{4}$/.test(x)).sort((a,b)=>Number(b)-Number(a)).slice(0,20);
  chips($("mlegacyGenresRow"),genreValues,"genre");
  chips($("mlegacyCountriesRow"),countryValues,"country");
  chips($("mlegacyVjsRow"),vjValues,"vj");
  chips($("mlegacyYearsRow"),yearValues,"year");
  // Convert the chip shelves to their own horizontal rows.
  [genreShelf,countryShelf,vjShelf,yearShelf].forEach(x=>{const row=x.querySelector(".poster-row");if(row)row.classList.add("mlegacy-chip-row");});
  const continueItems=Object.entries(typeof watched!=="undefined"?watched:{}).map(([title,p])=>({item:catalogue.find(x=>x.title===title),progress:p})).filter(x=>x.item);
  if(cont){cont.hidden=!continueItems.length;fill($("continueRow"),continueItems.map(x=>x.item),item=>continueItems.find(x=>x.item===item)?.progress||0);}
  // Keep the hero wired to the same selected catalogue item and existing play/detail actions.
  if(typeof featuredItem!=="undefined"&&featuredItem&&typeof renderEditorialHero==="function")renderEditorialHero(featuredItem);
  installBottomNav();
 }
 function installBottomNav(){
  if($("mlegacyHomeNav"))return;
  const nav=document.createElement("nav");nav.id="mlegacyHomeNav";nav.className="mlegacy-home-nav";nav.setAttribute("aria-label","Main navigation");
  [["⌂","Home","#home"],["◷","Watch List","#my-list"],["⇩","Downloads","#free-cinema"]].forEach(([icon,label,href],i)=>{
   const b=document.createElement("button");b.type="button";b.className=i===0?"active":"";b.innerHTML='<span class="nav-icon">'+icon+'</span><span>'+label+'</span>';b.addEventListener("click",()=>{location.hash=href;nav.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));});nav.appendChild(b);
  });
  document.body.appendChild(nav);
 }
 function hook(){
  if(typeof window.renderRows!=="function"||window.renderRows.__mlegacy)return;
  const original=window.renderRows;const wrapped=function(){const r=original.apply(this,arguments);build();return r;};wrapped.__mlegacy=true;window.renderRows=wrapped;
 }
 hook();build();
 window.addEventListener("load",()=>{hook();build();});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)build();});
})();

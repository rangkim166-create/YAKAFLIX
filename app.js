const $=id=>document.getElementById(id);
// Keep damaged or outdated phone storage from stopping the whole YAKAFLIX app.
const readYakaStorageJSON=(key,fallback)=>{
  try{
    const raw=localStorage.getItem(key);
    if(!raw)return fallback;
    const value=JSON.parse(raw);
    return value&&typeof value==="object"?value:fallback;
  }catch(error){
    console.warn("YAKAFLIX local data reset for "+key+":",error);
    try{localStorage.removeItem(key);}catch{}
    return fallback;
  }
};
const catalogue=[];
// Must be initialized before the first renderRows() call near app startup.
let freeCinemaPage=1;
const FREE_CINEMA_PAGE_SIZE=24;
const profiles=["Ash","Guest","Kids"];
let activeProfile=localStorage.getItem("yaka-profile")||"Ash";
let selected=null,activeGenre="All",featuredItem=null;
let saved=readYakaStorageJSON("yakaflix-list",[]);
if(!Array.isArray(saved))saved=[];
let watched=readYakaStorageJSON("yaka-progress",{});
if(Array.isArray(watched)||!watched||typeof watched!=="object")watched={};
const yakaConnection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
const savedDataMode=localStorage.getItem("yaka-data-mode")||"auto";
// Capability detection stays on this device. We never run background workloads or mining.
const yakaCpuCores=Number(navigator.hardwareConcurrency)||0;
const yakaDeviceMemory=Number(navigator.deviceMemory)||0;
let deviceNoticeTimer=null;
function connectionIsSlow(){return !!(yakaConnection&&(yakaConnection.saveData||/^(slow-2g|2g)$/.test(yakaConnection.effectiveType||"")||(Number(yakaConnection.downlink)>0&&Number(yakaConnection.downlink)<0.8)||Number(yakaConnection.rtt)>900));}
function deviceIsLimited(){return (yakaCpuCores>0&&yakaCpuCores<=4)||(yakaDeviceMemory>0&&yakaDeviceMemory<=3);}
function deviceCapabilityLabel(){
 const parts=[];
 if(yakaCpuCores)parts.push(yakaCpuCores+" CPU cores");
 if(yakaDeviceMemory)parts.push(yakaDeviceMemory+" GB memory");
 if(yakaConnection?.effectiveType)parts.push(yakaConnection.effectiveType.toUpperCase()+" network");
 return parts.length?parts.join(" · "):"Device capability details unavailable";
}
function autoLowResourceMode(){return connectionIsSlow()||deviceIsLimited();}
let lowDataMode=savedDataMode==="on"||autoLowResourceMode();
function updateDeviceNotice(){
 const el=$("deviceCapabilityNotice");
 if(!el)return;
 el.textContent="Automatic device check complete. "+(autoLowResourceMode()?"YAKAFLIX has enabled lighter playback for this device or connection.":"YAKAFLIX is ready with standard playback settings.")+" No mining or background processing.";
 el.classList.add("is-visible");
 clearTimeout(deviceNoticeTimer);
 deviceNoticeTimer=setTimeout(()=>el.classList.remove("is-visible"),6500);
}
function updateDataSaverUI(){
 document.body.classList.toggle("low-data-mode",lowDataMode);
 const button=$("yakaDataSaver");
 const state=$("dataSaverState");
 if(button){button.setAttribute("aria-pressed",String(lowDataMode));button.title=lowDataMode?"Data Saver reduces video buffering and heavy visual effects.":"Data Saver is off; automatic network detection remains available.";}
 if(state)state.textContent=lowDataMode?"On · low data":"Off · full quality";
 if(featuredItem)renderEditorialHero(featuredItem);
 if(catalogue.length)renderRows();
}
function toggleDataSaver(){
 lowDataMode=!lowDataMode;
 localStorage.setItem("yaka-data-mode",lowDataMode?"on":"off");
 updateDataSaverUI();
 toast(lowDataMode?"Data Saver enabled · less artwork data":"Data Saver disabled · full artwork restored");
}
if(yakaConnection&&yakaConnection.addEventListener)yakaConnection.addEventListener("change",()=>{
 lowDataMode=(localStorage.getItem("yaka-data-mode")||"auto")==="on"||autoLowResourceMode();updateDataSaverUI();updateDeviceNotice();
});
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2500)}
function itemKey(item){return String(item.id||item.title)}
function escapeHTML(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[char]));}
function channelInitials(title){return String(title||"TV").replace(/[^a-z0-9 ]/gi," ").trim().split(/\s+/).filter(Boolean).slice(0,3).map(word=>word[0].toUpperCase()).join("")||"TV";}
function cardMarkup(item,index,progress){
 const title=escapeHTML(item.title),isTV=item.type==="Live TV";
 const image=String(item.img||"").trim();
 const safeImage=/^https:\/\//i.test(image)?image:"";
 const initials=escapeHTML(String(item.title||"YAKAFLIX").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"Y");
 const art=safeImage
  ?(isTV?'<div class="channel-art"><img class="channel-logo" src="'+escapeHTML(safeImage)+'" alt="'+title+'" loading="lazy" decoding="async" fetchpriority="low"></div>':'<img class="poster-image" src="'+escapeHTML(safeImage)+'" alt="'+title+'" loading="lazy" decoding="async" fetchpriority="low">')
  :'<div class="poster-placeholder" aria-label="Artwork unavailable"><span>'+initials+'</span></div>';
 const details=isTV?[item.category,item.accessLabel].filter(Boolean).join(" · "):[item.year,item.type,item.duration].filter(Boolean).map(escapeHTML).join(" · ");
 const vj=item.vj||(item.cast?("VJ "+String(item.cast).replace(/^vj\s*/i,"")):"");
 const sub=[details,item.desc,vj,item.viewers].filter(Boolean).map(escapeHTML).join(" · ");
 const labels=(item.isFree?'<span class="content-badge free-badge">FREE</span>':(item.accessLabel==="PAID"?'<span class="content-badge">PAID</span>':""))+(item.comingSoon?'<span class="content-badge">COMING SOON</span>':"");
 return '<article tabindex="0" role="button" class="poster-card vertical '+(isTV?"channel-card":"")+'" data-key="'+encodeURIComponent(itemKey(item))+'">'+art+labels+(isTV?'<button type="button" class="channel-fav '+(liveTvFavorites.includes(item.id)?"is-favourite":"")+'" data-favourite="'+escapeHTML(item.id)+'" aria-label="Toggle favourite channel" aria-pressed="'+String(liveTvFavorites.includes(item.id))+'">★</button>':'')+'<div class="poster-name">'+title+'</div><p class="poster-sub">'+sub+'</p>'+(progress?'<div class="poster-progress"><span style="width:'+Math.max(0,Math.min(100,Number(progress)||0))+'%"></span></div>':'')+'</article>';
}
function bindCards(container){container.querySelectorAll(".poster-card").forEach(card=>{const fav=card.querySelector("[data-favourite]");if(fav)fav.addEventListener("click",event=>{event.stopPropagation();toggleLiveFavourite(fav.dataset.favourite);});const poster=card.querySelector("img.poster-image");if(poster)poster.addEventListener("error",()=>{const placeholder=document.createElement("div");placeholder.className="poster-placeholder";placeholder.setAttribute("aria-label","Artwork unavailable");placeholder.innerHTML="<span>Y</span>";poster.replaceWith(placeholder);},{once:true});const open=()=>{let key=card.dataset.key;try{key=decodeURIComponent(key)}catch{};const item=catalogue.find(x=>itemKey(x)===key)||ugandaTvChannels.find(x=>itemKey(x)===key)||internationalTvChannels.find(x=>itemKey(x)===key)||kidsZoneItems.find(x=>itemKey(x)===key)||catalogue.find(x=>x.title===key);if(item&&item.type==="Live TV"){playLiveChannel(item);return;}if(item&&item.officialUrl){window.open(item.officialUrl,"_blank","noopener");return;}openDetails(item)};card.addEventListener("click",open);card.addEventListener("keydown",e=>{if(e.target.closest("[data-favourite]"))return;if(e.key==="Enter"||e.key===" "){e.preventDefault();open()}})})}
let liveTvChannels=[];
let ugandaTvChannels=[];
let internationalTvChannels=[];
let activeTvFilter="all";
let liveTvFavorites=readYakaStorageJSON("yaka-live-favorites",[]);if(!Array.isArray(liveTvFavorites))liveTvFavorites=[];
let currentLiveChannelId="";
function isUgandanLiveChannel(item){return /uganda|ugandan|local|east africa|\b(bbs tv|bukedde|galaxy tv|salt tv|fort tv|tv west|fufa tv)\b/i.test([item?.category,item?.title,item?.name].filter(Boolean).join(" "));}
function renderLiveTv(){
 const host=$("liveTvChannelsRows");if(!host)return;
 const groups=new Map();
 liveTvChannels.filter(ch=>activeTvFilter==="all"||(activeTvFilter==="favourites"&&liveTvFavorites.includes(ch.id))||(activeTvFilter==="uganda"&&/uganda/i.test(ch.category))||(activeTvFilter==="sports"&&/sport|football|league|combat|event/i.test(ch.category+" "+ch.title))||(activeTvFilter==="news"&&/news/i.test(ch.category))||(activeTvFilter==="wrestling"&&/wrestling/i.test(ch.category+" "+ch.title))).forEach(ch=>{if(!groups.has(ch.category))groups.set(ch.category,[]);groups.get(ch.category).push(ch);});
 host.innerHTML=groups.size?[...groups.entries()].map(([category,items])=>'<section class="row-section tv-channel-section"><div class="row-title"><h2>'+escapeHTML(category)+'</h2><span class="row-hint">'+items.length+' channels</span></div><div class="poster-row channel-grid">'+items.map((item,i)=>cardMarkup(item,i)).join("")+'</div></section>').join(""):'<p class="catalogue-empty">'+(activeTvFilter==="favourites"?"You have not saved any favourite channels yet. Tap ★ on a channel to save it.":"No channels are available right now. Please try again shortly.")+'</p>';
 host.querySelectorAll(".poster-card").forEach(card=>{const fav=card.querySelector("[data-favourite]");if(fav)fav.addEventListener("click",event=>{event.stopPropagation();toggleLiveFavourite(fav.dataset.favourite);});const open=()=>{let key=card.dataset.key;try{key=decodeURIComponent(key)}catch{};const item=liveTvChannels.find(x=>itemKey(x)===key);if(item)playLiveChannel(item);};card.addEventListener("click",open);card.addEventListener("keydown",e=>{if(e.target.closest("[data-favourite]"))return;if(e.key==="Enter"||e.key===" "){e.preventDefault();open();}});});
 const status=$("liveTvCount");if(status){status.textContent=liveTvChannels.length+" YAKAFLIX channels";}
}
function toggleLiveFavourite(id){
 if(!id)return;
 liveTvFavorites=liveTvFavorites.includes(id)?liveTvFavorites.filter(x=>x!==id):[...liveTvFavorites,id];
 try{localStorage.setItem("yaka-live-favorites",JSON.stringify(liveTvFavorites));}catch{}
 renderLiveTv();if(currentLiveChannelId===id)updateLivePlayerControls();
}
function updateLivePlayerControls(){
 const item=liveTvChannels.find(ch=>ch.id===currentLiveChannelId),meta=$("livePlayerMeta"),fav=$("livePlayerFavourite");
 if(meta)meta.textContent=item?[item.category,item.currentShow?"Now: "+item.currentShow:"",item.resolution,item.bitrate].filter(Boolean).join(" · "):"";
 if(fav){fav.hidden=!item;fav.textContent=item&&liveTvFavorites.includes(item.id)?"★ Saved":"☆ Add to favourites";fav.setAttribute("aria-pressed",String(Boolean(item&&liveTvFavorites.includes(item.id))));}
 const nav=$("liveChannelNav");if(nav)nav.hidden=!item;
}
function tuneLiveChannel(direction){if(!liveTvChannels.length)return;const index=liveTvChannels.findIndex(ch=>ch.id===currentLiveChannelId);const next=liveTvChannels[(Math.max(0,index)+direction+liveTvChannels.length)%liveTvChannels.length];if(next)playLiveChannel(next);}
function renderUgandaTv(){const row=$("ugandaTvRow");if(!row)return;row.innerHTML=ugandaTvChannels.map((item,i)=>cardMarkup(item,i)).join("");bindCards(row);}
function renderInternationalTv(){const row=$("internationalTvRow");if(!row)return;row.innerHTML=internationalTvChannels.map((item,i)=>cardMarkup(item,i)).join("");bindCards(row);}
async function loadShacksChannels(){
 const status=$("liveTvStatus");
 try{
  if(status)status.textContent="Preparing your live channels…";
  const response=await fetch("/api/shacks-channels",{headers:{Accept:"application/json"}});
  const payload=await response.json();
  if(!response.ok)throw new Error(payload.error||"HTTP "+response.status);
  const rows=Array.isArray(payload.channels)?payload.channels:[];
  const mapped=rows.map(row=>{
   const id=String(row.id||"").trim();
   if(!/^ch-\d+$/.test(id))return null;
   const title=String(row.name||row.title||"").trim();
   if(!title)return null;
   const stream="https://movie-api.shacks.tech/stream/"+id;
   const thumbnail="https://movie-api.shacks.tech/img/c/"+id+".png?v=3";
   return {id:"shacks-"+id,name:title,title,category:String(row.category||"Live TV"),type:"Live TV",
    enabled:true,playingurl:stream,streamUrl:stream,img:thumbnail,logoText:channelInitials(title),
    source:"UG SHACKS",accessLabel:"SHACKS FEED",currentShow:String(row.currentShow||""),
    bitrate:String(row.bitrate||""),resolution:String(row.resolution||""),vj:String(row.vj||""),
    viewers:String(row.viewers||""),desc:[row.currentShow?"Now playing: "+row.currentShow:"",row.resolution||"",row.bitrate||""].filter(Boolean).join(" · ")};
  }).filter(Boolean);
  const unique=[...new Map(mapped.map(ch=>[ch.id,ch])).values()];
  if(!unique.length)throw new Error("SHACKS returned no usable channel records");
  liveTvChannels=[...unique,...liveTvChannels.filter(ch=>ch.source==="Pearl Stream Uganda")];
  ugandaTvChannels=liveTvChannels.filter(isUgandanLiveChannel);
  internationalTvChannels=liveTvChannels.filter(ch=>!isUgandanLiveChannel(ch));
  renderLiveTv();renderUgandaTv();renderInternationalTv();
  const homeUganda=$("homeUgandaTvRow");if(homeUganda){homeUganda.innerHTML=ugandaTvChannels.map((item,i)=>cardMarkup(item,i)).join("");bindCards(homeUganda);}
  const homeInternational=$("homeInternationalTvRow");if(homeInternational){homeInternational.innerHTML=internationalTvChannels.map((item,i)=>cardMarkup(item,i)).join("");bindCards(homeInternational);}
  if(status)status.textContent=unique.length+" YAKAFLIX channels ready";
 }catch(error){
  liveTvChannels=liveTvChannels.filter(ch=>ch.source==="Pearl Stream Uganda");
  ugandaTvChannels=liveTvChannels.filter(isUgandanLiveChannel);
  internationalTvChannels=liveTvChannels.filter(ch=>!isUgandanLiveChannel(ch));
  renderLiveTv();renderUgandaTv();renderInternationalTv();
  if(status)status.textContent="Live channels are temporarily unavailable · "+error.message;
  console.warn("UG SHACKS live channels:",error);
 }
}
loadShacksChannels();
function filtered(items){return items.filter(x=>activeGenre==="All"||!x.genre||x.genre.toLowerCase().includes(activeGenre.toLowerCase()))}
function cataloguePool(type){
 const q=$("searchInput").value.trim().toLowerCase();
 return catalogue.filter(item=>{
  const text=[item.title,item.genre,item.type,item.cast,item.desc].join(" ").toLowerCase();
  return (!q||text.includes(q))&&(!type||item.type===type)&&(activeGenre==="All"||!item.genre||item.genre.toLowerCase().includes(activeGenre.toLowerCase()));
 });
}
function renderGroupRows(hostId,groups,limit=16){
 const host=$(hostId);if(!host)return;
 host.replaceChildren();
 groups.filter(group=>group.items.length).forEach(group=>{
  const section=document.createElement("section");section.className="row-section discovery-section";
  const heading=document.createElement("div");heading.className="row-title";
  const title=document.createElement("h2");title.textContent=group.label;
  const hint=document.createElement("span");hint.className="row-hint";hint.textContent=group.items.length+" titles";
  heading.append(title,hint);
  const row=document.createElement("div");row.className="poster-row";
  row.innerHTML=group.items.slice(0,limit).map((item,i)=>cardMarkup(item,i)).join("");
  section.append(heading,row);host.appendChild(section);bindCards(row);
 });
 host.hidden=!groups.some(group=>group.items.length);
}
function normalizeVjName(value){
 const raw=String(value||"").replace(/^\s*VJ\s*/i,"").trim();
 return raw?"VJ "+raw:"";
}
function groupByVj(items){
 const map=new Map();
 items.forEach(item=>{
  const name=normalizeVjName(item.cast||item.vj);
  if(!name)return;
  if(!map.has(name))map.set(name,[]);
  map.get(name).push(item);
 });
 return [...map.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0])).map(([label,items])=>({label,items}));
}
function groupByOrigin(items){
 const map=new Map();
 items.forEach(item=>{
  const raw=[item.country,item.origin,item.region].map(x=>String(x||"").trim()).filter(Boolean);
  const names=[...new Set(raw.flatMap(value=>value.split(/[,;|/]/).map(x=>x.trim()).filter(Boolean)))];
  names.forEach(name=>{
   if(name.length>45||/^(unknown|n\/?a|none)$/i.test(name))return;
   if(!map.has(name))map.set(name,[]);
   map.get(name).push(item);
  });
 });
 return [...map.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0])).map(([label,items])=>({label,items}));
}
function groupByCategory(items){
 const map=new Map();
 items.forEach(item=>{
  const raw=String(item.genre||"").trim();if(!raw||/^ug shacks$/i.test(raw))return;
  const parts=raw.split(/[\\/|>]/).map(x=>x.trim()).filter(Boolean);
  const name=parts[parts.length-1];
  if(!name||name.length>55||/^(latest|new|popular)$/i.test(name))return;
  if(!map.has(name))map.set(name,[]);map.get(name).push(item);
 });
 return [...map.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0])).map(([label,items])=>({label,items}));
}
function renderDiscoveryRows(){
 renderGroupRows("vjRows",groupByVj(cataloguePool().filter(x=>x.type!=="Live TV")));
 renderGroupRows("originRows",groupByOrigin(cataloguePool().filter(x=>x.type!=="Live TV")));
 renderGroupRows("movieCategoryRows",groupByCategory(cataloguePool("Movie")));
 renderGroupRows("seriesCategoryRows",groupByCategory(cataloguePool("Series")));
 const animationRe=/cartoon|animation|animated|anime/i;
 renderGroupRows("animationRows",[{label:"Cartoons & Animation",items:cataloguePool().filter(x=>animationRe.test([x.title,x.genre,x.desc].join(" ")))}]);
 const regionRe=/(^|[^a-z])(uganda|ugandan|east africa(n)?|kenya|kenyan|tanzania|tanzanian|rwanda|rwandan|burundi|ethiopia|kampala|luganda|swahili)([^a-z]|$)/i;
 const regional=catalogue.filter(x=>x.type!=="Live TV"&&regionRe.test([x.title,x.genre,x.desc,x.country,x.language].join(" ")));
 const eastRow=$("africaRow"),eastSection=$("africa"),empty=$("eastAfricaEmpty");
 if(eastRow){const visible=regional.slice(0,(cataloguePages.eastAfrica||1)*24);eastRow.innerHTML=visible.map((x,i)=>cardMarkup(x,i)).join("");bindCards(eastRow);}
 const eastMore=$("moreEastAfrica");if(eastMore){eastMore.hidden=regional.length<=(cataloguePages.eastAfrica||1)*24;eastMore.textContent="Load more regional titles ("+regional.length+" total)";}
 if(eastSection)eastSection.hidden=!regional.length;
 if(empty)empty.hidden=regional.length>0;
}
function renderEditorialHero(item){
 featuredItem=item||null;
 const title=$("heroTitle"),desc=$("heroDescription"),meta=$("heroMeta"),kicker=$("heroKicker"),credit=$("heroCredit"),backdrop=document.querySelector(".hero-backdrop");
 if(!item){title.textContent="Stories worth staying in for.";desc.textContent="A hand-picked place to begin. Discover something worth watching.";meta.innerHTML="<span>Movies</span><span>Series</span><span>East African stories</span>";kicker.textContent="TONIGHT'S PICK";credit.textContent="YAKAFLIX · WATCH YOUR WORLD";backdrop.style.backgroundImage="none";return;}
 title.textContent=item.title||"Tonight's pick";
 desc.textContent=item.desc||"Discover this title in the YAKAFLIX collection.";
 meta.replaceChildren();
 [item.year,item.type,item.cast?"VJ "+item.cast:""].filter(Boolean).forEach(value=>{const span=document.createElement("span");span.textContent=value;meta.appendChild(span);});
 kicker.textContent=item.type==="Series"?"SERIES SPOTLIGHT":"TONIGHT'S FEATURE";title.setAttribute("aria-label",item.title||"Featured title");
 credit.textContent=["YAKAFLIX",item.quality||""].filter(Boolean).join(" · ");
 const image=String(item.img||"");
 if(lowDataMode){backdrop.style.backgroundImage="none";backdrop.classList.add("data-saver-backdrop");return;}
 backdrop.classList.remove("data-saver-backdrop");
 try{const parsed=new URL(image,location.origin);backdrop.style.backgroundImage=parsed.protocol==="https:"?"url("+JSON.stringify(parsed.href)+")":"none";}catch{backdrop.style.backgroundImage="none";}
}
function renderNewPopular(){
 const q=$("searchInput").value.trim().toLowerCase();
 const pool=catalogue.filter(item=>{
  const hay=[item.title,item.genre,item.type,item.cast,item.desc].join(" ").toLowerCase();
  return (!q||hay.includes(q))&&(activeGenre==="All"||!item.genre||item.genre.toLowerCase().includes(activeGenre.toLowerCase()));
 });
 const newest=pool.filter(x=>x.addedAt&&Number.isFinite(Date.parse(x.addedAt))).sort((a,b)=>Date.parse(b.addedAt)-Date.parse(a.addedAt)).slice(0,24);
 const coming=pool.filter(x=>x.isComingSoon===true||(x.releaseDate&&Number.isFinite(Date.parse(x.releaseDate))&&Date.parse(x.releaseDate)>Date.now())).sort((a,b)=>(a.releaseDate||"").localeCompare(b.releaseDate||""));
 const popular=pool.filter(x=>Array.isArray(x.group)&&x.group.includes("trending")).slice(0,24);
 const render=(id,items)=>{
  const section=$(id+"Section"),row=$(id+"Row");
  if(!section||!row)return;
  section.hidden=!items.length;
  row.innerHTML=items.map((item,index)=>cardMarkup(item,index)).join("");
  bindCards(row);
 };
 render("newPopularNew",newest);
 render("newPopularComing",coming);
 render("newPopularTrending",popular);
 const empty=$("newPopularEmpty");
 if(empty)empty.hidden=!!(newest.length||coming.length||popular.length);
}
function renderFeatureRows(){
 const q=$("searchInput").value.trim().toLowerCase();
 const pool=catalogue.filter(item=>{const hay=[item.title,item.genre,item.type,item.cast,item.desc].join(" ").toLowerCase();return (!q||hay.includes(q))&&(activeGenre==="All"||!item.genre||item.genre.toLowerCase().includes(activeGenre.toLowerCase()));});
 const dated=pool.filter(x=>x.addedAt&&Number.isFinite(Date.parse(x.addedAt))).sort((a,b)=>Date.parse(b.addedAt)-Date.parse(a.addedAt));
 const newest=dated.slice(0,24);
 const coming=pool.filter(x=>x.isComingSoon===true||(x.releaseDate&&Number.isFinite(Date.parse(x.releaseDate))&&Date.parse(x.releaseDate)>Date.now())).sort((a,b)=>(a.releaseDate||"").localeCompare(b.releaseDate||""));
 const render=(id,items)=>{const section=$(id+"Section"),row=$(id+"Row");if(!section||!row)return;section.hidden=!items.length;row.innerHTML=items.map((item,i)=>cardMarkup(item,i)).join("");bindCards(row);};
 render("new",newest);render("coming",coming);
}
const cataloguePages={trending:1,movies:1,series:1,eastAfrica:1};
const CATALOGUE_PAGE_SIZE=24;
function renderPagedShelf(group,sectionId){
 const el=$(group+"Row"),section=$(sectionId),button=$("more"+group[0].toUpperCase()+group.slice(1));
 if(!el||!section)return;
 const items=filtered(catalogue.filter(x=>x.group.includes(group)));
 const count=(cataloguePages[group]||1)*CATALOGUE_PAGE_SIZE;
 el.innerHTML=items.slice(0,count).map((x,i)=>cardMarkup(x,i)).join("");bindCards(el);
 section.hidden=!items.length;
 if(button){button.hidden=items.length<=count;button.textContent="Load more "+group+" ("+items.length+" total)";}
}
function renderGenreChips(){
 const host=$("genreChips");if(!host)return;
 const groups=groupByCategory(catalogue.filter(item=>item.type==="Movie"));
 const labels=groups.map(group=>group.label).filter(Boolean).slice(0,14);
 const available=["All",...labels];
 if(activeGenre!=="All"&&!available.includes(activeGenre))activeGenre="All";
 host.innerHTML=available.map(label=>'<button class="genre-chip '+(activeGenre===label?"active":"")+'" data-genre="'+escapeHTML(label)+'">'+escapeHTML(label)+'</button>').join("");
 host.querySelectorAll("[data-genre]").forEach(button=>button.onclick=()=>{
  activeGenre=button.dataset.genre;
  Object.keys(cataloguePages).forEach(key=>cataloguePages[key]=1);
  host.querySelectorAll(".genre-chip").forEach(chip=>chip.classList.toggle("active",chip===button));
  renderRows();
 });
}
function renderRows(){
 renderGenreChips();
 renderFeatureRows();
 renderNewPopular();
 renderPagedShelf("trending","trending");
 renderPagedShelf("movies","movies");
 renderPagedShelf("series","seriesSection");
 renderSaved();renderContinue();renderDiscoveryRows();
 renderGroupRows("homeVjRows",groupByVj(cataloguePool().filter(x=>x.type!=="Live TV")),10);
 const homeVj=$("homeVjSection");if(homeVj)homeVj.hidden=$("homeVjRows").hidden;
 const homeUganda=$("homeUgandaTvRow");if(homeUganda){homeUganda.innerHTML=ugandaTvChannels.map((item,i)=>cardMarkup(item,i)).join("");bindCards(homeUganda);}
 const homeInternational=$("homeInternationalTvRow");if(homeInternational){homeInternational.innerHTML=internationalTvChannels.map((item,i)=>cardMarkup(item,i)).join("");bindCards(homeInternational);}
 renderUgandaTv();renderInternationalTv();renderFreeCinema();renderKidsZone();
}
function renderSaved(){const el=$("myListRow");el.innerHTML=saved.map(n=>catalogue.find(x=>itemKey(x)===n)||catalogue.find(x=>x.title===n)).filter(Boolean).map((x,i)=>cardMarkup(x,i)).join("");$("emptyList").hidden=saved.length>0;bindCards(el)}
function renderContinue(){const entries=Object.entries(watched).filter(([title])=>catalogue.some(x=>x.title===title));$("continueSection").hidden=!entries.length;const el=$("continueRow");el.innerHTML=entries.map(([title,p],i)=>cardMarkup(catalogue.find(x=>x.title===title),i,p)).join("");bindCards(el)}
function renderProfiles(){const el=$("profileChoices");el.innerHTML=profiles.map((p,i)=>'<button class="profile-choice '+(p===activeProfile?'selected':'')+'" data-profile="'+p+'"><span class="profile-icon">'+(p==="Kids"?"★":p[0])+'</span>'+p+(p===activeProfile?" ✓":"")+'</button>').join("");const kidsActive=activeProfile==="Kids";document.querySelectorAll(".adult-nav-link").forEach(link=>{link.hidden=kidsActive;link.style.display=kidsActive?"none":"";link.setAttribute("aria-hidden",String(kidsActive));});el.querySelectorAll("[data-profile]").forEach(b=>b.onclick=()=>{activeProfile=b.dataset.profile;localStorage.setItem("yaka-profile",activeProfile);$("profileMenu").hidden=true;$("profileBtn").textContent=activeProfile[0];renderProfiles();if(activeProfile==="Kids"&&activePage()==="adult")location.hash="#kids-zone";toast("Switched to "+activeProfile+" profile")})}
let yakaHlsInstance=null;
function resetYakaVideo(){
 const video=$("videoPlayer");
 if(yakaHlsInstance){yakaHlsInstance.destroy();yakaHlsInstance=null;}
 video.pause();video.removeAttribute("src");video.load();
 resetPlayerQuality();
}
let hlsLibraryPromise=null;
function ensureHlsLibrary(){
 if(window.Hls)return Promise.resolve(window.Hls);
 if(!hlsLibraryPromise){
  hlsLibraryPromise=new Promise((resolve,reject)=>{
   const script=document.createElement("script");
   script.src="https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js";
   script.async=true;
   script.onload=()=>window.Hls?resolve(window.Hls):reject(new Error("HLS player unavailable"));
   script.onerror=()=>{hlsLibraryPromise=null;reject(new Error("Could not load HLS playback support"));};
   document.head.appendChild(script);
  });
 }
 return hlsLibraryPromise;
}
function resetPlayerQuality(){
 const select=$("playerQuality");
 if(!select)return;
 select.innerHTML='<option value="auto">Auto quality</option>';
 select.disabled=true;
 select.title="Quality options appear when the stream provides multiple resolutions.";
}
function setPlayerQualityLevels(hls){
 const select=$("playerQuality");
 if(!select)return;
 const levels=hls.levels||[];
 select.innerHTML='<option value="auto">Auto quality</option>';
 levels.forEach((level,index)=>{
  const height=Number(level.height)||0;
  const bitrate=Number(level.bitrate)||0;
  const label=height?height+"p":(bitrate?Math.round(bitrate/1000)+" kbps":"Level "+(index+1));
  const option=document.createElement("option");option.value=String(index);option.textContent=label;select.appendChild(option);
 });
 select.disabled=levels.length===0;
 select.onchange=()=>{
  if(!yakaHlsInstance)return;
  if(select.value==="auto"){
   yakaHlsInstance.autoLevelCapping=lowDataMode?0:-1;
   yakaHlsInstance.currentLevel=-1;
  }else{
   yakaHlsInstance.autoLevelCapping=-1;
   yakaHlsInstance.currentLevel=Number(select.value);
  }
 };
 select.title=levels.length>1?"Choose a resolution supplied by this stream.":"This stream supplies one quality level.";
}

function bindYakaPlayerStatus(){
 const video=$("videoPlayer"),message=$("playerMessage");
 const update=(text)=>{if(!$("playerModal").hidden)message.textContent=text;};
 video.addEventListener("loadstart",()=>update("Preparing your YAKAFLIX catalogue…"));
 video.addEventListener("loadedmetadata",()=>update("Stream connected. Preparing playback…"));
 video.addEventListener("canplay",()=>update("Video is ready. Starting playback…"));
 video.addEventListener("playing",()=>update(""));
 video.addEventListener("waiting",()=>update("The stream is responding, but video is buffering…"));
 video.addEventListener("stalled",()=>update("The stream has paused briefly. YAKAFLIX is waiting for it to resume…"));
 video.addEventListener("error",()=>update("The video could not load. Please try again shortly."));
}
bindYakaPlayerStatus();
function requireYakaMember(){
 if(yakaUser)return true;
 const dialog=$("yakaAuthDialog");
 if(dialog){dialog.hidden=false;document.body.style.overflow="hidden";}
 return false;
}
function playLiveChannel(item){
 if(!requireYakaMember()||!item||!item.enabled||!item.playingurl)return;
 currentLiveChannelId=item.id;
 const officialName=item.name||item.title||"Live TV";
 $("playerTitle").textContent=officialName;
 $("playerMessage").textContent="Connecting to YAKAFLIX live TV…";
 $("downloadMovie").hidden=true;$("downloadMovie").removeAttribute("href");
 $("playerModal").hidden=false;document.body.style.overflow="hidden";
 updateLivePlayerControls();
 playTitle({...item,title:officialName,streamUrl:item.playingurl,downloadUrl:""});
 if(item.source==="UG SHACKS"){
  $("officialSourceLink").hidden=false;
  $("officialSourceLink").href="https://movie-api.shacks.tech/api/channels";
  $("officialSourceLink").textContent="YAKAFLIX channel information ↗";
 }else{
  $("officialSourceLink").hidden=true;
  $("officialSourceLink").removeAttribute("href");
 }
}

async function resolveMlegacyPlayback(item){
 if(!item||item.source!=="MlegacyTV"||!item.providerId)throw new Error("This MlegacyTV title has no valid provider ID.");
 const response=await fetch("/api/mlegacy-playback?kind="+(item.type==="Series"?"tv":"movie")+"&id="+encodeURIComponent(item.providerId),{headers:{Accept:"application/json"}});
 const payload=await response.json();
 if(!response.ok)throw new Error(payload.error||"MlegacyTV could not prepare playback.");
 return {...item,streamUrl:payload.streamUrl||"",embedUrl:payload.embedUrl||"",downloadUrl:""};
}
function playTitle(item){
 if(!requireYakaMember()||!item)return;
 const video=$("videoPlayer"),youtube=$("youtubePlayer"),download=$("downloadMovie"),message=$("playerMessage"); const sourceLink=$("officialSourceLink");if(sourceLink){sourceLink.hidden=true;sourceLink.removeAttribute("href");}
 const mlegacy=$("mlegacyEmbedPlayer");if(mlegacy){mlegacy.hidden=true;mlegacy.src="about:blank";}
 youtube.hidden=true;youtube.src="about:blank";const live=$("liveTvPlayer");live.hidden=true;live.src="about:blank";const liveNotice=$("livePlayerNotice");if(liveNotice)liveNotice.hidden=true;video.hidden=false;
 if(item.embedUrl){
   resetYakaVideo();video.hidden=true;
   if(mlegacy){mlegacy.hidden=false;mlegacy.src=item.embedUrl;}
   $("playerTitle").textContent=item.title;
   message.textContent="Connecting to the MlegacyTV player inside YAKAFLIX…";
   download.hidden=true;download.removeAttribute("href");
   $("playerModal").hidden=false;document.body.style.overflow="hidden";return;
 }
 if(item.youtubeId){
   resetYakaVideo();video.hidden=true;youtube.hidden=false;
   youtube.src="https://www.youtube-nocookie.com/embed/"+encodeURIComponent(item.youtubeId)+"?autoplay=1&rel=0";
   $("playerTitle").textContent=item.title;
   message.textContent="Playing the official creator upload. Internet connection and YouTube availability apply.";
   download.hidden=true;download.removeAttribute("href");
   $("playerModal").hidden=false;document.body.style.overflow="hidden";return;
 }
 // The user has explicitly pressed Play: allow the browser to fetch enough media to begin promptly.
 video.preload=lowDataMode?"metadata":"auto";
 $("playerTitle").textContent=item.title;
 resetYakaVideo();
 video.hidden=!item.streamUrl;
 message.style.cssText="";
 message.parentElement.style.cssText="";
 if(item.streamUrl){
   message.textContent="Loading authorised stream…";
   const stream=String(item.streamUrl);
   const isHls=/\.m3u8(?:$|[?#])/i.test(stream)||/mpegurl/i.test(String(item.streamType||""));
   if(isHls && video.canPlayType("application/vnd.apple.mpegurl") && !window.Hls){
     video.src=stream;video.load();message.textContent="Using your browser's native HLS player. Quality is controlled by the stream.";
   }else if(isHls){
     message.textContent="Preparing stream for your connection…";
     ensureHlsLibrary().then(Hls=>{
      if(!Hls.isSupported()){
       if(video.canPlayType("application/vnd.apple.mpegurl")){video.src=stream;video.load();return;}
       video.hidden=true;message.textContent="This device cannot play this HLS stream. Please update the browser and try again.";return;
      }
      // Mobile-first adaptive streaming: begin at the smallest rendition, then
      // let HLS step up only after measured bandwidth is stable. Keep a deeper
      // forward buffer so short mobile-network dips do not freeze playback.
      const mobilePlayback=window.matchMedia("(max-width: 700px)").matches;
      const hls=new Hls({
       enableWorker:true,
       lowLatencyMode:false,
       startLevel:(lowDataMode||mobilePlayback)?0:-1,
       autoStartLoad:true,
       abrEwmaDefaultEstimate:500000,
       abrBandWidthFactor:0.72,
       abrBandWidthUpFactor:0.55,
       maxBufferLength:lowDataMode?45:60,
       maxMaxBufferLength:lowDataMode?75:100,
       maxBufferSize:lowDataMode?32*1000*1000:60*1000*1000,
       backBufferLength:lowDataMode?12:30,
       maxBufferHole:0.5,
       maxFragLookUpTolerance:0.25,
       fragLoadingMaxRetry:6,
       fragLoadingRetryDelay:1000,
       fragLoadingMaxRetryTimeout:30000,
       manifestLoadingMaxRetry:4,
       levelLoadingMaxRetry:5,
       capLevelToPlayerSize:true
      });
      yakaHlsInstance=hls;
      hls.loadSource(stream);hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED,()=>{
       setPlayerQualityLevels(hls);
       hls.autoLevelCapping=lowDataMode?0:-1;
       message.textContent="If playback does not start, press Play.";
       video.play().catch(()=>{message.textContent="Tap Play to start the authorised stream.";});
      });
      hls.on(Hls.Events.LEVELS_UPDATED,()=>setPlayerQualityLevels(hls));
      hls.on(Hls.Events.ERROR,(_event,data)=>{
       if(!data||!data.fatal)return;
       if(data.type===Hls.ErrorTypes.NETWORK_ERROR){message.textContent="Network interrupted. Reconnecting to the stream…";hls.startLoad();}
       else if(data.type===Hls.ErrorTypes.MEDIA_ERROR){message.textContent="Recovering video playback…";hls.recoverMediaError();}
       else{message.textContent="This authorised stream could not be played. Please try again later.";hls.destroy();if(yakaHlsInstance===hls)yakaHlsInstance=null;}
      });
     }).catch(()=>{message.textContent="Could not load HLS playback support. Check your connection and try again.";});
   }else if(isHls && video.canPlayType("application/vnd.apple.mpegurl")){
     video.src=stream;video.load();message.textContent="Using your browser's native HLS player. Quality is controlled by the stream.";
   }else if(isHls){
     video.hidden=true;
     message.textContent="This device cannot play this HLS stream. Please update the browser and try again.";
   }else{
     video.src=stream;video.load();
   }
   if(item.downloadUrl){download.href=item.downloadUrl;download.hidden=false}else{download.removeAttribute("href");download.hidden=true}
 }else{
   download.removeAttribute("href");download.hidden=true;
   message.textContent="This title is in the YAKAFLIX collection, but its video is not ready yet. It will play here when playback becomes available.";
   message.style.cssText="font-size:16px;line-height:1.7;text-align:center;max-width:620px;padding:70px 24px;color:#eee";
   message.parentElement.style.cssText="justify-content:center;min-height:260px;background:#080808";
   toast("Opened in YAKAFLIX. Playback access is not connected yet.");
 }
 $("playerModal").hidden=false;document.body.style.overflow="hidden";
 if(item.streamUrl && !/\.m3u8(?:$|[?#])/i.test(String(item.streamUrl))){
   const playPromise=video.play();if(playPromise&&playPromise.catch)playPromise.catch(()=>{message.textContent="Tap Play to start the authorised stream.";});
 }else if(item.streamUrl && video.canPlayType("application/vnd.apple.mpegurl")){
   video.play().catch(()=>{message.textContent="Tap Play to start the authorised stream.";});
 }
}
function closePlayer(){currentLiveChannelId="";updateLivePlayerControls();resetYakaVideo();const live=$("liveTvPlayer");live.src="about:blank";live.hidden=true;const mlegacy=$("mlegacyEmbedPlayer");if(mlegacy){mlegacy.src="about:blank";mlegacy.hidden=true;}const notice=$("livePlayerNotice");if(notice)notice.hidden=true;const yt=$("youtubePlayer");yt.src="about:blank";yt.hidden=true;$("videoPlayer").hidden=false;$("playerModal").hidden=true;document.body.style.overflow=""}
function showDetailPanel(name){
 const tabs=[...document.querySelectorAll(".detail-tab")],panels=[...document.querySelectorAll(".detail-panel")];
 tabs.forEach(tab=>{const active=tab.dataset.panel==="panel"+name;tab.classList.toggle("active",active);tab.setAttribute("aria-selected",String(active));});
 panels.forEach(panel=>{const active=panel.id==="panel"+name;panel.classList.toggle("active",active);panel.hidden=!active;});
}
function setupDetailTabs(item){
 const isSeries=String(item.type||"").trim().toLowerCase()==="series";
 const episodesTab=$("tabEpisodes");
 episodesTab.hidden=!isSeries;
 const similar=$("similarGrid");
 const related=catalogue.filter(x=>x!==item&&itemKey(x)!==itemKey(item)&&(
   (item.genre&&x.genre&&item.genre.toLowerCase()===x.genre.toLowerCase())||
   (item.type&&x.type===item.type)
 )).slice(0,12);
 similar.innerHTML=related.length?related.map((x,i)=>cardMarkup(x,i)).join(""):'<p class="catalogue-empty">More titles will appear here as the catalogue grows.</p>';
 bindCards(similar);
 showDetailPanel(isSeries?"Episodes":"Trailers");
}
function enableDetailSwipe(){
 const host=$("detailPanels");if(host.dataset.swipeBound)return;host.dataset.swipeBound="1";
 let startX=0,startY=0;
 host.addEventListener("touchstart",e=>{const t=e.touches[0];startX=t.clientX;startY=t.clientY;},{passive:true});
 host.addEventListener("touchend",e=>{
  const t=e.changedTouches[0],dx=t.clientX-startX,dy=t.clientY-startY;
  if(Math.abs(dx)<55||Math.abs(dx)<Math.abs(dy)*1.25)return;
  const order=[...document.querySelectorAll(".detail-tab:not([hidden])")];
  const active=Math.max(0,order.findIndex(x=>x.classList.contains("active")));
  const next=order[Math.max(0,Math.min(order.length-1,active+(dx<0?1:-1)))];
  if(next)showDetailPanel(next.dataset.panel.replace("panel",""));
 },{passive:true});
 document.querySelectorAll(".detail-tab").forEach(tab=>tab.addEventListener("click",()=>showDetailPanel(tab.dataset.panel.replace("panel",""))));
}
async function openDetails(item){
 if(!requireYakaMember())return;
 selected=item;
 $("modalTitle").textContent=item.title;
 $("modalYear").textContent=[item.year,item.duration,item.quality,item.size,item.accessLabel].filter(Boolean).join(" · ");
 const playLabel=$("modalPlay").querySelector("span");
 $("modalPlay").disabled=!!item.comingSoon;
 if(playLabel)playLabel.textContent=item.comingSoon?"Coming Soon":"Play";
 const playbackNote=$("modalPlaybackNote");
 if(playbackNote)playbackNote.textContent=item.source==="PearlPix"&&item.accessLabel!=="FREE"
   ?(item.accessLabel==="PAID"?"This title requires its authorised access. YAKAFLIX cannot bypass access restrictions.":"YAKAFLIX has not confirmed free access for this title.")
   :(item.streamUrl?"This title is ready to play inside YAKAFLIX.":"YAKAFLIX has not received a playable stream for this title.");
 $("modalDescription").textContent=(item.desc||"Loading title information…")+(item.cast?" VJ: "+item.cast+".":"");
 const sourceLink=$("modalSource");
 if(sourceLink){
   sourceLink.hidden=true;
   sourceLink.textContent="YAKAFLIX";
 }
 $("modalImage").style.backgroundImage=item.img?'url("'+item.img+'")':"none";
 $("detailModal").hidden=false;document.body.style.overflow="hidden";
 setupDetailTabs(item);enableDetailSwipe();
 $("addList").textContent=saved.includes(itemKey(item))||saved.includes(item.title)?"✓":"＋";
 $("episodeTools").hidden=item.type!=="Series"||item.source!=="UG SHACKS";
 const episodeList=$("episodeList");
 if(episodeList)episodeList.textContent=item.type==="Series"?"Loading seasons and episodes…":"";

 if(item.source==="UG SHACKS"&&item.type==="Series"){
   try{
     const seriesId=item.seriesCode||item.providerId;
     if(!seriesId)throw new Error("YAKAFLIX could not identify this series.");
     const response=await fetch("/api/ugshacks-series?id="+encodeURIComponent(seriesId),{headers:{Accept:"application/json"}});
     const payload=await response.json();
     if(!response.ok)throw new Error(payload.error||"Series lookup failed");
     if(selected!==item)return;
     const episodes=Array.isArray(payload.episodes)?payload.episodes:[];
     if(!episodeList)return;
     episodeList.replaceChildren();
     const seasonMap=new Map();
     episodes.forEach((ep,index)=>{
       const codeMatch=String(ep.code||"").match(/^S(\d+)E(\d+)$/i);
       const titleCode=String(ep.title||"").match(/S(\d+)E(\d+)/i);
       const titleEnd=String(ep.title||"").match(/(?:episode|ep)[\s._-]*(\d+)\s*$/i)||String(ep.title||"").match(/(\d+)\s*$/);
       const season=Number(ep.season||(codeMatch&&codeMatch[1])||(titleCode&&titleCode[1])||1);
       const code=String(ep.code||"").toUpperCase();
       const episode=Number(ep.episode||(codeMatch&&codeMatch[2])||(titleCode&&titleCode[2])||(titleEnd&&titleEnd[1])||(index+1));
       const normalized={...ep,season,episode};
       if(!seasonMap.has(season))seasonMap.set(season,[]);
       seasonMap.get(season).push(normalized);
     });
     const seasons=[...seasonMap.entries()].sort((a,b)=>a[0]-b[0]);
     if(!episodes.length){
       episodeList.textContent="No episodes were returned for this series.";
     }else{
       const toolbar=document.createElement("div");
       toolbar.className="series-season-toolbar";
       const seasonLabel=document.createElement("label");
       seasonLabel.textContent="Season";
       const seasonSelect=document.createElement("select");
       seasonSelect.className="series-season-select";
       seasonSelect.setAttribute("aria-label","Choose season");
       seasons.forEach(([season,items])=>{
         const option=document.createElement("option");
         option.value=String(season);
         option.textContent="Season "+season+" · "+items.length+" episodes";
         seasonSelect.appendChild(option);
       });
       toolbar.append(seasonLabel,seasonSelect);
       const episodeCards=document.createElement("div");
       episodeCards.className="series-episode-cards";
       episodeList.append(toolbar,episodeCards);
       const renderSeason=()=>{
         const selectedSeason=Number(seasonSelect.value);
         const items=seasonMap.get(selectedSeason)||[];
         episodeCards.replaceChildren();
         items.forEach((ep,index)=>{
           const button=document.createElement("button");
           button.type="button";
           button.className="series-episode-card";
           const thumb=document.createElement("span");
           thumb.className="series-episode-thumb";
           if(ep.image){thumb.style.backgroundImage='url("'+String(ep.image).replace(/["\\\\]/g,"")+'")';}
           else thumb.textContent="▶";
           const info=document.createElement("span");
           info.className="series-episode-info";
           const title=document.createElement("strong");
           title.textContent="Episode "+ep.episode;
           const subtitle=document.createElement("small");
           subtitle.textContent=ep.title||("Episode "+ep.episode);
           const meta=document.createElement("small");
           meta.className="series-episode-meta";
           meta.textContent=ep.duration||("S"+String(selectedSeason).padStart(2,"0")+"E"+String(ep.episode).padStart(2,"0"));
           info.append(title,subtitle,meta);
           const playIcon=document.createElement("span");
           playIcon.className="series-episode-play";
           playIcon.textContent="▶";
           button.append(thumb,info,playIcon);
           button.addEventListener("click",()=>{
             const episodeTitle=(item.seriesTitle||item.title)+" — S"+String(selectedSeason).padStart(2,"0")+"E"+String(ep.episode).padStart(2,"0");
             selected={...item,id:"ugshacks-"+ep.id,providerId:ep.id,title:episodeTitle,
               streamUrl:ep.streamUrl,downloadUrl:ep.downloadUrl,episode:ep.episode,season:selectedSeason,
               episodeCode:"S"+String(selectedSeason).padStart(2,"0")+"E"+String(ep.episode).padStart(2,"0"),
               desc:ep.description||item.desc,img:ep.image||item.img};
             $("modalTitle").textContent=episodeTitle;
             $("modalYear").textContent=[item.cast,item.quality,selected.episodeCode].filter(Boolean).join(" · ");
             $("modalDescription").textContent=selected.desc||"";
             $("modalImage").style.backgroundImage=selected.img?'url("'+selected.img.replace(/["\\\\]/g,"%22")+'")':"none";
             if(playbackNote)playbackNote.textContent="Selected episode is ready to play inside YAKAFLIX.";
             if(playLabel)playLabel.textContent="Play Episode";
             episodeCards.querySelectorAll(".series-episode-card").forEach(card=>card.classList.toggle("selected",card===button));
           });
           episodeCards.appendChild(button);
         });
       };
       seasonSelect.addEventListener("change",renderSeason);
       renderSeason();
       const count=document.createElement("p");
       count.className="series-episode-count";
       count.textContent=episodes.length+" "+(episodes.length===1?"episode":"episodes")+" available · "+seasons.length+" "+(seasons.length===1?"season":"seasons");
       episodeList.appendChild(count);
     }
   }catch(error){
     console.warn("UG SHACKS series lookup:",error);
     if(episodeList)episodeList.textContent="Episodes are temporarily unavailable: "+error.message;
   }
 }
}
function closeDetails(){$("detailModal").hidden=true;document.body.style.overflow=""}
function search(){Object.keys(cataloguePages).forEach(key=>cataloguePages[key]=1);renderRows();}
$("livePrevBtn").onclick=()=>tuneLiveChannel(-1);$("liveNextBtn").onclick=()=>tuneLiveChannel(1);$("livePlayerFavourite").onclick=()=>{if(currentLiveChannelId)toggleLiveFavourite(currentLiveChannelId);};
$("refreshLiveTv").onclick=()=>loadShacksChannels(true);
$("closeModal").onclick=closeDetails;$("closePlayer").onclick=closePlayer;$("playerModal").addEventListener("click",e=>{if(e.target===$("playerModal"))closePlayer()});$("detailModal").addEventListener("click",e=>{if(e.target===$("detailModal"))closeDetails()});document.addEventListener("keydown",e=>{if(e.key==="Escape"){closePlayer();closeDetails();$("profileMenu").hidden=true;$("searchBar").hidden=true}});
$("addList").onclick=()=>{if(!selected)return;const key=itemKey(selected);if(saved.includes(key)||saved.includes(selected.title)){saved=saved.filter(x=>x!==key&&x!==selected.title);toast("Removed from My List")}else{saved.push(key);toast("Added to My List")}localStorage.setItem("yakaflix-list",JSON.stringify(saved));$("addList").textContent=saved.includes(key)?"✓":"＋";renderSaved()};
const dataSaverButton=$("yakaDataSaver");if(dataSaverButton)dataSaverButton.onclick=toggleDataSaver;updateDataSaverUI();
$("searchToggle").onclick=()=>{$("searchBar").hidden=!$("searchBar").hidden;if(!$("searchBar").hidden)$("searchInput").focus()};
$("clearSearch").onclick=()=>{$("searchInput").value="";search()};$("searchInput").addEventListener("input",search);

const ADULT_API_ROOT="https://movie-api.shacks.tech/api/adult";
const ADULT_CATEGORIES=[
 {slug:"trending",name:"Trending"},
 {slug:"amateur",name:"Amateur"},
 {slug:"milf",name:"MILF"},
 {slug:"big-tits",name:"Big Tits"},
 {slug:"anal",name:"Anal"},
 {slug:"lesbian",name:"Lesbian"},
 {slug:"ebony",name:"Ebony"},
 {slug:"asian",name:"Asian"},
 {slug:"latina",name:"Latina"},
 {slug:"creampie",name:"Creampie"},
 {slug:"pov",name:"POV"},
 {slug:"blowjob",name:"Blowjob"},
 {slug:"hardcore",name:"Hardcore"},
 {slug:"mature",name:"Mature"},
 {slug:"interracial",name:"Interracial"},
 {slug:"threesome",name:"Threesome"},
 {slug:"group",name:"Group"},
 {slug:"lingerie",name:"Lingerie"},
 {slug:"public",name:"Public"},
 {slug:"blonde",name:"Blonde"}
];
let adultCurrentCategory="trending";
let adultSearchTerm="";
let adultCurrentPage=1;
let adultHasMore=false;
let adultRequestMode="category";
let adultRequestSequence=0;
window.yakaAdultLoaded=false;
function adultRows(payload){
 if(Array.isArray(payload))return payload;
 if(!payload||typeof payload!=="object")return [];
 for(const key of ["videos","items","results","titles","data","trending","releases","trending_releases","popular","categories","popular_categories","shelves"]){
  const value=payload[key];
  if(Array.isArray(value))return value;
  if(value&&typeof value==="object"){const nested=adultRows(value);if(nested.length)return nested;}
 }
 return [];
}
function adultPagination(payload,count){
 const objects=[payload,payload&&payload.pagination,payload&&payload.meta,payload&&payload.data&&payload.data.pagination,payload&&payload.data&&payload.data.meta].filter(x=>x&&typeof x==="object"&&!Array.isArray(x));
 for(const meta of objects){
  if(meta.has_more!==undefined)return Boolean(meta.has_more);
  if(meta.hasMore!==undefined)return Boolean(meta.hasMore);
  if(meta.next_page!==undefined)return meta.next_page!==null&&meta.next_page!==false&&meta.next_page!=="";
  if(meta.nextPage!==undefined)return meta.nextPage!==null&&meta.nextPage!==false&&meta.nextPage!=="";
  const page=Number(meta.current_page||meta.page||meta.page_number),total=Number(meta.last_page||meta.total_pages||meta.totalPages);
  if(page>0&&total>0)return page<total;
 }
 return count>=20;
}
function adultId(item){return String(item.id||item.video_id||item.videoId||item.slug||item.code||"").trim();}
function adultTitle(item){return String(item.title||item.name||item.label||"Untitled").trim();}
function adultPoster(item){
 const value=item.poster||item.thumbnail||item.image||item.cover||item.thumb||"";
 if(typeof value!=="string")return "";
 try{const u=new URL(value,"https://movie-api.shacks.tech");return u.protocol==="https:"&&u.hostname==="movie-api.shacks.tech"&&u.pathname.startsWith("/api/adult/img/")?u.href:"";}catch{return "";}
}
function renderAdultCards(items,append=false){
 const host=$("adultResults");if(!host)return;
 const valid=items.filter(x=>x&&adultId(x));
 const html=valid.map(item=>{
  const id=escapeHTML(adultId(item)),title=escapeHTML(adultTitle(item)),poster=adultPoster(item);
  return '<button class="adult-card" type="button" data-adult-id="'+id+'">'+(poster?'<img loading="lazy" decoding="async" src="'+escapeHTML(poster)+'" alt="">':'<span class="adult-card-placeholder">18+</span>')+'<span>'+title+'</span></button>';
 }).join("");
 if(append)host.insertAdjacentHTML("beforeend",html);else host.innerHTML=html;
 if(!append&&!valid.length)host.innerHTML='<p class="adult-empty">No titles were returned for this section.</p>';
 host.querySelectorAll("[data-adult-id]:not([data-bound])").forEach(card=>{card.dataset.bound="yes";card.addEventListener("click",()=>playAdultVideo(card.dataset.adultId));});
}
function renderAdultPagination(){
 const button=$("adultLoadMore");if(!button)return;
 button.hidden=!adultHasMore;
 button.disabled=false;
 button.textContent="Load more";
}
function renderAdultCategoryChips(){
 const host=$("adultCategoryChips");if(!host)return;
 host.innerHTML=ADULT_CATEGORIES.map(item=>'<button type="button" class="adult-filter '+(item.slug===adultCurrentCategory&&adultRequestMode==="category"?"active":"")+'" data-adult-category="'+escapeHTML(item.slug)+'">'+escapeHTML(item.name)+'</button>').join("");
 host.querySelectorAll("[data-adult-category]").forEach(button=>button.addEventListener("click",()=>loadAdultCategory(button.dataset.adultCategory)));
}
async function adultRequest(path){
 const response=await fetch(ADULT_API_ROOT+path,{headers:{Accept:"application/json"},credentials:"omit"});
 if(!response.ok)throw new Error("YAKAFLIX returned HTTP "+response.status);
 return response.json();
}
function adultPath(page){
 if(adultRequestMode==="search")return "/search?q="+encodeURIComponent(adultSearchTerm)+"&page="+page;
 if(adultCurrentCategory==="trending")return "/category/trending?page="+page;
 return "/category/"+encodeURIComponent(adultCurrentCategory)+"?page="+page;
}
async function loadAdultDashboard(){
 if(window.yakaAdultLoaded)return;
 const status=$("adultStatus");if(status)status.textContent="Loading restricted catalogue…";
 try{
  const payload=await adultRequest("/dashboard");
  window.yakaAdultLoaded=true;
  adultRequestMode="category";adultCurrentCategory="trending";adultCurrentPage=1;
  const items=adultRows(payload);
  renderAdultCards(items);
  adultHasMore=adultPagination(payload,items.length);
  renderAdultCategoryChips();renderAdultPagination();
  $("adultResultsTitle").textContent="Trending";
  if(status)status.textContent=items.length+" trending titles loaded.";
 }catch(error){if(status)status.textContent="Could not load the adult catalogue: "+error.message;}
}
async function loadAdultCategory(slug){
 adultCurrentCategory=slug;adultRequestMode="category";adultCurrentPage=1;adultHasMore=false;
 const requestId=++adultRequestSequence,status=$("adultStatus");
 renderAdultCategoryChips();renderAdultPagination();
 if(status)status.textContent="Loading category…";
 try{
  const payload=await adultRequest(adultPath(1));if(requestId!==adultRequestSequence)return;
  const items=adultRows(payload);renderAdultCards(items);
  adultHasMore=adultPagination(payload,items.length);renderAdultPagination();
  $("adultResultsTitle").textContent=(ADULT_CATEGORIES.find(x=>x.slug===slug)||{name:slug.replace(/[-_]/g," ")}).name;
  if(status)status.textContent=items.length+" titles loaded.";
 }catch(error){if(requestId===adultRequestSequence&&status)status.textContent="Category unavailable: "+error.message;}
}
async function searchAdult(){
 const q=$("adultSearchInput").value.trim();if(!q)return;
 adultSearchTerm=q;adultRequestMode="search";adultCurrentPage=1;adultHasMore=false;
 const requestId=++adultRequestSequence,status=$("adultStatus");
 renderAdultCategoryChips();renderAdultPagination();
 if(status)status.textContent="Searching…";
 try{
  const payload=await adultRequest(adultPath(1));if(requestId!==adultRequestSequence)return;
  const items=adultRows(payload);renderAdultCards(items);
  adultHasMore=adultPagination(payload,items.length);renderAdultPagination();
  $("adultResultsTitle").textContent="Search results";
  if(status)status.textContent=items.length+" search results loaded.";
 }catch(error){if(requestId===adultRequestSequence&&status)status.textContent="Search failed: "+error.message;}
}
async function loadMoreAdult(){
 if(!adultHasMore)return;
 const button=$("adultLoadMore"),status=$("adultStatus"),nextPage=adultCurrentPage+1,requestId=++adultRequestSequence;
 if(button){button.disabled=true;button.textContent="Loading…";}
 if(status)status.textContent="Loading more titles…";
 try{
  const payload=await adultRequest(adultPath(nextPage));if(requestId!==adultRequestSequence)return;
  const items=adultRows(payload);renderAdultCards(items,true);
  adultCurrentPage=nextPage;adultHasMore=adultPagination(payload,items.length);
  renderAdultPagination();
  if(status)status.textContent=items.length+" more titles loaded.";
 }catch(error){if(status)status.textContent="Could not load more titles: "+error.message;if(button){button.disabled=false;button.textContent="Retry";}}
}
async function playAdultVideo(id){
 const status=$("adultStatus");if(status)status.textContent="Resolving video…";
 try{
  const metadata=await adultRequest("/video/"+encodeURIComponent(id));
  const resolved=metadata.video||metadata.item||metadata.data||metadata;
  const title=String(resolved.title||"Adult video");
  const stream=String(resolved.stream||resolved.streamUrl||resolved.playUrl||"");
  const allowed=stream.startsWith(ADULT_API_ROOT+"/stream/")||stream.startsWith("/api/adult/stream/");
  const streamUrl=allowed?(stream.startsWith("/")?"https://movie-api.shacks.tech"+stream:stream):ADULT_API_ROOT+"/stream/"+encodeURIComponent(id);
  const player=$("videoPlayer"),backdrop=$("playerModal");
  $("playerTitle").textContent=title;$("playerMessage").textContent="18+ restricted playback · YAKAFLIX";
  $("downloadMovie").hidden=true;$("downloadMovie").removeAttribute("href");
  $("liveTvPlayer").hidden=true;$("youtubePlayer").hidden=true;player.hidden=false;player.src=streamUrl;player.load();backdrop.hidden=false;document.body.style.overflow="hidden";
  player.play().catch(()=>{});
  if(status)status.textContent="Playback opened.";
 }catch(error){if(status)status.textContent="Could not open this video: "+error.message;}
}
$("adultConfirmAge").onclick=()=>{
 sessionStorage.setItem("yaka-adult-confirmed","yes");
 $("adultAgeGate").hidden=true;document.body.style.overflow="";
 if(activePage()==="adult")loadAdultDashboard();
};
$("adultLeave").onclick=()=>{sessionStorage.removeItem("yaka-adult-confirmed");$("adultAgeGate").hidden=true;document.body.style.overflow="";location.hash="#home";};
$("adultRefresh").onclick=()=>{window.yakaAdultLoaded=false;adultRequestSequence++;loadAdultDashboard();};
$("adultTrending").onclick=()=>{window.yakaAdultLoaded=false;adultRequestSequence++;adultCurrentCategory="trending";adultRequestMode="category";loadAdultDashboard();};
$("adultLoadMore").onclick=loadMoreAdult;
$("adultSearchForm").addEventListener("submit",event=>{event.preventDefault();searchAdult();});

// Hash-based page navigation and a touch-friendly More menu.
const mobileMenu=$("mobileMenu"),desktopMore=$("desktopMore"),moreMenu=$("moreMenu"),menuScrim=$("menuScrim");
const routeAliases={"tvHub":"live-tv","ugandaTv":"live-tv","internationalTv":"live-tv","africa":"east-africa","freeCinema":"free-cinema","kidsZone":"kids-zone","mylist":"my-list","seriesSection":"series"};
const pageTitles={"home":"Home","movies":"Movies","series":"Series","new-popular":"New & Popular","live-tv":"Live TV","vj-zone":"VJ Zone","animation":"Animation & Anime","east-africa":"East Africa","free-cinema":"Free Cinema","kids-zone":"Kids Zone","my-list":"My List","adult":"18+ Adult"};
function activePage(){
 const raw=decodeURIComponent(location.hash.replace(/^#/,""))||"home";
 const route=routeAliases[raw]||raw;
 return pageTitles[route]?route:"home";
}
function showPage(){
 const route=activePage();
  if(route==="adult"&&activeProfile==="Kids"){location.hash="#kids-zone";return;}
 if(route==="adult"&&!sessionStorage.getItem("yaka-adult-confirmed")){
  $("adultAgeGate").hidden=false;
  document.body.style.overflow="hidden";
 }else if(route==="adult"){
  $("adultAgeGate").hidden=true;
  document.body.style.overflow="";
  if(!window.yakaAdultLoaded)loadAdultDashboard();
 }
 document.querySelectorAll(".page-view").forEach(page=>page.classList.toggle("active",page.dataset.page===route));
 document.querySelectorAll("[data-route-link]").forEach(link=>link.classList.toggle("active",link.dataset.routeLink===route));
 document.body.dataset.page=route;
 document.title=(pageTitles[route]||"Home")+" | YAKAFLIX";
 closeMobileNav();
 window.scrollTo({top:0,behavior:"auto"});
}
function closeMobileNav(){if(moreMenu)moreMenu.hidden=true;if(menuScrim)menuScrim.hidden=true;if(mobileMenu){mobileMenu.setAttribute("aria-expanded","false");mobileMenu.setAttribute("aria-label","Open navigation menu");}if(desktopMore)desktopMore.setAttribute("aria-expanded","false");}
function toggleMoreMenu(button){
 const open=moreMenu.hidden;moreMenu.hidden=!open;if(menuScrim)menuScrim.hidden=!open;
 if(mobileMenu){mobileMenu.setAttribute("aria-expanded",String(open));mobileMenu.setAttribute("aria-label",open?"Close navigation menu":"Open navigation menu");}
 if(desktopMore)desktopMore.setAttribute("aria-expanded",String(open));
}
if(mobileMenu){mobileMenu.setAttribute("aria-expanded","false");mobileMenu.onclick=()=>toggleMoreMenu(mobileMenu);}
if(desktopMore){desktopMore.setAttribute("aria-expanded","false");desktopMore.onclick=()=>toggleMoreMenu(desktopMore);}
const closeMore=$("closeMoreMenu");if(closeMore)closeMore.onclick=closeMobileNav;
document.querySelectorAll("[data-route-link]").forEach(link=>link.addEventListener("click",closeMobileNav));
window.addEventListener("hashchange",showPage);
document.addEventListener("click",e=>{if(moreMenu&&!moreMenu.hidden&&!moreMenu.contains(e.target)&&(!mobileMenu||!mobileMenu.contains(e.target))&&(!desktopMore||!desktopMore.contains(e.target)))closeMobileNav();});
if(!location.hash)history.replaceState(null,"","#home");
showPage();
$("tvCategoryTabs").querySelectorAll("[data-tv-filter]").forEach(button=>button.addEventListener("click",()=>{activeTvFilter=button.dataset.tvFilter;$("tvCategoryTabs").querySelectorAll("[data-tv-filter]").forEach(x=>x.classList.toggle("active",x===button));renderLiveTv();}));
(function removeEscapedNewlineArtifacts(){
 const clean=root=>{const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode()){if(walker.currentNode.nodeValue.trim()==="\\\
")nodes.push(walker.currentNode);}nodes.forEach(n=>n.remove());};
 clean(document.body);
 new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===Node.TEXT_NODE){if(node.nodeValue.trim()==="\\\
")node.remove();}else if(node.nodeType===Node.ELEMENT_NODE)clean(node);}))).observe(document.body,{childList:true,subtree:true});
})();
$("profileBtn").onclick=()=>{$("profileMenu").hidden=!$("profileMenu").hidden;renderProfiles()};
$("manageProfiles").onclick=()=>toast("Profile management will be connected to secure user accounts.");
$("kidsToggle").onclick=()=>{activeProfile="Kids";localStorage.setItem("yaka-profile","Kids");$("profileMenu").hidden=true;$("profileBtn").textContent="K";renderProfiles();location.hash="#kids-zone";toast("Kids Zone opened.");};
$("accountManage").onclick=()=>{
  $("profileMenu").hidden=true;
  if(!yakaUser){$("loginBtn").click();return;}
  $("yakaAuthDialog").hidden=false;
  $("authHeading").textContent="Your YAKAFLIX account";
  $("authDescription").textContent=yakaUser.email||"Account signed in";
  $("yakaAuthForm").hidden=true;
  $("yakaAuthSwitch").hidden=true;
  $("yakaSignOut").hidden=false;
  document.body.style.overflow="hidden";
};
$("accountMyList").onclick=()=>{$("profileMenu").hidden=true;location.hash="#my-list";};
$("accountSignOut").onclick=async()=>{
  if(!yakaSupabase||!yakaUser)return;
  const {error}=await yakaSupabase.auth.signOut();
  if(error){toast("Could not sign out: "+error.message);return;}
  yakaUser=null;updateAuthUI();$("profileMenu").hidden=true;
  $("yakaAuthDialog").hidden=true;document.body.style.overflow="";
  toast("You have signed out");
};
$("loginBtn").onclick=()=>{
  if(typeof window.yakaOpenAuth==="function"){window.yakaOpenAuth("signin");return;}
  buildAuthDialog();
  const dialog=$("yakaAuthDialog");
  if(dialog){dialog.hidden=false;document.body.style.overflow="hidden";}
};
$("heroPlay").onclick=()=>{if(featuredItem)openDetails(featuredItem);else toast("The catalogue is still loading. Please try again.");};
$("modalPlay").onclick=async()=>{
 const item=selected;
 if(!item)return;
 if(item.comingSoon){$("modalPlaybackNote").textContent="This title has not been released yet.";return;}
 if(item.source==="MlegacyTV"){const button=$("modalPlay"),label=button.querySelector("span");button.disabled=true;if(label)label.textContent="Preparing…";$("modalPlaybackNote").textContent="Preparing MlegacyTV playback…";try{const playable=await resolveMlegacyPlayback(item);if(selected!==item)return;selected=playable;playTitle(playable);}catch(error){$("modalPlaybackNote").textContent=error.message;toast(error.message);}finally{button.disabled=false;if(label)label.textContent="Play";}return;}
 if(item.source!=="PearlPix"&&item.source!=="UG SHACKS"&&item.source!=="Pearl Stream Uganda"){playTitle(item);return;}
 if(item.source==="Pearl Stream Uganda"&&item.accessLabel!=="FREE"&&item.accessLabel!=="FREE · COMING SOON"){
  $("modalPlaybackNote").textContent="YAKAFLIX could not confirm free access for this title.";return;
 }
 if(item.source==="PearlPix"&&item.accessLabel!=="FREE"){
  $("modalPlaybackNote").textContent="YAKAFLIX could not confirm free access for this title.";return;
 }
 const button=$("modalPlay"),label=button.querySelector("span");
 button.disabled=true;if(label)label.textContent="Preparing…";
 $("modalPlaybackNote").textContent="Preparing your YAKAFLIX stream…";
 try{
  const playable=item.source==="UG SHACKS"
   ?await resolveUGShacksPlayback(item)
   :item.source==="Pearl Stream Uganda"
    ?await resolvePearlStreamMovie(item)
    :await resolvePearlPixMovie(item);
  if(selected!==item)return;
  selected=playable;
  $("modalPlaybackNote").textContent="Stream ready. Opening the YAKAFLIX player…";
  playTitle(playable);
 }catch(error){
  $("modalPlaybackNote").textContent=error.message;
  toast(error.message);
 }finally{
  button.disabled=false;
  if(label)label.textContent="Play";
 }
};
$("heroInfo").onclick=()=>{if(featuredItem)openDetails(featuredItem);else location.hash="#movies";};
$("genreChips").querySelectorAll("[data-genre]").forEach(b=>b.onclick=()=>{activeGenre=b.dataset.genre;Object.keys(cataloguePages).forEach(key=>cataloguePages[key]=1);$("genreChips").querySelectorAll(".genre-chip").forEach(x=>x.classList.toggle("active",x===b));renderRows()});
$("clearGenre").onclick=()=>{$("searchInput").value="";activeGenre="All";Object.keys(cataloguePages).forEach(key=>cataloguePages[key]=1);$("genreChips").querySelectorAll(".genre-chip").forEach(x=>x.classList.toggle("active",x.dataset.genre==="All"));renderRows()};
["Trending","Movies","Series"].forEach(label=>{const key=label.toLowerCase(),button=$("more"+label);if(button)button.onclick=()=>{cataloguePages[key]++;renderRows();};});
const moreEastAfrica=$("moreEastAfrica");if(moreEastAfrica)moreEastAfrica.onclick=()=>{cataloguePages.eastAfrica++;renderRows();};
window.addEventListener("scroll",()=> $("topNav").classList.toggle("solid",window.scrollY>35));
$("year").textContent=new Date().getFullYear();$("profileBtn").textContent=activeProfile[0];renderProfiles();renderRows();

/* YAKAFLIX live Supabase connection */
const YAKA_SUPABASE_URL = "https://mfihnxdnhurwiicobiti.supabase.co";
const YAKA_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xqcxdApyHOrFt9hBhG7_ww_oSqywE9H";
let yakaSupabase = null;
let yakaUser = null;

function buildAuthDialog(){
  if($("yakaAuthDialog")) return;
  const wrap=document.createElement("div");
  wrap.id="yakaAuthDialog";
  wrap.className="auth-backdrop";
  wrap.hidden=true;
  wrap.innerHTML=`
    <section class="auth-panel" role="dialog" aria-modal="true" aria-labelledby="authHeading">
      <button type="button" class="auth-close" id="authClose" aria-label="Close">✕</button>
      <div class="brand auth-brand">YAKA<span>FLIX</span></div>
      <h2 id="authHeading">Welcome back</h2>
      <p id="authDescription">Sign in to keep your watchlist and profiles with you.</p>
      <form id="yakaAuthForm" novalidate>
        <label for="yakaEmail">Email address</label>
        <input id="yakaEmail" type="email" autocomplete="email" placeholder="you@example.com">
        <label for="yakaPassword">Password</label>
        <input id="yakaPassword" type="password" autocomplete="current-password" placeholder="Your password">
        <button class="auth-submit" id="yakaAuthSubmit" type="button" onclick="if(typeof window.yakaSubmitAuth==='function'){window.yakaSubmitAuth()}else{var f=document.getElementById('yakaAuthFeedback');if(f)f.textContent='YAKAFLIX sign-in has not initialized. Refresh this page and try again.'}">Sign in</button>
      </form>
      <button type="button" class="auth-switch" id="yakaAuthSwitch">New to YAKAFLIX? Create an account</button>
      <button type="button" class="auth-switch signout-action" id="yakaSignOut" hidden>Sign out</button>
      <p class="auth-feedback" id="yakaAuthFeedback" role="status"></p>
    </section>`;
  document.body.appendChild(wrap);
  let mode="signin";
  const feedback=$("yakaAuthFeedback");
  const setAuthMessage=(message,type="info")=>{feedback.textContent=message;feedback.dataset.state=type;feedback.setAttribute("aria-live",type==="error"?"assertive":"polite");};
  $("authClose").onclick=()=>{wrap.hidden=true;document.body.style.overflow=""};
  wrap.addEventListener("click",e=>{if(e.target===wrap){wrap.hidden=true;document.body.style.overflow=""}});
  $("yakaAuthSwitch").onclick=()=>{
    mode=mode==="signin"?"signup":"signin";
    $("authHeading").textContent=mode==="signin"?"Welcome back":"Create your account";
    $("authDescription").textContent=mode==="signin"?"Sign in to keep your watchlist and profiles with you.":"Create a free YAKAFLIX account to get started.";
    $("yakaAuthSubmit").textContent=mode==="signin"?"Sign in":"Create account";
    $("yakaAuthSwitch").textContent=mode==="signin"?"New to YAKAFLIX? Create an account":"Already have an account? Sign in";
    $("yakaPassword").autocomplete=mode==="signin"?"current-password":"new-password";
    setAuthMessage("");
  };
  $("yakaSignOut").onclick=async()=>{
    if(!yakaSupabase)return;
    const {error}=await yakaSupabase.auth.signOut();
    feedback.textContent=error?error.message:"You have signed out.";
    if(!error){yakaUser=null;updateAuthUI();$("yakaAuthDialog").hidden=true;document.body.style.overflow="";toast("Signed out");}
  };
  const authForm=$("yakaAuthForm");
  // Explicit tap handler: avoids mobile WebView form-submit quirks.
  window.yakaSubmitAuth=async()=>{
    const email=$("yakaEmail").value.trim();
    const password=$("yakaPassword").value;
    const submit=$("yakaAuthSubmit");
    if(!email||!password){setAuthMessage("Enter your email address and password.","error");toast("Email and password are required");return;}
    if(!yakaSupabase){setAuthMessage("Secure sign-in is not connected. Please refresh and try again.","error");toast("Account service unavailable");return;}
    submit.disabled=true;
    submit.textContent=mode==="signin"?"Signing in…":"Creating account…";
    setAuthMessage(mode==="signin"?"Connecting securely…":"Creating your YAKAFLIX account…","loading");
    toast(mode==="signin"?"Signing in…":"Creating your account…");
    try{
      let result=mode==="signup"
        ? await yakaSupabase.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin}})
        : await yakaSupabase.auth.signInWithPassword({email,password});
      if(result.error)throw result.error;
      if(mode==="signup"&&!result.data.session){
        setAuthMessage("Account request received. Check your email for the confirmation link, then sign in.","success");
        toast("Check your email to confirm your account");
        return;
      }
      yakaUser=result.data.user||result.data.session?.user||null;
      updateAuthUI();
      try{await ensureYakaProfile();}catch(profileError){console.warn("YAKAFLIX profile setup:",profileError);}
      wrap.hidden=true;
      document.body.style.overflow="";
      setAuthMessage(mode==="signup"?"Your YAKAFLIX account is ready.":"You are signed in successfully.","success");
      toast(mode==="signup"?"Account created successfully":"Signed in successfully");
    }catch(error){
      console.error("YAKAFLIX authentication failed:",error);
      const message=error?.message||"Please check your connection and try again.";
      const friendly=/fetch|network|load failed|timeout/i.test(message)?"Connection problem. Check your internet and try again.":/invalid login credentials/i.test(message)?"Email or password is incorrect. Check them and try again.":/email not confirmed/i.test(message)?"Please confirm your email using the link we sent you.":/user already registered/i.test(message)?"This email already has an account. Choose Sign in instead.":/password.*(weak|short|length)/i.test(message)?"Choose a stronger password (at least 6 characters).":message;
      setAuthMessage(friendly,"error");toast(friendly);
    }finally{
      submit.disabled=false;
      submit.textContent=mode==="signin"?"Sign in":"Create account";
    }
  };
  // Keep the inline tap handler as the single submit path on mobile browsers.
}
async function ensureYakaProfile(){
  if(!yakaSupabase||!yakaUser)return;
  const {error}=await yakaSupabase.from("profiles").upsert(
    {user_id:yakaUser.id,display_name:activeProfile||"Ash",avatar_key:"default",is_kids:false},
    {onConflict:"user_id,display_name",ignoreDuplicates:true}
  );
  if(error)console.warn("YAKAFLIX profile setup:",error.message);
}
function updateAuthUI(){
  const signedIn=!!yakaUser;
  document.body.classList.toggle("members-locked",!signedIn);
  const memberGate=$("memberGate");if(memberGate)memberGate.hidden=signedIn;
  $("loginBtn").textContent="Sign In";
  $("loginBtn").hidden=signedIn;
  $("loginBtn").classList.toggle("signed-in",signedIn);
  $("profileBtn").hidden=!signedIn;
  $("profileBtn").textContent="Account";
  $("yakaAuthSwitch").hidden=signedIn;
  $("yakaAuthForm").hidden=signedIn;
  $("yakaSignOut").hidden=!signedIn;
  $("authHeading").textContent=signedIn?"Your YAKAFLIX account":"Welcome back";
  $("authDescription").textContent=signedIn?(yakaUser.email||"You are signed in."):"Sign in to keep your watchlist and profiles with you.";
  const email=yakaUser?.email||"";
  const name=email?email.split("@")[0]:"YAKAFLIX member";
  const menuName=$("accountMenuName"),menuEmail=$("accountMenuEmail"),menuAvatar=$("accountMenuAvatar");
  if(menuName)menuName.textContent=name;
  if(menuEmail)menuEmail.textContent=signedIn?email:"Sign in to your account";
  if(menuAvatar)menuAvatar.textContent=(email[0]||"Y").toUpperCase();
  $("accountSignOut").hidden=!signedIn;
  $("accountManage").textContent=signedIn?"Account settings":"Sign in / Create account";
  $("profileBtn").setAttribute("aria-label",signedIn?"Open account menu":"Sign in or create account");
}

function pearlPixRows(payload){
 if(Array.isArray(payload))return payload;
 if(!payload||typeof payload!=="object")return [];
 for(const key of ["movies","items","results","titles","data","records"]){
  const value=payload[key];
  if(Array.isArray(value))return value;
  if(value&&typeof value==="object"){const rows=pearlPixRows(value);if(rows.length)return rows;}
 }
 return [];
}
function pearlPixText(value,max=500){
 if(typeof value==="string"||typeof value==="number")return String(value).replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,max);
 return "";
}
function pearlPixPoster(row){
 for(const key of ["poster","poster_url","posterUrl","image","image_url","imageUrl","thumbnail","cover","backdrop"]){
  const value=pearlPixText(row?.[key],1000);
  try{const url=new URL(value);if(url.protocol==="https:")return url.href;}catch{}
 }
 return "";
}
function pearlPixId(row){return pearlPixText(row?.id||row?.movie_id||row?.movieId||row?.slug||row?.code,100);}
async function loadPearlPixCatalogue(){
 const status=$("freeMoviesStatus");
 try{
  if(status)status.textContent="Preparing your YAKAFLIX collection…";
  const response=await fetch("/api/pearlpix?resource=movies&page=1&per_page=60",{headers:{Accept:"application/json"}});
  const payload=await response.json();
  if(!response.ok)throw new Error(payload.detail||payload.error||"HTTP "+response.status);
  const rows=pearlPixRows(payload);
  const mapped=rows.map(row=>{
   const id=pearlPixId(row),title=pearlPixText(row?.title||row?.name,180),img=pearlPixPoster(row);
   if(!id||!title)return null;
   const vj=pearlPixText(row?.vj||row?.vj_name||row?.translator,80);
   const genre=Array.isArray(row?.genres)?row.genres.map(x=>pearlPixText(x,50)).filter(Boolean).join(", "):(pearlPixText(row?.genre||row?.category||row?.genre_name,100)||"PearlPix");
   const access=pearlPixText(row?.video_access||row?.access||row?.access_type,30).toUpperCase();
   const release=Number(row?.release_date);
   const year=pearlPixText(row?.year||row?.release_year,12)||(release>0?String(new Date(release>9999999999?release:release*1000).getUTCFullYear()):"");
   const free=access==="FREE"||row?.is_free===true||row?.isFree===true||row?.free===true;
   return {id:"pearlpix-"+id,providerId:id,title,year,
    genre,type:"Movie",desc:pearlPixText(row?.overview||row?.description||row?.synopsis||row?.plot,650),
    img,cast:vj,translationLabel:vj?"VJ TRANSLATED":"NOT TRANSLATED",
    duration:pearlPixText(row?.duration,40),quality:pearlPixText(row?.quality,40),
    size:pearlPixText(row?.size,40),source:"PearlPix",sourceKind:"movies",
    isFree:free,accessLabel:free?"FREE":(access==="PAID"?"PAID":"ACCESS NOT STATED"),
    streamUrl:"",group:["trending","movies","pearlpix"]};
  }).filter(item=>item&&item.img);
  const retained=catalogue.filter(item=>item.source!=="PearlPix"),seen=new Set(retained.map(item=>String(item.id||item.title).toLowerCase()));
  const unique=mapped.filter(item=>{const key=item.id.toLowerCase();if(seen.has(key))return false;seen.add(key);return true;});
  catalogue.splice(0,catalogue.length,...retained,...unique);
  renderRows();
  if(status)status.textContent=unique.length+" YAKAFLIX titles ready · playback starts when you press Play";
 }catch(error){
  if(status)status.textContent="YAKAFLIX titles temporarily unavailable · "+error.message;
  console.warn("PearlPix catalogue:",error);
 }
}
async function resolveUGShacksPlayback(item){
 const providerId=String(item?.providerId||"").trim();
 if(!/^sha-[0-9]+$/.test(providerId))throw new Error("UG SHACKS did not provide a valid movie or episode ID.");
 // Keep media on the YAKAFLIX origin. The server proxy forwards Range requests,
 // so browser playback and seeking do not depend on third-party CORS headers.
 return {...item,streamUrl:"/api/ugshacks-playback?id="+encodeURIComponent(providerId),streamType:"",downloadUrl:""};
}

async function resolvePearlStreamMovie(item){
 const providerId=String(item?.providerId||"").trim();
 if(!/^[a-zA-Z0-9_-]+$/.test(providerId))throw new Error("YAKAFLIX could not identify this title's stream.");
 const category=String(item?.genre||item?.category||"").trim();
 const url="/api/pearlstream-media?id="+encodeURIComponent(providerId)+(category?"&category="+encodeURIComponent(category):"");
 return {...item,streamUrl:url,streamType:item.streamType||"",downloadUrl:""};
}

async function resolvePearlPixMovie(item){
 const response=await fetch("/api/pearlpix?resource=movie-stream&id="+encodeURIComponent(item.providerId),{headers:{Accept:"application/json"}});
 const payload=await response.json();
 if(!response.ok)throw new Error(payload.detail||payload.error||"Could not resolve this movie");
 const findUrl=(value,depth=0)=>{
  if(depth>5||!value)return "";
  if(typeof value==="string"){try{const u=new URL(value);return u.protocol==="https:"?u.href:"";}catch{return "";}}
  if(Array.isArray(value)){for(const entry of value){const found=findUrl(entry,depth+1);if(found)return found;}return "";}
  if(typeof value==="object"){
   for(const key of ["stream_url","streamUrl","playback_url","playbackUrl","video_url","videoUrl","url","src","hls","file"]){
    if(value[key]){const found=findUrl(value[key],depth+1);if(found)return found;}
   }
   for(const key of ["data","stream","playback","result","media","sources","links"]){if(value[key]){const found=findUrl(value[key],depth+1);if(found)return found;}}
  }
  return "";
 };
 const streamUrl=findUrl(payload);
 if(!streamUrl)throw new Error("YAKAFLIX could not prepare a secure stream for this title.");
 return {...item,streamUrl,downloadUrl:""};
}

async function loadUGShacksCatalogue(){
  const status=$("ugShacksStatus");
  try{
    if(status)status.textContent="Preparing your YAKAFLIX catalogue…";
    const response=await fetch("/api/ugshacks?limit=1000",{headers:{Accept:"application/json"}});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"HTTP "+response.status);
    const rows=(payload.titles||[]).filter(row=>row&&!row.adult);
    const mapped=rows.map(row=>{
      const isSeries=row.type==="Series";
      const title=isSeries?(row.seriesTitle||row.title):row.title;
      return {
        id:row.id,title,year:"",genre:row.category||"UG SHACKS",country:row.country||row.origin||"",region:row.region||"",language:row.language||"",type:row.type||"Movie",
        desc:row.description||"A title in the YAKAFLIX collection.",
        img:row.poster||row.image||row.imageUrl||row.image_url||row.posterUrl||row.poster_url||row.thumbnail||row.thumbnail_url||row.cover||row.cover_url||"",
        group:(()=>{const regional=/(^|[^a-z])(uganda|ugandan|east africa(n)?|kenya|kenyan|tanzania|tanzanian|rwanda|rwandan|burundi|ethiopia|kampala|luganda|swahili)([^a-z]|$)/i.test([row.country,row.category,row.description,row.title,row.language].join(" "));return isSeries?(regional?["trending","series","africa"]:["trending","series"]):(regional?["trending","movies","africa"]:["trending","movies"]);})(),
        duration:row.duration||"",cast:row.vj||"",vj:row.vj||"",translationLabel:row.vj?"VJ TRANSLATED":"NOT TRANSLATED",isFree:false,source:"UG SHACKS",
        addedAt:row.addedAt||row.createdAt||row.timestamp||"",releaseDate:row.releaseDate||"",isComingSoon:row.isComingSoon===true,
        streamUrl:row.streamUrl,downloadUrl:"https://movie-api.shacks.tech/download/"+row.providerId,
        providerId:row.providerId,seriesCode:isSeries?row.seriesCode:"",seriesTitle:title,
        season:row.season,episode:row.episode,episodeCode:row.episodeCode,
        quality:row.quality||"",size:row.size||""
      };
    });
    const seriesByCode=new Map(),catalogueRows=[];
    for(const item of mapped){
      if(item.type==="Series"){
        const key=item.seriesCode||item.providerId;
        if(!seriesByCode.has(key)){
          const seriesCard={...item,id:"ugshacks-series-"+key};
          seriesByCode.set(key,seriesCard);
          catalogueRows.push(seriesCard);
        }
      }else catalogueRows.push(item);
    }
    const seen=new Set();
    const otherSources=catalogue.filter(item=>item.source!=="UG SHACKS");
    catalogue.splice(0,catalogue.length,...otherSources,...catalogueRows.filter(item=>{
      const key=String(item.id||item.title).toLowerCase();
      if(seen.has(key))return false;
      seen.add(key);return true;
    }));
    renderEditorialHero(catalogue.find(x=>x.type==="Movie"&&x.img)||catalogue[0]);
    renderRows();
    if(status)status.textContent=catalogue.length+" YAKAFLIX titles ready";
    if(status)status.title=payload.note||"";
  }catch(error){
    console.warn("YAKAFLIX catalogue:",error);
    if(status)status.textContent="YAKAFLIX catalogue unavailable · "+error.message;
  }
}


async function loadMlegacyCatalogue(){
 const status=$("mlegacyStatus")||$("pearlStreamStatus");
 let loaded=0,failed=0,added=0,firstError="";
 if(status)status.textContent="Connecting to MlegacyTV…";
 const mapRows=(rows,kind)=>rows.map(row=>{
  if(!row||row.id===undefined||row.id===null||!row.title)return null;
  const title=String(row.title).trim();
  if(!title)return null;
  const genres=Array.isArray(row.genres)?row.genres.map(x=>String(x).trim()).filter(Boolean):String(row.genres||row.genre||"").split(",").map(x=>x.trim()).filter(Boolean);
  const releaseDate=String(row.release_date||row.releaseDate||"");
  const year=String(row.year||releaseDate.slice(0,4)||"");
  const vj=String(row.vj||row.translator||"").trim();
  const mediaType=kind==="series"?"Series":"Movie";
  const poster=String(row.poster_url||row.poster||row.thumbnail_url||row.image_url||"");
  const backdrop=String(row.backdrop_url||row.backdrop||"");
  const duration=Number(row.duration_mins||row.duration_minutes||0);
  return {
   id:"mlegacy-"+kind+"-"+String(row.id),providerId:String(row.id),title,year,
   genre:genres[0]||"MlegacyTV",genres, type:mediaType,
   desc:String(row.overview||row.description||row.synopsis||""),
   img:poster,backdrop,group:["trending",kind==="series"?"series":"movies",...(genres.map(g=>g.toLowerCase()))],
   duration:duration?duration+" min":String(row.duration||""),
   cast:Array.isArray(row.cast)?row.cast.join(", "):String(row.cast||""),
   vj,translationLabel:vj?"VJ TRANSLATED":"NOT TRANSLATED",
   language:String(row.language||row.original_language||""),
   country:String(row.country||row.origin_country||""),
   rating:row.rating===undefined||row.rating===null?"":String(row.rating),
   releaseDate,addedAt:String(row.created_at||row.added_at||""),
   isFree:false,accessLabel:"MLEGACYTV",comingSoon:/upcoming|coming soon|not released/i.test(String(row.status||row.release_status||"")),
   source:"MlegacyTV",sourceKind:kind,providerType:kind,streamUrl:"",embedUrl:"",downloadUrl:"",
   seasonCount:Number(row.seasons_count||row.season_count||0),episodeCount:Number(row.episodes_count||row.episode_count||0),
   tmdbId:row.tmdb_id||""
  };
 }).filter(Boolean);
 const load=async(action,kind)=>{
  try{
   const response=await fetch("/api/mlegacy?action="+encodeURIComponent(action)+"&page=1&per_page=24",{headers:{Accept:"application/json"}});
   const payload=await response.json();
   if(!response.ok)throw new Error(payload.error||"HTTP "+response.status);
   const rows=Array.isArray(payload.data)?payload.data:(Array.isArray(payload.titles)?payload.titles:[]);
   const mapped=mapRows(rows,kind);
   const seen=new Set(catalogue.map(x=>String(x.id)));
   mapped.forEach(item=>{if(!seen.has(item.id)){catalogue.push(item);seen.add(item.id);added++;}});
   if(mapped.length){renderRows();renderEditorialHero(catalogue.find(x=>x.type==="Movie"&&x.img)||catalogue[0]);}
  }catch(error){failed++;if(!firstError)firstError=String(error?.message||error);console.warn("MlegacyTV "+action+":",error);}
  finally{
   loaded++;
   if(status)status.textContent=added+" MlegacyTV titles ready · "+loaded+"/2 catalogue feeds"+(failed?" · "+failed+" unavailable":"");
  }
 };
 // Fetch the first page of each content type in parallel; the API key remains on the server.
 await Promise.all([load("movies","movie"),load("series","series")]);
 renderRows();
 if(status){
  if(added)status.textContent=added+" MlegacyTV movies and series ready";
  else if(failed===2)status.textContent="MlegacyTV unavailable · "+(firstError||"check API connection and key");
  else status.textContent="MlegacyTV returned no titles";
 }
}
function renderPearlStreamRows(){
 const section=$("pearlStreamSection"),host=$("pearlStreamRows");
 if(!section||!host)return;
 const items=catalogue.filter(item=>item.source==="Pearl Stream Uganda"&&item.isFree===true);
 if(!items.length){section.hidden=true;return;}
 const groups=groupByCategory(items).map(group=>({label:"YAKAFLIX · "+group.label,items:group.items}));
 renderGroupRows("pearlStreamRows",groups,10);section.hidden=!groups.length;
}

function removeBrokenPosterCards(host){host.querySelectorAll(".poster-card img").forEach(img=>{const card=img.closest(".poster-card");img.addEventListener("error",()=>card?.remove(),{once:true});if(img.complete&&img.naturalWidth===0)card?.remove();});}
function renderFreeCinema(){
 const host=$("freeCinemaRow"),section=$("freeCinema"),more=$("moreFreeCinema");if(!host)return;
 const items=catalogue.filter(item=>item.source==="Pearl Stream Uganda"&&item.sourceKind==="movies"&&item.isFree===true&&/^https:\/\//i.test(item.img||""));
 const visible=items.slice(0,freeCinemaPage*FREE_CINEMA_PAGE_SIZE);
 host.innerHTML=visible.map((item,i)=>cardMarkup(item,i)).join("");bindCards(host);removeBrokenPosterCards(host);
 if(section)section.hidden=!items.length;
 if(more){more.hidden=visible.length>=items.length;more.textContent="Load more free movies · "+items.length+" total";more.onclick=()=>{freeCinemaPage++;renderFreeCinema();};}
}
function renderKidsZone(){const host=$("kidsZoneRow");if(!host)return;const items=catalogue.filter(item=>item.isFree&&item.sourceKind==="movies"&&/^https:\/\//i.test(item.img||"")&&/cartoon|animation|animated|anime|family/i.test([item.title,item.genre,item.desc].join(" ")));host.innerHTML=items.map((item,i)=>cardMarkup(item,i)).join("");bindCards(host);removeBrokenPosterCards(host);}

async function loadFreeSource(kind){
 const status=$(kind==="live"?"liveTvStatus":"freeMoviesStatus");
 try{
  if(status)status.textContent="Connecting…";
  const response=await fetch("/api/free-sources?kind="+kind,{headers:{Accept:"application/json"}});
  const payload=await response.json();if(!response.ok)throw new Error(payload.error||"HTTP "+response.status);
  const rows=(payload.items||[]).filter(x=>x&&x.streamUrl&&(kind!=="movies"||/^https:\/\//i.test(x.img||"")));
  const seen=new Set(catalogue.map(x=>x.id));
  rows.forEach(item=>{if(kind==="movies"){item.isFree=true;item.translationLabel="NOT TRANSLATED";item.year=item.language||"Language not listed";item.desc+=item.language?" Audio language: "+item.language+". No VJ translation is listed in this source.":" Audio language and translation status are not confirmed by the source.";}if(!seen.has(item.id)){catalogue.push(item);seen.add(item.id)}});
  renderRows();
  if(status)status.textContent=rows.length+" YAKAFLIX "+(kind==="live"?"channels":"films")+" ready";
 }catch(error){if(status)status.textContent="Source unavailable · "+error.message;console.warn("Free source",kind,error)}
}
async function initYakaSupabase(){
  buildAuthDialog();

  // Wire the welcome gate immediately. Do not wait for Supabase/network startup:
  // a slow getSession() must never leave the checked consent buttons disabled.
  const supportAck=$("supportNoticeAck");
  const supportNotice=$("supportNotice");
  const signInButton=$("memberSignIn");
  const signUpButton=$("memberSignUp");
  let authDialog=$("yakaAuthDialog");
  const openMemberAuth=(signup)=>{
    // Recreate the dialog on demand if a delayed/failed initialisation left it absent.
    if(!authDialog){buildAuthDialog();authDialog=$("yakaAuthDialog");}
    if(!authDialog){toast("Sign-in window could not be opened. Please refresh YAKAFLIX.");return;}
    authDialog.hidden=false;
    if(signup){
      const sw=$("yakaAuthSwitch");
      if(sw&&$("authHeading").textContent==="Welcome back")sw.click();
    }
    document.body.style.overflow="hidden";
    $("yakaAuthFeedback").textContent="";
    const firstInput=authDialog.querySelector("input");
    if(firstInput)firstInput.focus();
  };
  const acknowledgeSupport=()=>{
    if(supportNotice)supportNotice.hidden=true;
    if(signInButton)signInButton.disabled=false;
    if(signUpButton)signUpButton.disabled=false;
  };
  // Expose one stable entry point for the welcome screen's direct tap handlers.
  window.yakaOpenAuth=(mode)=>openMemberAuth(mode==="signup");
  if(supportAck)supportAck.addEventListener("click",acknowledgeSupport);
  if(signInButton)signInButton.onclick=()=>openMemberAuth(false);
  if(signUpButton)signUpButton.onclick=()=>openMemberAuth(true);
  $("loginBtn").onclick=()=>openMemberAuth(false);

  if(!window.supabase||!window.supabase.createClient){
    $("yakaAuthFeedback").textContent="Secure sign-in is unavailable right now. Please refresh and try again.";
    $("yakaAuthFeedback").dataset.state="error";
    return;
  }

  try{
    yakaSupabase=window.supabase.createClient(YAKA_SUPABASE_URL,YAKA_SUPABASE_PUBLISHABLE_KEY);
    window.yakaAuthClientReady=true;
    $("yakaAuthFeedback").textContent="";
    // Subscribe before reading the initial session so slow storage/network work
    // cannot delay the welcome gate or miss a sign-in transition.
    yakaSupabase.auth.onAuthStateChange((_event,session)=>{
      yakaUser=session?.user||null;
      updateAuthUI();
    });
    const {data,error}=await yakaSupabase.auth.getSession();
    if(error)console.warn("YAKAFLIX session:",error.message);
    yakaUser=data?.session?.user||yakaUser||null;
    updateAuthUI();
    if(yakaUser)await ensureYakaProfile();
  }catch(error){
    console.warn("YAKAFLIX authentication initialisation:",error);
    $("yakaAuthFeedback").textContent="Sign-in is taking longer than expected. Please try again.";
    $("yakaAuthFeedback").dataset.state="error";
  }
}
initYakaSupabase();
// Active movie catalogue: Pearl Stream Uganda only.
// UG SHACKS movie loader is intentionally parked until the owner supplies the replacement app/API.
loadMlegacyCatalogue();


/* Universal TV connection helper: use native remote playback where the browser exposes it,
   otherwise provide honest device-level mirroring instructions. */
(function setupUniversalTvConnect(){
 const openBtn=document.getElementById("connectTvBtn");
 const panel=document.getElementById("connectTvPanel");
 const closeBtn=document.getElementById("closeConnectTv");
 const nativeBtn=document.getElementById("nativeCastBtn");
 const status=document.getElementById("tvConnectionStatus");
 const media=document.getElementById("videoPlayer");
 if(!openBtn||!panel||!media)return;
 const remote=media.remote;
 const supported=!!(remote&&typeof remote.prompt==="function");
 if(supported)nativeBtn.hidden=false;
 openBtn.addEventListener("click",()=>{
   panel.hidden=!panel.hidden;
   if(!panel.hidden){
     const active=!!(media.remote&&media.remote.state&&media.remote.state!=="disconnected");
     status.textContent=active?"A remote playback device is connected.":"Choose a connection method your TV supports.";
     panel.scrollIntoView({block:"nearest",behavior:"smooth"});
   }
 });
 if(closeBtn)closeBtn.addEventListener("click",()=>{panel.hidden=true;});
 if(nativeBtn)nativeBtn.addEventListener("click",async()=>{
   try{
     if(!media.remote||typeof media.remote.prompt!=="function"){
       status.textContent="Wireless playback selection is not supported in this browser. Use Screen Mirroring instructions below.";
       return;
     }
     await media.remote.prompt();
     status.textContent="TV playback device selected. If it does not start, check that the TV supports this browser's playback protocol.";
   }catch(error){
     status.textContent="No compatible playback device was selected. Try Smart View / Miracast or HDMI below.";
   }
 });
 if(media.remote&&media.remote.addEventListener){
   media.remote.addEventListener("connect",()=>{status.textContent="Connected to a remote playback device.";});
   media.remote.addEventListener("connecting",()=>{status.textContent="Connecting to the TV…";});
   media.remote.addEventListener("disconnect",()=>{status.textContent="Disconnected from the TV.";});
 }
})();

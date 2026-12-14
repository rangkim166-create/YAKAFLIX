const $=id=>document.getElementById(id);
const catalogue=[
{title:"The Last Horizon",year:"2026",genre:"Adventure · Sci-Fi",type:"Movie",desc:"Beyond the edge of the known world, one crew discovers that the greatest journey is the one that changes everything.",img:"https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=900&q=85",group:["trending","movies"]},
{title:"City of Shadows",year:"2025",genre:"Crime · Drama",type:"Series",desc:"In a city full of secrets, every choice has a price.",img:"https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=900&q=85",group:["trending","series"]},
{title:"Wild Roads",year:"2024",genre:"Adventure",type:"Movie",desc:"An unforgettable journey across wild landscapes and unexpected friendships.",img:"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85",group:["trending","movies"]},
{title:"The Deep Blue",year:"2025",genre:"Adventure · Nature",type:"Movie",desc:"A story beneath the waves, where the ocean keeps its greatest secrets.",img:"https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=900&q=85",group:["movies"]},
{title:"Golden Hour",year:"2025",genre:"Drama · Romance",type:"Series",desc:"Two lives cross paths at the right time in a story about second chances.",img:"https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=900&q=85",group:["trending","series"]},
{title:"Kampala Nights",year:"2026",genre:"East African · Drama",type:"Movie",desc:"A fictional Kampala story of ambition, family and the choices that shape a city.",img:"https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=900&q=85",group:["africa","movies"]},
{title:"Savannah",year:"2024",genre:"East African · Documentary",type:"Series",desc:"A sample documentary collection celebrating landscapes and stories from East Africa.",img:"https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=900&q=85",group:["africa","series"]},
{title:"Night Runner",year:"2025",genre:"Action · Thriller",type:"Movie",desc:"A courier races through a city where every delivery changes the stakes.",img:"https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=900&q=85",group:["trending","movies"]},
{title:"Mountain Kingdom",year:"2023",genre:"East African · Adventure",type:"Movie",desc:"A fictional adventure across mountain roads and distant villages.",img:"https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=85",group:["africa","movies"]},
{title:"After the Rain",year:"2024",genre:"Drama",type:"Series",desc:"A family finds a new beginning after a season of change.",img:"https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=900&q=85",group:["series"]}
];
let selected=null;let saved=JSON.parse(localStorage.getItem("yakaflix-list")||"[]");
function cardMarkup(item,index){return '<article class="poster-card '+(index%3===0?'vertical':'')+'" data-title="'+item.title+'"><img class="poster-image" src="'+item.img+'" alt="'+item.title+'" loading="lazy"><button class="poster-play" aria-label="More about '+item.title+'">▶</button><div class="poster-name">'+item.title+'</div><p class="poster-sub">'+item.year+' · '+item.type+'</p></article>'}
function render(){["trending","movies","africa","series"].forEach(group=>{const el=$(group+"Row");el.innerHTML=catalogue.filter(x=>x.group.includes(group)).map(cardMarkup).join("");el.querySelectorAll(".poster-card").forEach(card=>card.addEventListener("click",()=>openDetails(catalogue.find(x=>x.title===card.dataset.title))))});renderSaved()}
function renderSaved(){const el=$("myListRow");el.innerHTML=saved.map(name=>catalogue.find(x=>x.title===name)).filter(Boolean).map(cardMarkup).join("");$("emptyList").hidden=saved.length>0;el.querySelectorAll(".poster-card").forEach(card=>card.addEventListener("click",()=>openDetails(catalogue.find(x=>x.title===card.dataset.title))))}
function openDetails(item){selected=item;$("modalTitle").textContent=item.title;$("modalYear").textContent=item.year;$("modalDescription").textContent=item.desc;$("modalImage").style.backgroundImage='url("'+item.img+'")';$("detailModal").hidden=false;document.body.style.overflow="hidden";$("addList").textContent=saved.includes(item.title)?"✓":"＋"}
function closeDetails(){$("detailModal").hidden=true;document.body.style.overflow=""}
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2400)}
$("closeModal").onclick=closeDetails;$("detailModal").addEventListener("click",e=>{if(e.target===$("detailModal"))closeDetails()});document.addEventListener("keydown",e=>{if(e.key==="Escape")closeDetails()});
$("addList").onclick=()=>{if(!selected)return;if(saved.includes(selected.title)){saved=saved.filter(x=>x!==selected.title);toast("Removed from My List")}else{saved.push(selected.title);toast("Added to My List")}localStorage.setItem("yakaflix-list",JSON.stringify(saved));$("addList").textContent=saved.includes(selected.title)?"✓":"＋";renderSaved()};
$("searchToggle").onclick=()=>{$("searchBar").hidden=!$("searchBar").hidden;if(!$("searchBar").hidden)$("searchInput").focus()};
$("clearSearch").onclick=()=>{$("searchInput").value="";search()};
function search(){const q=$("searchInput").value.trim().toLowerCase();if(!q){render();return}["trending","movies","africa","series"].forEach(group=>{const el=$(group+"Row");el.innerHTML=catalogue.filter(x=>x.group.includes(group)&&(x.title+" "+x.genre+" "+x.type).toLowerCase().includes(q)).map(cardMarkup).join("");el.querySelectorAll(".poster-card").forEach(c=>c.onclick=()=>openDetails(catalogue.find(x=>x.title===c.dataset.title)))})}
$("searchInput").addEventListener("input",search);
$("mobileMenu").onclick=()=> $("mainNav").classList.toggle("open");
$("loginBtn").onclick=()=>toast("Account sign-in will be connected with Supabase.");
$("profileBtn").onclick=()=>toast("Profiles will be available after account setup.");
$("heroPlay").onclick=()=>toast("Playback is waiting for an authorized video source.");
$("modalPlay").onclick=()=>toast("Playback is waiting for an authorized video source.");
$("heroInfo").onclick=()=>openDetails(catalogue[0]);
window.addEventListener("scroll",()=> $("topNav").classList.toggle("solid",window.scrollY>35));
$("year").textContent=new Date().getFullYear();render();
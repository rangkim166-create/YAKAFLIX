const $=id=>document.getElementById(id);
const catalogue=[
{title:"The Last Horizon",year:"2026",genre:"Adventure · Sci-Fi",type:"Movie",desc:"Beyond the edge of the known world, one crew discovers that the greatest journey is the one that changes everything.",img:"https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=900&q=85",group:["trending","movies"],cast:"A sample cast listing",duration:"2h 08m"},
{title:"City of Shadows",year:"2025",genre:"Crime · Drama",type:"Series",desc:"In a city full of secrets, every choice has a price.",img:"https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=900&q=85",group:["trending","series"],cast:"A sample cast listing",duration:"2 Seasons"},
{title:"Wild Roads",year:"2024",genre:"Adventure · Drama",type:"Movie",desc:"An unforgettable journey across wild landscapes and unexpected friendships.",img:"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85",group:["trending","movies"],cast:"A sample cast listing",duration:"1h 52m"},
{title:"The Deep Blue",year:"2025",genre:"Adventure · Documentary",type:"Movie",desc:"A story beneath the waves, where the ocean keeps its greatest secrets.",img:"https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=900&q=85",group:["movies"],cast:"A sample cast listing",duration:"1h 40m"},
{title:"Golden Hour",year:"2025",genre:"Drama · Romance",type:"Series",desc:"Two lives cross paths at the right time in a story about second chances.",img:"https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=900&q=85",group:["trending","series"],cast:"A sample cast listing",duration:"1 Season"},
{title:"Kampala Nights",year:"2026",genre:"East African · Drama",type:"Movie",desc:"A fictional Kampala story of ambition, family and the choices that shape a city.",img:"https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=900&q=85",group:["africa","movies"],cast:"A sample cast listing",duration:"1h 48m"},
{title:"Savannah",year:"2024",genre:"East African · Documentary",type:"Series",desc:"A sample documentary collection celebrating landscapes and stories from East Africa.",img:"https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=900&q=85",group:["africa","series"],cast:"A sample cast listing",duration:"1 Season"},
{title:"Night Runner",year:"2025",genre:"Action · Thriller",type:"Movie",desc:"A courier races through a city where every delivery changes the stakes.",img:"https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=900&q=85",group:["trending","movies"],cast:"A sample cast listing",duration:"1h 56m"},
{title:"Mountain Kingdom",year:"2023",genre:"East African · Adventure",type:"Movie",desc:"A fictional adventure across mountain roads and distant villages.",img:"https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=85",group:["africa","movies"],cast:"A sample cast listing",duration:"1h 44m"},
{title:"After the Rain",year:"2024",genre:"Drama · Romance",type:"Series",desc:"A family finds a new beginning after a season of change.",img:"https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=900&q=85",group:["series"],cast:"A sample cast listing",duration:"2 Seasons"}
];
const profiles=["Ash","Guest","Kids"];
let activeProfile=localStorage.getItem("yaka-profile")||"Ash";
let selected=null,activeGenre="All";
let saved=JSON.parse(localStorage.getItem("yakaflix-list")||"[]");
let watched=JSON.parse(localStorage.getItem("yaka-progress")||"{}");
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2500)}
function cardMarkup(item,index,progress){return '<article tabindex="0" role="button" class="poster-card '+(index%3===0?'vertical':'')+'" data-title="'+item.title.replace(/"/g,"&quot;")+'"><img class="poster-image" src="'+item.img+'" alt="'+item.title+'" loading="lazy"><button class="poster-play" aria-label="More about '+item.title+'">▶</button><div class="poster-name">'+item.title+'</div><p class="poster-sub">'+item.year+' · '+item.type+' · '+item.duration+'</p>'+(progress?'<div class="poster-progress"><span style="width:'+progress+'%"></span></div>':'')+'</article>'}
function bindCards(container){container.querySelectorAll(".poster-card").forEach(card=>{const open=()=>openDetails(catalogue.find(x=>x.title===card.dataset.title));card.addEventListener("click",open);card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open()}})})}
function filtered(items){return items.filter(x=>activeGenre==="All"||x.genre.toLowerCase().includes(activeGenre.toLowerCase()))}
function renderRows(){["trending","movies","africa","series"].forEach(group=>{const el=$(group+"Row");el.innerHTML=filtered(catalogue.filter(x=>x.group.includes(group))).map((x,i)=>cardMarkup(x,i)).join("");bindCards(el)});renderSaved();renderContinue()}
function renderSaved(){const el=$("myListRow");el.innerHTML=saved.map(n=>catalogue.find(x=>x.title===n)).filter(Boolean).map((x,i)=>cardMarkup(x,i)).join("");$("emptyList").hidden=saved.length>0;bindCards(el)}
function renderContinue(){const entries=Object.entries(watched).filter(([title])=>catalogue.some(x=>x.title===title));$("continueSection").hidden=!entries.length;const el=$("continueRow");el.innerHTML=entries.map(([title,p],i)=>cardMarkup(catalogue.find(x=>x.title===title),i,p)).join("");bindCards(el)}
function renderProfiles(){const el=$("profileChoices");el.innerHTML=profiles.map((p,i)=>'<button class="profile-choice '+(p===activeProfile?'selected':'')+'" data-profile="'+p+'"><span class="profile-icon">'+(p==="Kids"?"★":p[0])+'</span>'+p+(p===activeProfile?" ✓":"")+'</button>').join("");el.querySelectorAll("[data-profile]").forEach(b=>b.onclick=()=>{activeProfile=b.dataset.profile;localStorage.setItem("yaka-profile",activeProfile);$("profileMenu").hidden=true;$("profileBtn").textContent=activeProfile[0];toast("Switched to "+activeProfile+" profile");renderProfiles()})}
function playTitle(item){
 if(!item)return;
 if(!item.streamUrl){toast("This title is not online yet. An authorised movie source must be added by the YAKAFLIX admin.");return}
 const video=$("videoPlayer"),download=$("downloadMovie");
 $("playerTitle").textContent=item.title;
 $("playerMessage").textContent="If playback does not start, check your connection or try again.";
 video.pause();video.removeAttribute("src");video.load();video.src=item.streamUrl;video.load();
 if(item.downloadUrl){download.href=item.downloadUrl;download.hidden=false}else{download.removeAttribute("href");download.hidden=true}
 $("playerModal").hidden=false;document.body.style.overflow="hidden";
 const playPromise=video.play();if(playPromise&&playPromise.catch)playPromise.catch(()=>{$("playerMessage").textContent="Tap Play to start the authorised stream."});
}
function closePlayer(){const video=$("videoPlayer");video.pause();video.removeAttribute("src");video.load();$("playerModal").hidden=true;document.body.style.overflow=""}
function openDetails(item){selected=item;$("modalTitle").textContent=item.title;$("modalYear").textContent=item.year+" · "+item.duration;$("modalDescription").textContent=item.desc+" Cast: "+item.cast+"."; $("modalImage").style.backgroundImage='url("'+item.img+'")';$("detailModal").hidden=false;document.body.style.overflow="hidden";$("addList").textContent=saved.includes(item.title)?"✓":"＋";$("episodeTools").hidden=item.type!=="Series"}
function closeDetails(){$("detailModal").hidden=true;document.body.style.overflow=""}
function search(){const q=$("searchInput").value.trim().toLowerCase();if(!q){renderRows();return}["trending","movies","africa","series"].forEach(group=>{const el=$(group+"Row");el.innerHTML=catalogue.filter(x=>x.group.includes(group)&&(x.title+" "+x.genre+" "+x.type+" "+x.cast).toLowerCase().includes(q)).map((x,i)=>cardMarkup(x,i)).join("");bindCards(el)});$("continueSection").hidden=true}
$("closeModal").onclick=closeDetails;$("closePlayer").onclick=closePlayer;$("playerModal").addEventListener("click",e=>{if(e.target===$("playerModal"))closePlayer()});$("detailModal").addEventListener("click",e=>{if(e.target===$("detailModal"))closeDetails()});document.addEventListener("keydown",e=>{if(e.key==="Escape"){closePlayer();closeDetails();$("profileMenu").hidden=true;$("searchBar").hidden=true}});
$("addList").onclick=()=>{if(!selected)return;if(saved.includes(selected.title)){saved=saved.filter(x=>x!==selected.title);toast("Removed from My List")}else{saved.push(selected.title);toast("Added to My List")}localStorage.setItem("yakaflix-list",JSON.stringify(saved));$("addList").textContent=saved.includes(selected.title)?"✓":"＋";renderSaved()};
$("searchToggle").onclick=()=>{$("searchBar").hidden=!$("searchBar").hidden;if(!$("searchBar").hidden)$("searchInput").focus()};
$("clearSearch").onclick=()=>{$("searchInput").value="";search()};$("searchInput").addEventListener("input",search);
$("mobileMenu").onclick=()=> $("mainNav").classList.toggle("open");
$("profileBtn").onclick=()=>{$("profileMenu").hidden=!$("profileMenu").hidden;renderProfiles()};
$("manageProfiles").onclick=()=>toast("Profile management will be connected to secure user accounts.");
$("kidsToggle").onclick=()=>{if(activeProfile!=="Kids"){activeProfile="Kids";localStorage.setItem("yaka-profile","Kids");$("profileBtn").textContent="K";renderProfiles();toast("Kids profile selected")}else toast("Kids profile is active")};
$("loginBtn").onclick=()=>toast("Sign-in and account creation will be connected with Supabase.");
$("heroPlay").onclick=()=>playTitle(catalogue[0]);
$("modalPlay").onclick=()=>playTitle(selected);
$("heroInfo").onclick=()=>openDetails(catalogue[0]);
$("genreChips").querySelectorAll("[data-genre]").forEach(b=>b.onclick=()=>{activeGenre=b.dataset.genre;$("genreChips").querySelectorAll(".genre-chip").forEach(x=>x.classList.toggle("active",x===b));renderRows()});
$("clearGenre").onclick=()=>{$("searchInput").value="";activeGenre="All";$("genreChips").querySelectorAll(".genre-chip").forEach(x=>x.classList.toggle("active",x.dataset.genre==="All"));renderRows()};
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
      <form id="yakaAuthForm">
        <label for="yakaEmail">Email address</label>
        <input id="yakaEmail" type="email" autocomplete="email" required placeholder="you@example.com">
        <label for="yakaPassword">Password</label>
        <input id="yakaPassword" type="password" autocomplete="current-password" minlength="6" required placeholder="At least 6 characters">
        <button class="auth-submit" id="yakaAuthSubmit" type="submit">Sign in</button>
      </form>
      <button type="button" class="auth-switch" id="yakaAuthSwitch">New to YAKAFLIX? Create an account</button>
      <button type="button" class="auth-switch signout-action" id="yakaSignOut" hidden>Sign out</button>
      <p class="auth-feedback" id="yakaAuthFeedback" role="status"></p>
    </section>`;
  document.body.appendChild(wrap);
  let mode="signin";
  const feedback=$("yakaAuthFeedback");
  $("authClose").onclick=()=>{wrap.hidden=true;document.body.style.overflow=""};
  wrap.addEventListener("click",e=>{if(e.target===wrap){wrap.hidden=true;document.body.style.overflow=""}});
  $("yakaAuthSwitch").onclick=()=>{
    mode=mode==="signin"?"signup":"signin";
    $("authHeading").textContent=mode==="signin"?"Welcome back":"Create your account";
    $("authDescription").textContent=mode==="signin"?"Sign in to keep your watchlist and profiles with you.":"Create a free YAKAFLIX account to get started.";
    $("yakaAuthSubmit").textContent=mode==="signin"?"Sign in":"Create account";
    $("yakaAuthSwitch").textContent=mode==="signin"?"New to YAKAFLIX? Create an account":"Already have an account? Sign in";
    $("yakaPassword").autocomplete=mode==="signin"?"current-password":"new-password";
    feedback.textContent="";
  };
  $("yakaSignOut").onclick=async()=>{
    if(!yakaSupabase)return;
    const {error}=await yakaSupabase.auth.signOut();
    feedback.textContent=error?error.message:"You have signed out.";
    if(!error){yakaUser=null;updateAuthUI();$("yakaAuthDialog").hidden=true;document.body.style.overflow="";toast("Signed out");}
  };
  $("yakaAuthForm").onsubmit=async e=>{
    e.preventDefault();
    if(!yakaSupabase){feedback.textContent="The sign-in service is still loading. Please try again.";return;}
    const email=$("yakaEmail").value.trim();
    const password=$("yakaPassword").value;
    const submit=$("yakaAuthSubmit");
    submit.disabled=true;feedback.textContent=mode==="signin"?"Signing in…":"Creating your account…";
    let result;
    if(mode==="signup"){
      result=await yakaSupabase.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin}});
      if(!result.error&&!result.data.session) feedback.textContent="Check your email for the confirmation link, then sign in.";
    }else{
      result=await yakaSupabase.auth.signInWithPassword({email,password});
    }
    submit.disabled=false;
    if(result.error){feedback.textContent=result.error.message;return;}
    if(mode==="signup"&&!result.data.session)return;
    yakaUser=result.data.user||null;
    await ensureYakaProfile();
    updateAuthUI();
    wrap.hidden=true;document.body.style.overflow="";
    toast(mode==="signup"?"YAKAFLIX account created":"Welcome back");
  };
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
  $("loginBtn").textContent=signedIn?"Account":"Sign In";
  $("loginBtn").classList.toggle("signed-in",signedIn);
  $("profileBtn").textContent=signedIn?(yakaUser.email||"Y").slice(0,1).toUpperCase():activeProfile[0];
  $("yakaAuthSwitch").hidden=signedIn;
  $("yakaAuthForm").hidden=signedIn;
  $("yakaSignOut").hidden=!signedIn;
  $("authHeading").textContent=signedIn?"Your YAKAFLIX account":"Welcome back";
  $("authDescription").textContent=signedIn?(yakaUser.email||"You are signed in."):"Sign in to keep your watchlist and profiles with you.";
}
async function loadPublishedTitles(){
  if(!yakaSupabase)return;
  const {data,error}=await yakaSupabase.from("titles").select("id,slug,title,synopsis,poster_url,backdrop_url,release_year,content_type,genres,language,vj_name,duration_seconds").eq("is_published",true).order("created_at",{ascending:false});
  if(error){console.warn("YAKAFLIX catalogue:",error.message);return;}
  if(!data||!data.length)return;
  const remote=data.map(row=>({
    id:row.id,title:row.title,year:String(row.release_year||""),genre:(row.genres||[]).join(" · ")||"YAKAFLIX",type:row.content_type==="series"?"Series":"Movie",
    desc:row.synopsis||"",img:row.poster_url||row.backdrop_url||"https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80",
    group:["trending",row.content_type==="series"?"series":"movies"],cast:row.vj_name||"",duration:row.duration_seconds?Math.round(row.duration_seconds/60)+" min":""
  }));
  const existing=new Set(catalogue.map(x=>x.title.toLowerCase()));
  remote.reverse().forEach(item=>{if(!existing.has(item.title.toLowerCase()))catalogue.unshift(item)});
  renderRows();
}
async function initYakaSupabase(){
  buildAuthDialog();
  if(!window.supabase||!window.supabase.createClient){
    $("loginBtn").onclick=()=>toast("Could not load the secure sign-in service. Refresh and try again.");
    return;
  }
  yakaSupabase=window.supabase.createClient(YAKA_SUPABASE_URL,YAKA_SUPABASE_PUBLISHABLE_KEY);
  const {data,error}=await yakaSupabase.auth.getSession();
  if(error)console.warn("YAKAFLIX session:",error.message);
  yakaUser=data?.session?.user||null;
  updateAuthUI();
  if(yakaUser)await ensureYakaProfile();
  await loadPublishedTitles();
  yakaSupabase.auth.onAuthStateChange((_event,session)=>{
    yakaUser=session?.user||null;
    updateAuthUI();
  });
  $("loginBtn").onclick=()=>{
    $("yakaAuthDialog").hidden=false;
    document.body.style.overflow="hidden";
    $("yakaAuthFeedback").textContent="";
    $("yakaAuthDialog").querySelector("input").focus();
  };
}
initYakaSupabase();

const $=id=>document.getElementById(id);
const catalogue=[];
const profiles=["Ash","Guest","Kids"];
let activeProfile=localStorage.getItem("yaka-profile")||"Ash";
let selected=null,activeGenre="All";
let saved=JSON.parse(localStorage.getItem("yakaflix-list")||"[]");
let watched=JSON.parse(localStorage.getItem("yaka-progress")||"{}");
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2500)}
function itemKey(item){return String(item.sourceUrl||item.id||item.title)}
function escapeHTML(value=""){return String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
function safePoster(value){
 try{const url=new URL(String(value||""),window.location.origin);return ["https:","http:"].includes(url.protocol)?url.href:"";}
 catch{return "";}
}
function cardMarkup(item,index,progress){
 const title=escapeHTML(item.title||"Untitled");
 const poster=escapeHTML(safePoster(item.img)||"https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80");
 const year=escapeHTML(item.year||"");const type=escapeHTML(item.type||"");const duration=escapeHTML(item.duration||"");
 const safeProgress=Math.max(0,Math.min(100,Number(progress)||0));
 return '<article tabindex="0" role="button" class="poster-card '+(index%3===0?'vertical':'')+'" data-key="'+encodeURIComponent(itemKey(item))+'"><img class="poster-image" src="'+poster+'" alt="'+title+'" loading="lazy"><button class="poster-play" aria-label="More about '+title+'">▶</button><div class="poster-name">'+title+'</div><p class="poster-sub">'+year+' · '+type+' · '+duration+'</p>'+(progress?'<div class="poster-progress"><span style="width:'+safeProgress+'%"></span></div>':'')+'</article>';
}
function bindCards(container){container.querySelectorAll(".poster-card").forEach(card=>{const open=()=>{let key=card.dataset.key;try{key=decodeURIComponent(key)}catch{};openDetails(catalogue.find(x=>itemKey(x)===key)||catalogue.find(x=>x.title===key))};card.addEventListener("click",open);card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open()}})})}
function filtered(items){return items.filter(x=>activeGenre==="All"||!x.genre||x.genre.toLowerCase().includes(activeGenre.toLowerCase()))}
function renderRows(){
 ["trending","movies","africa","series"].forEach(group=>{
   const el=$(group+"Row");
   const items=filtered(catalogue.filter(x=>x.group.includes(group)));
   el.innerHTML=items.length?items.map((x,i)=>cardMarkup(x,i)).join(""):"<p class=\"catalogue-empty\">New titles will appear here when an authorised catalogue source is connected.</p>";
   bindCards(el);
 });
 const adultUnlocked=sessionStorage.getItem("yaka-adult-verified")==="yes"&&activeProfile!=="Kids";
 const adultRow=$("adultRow");
 adultRow.hidden=!adultUnlocked;
 if(adultUnlocked){
   const adultItems=filtered(catalogue.filter(x=>x.group.includes("adult")));
   adultRow.innerHTML=adultItems.length?adultItems.map((x,i)=>cardMarkup(x,i)).join(""):"<p class=\"catalogue-empty\">No Adult titles were returned by the provider.</p>";
   bindCards(adultRow);
 }else{
   adultRow.replaceChildren();
 }
 $("adultUnlockBtn").textContent=adultUnlocked?"18+ catalogue unlocked":"Unlock 18+ catalogue";
 $("adultStatus").textContent=adultUnlocked
   ?catalogue.filter(x=>x.group.includes("adult")).length+" age-restricted titles"
   :"Age verification required";
 $("adultGateCopy").hidden=adultUnlocked;
 renderSaved();renderContinue();
}
function renderSaved(){const el=$("myListRow");const adultUnlocked=sessionStorage.getItem("yaka-adult-verified")==="yes"&&activeProfile!=="Kids";const items=saved.map(n=>catalogue.find(x=>itemKey(x)===n)||catalogue.find(x=>x.title===n)).filter(x=>x&&(!x.adult||adultUnlocked));el.innerHTML=items.map((x,i)=>cardMarkup(x,i)).join("");$("emptyList").hidden=items.length>0;bindCards(el)}
function renderContinue(){const adultUnlocked=sessionStorage.getItem("yaka-adult-verified")==="yes"&&activeProfile!=="Kids";const entries=Object.entries(watched).filter(([title])=>catalogue.some(x=>x.title===title&&(!x.adult||adultUnlocked)));$("continueSection").hidden=!entries.length;const el=$("continueRow");el.innerHTML=entries.map(([title,p],i)=>cardMarkup(catalogue.find(x=>x.title===title),i,p)).join("");bindCards(el)}
function renderProfiles(){const el=$("profileChoices");el.innerHTML=profiles.map((p,i)=>'<button class="profile-choice '+(p===activeProfile?'selected':'')+'" data-profile="'+p+'"><span class="profile-icon">'+(p==="Kids"?"★":p[0])+'</span>'+p+(p===activeProfile?" ✓":"")+'</button>').join("");el.querySelectorAll("[data-profile]").forEach(b=>b.onclick=()=>{activeProfile=b.dataset.profile;localStorage.setItem("yaka-profile",activeProfile);$("profileMenu").hidden=true;$("profileBtn").textContent=activeProfile[0];toast("Switched to "+activeProfile+" profile");renderProfiles();renderRows()})}
let yakaHlsInstance=null;
let yakaShakaPlayer=null;
async function resetYakaVideo(){
 const video=$("videoPlayer");
 if(yakaShakaPlayer){
   const oldPlayer=yakaShakaPlayer;
   yakaShakaPlayer=null;
   try{await oldPlayer.destroy();}catch(error){console.warn("YAKAFLIX DRM player cleanup:",error);}
 }
 if(yakaHlsInstance){yakaHlsInstance.destroy();yakaHlsInstance=null;}
 video.pause();video.removeAttribute("src");video.load();
}
function getWidevineLicenseUrl(item){
 const drm=item&&item.drm;
 if(!drm)return null;
 if(drm.keySystem!=="com.widevine.alpha")throw new Error("This title uses a DRM system that is not configured in YAKAFLIX.");
 if(typeof drm.licenseServerUrl!=="string"||!drm.licenseServerUrl.trim())throw new Error("The authorised Widevine license-server URL is missing.");
 const url=new URL(drm.licenseServerUrl,window.location.origin);
 if(url.protocol!=="https:"||url.username||url.password)throw new Error("The DRM license server must use a secure HTTPS URL.");
 return url.href;
}
function getSecureStreamUrl(raw){
 if(typeof raw!=="string"||!raw.trim())throw new Error("The provider did not return a video stream URL.");
 const url=new URL(raw,window.location.origin);
 if(url.protocol!=="https:"||url.username||url.password)throw new Error("The video stream must use a secure HTTPS URL.");
 return url.href;
}
function getStreamKind(item,url){
 const declared=[item&&item.streamType,item&&item.mimeType,item&&item.contentType].filter(Boolean).join(" ").toLowerCase();
 if(/dash|mpeg-dash|application\/dash\+xml/.test(declared)||/\.mpd(?:$|[?#])/i.test(url))return "dash";
 if(/hls|mpegurl|application\/vnd\.apple\.mpegurl/.test(declared)||/\.m3u8(?:$|[?#])/i.test(url))return "hls";
 return "file";
}
async function playShakaStream(item,video,message){
 if(!window.shaka||!window.shaka.Player)throw new Error("The Shaka playback engine did not load. Refresh and try again.");
 window.shaka.polyfill.installAll();
 if(!window.shaka.Player.isBrowserSupported())throw new Error("This browser does not support this stream format.");
 const player=new window.shaka.Player();
 yakaShakaPlayer=player;
 player.addEventListener("error",event=>{
   const detail=event.detail||{};
   console.warn("YAKAFLIX Shaka playback error:",detail);
   message.textContent=detail.code
     ?"Playback failed (Shaka error "+detail.code+"). Check the stream, CORS and DRM licence settings."
     :"Playback failed. Check the stream, CORS and DRM licence settings.";
 });
 await player.attach(video);
 if(item.drm){
   const licenseServerUrl=getWidevineLicenseUrl(item);
   player.configure({drm:{servers:{"com.widevine.alpha":licenseServerUrl}}});
 }
 await player.load(item.streamUrl);
 message.textContent="Stream loaded. Press Play if playback does not start.";
 try{await video.play();}catch(error){message.textContent="Stream loaded. Tap Play to start.";}
}
async function fetchYakaPlayback(item){
 if(item.sourceUrl)throw new Error("This is an external catalogue listing, not a YAKAFLIX-hosted video. Its provider has not supplied an authorised in-app stream.");
 if(!yakaSupabase)throw new Error("YAKAFLIX playback service is not ready. Refresh and try again.");
 const {data,error}=await yakaSupabase.auth.getSession();
 if(error)throw new Error("Could not verify your YAKAFLIX sign-in.");
 const token=data&&data.session&&data.session.access_token;
 if(!token)throw new Error("Sign in to YAKAFLIX before playing this title.");
 const response=await fetch("/api/playback",{
   method:"POST",
   headers:{"Content-Type":"application/json","Authorization":"Bearer "+token,"Accept":"application/json"},
   body:JSON.stringify({titleId:item.id})
 });
 const payload=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(payload.error||("Playback request failed (HTTP "+response.status+")."));
 if(!payload.streamUrl)throw new Error("The playback service returned no video stream.");
 return {...item,streamUrl:payload.streamUrl,streamType:payload.mimeType||"video/mp4",downloadUrl:""};
}
async function playTitle(item){
 if(!item)return;
 const video=$("videoPlayer"),download=$("downloadMovie"),message=$("playerMessage");
 $("playerTitle").textContent=item.title;
 await resetYakaVideo();
 video.hidden=true;
 video.removeAttribute("poster");
 message.style.cssText="";
 message.parentElement.style.cssText="";
 download.removeAttribute("href");download.hidden=true;
 $("playerModal").hidden=false;document.body.style.overflow="hidden";
 let playable=item;
 if(!playable.streamUrl){
   message.textContent="Checking YAKAFLIX playback access…";
   try{playable=await fetchYakaPlayback(item);}
   catch(error){
     message.textContent=error.message||"No authorised playback source is connected for this title.";
     message.style.cssText="font-size:16px;line-height:1.7;text-align:center;max-width:620px;padding:48px 24px;color:#eee";
     message.parentElement.style.cssText="justify-content:center;min-height:260px;background:#080808";
     return;
   }
 }
 try{
   playable.streamUrl=getSecureStreamUrl(playable.streamUrl);
   video.hidden=false;
   let triedFallback=false;
   video.onerror=()=>{
     const code=video.error&&video.error.code;
     console.error("YAKAFLIX media source failed:",{code,source:video.currentSrc});
     if(code===4&&!triedFallback&&playable.fallbackStreamUrl&&window.Hls&&window.Hls.isSupported()){
       triedFallback=true;
       message.textContent="The MP4 host failed. Switching to the adaptive HLS backup…";
       video.pause();video.removeAttribute("src");video.load();
       yakaHlsInstance=new window.Hls({enableWorker:true,lowLatencyMode:false});
       yakaHlsInstance.loadSource(getSecureStreamUrl(playable.fallbackStreamUrl));
       yakaHlsInstance.attachMedia(video);
       yakaHlsInstance.on(window.Hls.Events.MANIFEST_PARSED,()=>{
         message.textContent="Backup stream loaded. Press Play if it does not start.";
         video.play().catch(()=>{message.textContent="Backup stream loaded. Tap Play to start.";});
       });
       yakaHlsInstance.on(window.Hls.Events.ERROR,(_event,data)=>{
         if(data&&data.fatal){
           console.warn("YAKAFLIX HLS backup failed:",data.type,data.details);
           message.textContent="Both video sources failed. Try again later or send us this error.";
           yakaHlsInstance.destroy();yakaHlsInstance=null;
         }
       });
       return;
     }
     message.textContent=code===4
       ?"The MP4 and backup stream were rejected by the browser. Check source availability and media format."
       :"The video could not be loaded"+(code?" (media error "+code+")":"")+". Check the media host and file permissions.";
   };
   const kind=getStreamKind(playable,playable.streamUrl);
   if(playable.drm||kind==="dash"){
     message.textContent=playable.drm?"Preparing protected playback…":"Preparing MPEG-DASH playback…";
     await playShakaStream(playable,video,message);
   }else if(kind==="hls"){
     message.textContent="Loading HLS stream…";
     if(window.Hls&&window.Hls.isSupported()){
       yakaHlsInstance=new window.Hls({enableWorker:true,lowLatencyMode:false});
       yakaHlsInstance.loadSource(playable.streamUrl);
       yakaHlsInstance.attachMedia(video);
       yakaHlsInstance.on(window.Hls.Events.MANIFEST_PARSED,()=>{
         message.textContent="Stream loaded. Press Play if playback does not start.";
         video.play().catch(()=>{message.textContent="Stream loaded. Tap Play to start.";});
       });
       yakaHlsInstance.on(window.Hls.Events.ERROR,(_event,data)=>{
         if(data&&data.fatal){
           console.warn("YAKAFLIX HLS playback error:",data.type,data.details);
           message.textContent="HLS playback failed. Check the manifest, segment access and CORS settings.";
           yakaHlsInstance.destroy();yakaHlsInstance=null;
         }
       });
     }else if(video.canPlayType("application/vnd.apple.mpegurl")){
       video.src=playable.streamUrl;video.load();
       video.play().catch(()=>{message.textContent="Stream loaded. Tap Play to start.";});
     }else{
       await playShakaStream(playable,video,message);
     }
   }else{
     video.src=playable.streamUrl;video.load();
     message.textContent="Loading video…";
     try{await video.play();message.textContent="Playing in YAKAFLIX.";}
     catch(error){message.textContent="Video loaded. Tap Play to start.";}
     if(playable.downloadUrl&&!playable.drm){
       const downloadUrl=getSecureStreamUrl(playable.downloadUrl);
       download.href=downloadUrl;download.hidden=false;
     }
   }
 }catch(error){
   console.warn("YAKAFLIX playback:",error);
   video.hidden=true;
   message.textContent=error.message||"This stream could not be played.";
 }
}
function closePlayer(){resetYakaVideo();$("playerModal").hidden=true;document.body.style.overflow=""}
async function openDetails(item){
 if(item&&item.adult&&(sessionStorage.getItem("yaka-adult-verified")!=="yes"||activeProfile==="Kids")){toast("Verify 18+ access to view this title.");return;}
 selected=item;
 $("modalTitle").textContent=item.title;
 $("modalYear").textContent=item.year+" · "+item.duration;
 const playLabel=$("modalPlay").querySelector("span");
 if(playLabel)playLabel.textContent="Play";
 const playbackNote=$("modalPlaybackNote");
 if(playbackNote)playbackNote.textContent=item.streamUrl
   ?"This video plays inside YAKAFLIX. "+(item.rightsCredit||"")
   :item.sourceUrl
   ?"This title is listed on YAKAFLIX. In-app playback will start when the provider supplies an authorised YAKAFLIX stream."
   :"No authorised playback source is connected for this title yet.";
 $("modalDescription").textContent=(item.desc||"Loading title information…")+(item.cast?" VJ: "+item.cast+".":"");
 const sourceLink=$("modalSource");
 if(sourceLink){
   sourceLink.replaceChildren();
   const sourceText=item.rightsCredit|| (item.source?"Catalogue supplied by "+item.source:"");
   sourceLink.hidden=!(sourceText||item.rightsUrl);
   if(sourceText)sourceLink.append(document.createTextNode(sourceText));
   if(item.rightsUrl){
     const licenseLink=document.createElement("a");
     licenseLink.href=item.rightsUrl;
     licenseLink.target="_blank";
     licenseLink.rel="noopener noreferrer";
     licenseLink.textContent="License details";
     sourceLink.append(document.createTextNode(" · "),licenseLink);
   }
 }
 $("modalImage").style.backgroundImage=item.img?'url("'+item.img+'")':"none";
 $("detailModal").hidden=false;document.body.style.overflow="hidden";
 $("addList").textContent=saved.includes(itemKey(item))||saved.includes(item.title)?"✓":"＋";
 $("episodeTools").hidden=item.type!=="Series";
 const episodeList=$("episodeList");
 if(episodeList)episodeList.textContent=item.type==="Series"?"Loading seasons and episodes…":"";
 if(item.source==="UG SHACKS"&&item.type==="Series"){
   try{
     const seriesId=item.seriesCode||item.providerId;
     if(!seriesId)throw new Error("The provider did not supply a series ID.");
     const response=await fetch("/api/ugshacks-series?id="+encodeURIComponent(seriesId),{headers:{Accept:"application/json"}});
     const payload=await response.json();
     if(!response.ok)throw new Error(payload.error||"Series lookup failed");
     if(selected!==item)return;
     const episodes=payload.episodes||[];
     if(episodeList){
       episodeList.replaceChildren();
       if(!episodes.length){
         episodeList.textContent="No episode records were returned for this series.";
       }else{
         episodes.forEach((ep,index)=>{
           const button=document.createElement("button");
           button.type="button";
           button.className="ug-episode-button";
           const duplicateCode=ep.code&&episodes.filter(x=>x.code===ep.code).length>1;
           const suffix=(ep.title||"").match(/(?:episode|ep)?\s*(\d+)\s*$/i);
           const label=duplicateCode
             ?"S"+String(ep.season||1).padStart(2,"0")+"E"+String(suffix?suffix[1]:(ep.episode||1)).padStart(2,"0")
             :(ep.code||("S"+String(ep.season||1).padStart(2,"0")+"E"+String(ep.episode||index+1).padStart(2,"0")));
           button.textContent=label+" · "+(ep.title||("Episode "+(index+1)));
           button.addEventListener("click",()=>{
             const episodeTitle=(item.seriesTitle||item.title.split(" — ")[0])+" — "+label;
             selected={...item,id:"ugshacks-"+ep.id,providerId:ep.id,title:episodeTitle,
               streamUrl:ep.streamUrl,downloadUrl:ep.downloadUrl,episode:ep.episode,season:ep.season,
               episodeCode:label,desc:ep.description||item.desc,img:ep.image||item.img};
             $("modalTitle").textContent=episodeTitle;
             $("modalYear").textContent=[item.cast,item.quality,label].filter(Boolean).join(" · ");
             $("modalDescription").textContent=selected.desc||"";
             $("modalImage").style.backgroundImage=selected.img?'url("'+selected.img.replace(/"/g,"%22")+'")':"none";
             if(playbackNote)playbackNote.textContent="Selected episode is ready to play inside YAKAFLIX.";
             if(playLabel)playLabel.textContent="Play Episode";
             episodeList.querySelectorAll("button").forEach(b=>b.classList.toggle("selected",b===button));
           });
           episodeList.appendChild(button);
         });
       }
       const episodeCount=document.createElement("p");
       episodeCount.textContent=episodes.length+" episodes available from UG SHACKS.";
       episodeList.appendChild(episodeCount);
     }
   }catch(error){
     console.warn("UG SHACKS series:",error);
     if(episodeList)episodeList.textContent="Episode list unavailable: "+error.message;
   }
 }
 if(item.sourceUrl){
   try{
     const sourceName=(item.source||"").toLowerCase();
     const provider=sourceName.includes("muno")?"munowatch":sourceName.includes("pearlpix")?"pearlpix":sourceName.includes("pearlplay")?"pearlplay":"kawogo";
     const path=new URL(item.sourceUrl).pathname;
     const detailUrl=provider==="munowatch"
       ?"/api/munowatch?path="+encodeURIComponent(item.sourceUrl)
       :provider==="pearlpix"
       ?"/api/pearlpix?path="+encodeURIComponent(item.sourceUrl)
       :provider==="pearlplay"
       ?"/api/pearlplay?path="+encodeURIComponent(item.sourceUrl)
       :"/api/kawogo?path="+encodeURIComponent(path);
     const response=await fetch(detailUrl,{headers:{Accept:"application/json"}});
     const payload=await response.json();
     if(!response.ok)throw new Error(payload.error||"Could not load title details");
     const d=payload.detail||{};
     if(selected!==item)return;
     if(d.description)$("modalDescription").textContent=d.description;
     if(d.requiresPaidUnlock&&playbackNote){
       playbackNote.textContent=d.unlockPriceUGX
         ?"PearlPlay lists a paid title unlock of UGX "+Number(d.unlockPriceUGX).toLocaleString("en-UG")+" on its own site. YAKAFLIX does not bypass that payment; partner playback access must be authorised."
         :"PearlPlay marks this title as requiring a paid unlock. Partner playback access must be authorised.";
     }
     const metaBits=[d.year||item.year,d.duration,d.seasonEpisode].filter(Boolean);
     $("modalYear").textContent=metaBits.join(" · ");
     if(d.vj||d.cast){
       $("modalDescription").textContent+=(d.vj?" Translated by "+d.vj+".":"")+(d.cast?" Cast: "+d.cast+".":"");
     }
     if(d.poster){$("modalImage").style.backgroundImage='url("'+d.poster.replace(/"/g,"%22")+'")';}
     if(d.genres?.length){$("modalDescription").textContent+=" Genres: "+d.genres.join(", ")+".";
     }
     if(episodeList){
       episodeList.replaceChildren();
       if(d.episodes?.length){
         d.episodes.forEach((ep,i)=>{
           const row=document.createElement("div");
           row.className="episode-entry";
           row.textContent=ep.title||("Episode "+(i+1));
           episodeList.appendChild(row);
         });
       }else{
         episodeList.textContent=d.seasonEpisode||"Episode listings are not exposed on this public page.";
       }
     }
   }catch(error){
     console.warn((item.source||"Source")+" title details:",error);
     if(episodeList)episodeList.textContent="Episode information is temporarily unavailable.";
   }
 }
}
function closeDetails(){$("detailModal").hidden=true;document.body.style.overflow=""}
function search(){const q=$("searchInput").value.trim().toLowerCase();if(!q){renderRows();return}const groups=["trending","movies","africa","series"];if(sessionStorage.getItem("yaka-adult-verified")==="yes"&&activeProfile!=="Kids")groups.push("adult");groups.forEach(group=>{const el=$(group==="adult"?"adultRow":group+"Row");if(group==="adult")el.hidden=false;el.innerHTML=catalogue.filter(x=>x.group.includes(group)&&(x.title+" "+x.genre+" "+x.type+" "+x.cast).toLowerCase().includes(q)).map((x,i)=>cardMarkup(x,i)).join("");bindCards(el)});$("continueSection").hidden=true}
$("closeModal").onclick=closeDetails;$("closePlayer").onclick=closePlayer;$("playerModal").addEventListener("click",e=>{if(e.target===$("playerModal"))closePlayer()});$("detailModal").addEventListener("click",e=>{if(e.target===$("detailModal"))closeDetails()});document.addEventListener("keydown",e=>{if(e.key==="Escape"){closePlayer();closeDetails();$("profileMenu").hidden=true;$("searchBar").hidden=true}});
$("addList").onclick=()=>{if(!selected)return;const key=itemKey(selected);if(saved.includes(key)||saved.includes(selected.title)){saved=saved.filter(x=>x!==key&&x!==selected.title);toast("Removed from My List")}else{saved.push(key);toast("Added to My List")}localStorage.setItem("yakaflix-list",JSON.stringify(saved));$("addList").textContent=saved.includes(key)?"✓":"＋";renderSaved()};
$("searchToggle").onclick=()=>{$("searchBar").hidden=!$("searchBar").hidden;if(!$("searchBar").hidden)$("searchInput").focus()};
$("clearSearch").onclick=()=>{$("searchInput").value="";search()};$("searchInput").addEventListener("input",search);
$("mobileMenu").onclick=()=> $("mainNav").classList.toggle("open");
$("profileBtn").onclick=()=>{$("profileMenu").hidden=!$("profileMenu").hidden;renderProfiles()};
$("manageProfiles").onclick=()=>toast("Profile management will be connected to secure user accounts.");
$("kidsToggle").onclick=()=>{if(activeProfile!=="Kids"){activeProfile="Kids";localStorage.setItem("yaka-profile","Kids");$("profileBtn").textContent="K";renderProfiles();toast("Kids profile selected")}else toast("Kids profile is active")};
$("loginBtn").onclick=()=>toast("Sign-in and account creation will be connected with Supabase.");
$("heroPlay").onclick=()=>{if(yakaOpenCinemaTitles.length)openDetails(yakaOpenCinemaTitles[0]);else toast("Open Cinema is loading.");};
$("modalPlay").onclick=()=>playTitle(selected);
function ageFromDate(value){
 if(!value)return null;
 const dob=new Date(value+"T00:00:00");
 const now=new Date();
 if(Number.isNaN(dob.getTime())||dob>now)return null;
 let age=now.getFullYear()-dob.getFullYear();
 if(now.getMonth()<dob.getMonth()||(now.getMonth()===dob.getMonth()&&now.getDate()<dob.getDate()))age--;
 return age;
}
$("adultUnlockBtn").onclick=()=>{
 if(activeProfile==="Kids"){toast("The Adult catalogue is unavailable in Kids profile.");return;}
 if(sessionStorage.getItem("yaka-adult-verified")==="yes"){renderRows();$("adultSection").scrollIntoView({behavior:"smooth"});return;}
 $("adultGate").hidden=false;document.body.style.overflow="hidden";$("adultBirthDate").focus();
};
function closeAdultGate(){$("adultGate").hidden=true;document.body.style.overflow="";}
$("adultGateClose").onclick=closeAdultGate;
$("adultCancelBtn").onclick=closeAdultGate;
$("adultGate").addEventListener("click",e=>{if(e.target===$("adultGate"))closeAdultGate();});
$("adultVerifyBtn").onclick=()=>{
 const age=ageFromDate($("adultBirthDate").value);
 const feedback=$("adultGateFeedback");
 if(age===null){feedback.textContent="Enter a valid date of birth.";return;}
 if(age<18){feedback.textContent="Access denied. The Adult catalogue is for people aged 18 or over.";return;}
 sessionStorage.setItem("yaka-adult-verified","yes");
 closeAdultGate();renderRows();$("adultSection").scrollIntoView({behavior:"smooth"});
 toast("18+ catalogue unlocked for this browser session.");
};
$("heroInfo").onclick=()=>toast("YAKAFLIX is preparing its first authorised titles.");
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

async function loadKawogoCatalogue(){
  const status=document.querySelector(".disclaimer");
  try{
    if(status)status.textContent="Loading public Kawogo catalogue…";
    const response=await fetch("/api/kawogo?section=all&limit=250",{headers:{Accept:"application/json"}});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"HTTP "+response.status);
    const remote=(payload.titles||[]).map(row=>({
      id:row.id,title:row.title,year:String(row.year||""),genre:(row.genres||[]).join(" · "),
      type:row.type||"Movie",desc:row.description||"Public listing from Kawogo Movies.",
      img:row.poster||"https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80",
      group:row.type==="Series"?["trending","series"]:["trending","movies","africa"],
      cast:row.vj||"",duration:row.duration||"",sourceUrl:row.sourceUrl,source:"Kawogo Movies"
    }));
    const known=new Set(catalogue.map(x=>(x.sourceUrl||x.title).toLowerCase()));
    remote.reverse().forEach(item=>{
      const key=(item.sourceUrl||item.title).toLowerCase();
      if(!known.has(key)){catalogue.unshift(item);known.add(key);}
    });
    renderRows();
    if(status)status.textContent=remote.length
      ?remote.length+" public Kawogo movies and series loaded"
      :"Kawogo responded, but no public titles were found";
  }catch(error){
    console.warn("Kawogo catalogue connector:",error);
    if(status)status.textContent="Kawogo catalogue unavailable · "+error.message;
  }
}
async function loadMunoWatchCatalogue(){
  const status=$("munoStatus");
  try{
    if(status)status.textContent="Searching MunoWatch public catalogue…";
    const response=await fetch("/api/munowatch",{headers:{Accept:"application/json"}});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"MunoWatch catalogue check failed");
    const remote=(payload.titles||[]).map(row=>({
      id:row.id,title:row.title,year:String(row.year||""),genre:"",
      type:row.type||"Movie",desc:row.description||"Public listing from MunoWatch.",
      img:row.poster||"https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80",
      group:row.type==="Series"?["trending","series"]:["trending","movies","africa"],
      cast:row.vj||"",duration:"",sourceUrl:row.sourceUrl,source:"MunoWatch"
    }));
    const known=new Set(catalogue.map(x=>(x.sourceUrl||x.title).toLowerCase()));
    remote.reverse().forEach(item=>{if(!known.has((item.sourceUrl||item.title).toLowerCase()))catalogue.unshift(item)});
    if(remote.length)renderRows();
    if(status){
      status.textContent=remote.length
        ? remote.length+" MunoWatch public titles found · playback not connected"
        : "MunoWatch: no public titles found; authorised feed needed";
      status.title=payload.status||"";
    }
  }catch(error){
    console.warn("MunoWatch catalogue connector:",error);
    if(status)status.textContent="MunoWatch catalogue check is temporarily unavailable";
  }
}


async function loadPearlPlayCatalogue(){
  const status=$("pearlStatus");
  try{
    if(status)status.textContent="Loading public PearlPlay catalogue…";
    const response=await fetch("/api/pearlplay?section=all&limit=250",{headers:{Accept:"application/json"}});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"HTTP "+response.status);
    const remote=(payload.titles||[]).map(row=>({
      id:row.id,title:row.title,year:String(row.year||""),genre:row.genre||"",
      type:row.type||"Movie",desc:row.description||"Public catalogue listing from PearlPlay.",
      img:row.poster||"https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80",
      group:row.type==="Series"?["trending","series"]:["trending","movies","africa"],
      cast:row.vj||"",duration:row.duration||"",sourceUrl:row.sourceUrl,source:"PearlPlay"
    }));
    const known=new Set(catalogue.map(x=>(x.sourceUrl||x.title).toLowerCase()));
    remote.reverse().forEach(item=>{
      const key=(item.sourceUrl||item.title).toLowerCase();
      if(!known.has(key)){catalogue.unshift(item);known.add(key);}
    });
    renderRows();
    if(status)status.textContent=remote.length
      ?remote.length+" public PearlPlay movies and series loaded · paid access remains provider-controlled"
      :"PearlPlay responded, but its public page exposed no title cards";
  }catch(error){
    console.warn("PearlPlay catalogue connector:",error);
    if(status)status.textContent="PearlPlay catalogue unavailable · "+error.message;
  }
}
async function loadPearlStreamCatalogue(){
  const status=document.querySelector(".disclaimer");
  try{
    if(status)status.textContent="Connecting PearlStream Uganda free catalogue…";
    const response=await fetch("/api/pearlstream?limit=200",{headers:{Accept:"application/json"}});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"HTTP "+response.status);
    const remote=(payload.titles||[]).map(row=>({
      id:row.id,
      title:row.title,
      year:"",
      genre:row.category||"PearlStream",
      type:row.type||"Movie",
      desc:row.description||"Free catalogue listing from PearlStream Uganda.",
      img:row.poster||"https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80",
      group:row.type==="Series"?["trending","series"]:["trending","movies","africa"],
      duration:"",
      cast:"",
      source:"PearlStream Uganda",
      streamUrl:row.streamUrl,
      streamType:row.streamType||""
    }));
    const known=new Set(catalogue.map(x=>(x.id||x.sourceUrl||x.title).toLowerCase()));
    remote.reverse().forEach(item=>{
      const key=String(item.id||item.sourceUrl||item.title).toLowerCase();
      if(!known.has(key)){catalogue.unshift(item);known.add(key);}
    });
    renderRows();
    if(status)status.textContent=remote.length
      ?remote.length+" PearlStream free titles loaded"
      :"PearlStream connected but returned no playable free titles";
    if(status)status.title=(payload.categories||[]).map(x=>x.category+": "+x.records).join(" · ")
      +(payload.failures?.length?" · "+payload.failures.map(x=>x.category+" unavailable").join(", "):"");
  }catch(error){
    console.warn("PearlStream catalogue connector:",error);
    if(status)status.textContent="PearlStream catalogue unavailable · "+error.message;
  }
}

async function loadPearlPixCatalogue(){
  const status=$("pearlPixStatus");
  try{
    if(status)status.textContent="Checking PearlPix public catalogue…";
    const response=await fetch("/api/pearlpix?limit=250",{headers:{Accept:"application/json"}});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"PearlPix catalogue check failed");
    const remote=(payload.titles||[]).map(row=>({
      id:row.id,title:row.title,year:String(row.year||""),genre:(row.genres||[]).join(" · "),
      type:row.type||"Movie",desc:row.description||"Public catalogue listing from PearlPix.",
      img:row.poster||"https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80",
      group:row.type==="Series"?["trending","series"]:["trending","movies","africa"],
      cast:row.vj||"",duration:row.duration||"",sourceUrl:row.sourceUrl,source:"PearlPix"
    }));
    const known=new Set(catalogue.map(x=>(x.sourceUrl||x.title).toLowerCase()));
    remote.reverse().forEach(item=>{if(item.sourceUrl&&!known.has(item.sourceUrl.toLowerCase()))catalogue.unshift(item)});
    if(remote.length)renderRows();
    if(status)status.textContent=remote.length
      ?remote.length+" public PearlPix titles loaded · playback requires authorised access"
      :(payload.status||"PearlPix responded but no public title cards were parsed");
  }catch(error){
    console.warn("PearlPix catalogue connector:",error);
    if(status)status.textContent="PearlPix catalogue unavailable · "+error.message;
  }
}


async function loadUGShacksCatalogue(){
  const status=$("ugShacksStatus");
  try{
    if(status)status.textContent="Loading UG SHACKS catalogue…";
    const response=await fetch("/api/ugshacks?limit=1000",{headers:{Accept:"application/json"}});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"HTTP "+response.status);
    const rows=(payload.titles||[]).map(row=>{
      const isSeries=row.type==="Series";
      const adult=row.adult===true||/\badult\b/i.test(row.category||"");
      const seriesTitle=row.seriesTitle||row.title;
      return {
        id:row.id,title:seriesTitle,
        year:"",genre:row.category||"UG SHACKS",type:row.type||"Movie",
        desc:row.description||"Catalogue listing supplied by UG SHACKS.",
        img:row.poster||"https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80",
        group:adult?["adult"]:(isSeries?["trending","series","africa"]:["trending","movies","africa"]),
        duration:row.duration||"",cast:row.vj||"",source:"UG SHACKS",
        streamUrl:row.streamUrl,streamType:row.streamType||"video/mp4",
        downloadUrl:"https://movie-api.shacks.tech/download/"+row.providerId,
        providerId:row.providerId,seriesCode:isSeries?row.seriesCode:"",seriesTitle:seriesTitle,
        season:row.season,episode:row.episode,episodeCode:row.episodeCode,
        adult,quality:row.quality||"",size:row.size||"",
        rightsCredit:"UG SHACKS partner catalogue · VJ: "+(row.vj||"Not specified")
      };
    });
    // The dashboard returns episode rows. Collapse each series_code into one shelf card;
    // the details view loads its complete season/episode graph on demand.
    const seriesCards=new Map(),remote=[];
    for(const item of rows){
      if(item.type==="Series"){
        const key=(item.adult?"adult:":"series:")+(item.seriesCode||item.providerId);
        if(!seriesCards.has(key)){
          const card={...item,id:"ugshacks-"+key,title:item.seriesTitle||item.title};
          seriesCards.set(key,card);remote.push(card);
        }
      }else remote.push(item);
    }
    const known=new Set(catalogue.map(x=>String(x.id||"").toLowerCase()));
    remote.reverse().forEach(item=>{if(!known.has(String(item.id).toLowerCase()))catalogue.unshift(item)});
    renderRows();
    const adultCount=remote.filter(x=>x.adult).length;
    if(status)status.textContent=remote.length
      ?remote.length+" UG SHACKS titles loaded ("+adultCount+" Adult, age-gated)"
      :"UG SHACKS responded, but no titles were returned";
    if(status)status.title=payload.note||"";
  }catch(error){
    console.warn("UG SHACKS catalogue:",error);
    if(status)status.textContent="UG SHACKS unavailable · "+error.message;
  }
}
const yakaOpenCinemaTitles=[
  {
    id:"open-bbb-2008",
    title:"Big Buck Bunny",
    year:"2008",
    genre:"Animation · Comedy · Family",
    type:"Movie",
    desc:"A gentle giant bunny enjoys a sunny day in the forest until three mischievous rodents disturb the peace. Open movie by the Blender Foundation.",
    img:"https://peach.blender.org/wp-content/uploads/2007/12/poster_bunny_crop.jpg",
    group:["trending","movies"],
    duration:"9 min 56 sec",
    source:"Open Cinema · Blender Foundation",
    rightsCredit:"© 2008 Blender Foundation / www.bigbuckbunny.org · CC BY 3.0. Include the full movie credits.",
    rightsUrl:"https://peach.blender.org/about/",
    streamUrl:"https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    streamType:"video/mp4"
  },
  {
    id:"open-sintel-2010",
    title:"Sintel",
    year:"2010",
    genre:"Animation · Fantasy · Adventure",
    type:"Movie",
    desc:"A young woman crosses a frozen landscape searching for the dragon she once rescued. Open movie by the Blender Foundation.",
    img:"https://durian.blender.org/wp-content/uploads/2010/09/sintel_poster.jpg",
    group:["trending","movies"],
    duration:"14 min 48 sec",
    source:"Open Cinema · Blender Foundation",
    rightsCredit:"© Blender Foundation | www.sintel.org · CC BY 3.0. Retain the complete credit scroll.",
    rightsUrl:"https://durian.blender.org/sharing/",
    streamUrl:"https://storage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    streamType:"video/mp4"
  },
  {
    id:"open-elephants-dream-2006",
    title:"Elephants Dream",
    year:"2006",
    genre:"Animation · Sci-Fi · Fantasy",
    type:"Movie",
    desc:"Two unusual characters explore a vast machine that may be more dangerous than it first appears. The first Blender open movie.",
    img:"https://orange.blender.org/wp-content/themes/orange/images/ed_poster.jpg",
    group:["trending","movies"],
    duration:"10 min 53 sec",
    source:"Open Cinema · Blender Foundation",
    rightsCredit:"© 2006 Blender Foundation / Netherlands Media Art Institute / www.elephantsdream.org · CC BY 2.5. Include the full movie credits.",
    rightsUrl:"https://orange.blender.org/",
    streamUrl:"https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    streamType:"video/mp4"
  }
];
function loadYakaOpenCinema(){
  const seen=new Set(catalogue.map(x=>x.id));
  yakaOpenCinemaTitles.forEach(item=>{if(!seen.has(item.id))catalogue.push(item)});
  renderRows();
  const status=document.querySelector(".disclaimer");
  if(status)status.textContent="Open Cinema · 3 Creative Commons films ready to watch";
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
loadYakaOpenCinema();
loadPearlStreamCatalogue();
loadKawogoCatalogue();
loadMunoWatchCatalogue();
loadPearlPlayCatalogue();
loadPearlPixCatalogue();
loadUGShacksCatalogue();

const $=id=>document.getElementById(id);
const catalogue=[];
const profiles=["Ash","Guest","Kids"];
let activeProfile=localStorage.getItem("yaka-profile")||"Ash";
let selected=null,activeGenre="All",featuredItem=null;
let saved=JSON.parse(localStorage.getItem("yakaflix-list")||"[]");
let watched=JSON.parse(localStorage.getItem("yaka-progress")||"{}");
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2500)}
function itemKey(item){return String(item.id||item.title)}
function escapeHTML(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[char]));}
function channelInitials(title){return String(title||"TV").replace(/[^a-z0-9 ]/gi," ").trim().split(/\s+/).filter(Boolean).slice(0,3).map(word=>word[0].toUpperCase()).join("")||"TV";}
function cardMarkup(item,index,progress){
 const title=escapeHTML(item.title),isTV=item.type==="Live TV";
 if(!isTV&&!/^https:\/\//i.test(item.img||""))return "";
 const art=isTV?'<img class="poster-image channel-poster" src="'+escapeHTML(item.img||"")+'" alt="'+title+' channel artwork" loading="lazy" decoding="async">':'<img class="poster-image" src="'+escapeHTML(item.img||"")+'" alt="'+title+'" loading="lazy" decoding="async">';
 const details=isTV?([item.category,item.year,item.duration].filter(Boolean).join(" · ")):[item.year,item.type,item.duration].filter(Boolean).map(escapeHTML).join(" · ");
 const vj=item.vj|| (item.cast?("VJ "+String(item.cast).replace(/^vj\s*/i,"")):"");
 const sub=[details,item.desc,vj,item.translationLabel,item.viewers].filter(Boolean).map(escapeHTML).join(" · ");
 const labels=(item.isFree?'<span class="content-badge free-badge">FREE</span>':"")+(item.translationLabel?'<span class="content-badge language-badge">'+escapeHTML(item.translationLabel)+'</span>':"");
 return '<article tabindex="0" role="button" class="poster-card vertical '+(isTV?"channel-card":"")+'" data-key="'+encodeURIComponent(itemKey(item))+'">'+art+labels+(isTV?'<span class="channel-state '+(item.enabled?"has-source":"no-source")+'">'+(item.youtubeChannelId?"OFFICIAL YOUTUBE":(item.enabled?"LIVE FEED":"OFFLINE"))+'</span>':'<button class="poster-play" aria-label="More about '+title+'">▶</button>')+'<div class="poster-name">'+title+'</div><p class="poster-sub">'+sub+'</p>'+(progress?'<div class="poster-progress"><span style="width:'+Math.max(0,Math.min(100,Number(progress)||0))+'%"></span></div>':'')+'</article>';
}
function bindCards(container){container.querySelectorAll(".poster-card").forEach(card=>{const poster=card.querySelector("img.poster-image");if(poster&&card.classList.contains("poster-card")&&!card.classList.contains("channel-card"))poster.addEventListener("error",()=>card.remove(),{once:true});const open=()=>{let key=card.dataset.key;try{key=decodeURIComponent(key)}catch{};const item=catalogue.find(x=>itemKey(x)===key)||ugandaTvChannels.find(x=>itemKey(x)===key)||internationalTvChannels.find(x=>itemKey(x)===key)||kidsZoneItems.find(x=>itemKey(x)===key)||catalogue.find(x=>x.title===key);if(item&&item.type==="Live TV"){playLiveChannel(item);return;}if(item&&item.officialUrl){window.open(item.officialUrl,"_blank","noopener");return;}openDetails(item)};card.addEventListener("click",open);card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open()}})})}
const liveTvChannels=[{"id":"ch-1","name":"FIFA+ Live Football","category":"World Football","bitrate":"8.5 Mbps","resolution":"1080p HD","currentShow":"FIFA World Football Matches & Classic Replays","vj":"English Broadcast","viewers":"54.2K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-1.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-1","edgeNode":"edge-ch-1.ugshacks.api","enabled":true,"type":"Live TV","title":"FIFA+ Live Football","img":"https://movie-api.shacks.tech/img/c/ch-1.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-1","year":"1080p HD","duration":"8.5 Mbps","genre":"World Football","desc":"FIFA World Football Matches & Classic Replays","group":["live","world-football"],"source":"English Broadcast"},{"id":"ch-2","name":"beIN SPORTS XTRA","category":"World Football","bitrate":"7.8 Mbps","resolution":"1080p HD","currentShow":"Global Football & Live League Coverage","vj":"English Broadcast","viewers":"46.6K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-2.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-2","edgeNode":"edge-ch-2.ugshacks.api","enabled":true,"type":"Live TV","title":"beIN SPORTS XTRA","img":"https://movie-api.shacks.tech/img/c/ch-2.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-2","year":"1080p HD","duration":"7.8 Mbps","genre":"World Football","desc":"Global Football & Live League Coverage","group":["live","world-football"],"source":"English Broadcast"},{"id":"ch-3","name":"Real Madrid TV English","category":"World Football","bitrate":"8.4 Mbps","resolution":"1080p HD","currentShow":"Champions Football Shows, Matchday & Highlights","vj":"English Broadcast","viewers":"49.1K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-3.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-3","edgeNode":"edge-ch-3.ugshacks.api","enabled":true,"type":"Live TV","title":"Real Madrid TV English","img":"https://movie-api.shacks.tech/img/c/ch-3.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-3","year":"1080p HD","duration":"8.4 Mbps","genre":"World Football","desc":"Champions Football Shows, Matchday & Highlights","group":["live","world-football"],"source":"English Broadcast"},{"id":"ch-11","name":"WWE Superstar Central","category":"WWE & Wrestling","bitrate":"8.0 Mbps","resolution":"1080p HD","currentShow":"WWE Raw, SmackDown Highlights & Superstar Specials","vj":"English Broadcast","viewers":"61.5K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-11.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-11","edgeNode":"edge-ch-11.ugshacks.api","enabled":true,"type":"Live TV","title":"WWE Superstar Central","img":"https://movie-api.shacks.tech/img/c/ch-11.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-11","year":"1080p HD","duration":"8.0 Mbps","genre":"WWE & Wrestling","desc":"WWE Raw, SmackDown Highlights & Superstar Specials","group":["live","wwe-wrestling"],"source":"English Broadcast"},{"id":"ch-12","name":"MUTV — Premier Club Football","category":"Premier Football","bitrate":"7.5 Mbps","resolution":"1080p HD","currentShow":"English Premier League Match Shows & Analysis","vj":"UK Football Feed","viewers":"58.4K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-12.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-12","edgeNode":"edge-ch-12.ugshacks.api","enabled":true,"type":"Live TV","title":"MUTV — Premier Club Football","img":"https://movie-api.shacks.tech/img/c/ch-12.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-12","year":"1080p HD","duration":"7.5 Mbps","genre":"Premier Football","desc":"English Premier League Match Shows & Analysis","group":["live","premier-football"],"source":"UK Football Feed"},{"id":"ch-13","name":"TOP Barca English","category":"European Football","bitrate":"7.6 Mbps","resolution":"1080p HD","currentShow":"LaLiga & European Club Football Highlights","vj":"English Broadcast","viewers":"43.2K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-13.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-13","edgeNode":"edge-ch-13.ugshacks.api","enabled":true,"type":"Live TV","title":"TOP Barca English","img":"https://movie-api.shacks.tech/img/c/ch-13.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-13","year":"1080p HD","duration":"7.6 Mbps","genre":"European Football","desc":"LaLiga & European Club Football Highlights","group":["live","european-football"],"source":"English Broadcast"},{"id":"ch-14","name":"Premier Sports TV","category":"World Sports","bitrate":"7.9 Mbps","resolution":"1080p HD","currentShow":"International Football, Combat & Sports Live","vj":"English Broadcast","viewers":"39.8K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-14.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-14","edgeNode":"edge-ch-14.ugshacks.api","enabled":true,"type":"Live TV","title":"Premier Sports TV","img":"https://movie-api.shacks.tech/img/c/ch-14.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-14","year":"1080p HD","duration":"7.9 Mbps","genre":"World Sports","desc":"International Football, Combat & Sports Live","group":["live","world-sports"],"source":"English Broadcast"},{"id":"ch-15","name":"Africa 24 Sport","category":"African Sports","bitrate":"6.2 Mbps","resolution":"1080p HD","currentShow":"African Football, CAF Shows & Sports World","vj":"Africa Sports Feed","viewers":"35.7K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-15.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-15","edgeNode":"edge-ch-15.ugshacks.api","enabled":true,"type":"Live TV","title":"Africa 24 Sport","img":"https://movie-api.shacks.tech/img/c/ch-15.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-15","year":"1080p HD","duration":"6.2 Mbps","genre":"African Sports","desc":"African Football, CAF Shows & Sports World","group":["live","african-sports"],"source":"Africa Sports Feed"},{"id":"ch-4","name":"BBC News HD","category":"World News","bitrate":"6.4 Mbps","resolution":"1080p HD","currentShow":"BBC World News Live Bulletin","vj":"International Feed","viewers":"52.4K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-4.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-4","edgeNode":"edge-ch-4.ugshacks.api","enabled":true,"type":"Live TV","title":"BBC News HD","img":"https://movie-api.shacks.tech/img/c/ch-4.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-4","year":"1080p HD","duration":"6.4 Mbps","genre":"World News","desc":"BBC World News Live Bulletin","group":["live","world-news"],"source":"International Feed"},{"id":"ch-5","name":"Al Jazeera English","category":"World News","bitrate":"6.8 Mbps","resolution":"1080p HD","currentShow":"Al Jazeera Global News Live","vj":"International Feed","viewers":"44.8K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-5.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-5","edgeNode":"edge-ch-5.ugshacks.api","enabled":true,"type":"Live TV","title":"Al Jazeera English","img":"https://movie-api.shacks.tech/img/c/ch-5.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-5","year":"1080p HD","duration":"6.8 Mbps","genre":"World News","desc":"Al Jazeera Global News Live","group":["live","world-news"],"source":"International Feed"},{"id":"ch-6","name":"NTV Uganda","category":"Uganda TV","bitrate":"3.5 Mbps","resolution":"720p HD","currentShow":"NTV Uganda Live Broadcast","vj":"Kampala Live","viewers":"29.4K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-6.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-6","edgeNode":"edge-ch-6.ugshacks.api","enabled":true,"type":"Live TV","title":"NTV Uganda","img":"https://movie-api.shacks.tech/img/c/ch-6.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-6","year":"720p HD","duration":"3.5 Mbps","genre":"Uganda TV","desc":"NTV Uganda Live Broadcast","group":["live","uganda-tv"],"source":"Kampala Live"},{"id":"ch-7","name":"Bukedde TV 1","category":"Uganda TV","bitrate":"3.2 Mbps","resolution":"720p HD","currentShow":"Agataliiko Nfuufu & Live News","vj":"Luganda Live","viewers":"27.1K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-7.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-7","edgeNode":"edge-ch-7.ugshacks.api","enabled":true,"type":"Live TV","title":"Bukedde TV 1","img":"https://movie-api.shacks.tech/img/c/ch-7.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-7","year":"720p HD","duration":"3.2 Mbps","genre":"Uganda TV","desc":"Agataliiko Nfuufu & Live News","group":["live","uganda-tv"],"source":"Luganda Live"},{"id":"ch-8","name":"Bukedde TV 2","category":"Uganda TV","bitrate":"3.0 Mbps","resolution":"720p HD","currentShow":"Bukedde TV 2 Entertainment & Sports","vj":"Luganda Live","viewers":"19.8K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-8.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-8","edgeNode":"edge-ch-8.ugshacks.api","enabled":true,"type":"Live TV","title":"Bukedde TV 2","img":"https://movie-api.shacks.tech/img/c/ch-8.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-8","year":"720p HD","duration":"3.0 Mbps","genre":"Uganda TV","desc":"Bukedde TV 2 Entertainment & Sports","group":["live","uganda-tv"],"source":"Luganda Live"},{"id":"ch-9","name":"Spark TV Uganda","category":"Uganda TV","bitrate":"3.4 Mbps","resolution":"720p HD","currentShow":"Spark TV Live Shows & Entertainment","vj":"Kampala Live","viewers":"21.5K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-9.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-9","edgeNode":"edge-ch-9.ugshacks.api","enabled":true,"type":"Live TV","title":"Spark TV Uganda","img":"https://movie-api.shacks.tech/img/c/ch-9.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-9","year":"720p HD","duration":"3.4 Mbps","genre":"Uganda TV","desc":"Spark TV Live Shows & Entertainment","group":["live","uganda-tv"],"source":"Kampala Live"},{"id":"ch-10","name":"BBS TV Uganda","category":"Uganda TV","bitrate":"3.2 Mbps","resolution":"720p HD","currentShow":"BBS Terefayina Live Broadcast","vj":"Luganda Live","viewers":"24.3K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-10.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-10","edgeNode":"edge-ch-10.ugshacks.api","enabled":true,"type":"Live TV","title":"BBS TV Uganda","img":"https://movie-api.shacks.tech/img/c/ch-10.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-10","year":"720p HD","duration":"3.2 Mbps","genre":"Uganda TV","desc":"BBS Terefayina Live Broadcast","group":["live","uganda-tv"],"source":"Luganda Live"},{"id":"ch-16","name":"TV West Uganda","category":"Uganda TV","bitrate":"3.0 Mbps","resolution":"720p HD","currentShow":"Western Uganda News & Runyankore Live","vj":"Western UG Live","viewers":"14.2K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-16.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-16","edgeNode":"edge-ch-16.ugshacks.api","enabled":true,"type":"Live TV","title":"TV West Uganda","img":"https://movie-api.shacks.tech/img/c/ch-16.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-16","year":"720p HD","duration":"3.0 Mbps","genre":"Uganda TV","desc":"Western Uganda News & Runyankore Live","group":["live","uganda-tv"],"source":"Western UG Live"},{"id":"ch-18","name":"FORT TV Uganda","category":"Uganda TV","bitrate":"2.8 Mbps","resolution":"720p HD","currentShow":"Fort Portal Community & Sports Live","vj":"Western UG Live","viewers":"9.8K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-18.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-18","edgeNode":"edge-ch-18.ugshacks.api","enabled":true,"type":"Live TV","title":"FORT TV Uganda","img":"https://movie-api.shacks.tech/img/c/ch-18.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-18","year":"720p HD","duration":"2.8 Mbps","genre":"Uganda TV","desc":"Fort Portal Community & Sports Live","group":["live","uganda-tv"],"source":"Western UG Live"},{"id":"ch-26","name":"TNA Wrestling Live","category":"WWE & Wrestling","bitrate":"7.4 Mbps","resolution":"1080p HD","currentShow":"TNA Impact Wrestling 24/7 Live Action","vj":"English Broadcast","viewers":"28.6K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-26.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-26","edgeNode":"edge-ch-26.ugshacks.api","enabled":true,"type":"Live TV","title":"TNA Wrestling Live","img":"https://movie-api.shacks.tech/img/c/ch-26.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-26","year":"1080p HD","duration":"7.4 Mbps","genre":"WWE & Wrestling","desc":"TNA Impact Wrestling 24/7 Live Action","group":["live","wwe-wrestling"],"source":"English Broadcast"},{"id":"ch-27","name":"Sky Sports Classics (Premier League)","category":"Premier League","bitrate":"8.2 Mbps","resolution":"1080p HD","currentShow":"Classic Arsenal & English Premier League Matches","vj":"UK Football Feed","viewers":"57.3K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-27.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-27","edgeNode":"edge-ch-27.ugshacks.api","enabled":true,"type":"Live TV","title":"Sky Sports Classics (Premier League)","img":"https://movie-api.shacks.tech/img/c/ch-27.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-27","year":"1080p HD","duration":"8.2 Mbps","genre":"Premier League","desc":"Classic Arsenal & English Premier League Matches","group":["live","premier-league"],"source":"UK Football Feed"},{"id":"ch-28","name":"talkSPORT UK Live","category":"Premier League","bitrate":"7.4 Mbps","resolution":"1080p HD","currentShow":"Arsenal & Premier League Live Matchday Studio","vj":"UK Football Feed","viewers":"41.6K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-28.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-28","edgeNode":"edge-ch-28.ugshacks.api","enabled":true,"type":"Live TV","title":"talkSPORT UK Live","img":"https://movie-api.shacks.tech/img/c/ch-28.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-28","year":"1080p HD","duration":"7.4 Mbps","genre":"Premier League","desc":"Arsenal & Premier League Live Matchday Studio","group":["live","premier-league"],"source":"UK Football Feed"},{"id":"ch-29","name":"Manchester City TV","category":"Premier League","bitrate":"8.0 Mbps","resolution":"1080p HD","currentShow":"Premier League Club Football & Match Replays","vj":"UK Football Feed","viewers":"48.9K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-29.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-29","edgeNode":"edge-ch-29.ugshacks.api","enabled":true,"type":"Live TV","title":"Manchester City TV","img":"https://movie-api.shacks.tech/img/c/ch-29.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-29","year":"1080p HD","duration":"8.0 Mbps","genre":"Premier League","desc":"Premier League Club Football & Match Replays","group":["live","premier-league"],"source":"UK Football Feed"},{"id":"ch-30","name":"Sky Sports Stories","category":"Premier League","bitrate":"8.0 Mbps","resolution":"1080p HD","currentShow":"Premier League Club & Football Legends Features","vj":"UK Football Feed","viewers":"32.1K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-30.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-30","edgeNode":"edge-ch-30.ugshacks.api","enabled":true,"type":"Live TV","title":"Sky Sports Stories","img":"https://movie-api.shacks.tech/img/c/ch-30.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-30","year":"1080p HD","duration":"8.0 Mbps","genre":"Premier League","desc":"Premier League Club & Football Legends Features","group":["live","premier-league"],"source":"UK Football Feed"},{"id":"ch-32","name":"INTER 24/7","category":"European Football","bitrate":"7.6 Mbps","resolution":"1080p HD","currentShow":"Inter Milan Club Matches & Serie A Archive","vj":"English Broadcast","viewers":"31.7K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-32.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-32","edgeNode":"edge-ch-32.ugshacks.api","enabled":true,"type":"Live TV","title":"INTER 24/7","img":"https://movie-api.shacks.tech/img/c/ch-32.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-32","year":"1080p HD","duration":"7.6 Mbps","genre":"European Football","desc":"Inter Milan Club Matches & Serie A Archive","group":["live","european-football"],"source":"English Broadcast"},{"id":"ch-36","name":"FOX Sports","category":"World Sports","bitrate":"8.4 Mbps","resolution":"1080p HD","currentShow":"FOX Sports Live Highlights & World Events","vj":"English Broadcast","viewers":"54.2K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-36.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-36","edgeNode":"edge-ch-36.ugshacks.api","enabled":true,"type":"Live TV","title":"FOX Sports","img":"https://movie-api.shacks.tech/img/c/ch-36.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-36","year":"1080p HD","duration":"8.4 Mbps","genre":"World Sports","desc":"FOX Sports Live Highlights & World Events","group":["live","world-sports"],"source":"English Broadcast"},{"id":"ch-37","name":"PFL MMA","category":"Combat Sports","bitrate":"7.8 Mbps","resolution":"1080p HD","currentShow":"Professional Fighters League & MMA Classics","vj":"English Broadcast","viewers":"33.9K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-37.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-37","edgeNode":"edge-ch-37.ugshacks.api","enabled":true,"type":"Live TV","title":"PFL MMA","img":"https://movie-api.shacks.tech/img/c/ch-37.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-37","year":"1080p HD","duration":"7.8 Mbps","genre":"Combat Sports","desc":"Professional Fighters League & MMA Classics","group":["live","combat-sports"],"source":"English Broadcast"},{"id":"ch-38","name":"Top Rank Classic Boxing","category":"Combat Sports","bitrate":"7.5 Mbps","resolution":"1080p HD","currentShow":"Championship Boxing Bouts & Fight Archive","vj":"English Broadcast","viewers":"29.4K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-38.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-38","edgeNode":"edge-ch-38.ugshacks.api","enabled":true,"type":"Live TV","title":"Top Rank Classic Boxing","img":"https://movie-api.shacks.tech/img/c/ch-38.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-38","year":"1080p HD","duration":"7.5 Mbps","genre":"Combat Sports","desc":"Championship Boxing Bouts & Fight Archive","group":["live","combat-sports"],"source":"English Broadcast"},{"id":"ch-39","name":"FIFA+ Women","category":"World Football","bitrate":"8.0 Mbps","resolution":"1080p HD","currentShow":"FIFA Women World Football Matches & Highlights","vj":"International Feed","viewers":"38.1K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-39.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-39","edgeNode":"edge-ch-39.ugshacks.api","enabled":true,"type":"Live TV","title":"FIFA+ Women","img":"https://movie-api.shacks.tech/img/c/ch-39.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-39","year":"1080p HD","duration":"8.0 Mbps","genre":"World Football","desc":"FIFA Women World Football Matches & Highlights","group":["live","world-football"],"source":"International Feed"},{"id":"ch-42","name":"GFN Football","category":"World Football","bitrate":"7.6 Mbps","resolution":"1080p HD","currentShow":"Global Fan Network Live Football & Analysis","vj":"English Broadcast","viewers":"27.8K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-42.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-42","edgeNode":"edge-ch-42.ugshacks.api","enabled":true,"type":"Live TV","title":"GFN Football","img":"https://movie-api.shacks.tech/img/c/ch-42.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-42","year":"1080p HD","duration":"7.6 Mbps","genre":"World Football","desc":"Global Fan Network Live Football & Analysis","group":["live","world-football"],"source":"English Broadcast"},{"id":"ch-43","name":"RugbyPass TV","category":"World Sports","bitrate":"7.8 Mbps","resolution":"1080p HD","currentShow":"International Rugby Union & Sevens Coverage","vj":"English Broadcast","viewers":"26.3K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-43.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-43","edgeNode":"edge-ch-43.ugshacks.api","enabled":true,"type":"Live TV","title":"RugbyPass TV","img":"https://movie-api.shacks.tech/img/c/ch-43.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-43","year":"1080p HD","duration":"7.8 Mbps","genre":"World Sports","desc":"International Rugby Union & Sevens Coverage","group":["live","world-sports"],"source":"English Broadcast"},{"id":"ch-44","name":"Red Bull TV","category":"World Sports","bitrate":"8.3 Mbps","resolution":"1080p HD","currentShow":"Motorsport, Extreme Sports & Live Championships","vj":"International Feed","viewers":"41.9K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-44.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-44","edgeNode":"edge-ch-44.ugshacks.api","enabled":true,"type":"Live TV","title":"Red Bull TV","img":"https://movie-api.shacks.tech/img/c/ch-44.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-44","year":"1080p HD","duration":"8.3 Mbps","genre":"World Sports","desc":"Motorsport, Extreme Sports & Live Championships","group":["live","world-sports"],"source":"International Feed"},{"id":"ch-45","name":"Wrestling Legends TV","category":"WWE & Wrestling","bitrate":"7.5 Mbps","resolution":"1080p HD","currentShow":"WWE Superstars & Classic Pro Wrestling Shows","vj":"English Broadcast","viewers":"39.6K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-45.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-45","edgeNode":"edge-ch-45.ugshacks.api","enabled":true,"type":"Live TV","title":"Wrestling Legends TV","img":"https://movie-api.shacks.tech/img/c/ch-45.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-45","year":"1080p HD","duration":"7.5 Mbps","genre":"WWE & Wrestling","desc":"WWE Superstars & Classic Pro Wrestling Shows","group":["live","wwe-wrestling"],"source":"English Broadcast"},{"id":"ch-48","name":"Sports First TV","category":"World Sports","bitrate":"7.6 Mbps","resolution":"1080p HD","currentShow":"Global Football, Basketball & Sports News Desk","vj":"English Broadcast","viewers":"28.1K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-48.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-48","edgeNode":"edge-ch-48.ugshacks.api","enabled":true,"type":"Live TV","title":"Sports First TV","img":"https://movie-api.shacks.tech/img/c/ch-48.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-48","year":"1080p HD","duration":"7.6 Mbps","genre":"World Sports","desc":"Global Football, Basketball & Sports News Desk","group":["live","world-sports"],"source":"English Broadcast"},{"id":"ch-49","name":"Strongman Champions League","category":"World Sports","bitrate":"7.7 Mbps","resolution":"1080p HD","currentShow":"World Strongest Men & Championship Series","vj":"English Broadcast","viewers":"24.5K Watching","thumbnail":"https://movie-api.shacks.tech/img/c/ch-49.png?v=3","playingurl":"https://movie-api.shacks.tech/stream/ch-49","edgeNode":"edge-ch-49.ugshacks.api","enabled":true,"type":"Live TV","title":"Strongman Champions League","img":"https://movie-api.shacks.tech/img/c/ch-49.png?v=3","streamUrl":"https://movie-api.shacks.tech/stream/ch-49","year":"1080p HD","duration":"7.7 Mbps","genre":"World Sports","desc":"World Strongest Men & Championship Series","group":["live","world-sports"],"source":"English Broadcast"}];
const ugandaTvChannels=liveTvChannels.filter(ch=>ch.category==="Uganda TV");
const internationalTvChannels=liveTvChannels.filter(ch=>ch.category!=="Uganda TV");
const zeeWorldChannel={id:"zee-world-official-youtube",name:"Zee World · Official YouTube",title:"Zee World · Official YouTube",category:"International Entertainment",type:"Live TV",enabled:true,img:"https://www.zeeafrica.tv/favicon.ico",youtubeChannelId:"UCdxk_T-82-s_J4ChPpw2sdg",desc:"Official Zee World Africa YouTube live player. A continuous broadcast appears only when the official channel is live and allows embedding.",year:"Official channel",duration:"YouTube",playingurl:"",group:["live","international-entertainment"],source:"Zee World Africa · Official YouTube"};
internationalTvChannels.push(zeeWorldChannel);
const officialSportsChannels=[
 {id:"supersport-official-youtube",name:"SuperSport · Official YouTube",title:"SuperSport · Official YouTube",category:"Official Sports",type:"Live TV",enabled:true,img:"https://www.youtube.com/s/desktop/7b1f4f5a/img/favicon_144x144.png",youtubeChannelId:"UCZH6G3Z5XINU6r92QN1l5Lw",desc:"Official SuperSport YouTube channel for sports coverage, interviews, analysis and highlights. A live broadcast appears only when SuperSport is actively streaming and embedding is enabled.",year:"Official channel",duration:"YouTube",playingurl:"",group:["live","official-sports"],source:"SuperSport · Official YouTube"},
 {id:"premier-league-official-youtube",name:"Premier League · Official YouTube",title:"Premier League · Official YouTube",category:"Official Sports",type:"Live TV",enabled:true,img:"https://www.premierleague.com/resources/rebrand/v7.156.0/i/elements/pl-main-logo.png",youtubeChannelId:"UCG5qGWdu8nIRZqJ_GgDwQ-w",desc:"Official Premier League YouTube channel for goals, highlights, match reviews and features. Full live league matches are not promised here; live broadcast rights in Sub-Saharan Africa belong to SuperSport.",year:"Official channel",duration:"YouTube",playingurl:"",group:["live","official-sports"],source:"Premier League · Official YouTube"}
];
internationalTvChannels.push(...officialSportsChannels);
let activeTvFilter="all";
function renderLiveTv(){
 const host=$("liveTvChannelsRows");if(!host)return;
 const groups=new Map();
 [...liveTvChannels,zeeWorldChannel,...officialSportsChannels].filter(ch=>activeTvFilter==="all"||(activeTvFilter==="uganda"&&ch.category==="Uganda TV")||(activeTvFilter==="sports"&&/sport|football|league|combat/i.test(ch.category))||(activeTvFilter==="news"&&ch.category==="World News")||(activeTvFilter==="wrestling"&&/wrestling/i.test(ch.category))).forEach(ch=>{if(!groups.has(ch.category))groups.set(ch.category,[]);groups.get(ch.category).push(ch);});
 host.innerHTML=[...groups.entries()].map(([category,items])=>'<section class="row-section tv-channel-section"><div class="row-title"><h2>'+escapeHTML(category)+'</h2><span class="row-hint">'+items.length+' channels</span></div><div class="poster-row channel-grid">'+items.map((item,i)=>cardMarkup(item,i)).join("")+'</div></section>').join("");
 host.querySelectorAll(".poster-card").forEach(card=>{const open=()=>{let key=card.dataset.key;try{key=decodeURIComponent(key)}catch{};const item=[...liveTvChannels,zeeWorldChannel,...officialSportsChannels].find(x=>itemKey(x)===key);if(item)playLiveChannel(item);};card.addEventListener("click",open);card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open();}});});
 const status=$("liveTvCount");if(status)status.textContent=(liveTvChannels.length+1+officialSportsChannels.length)+" channels · includes official YouTube options";
}
function renderUgandaTv(){const row=$("ugandaTvRow");if(!row)return;row.innerHTML=ugandaTvChannels.map((item,i)=>cardMarkup(item,i)).join("");bindCards(row);}
function renderInternationalTv(){const row=$("internationalTvRow");if(!row)return;row.innerHTML=internationalTvChannels.map((item,i)=>cardMarkup(item,i)).join("");bindCards(row);}
renderLiveTv();renderUgandaTv();renderInternationalTv();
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
function groupByVj(items){
 const map=new Map();
 items.forEach(item=>{const name=String(item.cast||"").trim();if(!name)return;if(!map.has(name))map.set(name,[]);map.get(name).push(item);});
 return [...map.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0])).map(([name,items])=>({label:"VJ "+name,items}));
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
 credit.textContent=[item.source||"YAKAFLIX",item.quality||""].filter(Boolean).join(" · ");
 const image=String(item.img||"");
 try{const parsed=new URL(image,location.origin);backdrop.style.backgroundImage=parsed.protocol==="https:"?"url("+JSON.stringify(parsed.href)+")":"none";}catch{backdrop.style.backgroundImage="none";}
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
function renderProfiles(){const el=$("profileChoices");el.innerHTML=profiles.map((p,i)=>'<button class="profile-choice '+(p===activeProfile?'selected':'')+'" data-profile="'+p+'"><span class="profile-icon">'+(p==="Kids"?"★":p[0])+'</span>'+p+(p===activeProfile?" ✓":"")+'</button>').join("");el.querySelectorAll("[data-profile]").forEach(b=>b.onclick=()=>{activeProfile=b.dataset.profile;localStorage.setItem("yaka-profile",activeProfile);$("profileMenu").hidden=true;$("profileBtn").textContent=activeProfile[0];toast("Switched to "+activeProfile+" profile");renderProfiles()})}
let yakaHlsInstance=null;
function resetYakaVideo(){
 const video=$("videoPlayer");
 if(yakaHlsInstance){yakaHlsInstance.destroy();yakaHlsInstance=null;}
 video.pause();video.removeAttribute("src");video.load();
}
function bindYakaPlayerStatus(){
 const video=$("videoPlayer"),message=$("playerMessage");
 const update=(text)=>{if(!$("playerModal").hidden)message.textContent=text;};
 video.addEventListener("loadstart",()=>update("Connecting to UG SHACKS…"));
 video.addEventListener("loadedmetadata",()=>update("Stream connected. Preparing playback…"));
 video.addEventListener("canplay",()=>update("Video is ready. Starting playback…"));
 video.addEventListener("playing",()=>update(""));
 video.addEventListener("waiting",()=>update("The stream is responding, but video is buffering…"));
 video.addEventListener("stalled",()=>update("The provider has paused sending data. Waiting for the stream…"));
 video.addEventListener("error",()=>update("The video could not load. Please try again; the provider stream may be temporarily unavailable."));
}
bindYakaPlayerStatus();
function requireYakaMember(){
 if(yakaUser)return true;
 const dialog=$("yakaAuthDialog");
 if(dialog){dialog.hidden=false;document.body.style.overflow="hidden";}
 return false;
}
function playLiveChannel(item){
 if(!requireYakaMember()||!item||!item.enabled)return;
 const live=$("liveTvPlayer"),notice=$("livePlayerNotice");
 if(item.youtubeChannelId){
   resetYakaVideo();
   const video=$("videoPlayer"),youtube=$("youtubePlayer");
   video.hidden=true;youtube.hidden=false;live.hidden=true;live.src="about:blank";
   if(notice)notice.hidden=true;
   youtube.src="https://www.youtube-nocookie.com/embed/live_stream?channel="+encodeURIComponent(item.youtubeChannelId)+"&autoplay=1";
   const officialName=item.name||item.title||"Official YouTube";
   $("playerTitle").textContent=officialName;
   $("playerMessage").textContent="Opening the official "+officialName+" YouTube live player. It plays only when that channel has an active, embeddable live broadcast. If no live broadcast is available, the official channel may still publish highlights and other videos.";
   $("downloadMovie").hidden=true;$("downloadMovie").removeAttribute("href");
   $("playerModal").hidden=false;document.body.style.overflow="hidden";
   return;
 }
 if(!item.playingurl)return;
 live.hidden=true;live.src="about:blank";if(notice)notice.hidden=true;
 const video=$("videoPlayer");video.hidden=false;
 $("playerTitle").textContent=item.name||item.title;
 $("playerMessage").textContent="Connecting to UG SHACKS live feed…";
 $("downloadMovie").hidden=true;$("downloadMovie").removeAttribute("href");
 $("playerModal").hidden=false;document.body.style.overflow="hidden";
 playTitle({...item,title:item.name||item.title,streamUrl:item.playingurl,downloadUrl:""});
}
function playTitle(item){
 if(!requireYakaMember()||!item)return;
 const video=$("videoPlayer"),youtube=$("youtubePlayer"),download=$("downloadMovie"),message=$("playerMessage");
 youtube.hidden=true;youtube.src="about:blank";const live=$("liveTvPlayer");live.hidden=true;live.src="about:blank";const liveNotice=$("livePlayerNotice");if(liveNotice)liveNotice.hidden=true;video.hidden=false;
 if(item.youtubeId){
   resetYakaVideo();video.hidden=true;youtube.hidden=false;
   youtube.src="https://www.youtube-nocookie.com/embed/"+encodeURIComponent(item.youtubeId)+"?autoplay=1&rel=0";
   $("playerTitle").textContent=item.title;
   message.textContent="Playing the official creator upload. Internet connection and YouTube availability apply.";
   download.hidden=true;download.removeAttribute("href");
   $("playerModal").hidden=false;document.body.style.overflow="hidden";return;
 }
 // The user has explicitly pressed Play: allow the browser to fetch enough media to begin promptly.
 video.preload="auto";
 $("playerTitle").textContent=item.title;
 resetYakaVideo();
 video.hidden=!item.streamUrl;
 message.style.cssText="";
 message.parentElement.style.cssText="";
 if(item.streamUrl){
   message.textContent="Loading authorised stream…";
   const stream=String(item.streamUrl);
   const isHls=/\.m3u8(?:$|[?#])/i.test(stream);
   if(isHls && window.Hls && window.Hls.isSupported()){
     yakaHlsInstance=new window.Hls({enableWorker:true,lowLatencyMode:false});
     yakaHlsInstance.loadSource(stream);
     yakaHlsInstance.attachMedia(video);
     yakaHlsInstance.on(window.Hls.Events.MANIFEST_PARSED,()=>{
       message.textContent="If playback does not start, press Play.";
       video.play().catch(()=>{message.textContent="Tap Play to start the authorised stream.";});
     });
     yakaHlsInstance.on(window.Hls.Events.ERROR,(_event,data)=>{
       if(data&&data.fatal){message.textContent="This authorised stream could not be played. Please try again later.";resetYakaVideo();}
     });
   }else if(isHls && video.canPlayType("application/vnd.apple.mpegurl")){
     video.src=stream;video.load();
   }else if(isHls){
     video.hidden=true;
     message.textContent="This device cannot play this HLS stream. Please update the browser and try again.";
   }else{
     video.src=stream;video.load();
   }
   if(item.downloadUrl){download.href=item.downloadUrl;download.hidden=false}else{download.removeAttribute("href");download.hidden=true}
 }else{
   download.removeAttribute("href");download.hidden=true;
   message.textContent="This title is in the YAKAFLIX catalogue, but its authorised video stream has not been connected yet. It will play here once the provider supplies YAKAFLIX playback access.";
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
function closePlayer(){resetYakaVideo();const live=$("liveTvPlayer");live.src="about:blank";live.hidden=true;const notice=$("livePlayerNotice");if(notice)notice.hidden=true;const yt=$("youtubePlayer");yt.src="about:blank";yt.hidden=true;$("videoPlayer").hidden=false;$("playerModal").hidden=true;document.body.style.overflow=""}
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
 $("modalYear").textContent=[item.year,item.duration,item.quality,item.size].filter(Boolean).join(" · ");
 const playLabel=$("modalPlay").querySelector("span");
 if(playLabel)playLabel.textContent="Play";
 const playbackNote=$("modalPlaybackNote");
 if(playbackNote)playbackNote.textContent=item.streamUrl
   ?"This UG SHACKS title is ready to play inside YAKAFLIX."
   :"UG SHACKS has not supplied a playable stream for this title.";
 $("modalDescription").textContent=(item.desc||"Loading title information…")+(item.cast?" VJ: "+item.cast+".":"");
 const sourceLink=$("modalSource");
 if(sourceLink){
   sourceLink.hidden=!item.source;
   sourceLink.textContent=item.source?"Catalogue supplied by "+item.source:"";
 }
 $("modalImage").style.backgroundImage=item.img?'url("'+item.img+'")':"none";
 $("detailModal").hidden=false;document.body.style.overflow="hidden";
 setupDetailTabs(item);enableDetailSwipe();
 $("addList").textContent=saved.includes(itemKey(item))||saved.includes(item.title)?"✓":"＋";
 $("episodeTools").hidden=item.type!=="Series";
 const episodeList=$("episodeList");
 if(episodeList)episodeList.textContent=item.type==="Series"?"Loading seasons and episodes…":"";

 if(item.source==="UG SHACKS"&&item.type==="Series"){
   try{
     const seriesId=item.seriesCode||item.providerId;
     if(!seriesId)throw new Error("UG SHACKS did not supply a series ID.");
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
     if(episodeList)episodeList.textContent="Episode list unavailable: "+error.message;
   }
 }
}
function closeDetails(){$("detailModal").hidden=true;document.body.style.overflow=""}
function search(){Object.keys(cataloguePages).forEach(key=>cataloguePages[key]=1);renderRows();}
$("closeModal").onclick=closeDetails;$("closePlayer").onclick=closePlayer;$("playerModal").addEventListener("click",e=>{if(e.target===$("playerModal"))closePlayer()});$("detailModal").addEventListener("click",e=>{if(e.target===$("detailModal"))closeDetails()});document.addEventListener("keydown",e=>{if(e.key==="Escape"){closePlayer();closeDetails();$("profileMenu").hidden=true;$("searchBar").hidden=true}});
$("addList").onclick=()=>{if(!selected)return;const key=itemKey(selected);if(saved.includes(key)||saved.includes(selected.title)){saved=saved.filter(x=>x!==key&&x!==selected.title);toast("Removed from My List")}else{saved.push(key);toast("Added to My List")}localStorage.setItem("yakaflix-list",JSON.stringify(saved));$("addList").textContent=saved.includes(key)?"✓":"＋";renderSaved()};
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
 if(!response.ok)throw new Error("UG SHACKS Adult API returned HTTP "+response.status);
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
  $("playerTitle").textContent=title;$("playerMessage").textContent="18+ restricted playback · UG SHACKS";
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
const pageTitles={"home":"Home","movies":"Movies","series":"Series","live-tv":"Live TV","vj-zone":"VJ Zone","animation":"Animation & Anime","east-africa":"East Africa","free-cinema":"Free Cinema","kids-zone":"Kids Zone","my-list":"My List","adult":"18+ Adult"};
function activePage(){
 const raw=decodeURIComponent(location.hash.replace(/^#/,""))||"home";
 const route=routeAliases[raw]||raw;
 return pageTitles[route]?route:"home";
}
function showPage(){
 const route=activePage();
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
 const clean=root=>{const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode()){if(walker.currentNode.nodeValue.trim()==="\\\\n")nodes.push(walker.currentNode);}nodes.forEach(n=>n.remove());};
 clean(document.body);
 new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===Node.TEXT_NODE){if(node.nodeValue.trim()==="\\\\n")node.remove();}else if(node.nodeType===Node.ELEMENT_NODE)clean(node);}))).observe(document.body,{childList:true,subtree:true});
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
$("loginBtn").onclick=()=>toast("Sign-in and account creation will be connected with Supabase.");
$("heroPlay").onclick=()=>{if(featuredItem)openDetails(featuredItem);else toast("The catalogue is still loading. Please try again.");};
$("modalPlay").onclick=()=>playTitle(selected);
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
  document.body.classList.toggle("members-locked",!signedIn);
  const memberGate=$("memberGate");if(memberGate)memberGate.hidden=signedIn;
  $("loginBtn").textContent=signedIn?"Account":"Sign In";
  $("loginBtn").classList.toggle("signed-in",signedIn);
  $("profileBtn").textContent=signedIn?(yakaUser.email||"Y").slice(0,1).toUpperCase():activeProfile[0];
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
  $("profileBtn").setAttribute("aria-label",signedIn?"Account menu":"Sign in or create account");
}
async function loadUGShacksCatalogue(){
  const status=$("ugShacksStatus");
  try{
    if(status)status.textContent="Connecting to UG SHACKS…";
    const response=await fetch("/api/ugshacks?limit=1000",{headers:{Accept:"application/json"}});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"HTTP "+response.status);
    const rows=(payload.titles||[]).filter(row=>row&&!row.adult);
    const mapped=rows.map(row=>{
      const isSeries=row.type==="Series";
      const title=isSeries?(row.seriesTitle||row.title):row.title;
      return {
        id:row.id,title,year:"",genre:row.category||"UG SHACKS",type:row.type||"Movie",
        desc:row.description||"Catalogue listing supplied by UG SHACKS.",
        img:row.poster||"",
        group:(()=>{const regional=/(^|[^a-z])(uganda|ugandan|east africa(n)?|kenya|kenyan|tanzania|tanzanian|rwanda|rwandan|burundi|ethiopia|kampala|luganda|swahili)([^a-z]|$)/i.test([row.country,row.category,row.description,row.title,row.language].join(" "));return isSeries?(regional?["trending","series","africa"]:["trending","series"]):(regional?["trending","movies","africa"]:["trending","movies"]);})(),
        duration:row.duration||"",cast:row.vj||"",translationLabel:row.vj?"VJ TRANSLATED":"NOT TRANSLATED",isFree:false,source:"UG SHACKS",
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
    catalogue.splice(0,catalogue.length,...catalogueRows.filter(item=>{
      const key=String(item.id||item.title).toLowerCase();
      if(seen.has(key))return false;
      seen.add(key);return true;
    }));
    renderEditorialHero(catalogue.find(x=>x.type==="Movie"&&x.img)||catalogue[0]);
    renderRows();
    if(status)status.textContent=catalogue.length+" UG SHACKS titles loaded · "+rows.length+" provider records";
    if(status)status.title=payload.note||"";
  }catch(error){
    console.warn("UG SHACKS catalogue:",error);
    if(status)status.textContent="UG SHACKS unavailable · "+error.message;
  }
}


function removeBrokenPosterCards(host){host.querySelectorAll(".poster-card img").forEach(img=>{const card=img.closest(".poster-card");img.addEventListener("error",()=>card?.remove(),{once:true});if(img.complete&&img.naturalWidth===0)card?.remove();});}
function renderFreeCinema(){const host=$("freeCinemaRow"),section=$("freeCinema");if(!host)return;const items=catalogue.filter(item=>item.sourceKind==="movies"&&item.isFree&&/^https:\/\//i.test(item.img||""));host.innerHTML=items.map((item,i)=>cardMarkup(item,i)).join("");bindCards(host);removeBrokenPosterCards(host);if(section)section.hidden=!items.length;}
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
  if(status)status.textContent=rows.length+" "+(kind==="live"?"channels":"films")+" · "+payload.source;
 }catch(error){if(status)status.textContent="Source unavailable · "+error.message;console.warn("Free source",kind,error)}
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
  yakaSupabase.auth.onAuthStateChange((_event,session)=>{
    yakaUser=session?.user||null;
    updateAuthUI();
  });
  const openMemberAuth=(signup)=>{
    $("yakaAuthDialog").hidden=false;
    if(signup){const sw=$("yakaAuthSwitch");if(sw&&$("authHeading").textContent==="Welcome back")sw.click();}
    document.body.style.overflow="hidden";
    $("yakaAuthFeedback").textContent="";
    $("yakaAuthDialog").querySelector("input").focus();
  };
  const supportAck=$("supportNoticeAck");
  const syncSupportAck=()=>{const accepted=!!supportAck?.checked;$("memberSignIn").disabled=!accepted;$("memberSignUp").disabled=!accepted;};
  if(supportAck){supportAck.addEventListener("change",syncSupportAck);syncSupportAck();}
  $("memberSignIn").onclick=()=>{if(supportAck&&!supportAck.checked)return;openMemberAuth(false);};
  $("memberSignUp").onclick=()=>{if(supportAck&&!supportAck.checked)return;openMemberAuth(true);};
  $("loginBtn").onclick=()=>{
    $("yakaAuthDialog").hidden=false;
    document.body.style.overflow="hidden";
    $("yakaAuthFeedback").textContent="";
    $("yakaAuthDialog").querySelector("input").focus();
  };
}
initYakaSupabase();
loadUGShacksCatalogue();
loadFreeSource("movies");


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

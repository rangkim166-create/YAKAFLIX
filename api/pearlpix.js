// YAKAFLIX PearlPix public catalogue connector.
// Reads public title metadata only. It does not log in, unlock paid content,
// retrieve video files, or expose protected playback/download URLs.
const ORIGIN = "https://pearlpix.net";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; YAKAFLIX/1.0)", "Accept": "text/html,application/xhtml+xml" };
const BLOCKED = /\/(?:wp-admin|wp-login|watchlist|account|login|register|checkout|payment|subscribe)(?:\/|$)/i;
let lastDiagnostics = {};
function decode(s=""){return String(s).replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&nbsp;/g," ").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));}
function clean(s=""){return decode(String(s).replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi," ").replace(/<[^>]+>/g," ")).replace(/[\s\u00a0]+/g," ").trim();}
function attr(tag,name){const m=tag.match(new RegExp("\\b"+name+"\\s*=\\s*([\"'])(.*?)\\1","i"));return decode(m?.[2]||"");}
function safeUrl(raw,base=ORIGIN){try{const u=new URL(decode(raw),base);return u.protocol==="https:"&&u.hostname==="pearlpix.net"&&!BLOCKED.test(u.pathname)?u.href:"";}catch{return "";}}
function meta(html,key){for(const tag of html.match(/<meta\b[^>]*>/gi)||[]){if((attr(tag,"property")||attr(tag,"name")).toLowerCase()===key.toLowerCase())return attr(tag,"content");}return "";}
function image(raw,base=ORIGIN){try{const u=new URL(decode(raw),base);return ["https:","http:"].includes(u.protocol)?u.href:"";}catch{return "";}}
async function getJson(url){
 const r=await fetch(url,{headers:{...HEADERS,Accept:"application/json"},redirect:"follow",signal:AbortSignal.timeout(9000)});
 if(!r.ok)throw new Error("PearlPix public API HTTP "+r.status);
 if(!safeUrl(r.url))throw new Error("Unexpected PearlPix API redirect");
 const type=r.headers.get("content-type")||"";
 if(!type.includes("json"))throw new Error("PearlPix endpoint did not return JSON");
 return r.json();
}
function parseWpRecord(post,restBase){
 const title=clean(post?.title?.rendered||post?.title||"");
 const link=safeUrl(post?.link||"");
 if(!title||!link)return null;
 const embedded=post?._embedded||{};
 const media=embedded["wp:featuredmedia"]?.[0]||{};
 const poster=image(media.source_url||media.media_details?.sizes?.medium?.source_url||"");
 const content=clean(post?.excerpt?.rendered||post?.content?.rendered||"").slice(0,1500);
 const terms=(embedded["wp:term"]||[]).flat().map(x=>clean(x?.name||"")).filter(Boolean);
 const termText=terms.join(" ");
 if(/midnight desire|adult|18\+|hentai|porn|xxx/i.test(title+" "+termText))return null;
 const vj=(title+" "+content).match(/\bVJ\s+[A-Za-z]+(?:\s+[A-Za-z]+)?/i)?.[0]||"";
 const year=(String(post.date||"").match(/\b(?:19|20)\d{2}\b/)||[])[0]||"";
 const type=/series|tv/i.test(restBase)?"Series":"Movie";
 return {id:String(post.id),title,year,vj,description:content,type,poster,genres:terms.slice(0,8),sourceUrl:link,source:"PearlPix"};
}
async function loadWpCatalogue(){
 const types=await getJson(ORIGIN+"/wp-json/wp/v2/types");
 lastDiagnostics={typesCount:Object.keys(types||{}).length,typeNames:Object.keys(types||{}).slice(0,30)};
 const candidates=Object.entries(types||{}).filter(([slug,t])=>t?.viewable&&t?.rest_base&&/movie|series|film|tv/i.test(slug+" "+t.rest_base)).slice(0,8);
 // Some WordPress installations hide the public types index while still exposing
 // individual public custom-post-type collections. Probe only conventional read-only routes.
 const knownBases=["movies","series","films","tv-series","tv_series"];
 const known= new Set(candidates.map(([slug,t])=>String(t.rest_base).toLowerCase()));
 for(const base of knownBases){
  if(known.has(base))continue;
  try{
   const sample=await getJson(ORIGIN+"/wp-json/wp/v2/"+base+"?per_page=1&_fields=id,link,title,date");
   if(Array.isArray(sample))candidates.push([base,{rest_base:base}]);
  }catch{}
 }
 lastDiagnostics.restBases=candidates.map(([slug,t])=>({slug,base:t.rest_base}));
 const all=[];
 for(let i=0;i<candidates.length;i+=3){
  const batch=await Promise.all(candidates.slice(i,i+3).map(async([slug,t])=>{
   const base=String(t.rest_base).replace(/^\/+|\/+$/g,"");
   if(!/^[a-z0-9_-]+$/i.test(base))return [];
   try{
    const posts=await getJson(ORIGIN+"/wp-json/wp/v2/"+base+"?per_page=100&page=1&_embed=1");
    return Array.isArray(posts)?posts.map(p=>parseWpRecord(p,base)).filter(Boolean):[];
   }catch{return [];}
  }));
  all.push(...batch.flat());
 }
 lastDiagnostics.restRecords=all.length;
 const unique=new Map();for(const x of all)if(x?.sourceUrl&&!unique.has(x.sourceUrl))unique.set(x.sourceUrl,x);
 return [...unique.values()];
}
async function get(url){const r=await fetch(url,{headers:HEADERS,redirect:"follow",signal:AbortSignal.timeout(9000)});if(!r.ok)throw new Error("PearlPix HTTP "+r.status);if(!safeUrl(r.url))throw new Error("Unexpected PearlPix redirect");const html=await r.text();if(html.length>4_000_000)throw new Error("PearlPix page too large");return {html,url:r.url};}
function parseCards(html){
 const out=new Map(),anchors=html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi)||[];
 for(const a of anchors){
  const href=safeUrl(attr(a,"href"));if(!href)continue;
  const u=new URL(href);if(u.pathname==="/"||u.pathname==="/feed/"||u.pathname==="/privacy-policy/"||u.pathname==="/terms/")continue;
  const raw=clean(a);if(!raw||!/Play|Series|VJ\s+[A-Za-z]/i.test(raw))continue;
  const imgs=a.match(/<img\b[^>]*>/gi)||[];
  const alt=imgs.map(t=>attr(t,"alt").trim()).find(Boolean)||"";
  const titleTag=(a.match(/<(?:h2|h3|h4)\b[^>]*>[\s\S]*?<\/(?:h2|h3|h4)>/i)||[""])[0];
  const title=(clean(titleTag)||alt||raw.replace(/\b(?:Play|Series|Movie|VJ\s+[A-Za-z0-9 .'-]{1,30})\b/gi," ").trim()).slice(0,180);
  if(!title||/^(play|series|movie|view all)$/i.test(title))continue;
  if(/hentai|porn|xxx|sex drive|kamasutra|midnight desire/i.test(title))continue;
  const prefix=html.slice(Math.max(0,html.indexOf(a)-2500),html.indexOf(a));
  const lastHeading=[...prefix.matchAll(/<(?:h1|h2|h3|h4)\b[^>]*>([\s\S]*?)<\/(?:h1|h2|h3|h4)>/gi)].pop();
  if(lastHeading&&/midnight desire|adult|18\+/i.test(clean(lastHeading[1])))continue;
  let poster="";for(const t of imgs){poster=[attr(t,"data-src"),attr(t,"data-lazy-src"),attr(t,"src"),attr(t,"srcset").split(",")[0].trim().split(/\s+/)[0]].map(x=>image(x)).find(Boolean)||"";if(poster)break;}
  if(!poster)continue;
  const vj=(raw.match(/\bVJ\s+[A-Za-z]+(?:\s+[A-Za-z]+)?/i)||[""])[0].trim();
  const type=/\bSeries\b/i.test(raw)?"Series":"Movie";
  const item={id:u.pathname,title,year:(raw.match(/\b(?:19|20)\d{2}\b/)||[""])[0],vj,description:"",type,poster,sourceUrl:href,source:"PearlPix"};
  if(!out.has(href))out.set(href,item);
 }
 return [...out.values()];
}
function parseDetail(html,url){
 const title=clean((html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/i)||[""])[0])||meta(html,"og:title");
 const description=meta(html,"og:description")||meta(html,"description");
 const body=clean(html);
 return {title,description:description.slice(0,1500),poster:image(meta(html,"og:image")||meta(html,"twitter:image"),url),year:(body.match(/\b(?:19|20)\d{2}\b/)||[""])[0],vj:(body.match(/\bVJ\s+[A-Za-z]+(?:\s+[A-Za-z]+)?/i)||[""])[0],sourceUrl:url,media:null};
}
module.exports=async function handler(req,res){
 res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Methods","GET, OPTIONS");res.setHeader("Cache-Control","s-maxage=300, stale-while-revalidate=900");
 if(req.method==="OPTIONS")return res.status(204).end();if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
 try{
  const path=String(req.query.path||"");
  if(path){const url=safeUrl(path);if(!url||new URL(url).pathname==="/"||BLOCKED.test(new URL(url).pathname))return res.status(400).json({error:"Only public PearlPix title pages are supported"});const page=await get(url);return res.status(200).json({provider:"PearlPix",detail:parseDetail(page.html,page.url)});}
  let titles=[];try{titles=await loadWpCatalogue();}catch{}if(!titles.length){const page=await get(ORIGIN+"/");titles=parseCards(page.html);}
  // Fallback for card links that expose only a WordPress watchlist action:
 // use its public post_type and post_id as lookup keys, never call the watchlist action.
 if(!titles.length){
  try{
   const home=await get(ORIGIN+"/");
   lastDiagnostics.homeHtmlLength=home.html.length;\n   lastDiagnostics.homePreview=clean(home.html).slice(0,350);\n   lastDiagnostics.challengeDetected=/cloudflare|captcha|verify you are human|access denied|checking your browser/i.test(home.html);
   const refs=new Map();
   const homeAnchors=home.html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi)||[];
   lastDiagnostics.homeAnchorCount=homeAnchors.length;
   for(const a of homeAnchors){
    const rawHref=attr(a,"href");let u;
    try{u=new URL(decode(rawHref),ORIGIN)}catch{continue}
    if(u.origin!==ORIGIN||u.pathname!=="/watchlist/add")continue;
    const id=u.searchParams.get("post_id"),kind=(u.searchParams.get("post_type")||"").toLowerCase();
    if(!/^\d+$/.test(id||"")||! /^(movies|series|movie|film|tv_series|tv-series)$/.test(kind))continue;
    if(!refs.has(kind))refs.set(kind,new Set());refs.get(kind).add(id);
   }
   lastDiagnostics.watchlistRefGroups=[...refs].map(([kind,ids])=>({kind,count:ids.size}));
   lastDiagnostics.watchlistRefGroups=[...refs].map(([kind,ids])=>({kind,count:ids.size}));
   for(const [kind,ids] of refs){
    const base=kind==="movie"?"movies":kind==="film"?"films":kind;
    try{
     const posts=await getJson(ORIGIN+"/wp-json/wp/v2/"+base+"?include="+[...ids].slice(0,100).join(",")+"&per_page=100&_embed=1");
     if(Array.isArray(posts))titles.push(...posts.map(p=>parseWpRecord(p,base)).filter(Boolean));
    }catch{}
   }
  }catch{}
 }
 const q=String(req.query.q||"").trim().toLowerCase().slice(0,100);if(q)titles=titles.filter(x=>(x.title+" "+x.vj+" "+x.year).toLowerCase().includes(q));
  const limit=Math.max(1,Math.min(150,Number(req.query.limit)||100));
  return res.status(200).json({provider:"PearlPix",source:ORIGIN,fetchedAt:new Date().toISOString(),count:titles.length,titles:titles.slice(0,limit),...(req.query.debug==="1"?{diagnostics:lastDiagnostics}:{}),note:"Public catalogue metadata only. Authorised provider playback access is required for video."});
 }catch(error){return res.status(502).json({provider:"PearlPix",titles:[],error:"Could not read PearlPix's public catalogue.",detail:String(error.message||error).slice(0,180)});}
};

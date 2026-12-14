// YAKAFLIX PearlPix public catalogue connector.
// Reads public title metadata only. It does not log in, unlock paid content,
// retrieve video files, or expose protected playback/download URLs.
const ORIGIN = "https://pearlpix.net";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; YAKAFLIX/1.0)", "Accept": "text/html,application/xhtml+xml" };
const BLOCKED = /\/(?:wp-admin|wp-login|watchlist|account|login|register|checkout|payment|subscribe)(?:\/|$)/i;
function decode(s=""){return String(s).replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&nbsp;/g," ").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));}
function clean(s=""){return decode(String(s).replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi," ").replace(/<[^>]+>/g," ")).replace(/[\s\u00a0]+/g," ").trim();}
function attr(tag,name){const m=tag.match(new RegExp("\\b"+name+"\\s*=\\s*([\"'])(.*?)\\1","i"));return decode(m?.[2]||"");}
function safeUrl(raw,base=ORIGIN){try{const u=new URL(decode(raw),base);return u.protocol==="https:"&&u.hostname==="pearlpix.net"&&!BLOCKED.test(u.pathname)?u.href:"";}catch{return "";}}
function meta(html,key){for(const tag of html.match(/<meta\b[^>]*>/gi)||[]){if((attr(tag,"property")||attr(tag,"name")).toLowerCase()===key.toLowerCase())return attr(tag,"content");}return "";}
function image(raw,base=ORIGIN){try{const u=new URL(decode(raw),base);return ["https:","http:"].includes(u.protocol)?u.href:"";}catch{return "";}}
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
  const page=await get(ORIGIN+"/");let titles=parseCards(page.html);
  const q=String(req.query.q||"").trim().toLowerCase().slice(0,100);if(q)titles=titles.filter(x=>(x.title+" "+x.vj+" "+x.year).toLowerCase().includes(q));
  const limit=Math.max(1,Math.min(150,Number(req.query.limit)||100));
  return res.status(200).json({provider:"PearlPix",source:ORIGIN,fetchedAt:new Date().toISOString(),count:titles.length,titles:titles.slice(0,limit),note:"Public catalogue metadata only. Authorised provider playback access is required for video."});
 }catch(error){return res.status(502).json({provider:"PearlPix",titles:[],error:"Could not read PearlPix's public catalogue.",detail:String(error.message||error).slice(0,180)});}
};

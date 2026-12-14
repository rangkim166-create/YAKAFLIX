// YAKAFLIX PearlPlay public catalogue connector.
// Reads public title/listing metadata only. It does not unlock paid titles,
// follow Telegram streams, extract download links, or proxy video files.
const ORIGIN = "https://pearlplayug.com";
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; YAKAFLIX-PearlPlay/1.0)",
  "Accept": "text/html,application/xhtml+xml"
};
function decode(s="") {
  return String(s).replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
    .replace(/&nbsp;/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">")
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n))
    .replace(/&#x([\da-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));
}
function clean(s="") {
  return decode(String(s).replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi," ")
    .replace(/<[^>]+>/g," ")).replace(/[\s\u00a0]+/g," ").trim();
}
function attr(tag,name) {
  const m=tag.match(new RegExp("\\b"+name+"\\s*=\\s*([\"'])(.*?)\\1","i"));
  return decode(m?.[2]||"");
}
function safeUrl(raw,base=ORIGIN) {
  try { const u=new URL(decode(raw),base); return u.protocol==="https:"&&u.hostname==="pearlplayug.com"?u.href:""; }
  catch { return ""; }
}
function imageUrl(raw,base=ORIGIN) {
  try { const u=new URL(decode(raw),base); return ["https:","http:"].includes(u.protocol)?u.href:""; }
  catch { return ""; }
}
function meta(html,key) {
  for(const tag of html.match(/<meta\b[^>]*>/gi)||[]) {
    const name=attr(tag,"property")||attr(tag,"name");
    if(name.toLowerCase()===key.toLowerCase()) return attr(tag,"content");
  }
  return "";
}
async function get(path) {
  const url=safeUrl(path);
  if(!url) throw new Error("Invalid PearlPlay page");
  const r=await fetch(url,{headers:HEADERS,redirect:"follow",signal:AbortSignal.timeout(9000)});
  if(!r.ok) throw new Error("PearlPlay HTTP "+r.status);
  const html=await r.text();
  if(html.length>4_000_000) throw new Error("Page too large");
  if(!safeUrl(r.url)) throw new Error("Unexpected redirect");
  return {html,url:r.url};
}
function parseCards(html) {
  const out=new Map();
  const anchors=html.match(/<a\\b[^>]*>[\\s\\S]*?<\\/a>/gi)||[];
  for(const a of anchors) {
    const href=safeUrl(attr(a,"href"));
    if(!href) continue;
    const u=new URL(href);
    if(!/^\\/(?:movie|series)\\/\\d+\\/?$/i.test(u.pathname)) continue;

    const raw=clean(a);
    const imageTags=a.match(/<img\\b[^>]*>/gi)||[];
    const usefulAlt=imageTags.map(tag=>attr(tag,"alt").trim())
      .find(value=>value && !/^(?:pearl\\s*play\\s*)?logo$|^logo$/i.test(value));
    const titleFromText=raw
      .replace(/\\bVJ\\s+[A-Za-z0-9 .'-]{2,35}/gi," ")
      .replace(/\\bUGX\\s*[\\d,]+/gi," ")
      .replace(/\\b\\d{1,2}h\\s*\\d{1,2}m\\b/gi," ")
      .replace(/\\b\\d{1,3}m\\b/gi," ")
      .replace(/\\b(?:19|20)\\d{2}\\b/g," ")
      .replace(/\\bS\\d+\\s*:\\s*E\\d+(?:\\s*[-–]\\s*E?\\d+)?/gi," ")
      .replace(/[•·|]/g," ")
      .replace(/\\s+/g," ").trim();
    const candidate=usefulAlt||titleFromText;
    const title=candidate
      .replace(/^(?:movie|series)\\s*[:|-]?\\s*/i,"")
      .replace(/\\bPearlPlay\\b/gi,"")
      .trim();
    if(!title || /^(?:logo|watch series|home|pearl play)$/i.test(title)) continue;

    const vj=(raw.match(/\\bVJ\\s+[A-Za-z0-9 .'-]{2,30}/i)||[""])[0].trim();
    const year=(raw.match(/\\b(?:19|20)\\d{2}\\b/)||[""])[0];
    const duration=(raw.match(/\\b\\d{1,2}h\\s*\\d{1,2}m\\b/i)||raw.match(/\\b\\d{1,3}m\\b/i)||[""])[0];
    const genre=(raw.match(/(?:•|·)\\s*([A-Za-z /-]{2,40})$/)||[])[1]||"";
    let poster="";
    for(const tag of imageTags) {
      const alt=attr(tag,"alt");
      const candidates=[
        attr(tag,"data-src"),attr(tag,"data-lazy-src"),attr(tag,"data-original"),
        attr(tag,"data-image"),attr(tag,"src"),
        attr(tag,"srcset").split(",")[0].trim().split(/\\s+/)[0]
      ];
      for(const value of candidates) {
        const image=imageUrl(value);
        if(image && !/logo/i.test(alt+" "+image)) { poster=image; break; }
      }
      if(poster) break;
    }
    const type=u.pathname.startsWith("/series/")||/\\bSERIES\\b/i.test(raw)?"Series":"Movie";
    out.set(u.pathname,{id:u.pathname,title:title.slice(0,180),year,vj,duration,genre,type,poster,sourceUrl:href,source:"PearlPlay"});
  }
  return [...out.values()];
}
function parseDetail(html,url) {
  const title=clean((html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/i)||[])[0])||meta(html,"og:title");
  const description=meta(html,"og:description")||meta(html,"description");
  const body=clean(html);
  const vj=(body.match(/Translated by\s+(VJ\s+[A-Za-z0-9 .'-]{2,30})/i)||[])[1]||"";
  const year=(body.match(/\b(?:19|20)\d{2}\b/)||[""])[0];
  const duration=(body.match(/\b\d{1,2}h\s*\d{1,2}m\b/i)||[""])[0];
  const poster=imageUrl(meta(html,"og:image")||meta(html,"twitter:image"),url);
  const genres=[...new Set((body.match(/\b(?:Action|Adventure|Animation \/ Kids|Christian|Comedy|Drama|Fantasy|Horror|Indian|Martial Arts|Romance|Sci-Fi|Thriller)\b/gi)||[]).map(x=>x))].slice(0,8);
  // Only identify the official PearlPlay detail page. Paid media, download and Telegram links are intentionally omitted.
  return {title,description:description.slice(0,1500),poster,year,vj,duration,genres,sourceUrl:url,media:null};
}
module.exports=async function handler(req,res) {
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Methods","GET, OPTIONS");
  res.setHeader("Cache-Control","s-maxage=300, stale-while-revalidate=900");
  if(req.method==="OPTIONS") return res.status(204).end();
  if(req.method!=="GET") return res.status(405).json({error:"Method not allowed"});
  try {
    const path=String(req.query.path||"");
    if(path) {
      const url=safeUrl(path);
      if(!url||!/^\/(?:movie|series)\/\d+\/?$/i.test(new URL(url).pathname))
        return res.status(400).json({error:"Only public PearlPlay title pages are supported"});
      const page=await get(url);
      return res.status(200).json({provider:"PearlPlay",detail:parseDetail(page.html,page.url)});
    }
    const allowedGenres=["Action","Adventure","Animation / Kids","Christian","Comedy","Drama","Fantasy","Horror","Indian","Martial Arts","Romance","Sci-Fi","Thriller","TV Series","TV-PROGRAM K-DRAMA/C-DRAMA"];
    const requestedGenre=String(req.query.genre||"").trim();
    if(requestedGenre&&!allowedGenres.includes(requestedGenre)) return res.status(400).json({error:"Unsupported PearlPlay genre"});
    const page=await get(requestedGenre?"/?genre="+encodeURIComponent(requestedGenre):"/");
    let titles=parseCards(page.html);
    const section=String(req.query.section||"all").toLowerCase();
    if(section==="series"||requestedGenre==="TV Series") titles=titles.filter(x=>x.type==="Series");
    if(section==="movies") titles=titles.filter(x=>x.type==="Movie");
    const q=String(req.query.q||"").trim().toLowerCase().slice(0,100);
    if(q) titles=titles.filter(x=>(x.title+" "+x.vj+" "+x.genre+" "+x.year).toLowerCase().includes(q));
    const limit=Math.max(1,Math.min(150,Number(req.query.limit)||150));
    return res.status(200).json({provider:"PearlPlay",source:ORIGIN,fetchedAt:new Date().toISOString(),
      count:titles.length,titles:titles.slice(0,limit),
      note:"Public catalogue metadata only. Results are limited to titles exposed on the selected public page; paid streaming, downloads and Telegram stream links are not copied or unlocked."});
  } catch(error) {
    return res.status(502).json({provider:"PearlPlay",titles:[],error:"Could not read PearlPlay's public catalogue.",detail:String(error.message||error).slice(0,180)});
  }
};

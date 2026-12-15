// Curated free-to-watch source directory. Video remains hosted by each original publisher.
const SOURCES={
 movies:"https://biskyt.github.io/legalFreeIPTVplaylist/movies.m3u",
 live:"https://nexonic-technologies.github.io/nexonic-iptv/playlists/verified.m3u"
};
function attr(line,name){
 const m=line.match(new RegExp("(?:^|\\s)"+name+"=\"([^\"]*)\"","i"));
 return m?m[1]:"";
}
function parseM3U(text,kind){
 const lines=String(text||"").split(/\r?\n/),items=[];
 let meta="";
 for(const line0 of lines){
  const line=line0.trim();if(!line)continue;
  if(line.startsWith("#EXTINF")){meta=line;continue;}
  if(line.startsWith("#"))continue;
  if(!/^https:\/\//i.test(line)||!meta)continue;
  const comma=meta.indexOf(","),title=(comma>=0?meta.slice(comma+1):"").trim();
  const group=attr(meta,"group-title"),language=attr(meta,"tvg-language"),country=attr(meta,"tvg-country");
  const logo=attr(meta,"tvg-logo");
  if(!title) {meta="";continue;}
  // Exclude obvious adult channels and non-video entries.
  if(/adult|xxx|porn/i.test([title,group].join(" "))) {meta="";continue;}
  const id="free-"+kind+"-"+items.length;
  items.push({
   id,title,year:"",genre:group|| (kind==="live"?"Live TV":"Public domain & open licence"),
   type:kind==="live"?"Live TV":"Movie",desc:kind==="live"?"Free-to-air channel. Stream supplied by the broadcaster's public feed.":"Public-domain or openly licensed film. Check the source credits and local copyright rules.",
   img:/^https:\/\//i.test(logo)?logo:"https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=600&q=70",
   group:kind==="live"?["live"]:["movies","trending","original"],
   duration:"",cast:"",source:kind==="live"?"Nexonic IPTV · broadcaster feed":"Legal Free IPTV · open film sources",
   streamUrl:line,downloadUrl:"",quality:"",size:"",language,country,sourceKind:kind
  });
  meta="";
  if(items.length>= (kind==="live"?5000:1500))break;
 }
 return items;
}
module.exports=async function handler(req,res){
 res.setHeader("Access-Control-Allow-Origin","*");
 res.setHeader("Access-Control-Allow-Methods","GET, OPTIONS");
 res.setHeader("Cache-Control","s-maxage=900, stale-while-revalidate=1800");
 if(req.method==="OPTIONS")return res.status(204).end();
 if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
 const kind=String(req.query.kind||"").toLowerCase();
 if(!SOURCES[kind])return res.status(400).json({error:"Use kind=movies or kind=live"});
 try{
  const response=await fetch(SOURCES[kind],{headers:{"Accept":"text/plain"},signal:AbortSignal.timeout(18000),redirect:"error"});
  if(!response.ok)throw new Error("Source returned HTTP "+response.status);
  const text=await response.text();
  if(text.length>12_000_000)throw new Error("Playlist exceeded size limit");
  const items=parseM3U(text,kind);
  return res.status(200).json({source:kind==="live"?"Nexonic IPTV":"Legal Free IPTV Playlist",count:items.length,items,updatedAt:new Date().toISOString(),note:"Streams are linked directly from third-party publishers. Availability, territory restrictions and rights remain with each source."});
 }catch(error){return res.status(502).json({error:"Free source is temporarily unavailable",detail:String(error?.message||error).slice(0,160),items:[]});}
};

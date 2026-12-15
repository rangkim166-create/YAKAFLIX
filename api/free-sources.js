// Free movie catalogue from Internet Archive public-domain-marked items.
// The Archive warns that rights metadata is supplied by uploaders and is not guaranteed.
const IA_SEARCH="https://archive.org/advancedsearch.php";
const COLLECTIONS=["feature_films","prelinger","classic_cartoons"];
const FIELDS=["identifier","title","year","licenseurl","language","description","collection"];
const LIVE_SOURCE="https://nexonic-technologies.github.io/nexonic-iptv/playlists/verified.m3u";

function isPublicDomainMarked(value){
 const license=String(value||"").toLowerCase();
 return license.includes("publicdomain")||license.includes("creativecommons.org/publicdomain/zero");
}
function safeText(value,max=500){
 return String(value||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,max);
}
function attr(line,name){
 const m=line.match(new RegExp("(?:^|\\s)"+name+"=\"([^\"]*)\"","i"));
 return m?m[1]:"";
}
function parseLiveM3U(text){
 const lines=String(text||"").split(/\r?\n/),items=[];let meta="";
 for(const raw of lines){
  const line=raw.trim();if(!line)continue;
  if(line.startsWith("#EXTINF")){meta=line;continue;}
  if(line.startsWith("#")||!/^https:\/\//i.test(line)||!meta)continue;
  const comma=meta.indexOf(","),title=(comma>=0?meta.slice(comma+1):"").trim();
  const group=attr(meta,"group-title"),logo=attr(meta,"tvg-logo"),language=attr(meta,"tvg-language");
  if(!title||/adult|xxx|porn/i.test(title+" "+group)){meta="";continue;}
  items.push({id:"free-live-"+items.length,title,genre:group||"Live TV",type:"Live TV",
   desc:"Free-to-air directory entry. Check the broadcaster's own rights and availability.",
   img:/^https:\/\//i.test(logo)?logo:"",group:["live"],streamUrl:line,language,source:"Nexonic IPTV · broadcaster feed"});
  meta="";if(items.length>=1500)break;
 }
 return items;
}
function pickVideo(files){
 const candidates=(files||[]).filter(file=>{
  const name=String(file.name||"").toLowerCase(),format=String(file.format||"").toLowerCase();
  return name.endsWith(".mp4")&&!/(sample|preview|trailer|thumb|torrent|_orig\.)/.test(name)&&
   (format.includes("mpeg4")||format.includes("mp4")||!format);
 });
 candidates.sort((a,b)=>{
  const score=file=>String(file.name||"").toLowerCase().includes("_512kb.mp4")?0:
   String(file.name||"").toLowerCase().includes("_360p.mp4")?1:2;
  const delta=score(a)-score(b);if(delta)return delta;
  return Number(a.size||0)-Number(b.size||0);
 });
 return candidates[0]||null;
}
async function getJson(url,timeout=8000){
 const response=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(timeout)});
 if(!response.ok)throw new Error("HTTP "+response.status);
 return response.json();
}
async function searchCollection(collection){
 const params=new URLSearchParams();
 params.set("q","collection:"+collection+" AND mediatype:movies AND licenseurl:*publicdomain*");
 FIELDS.forEach(field=>params.append("fl[]",field));
 params.set("rows","12");params.set("page","1");params.set("output","json");
 const data=await getJson(IA_SEARCH+"?"+params.toString(),4000);
 return data?.response?.docs||[];
}
async function mapItem(doc){
 const identifier=String(doc.identifier||"");
 if(!/^[a-zA-Z0-9_-]{5,100}$/.test(identifier))return null;
 try{
  const meta=await getJson("https://archive.org/metadata/"+encodeURIComponent(identifier),4000);
  const metadata=meta.metadata||{},licenseUrl=metadata.licenseurl||doc.licenseurl||"";
  if(!isPublicDomainMarked(licenseUrl))return null;
  const video=pickVideo(meta.files);if(!video)return null;
  const filename=String(video.name||"").split("/").map(encodeURIComponent).join("/");
  const language=safeText(metadata.language||doc.language||"",80),title=safeText(metadata.title||doc.title,140);
  if(!title)return null;
  return {id:"ia-"+identifier,title,year:safeText(metadata.year||metadata.date||doc.year,12),
   genre:safeText((metadata.subject||doc.collection||"Public domain film").toString().replace(/;/g,", "),100),
   type:"Movie",desc:safeText(metadata.description||doc.description||"Public-domain-marked film from the Internet Archive.",450),
   img:"https://archive.org/services/img/"+encodeURIComponent(identifier),
   streamUrl:"https://archive.org/download/"+encodeURIComponent(identifier)+"/"+filename,
   officialUrl:"https://archive.org/details/"+encodeURIComponent(identifier),
   language,translationLabel:"NOT TRANSLATED",isFree:true,sourceKind:"movies",
   source:"Internet Archive · public-domain marked",licenseUrl,archiveIdentifier:identifier,
   group:["movies","trending","original"]};
 }catch(_){return null;}
}
async function mapLimit(items,limit,fn){
 const output=new Array(items.length);let next=0;
 const workers=Array.from({length:Math.min(limit,items.length)},async()=>{
  while(true){const index=next++;if(index>=items.length)return;output[index]=await fn(items[index]);}
 });
 await Promise.all(workers);return output.filter(Boolean);
}
module.exports=async function handler(req,res){
 res.setHeader("Access-Control-Allow-Origin","*");
 res.setHeader("Access-Control-Allow-Methods","GET, OPTIONS");
 res.setHeader("Cache-Control","s-maxage=3600, stale-while-revalidate=7200");
 if(req.method==="OPTIONS")return res.status(204).end();
 if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
 const kind=String(req.query.kind||"").toLowerCase();
 if(!["movies","live"].includes(kind))return res.status(400).json({error:"Use kind=movies or kind=live"});
 try{
  if(kind==="live"){
   const response=await fetch(LIVE_SOURCE,{headers:{Accept:"text/plain"},signal:AbortSignal.timeout(12000),redirect:"error"});
   if(!response.ok)throw new Error("Live playlist HTTP "+response.status);
   const items=parseLiveM3U(await response.text());
   return res.status(200).json({source:"Nexonic IPTV",count:items.length,items,updatedAt:new Date().toISOString()});
  }
  const collections=await Promise.all(COLLECTIONS.map(searchCollection));
  const seen=new Set(),docs=[];
  for(const collection of collections)for(const doc of collection){
   if(!seen.has(doc.identifier)){seen.add(doc.identifier);docs.push(doc);}
  }
  const items=await mapLimit(docs.slice(0,12),8,mapItem);
  return res.status(200).json({source:"Internet Archive · public-domain-marked films",count:items.length,items,
   updatedAt:new Date().toISOString(),
   note:"Internet Archive says uploader-supplied rights metadata is not guaranteed. Each item is marked public domain in its metadata; review its rights record before commercial or territory-specific use."});
 }catch(error){
  return res.status(502).json({error:kind==="live"?"Live TV source temporarily unavailable":"Internet Archive catalogue temporarily unavailable",
   detail:String(error?.message||error).slice(0,160),items:[]});
 }
};

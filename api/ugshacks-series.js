// UG MOV API series resolver. Uses the documented GET /series/:id route.
const API_ROOT = "https://movapi.ugbigbrands.com";
const API_KEY = process.env.UGMOV_API_KEY || "";
function cleanText(value, max=300) {
  return String(value ?? "").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,max);
}
function shaId(value) {
  const id=String(value || "").trim();
  return /^sha-\d+$/.test(id) ? id : "";
}
function firstId(row) {
  for (const key of ["id","vid","episode_id","episodeId","video_id","movie_id","movieId","media_id"]) {
    const id=shaId(row && row[key]);
    if(id)return id;
  }
  return "";
}
function numberFrom(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "string") {
    const match=value.match(/(?:season|series|s)?\s*(\d+)/i);
    if (!match) return null;
    value=match[1];
  }
  const n=Number(value);
  return Number.isFinite(n)&&n>0?n:null;
}
function seasonFrom(node, hint) {
  const explicit=numberFrom(node.season ?? node.season_number ?? node.seasonNo ??
    node.seasonNumber ?? node.season_no);
  if(explicit)return explicit;
  const label=String(node.name||node.title||node.label||"").match(/season\s*(\d+)/i);
  if(label)return Number(label[1]);
  // "number"/"order" belongs to the season container only, not its episode rows.
  if(Array.isArray(node.episodes)||Array.isArray(node.episode_list)||Array.isArray(node.episodeList)){
    return numberFrom(node.number ?? node.order) || numberFrom(hint);
  }
  return numberFrom(hint);
}
function flatten(payload) {
  const found=new Map();
  const visited=new WeakSet();
  const visit=(node, seasonHint=null, inEpisodeList=false, depth=0)=>{
    if(!node || depth>12)return;
    if(Array.isArray(node)){
      node.forEach(child=>visit(child,seasonHint,inEpisodeList,depth+1));
      return;
    }
    if(typeof node!=="object" || visited.has(node))return;
    visited.add(node);
    const season=seasonFrom(node,seasonHint);
    const id=firstId(node);
    const label=cleanText(node.title||node.name||node.episode_title||node.episodeName||node.label||node.filename||"",180);
    const code=cleanText(node.code||node.episode_code||node.episodeCode||"",30);
    const codeMatch=code.match(/^S(\d+)E(\d+)$/i);
    const titleMatch=label.match(/(?:episode|ep)[\s._-]*(\d+)\s*$/i) || label.match(/S(\d+)E(\d+)/i);
    const explicitEpisode=node.episode ?? node.episode_number ?? node.episodeNo ?? node.episodeNumber;
    const episodeNumber=numberFrom(explicitEpisode) || (codeMatch ? Number(codeMatch[2]) : null) ||
      (titleMatch ? Number(titleMatch[titleMatch.length-1]) : null);
    const markedEpisode=inEpisodeList || season!==null || explicitEpisode!==undefined ||
      !!codeMatch || /episode/i.test(label);
    if(id && markedEpisode){
      const inferredSeason=season || (codeMatch ? Number(codeMatch[1]) : null) ||
        (titleMatch && titleMatch.length>2 ? Number(titleMatch[1]) : null) || 1;
      found.set(id,{
        id,title:label || (code || "Episode"),season:inferredSeason,episode:episodeNumber,code,
        duration:cleanText(node.duration||"",40),
        description:cleanText(node.description||node.synopsis||"",1200),
        image:cleanText(node.image||node.poster||node.thumbnail||node.thumbnail_url||"",600),
        streamUrl:API_ROOT+"/stream/"+id,downloadUrl:API_ROOT+"/download/"+id
      });
    }
    for(const key of ["seasons","season_list","seasonList"]){
      if(node[key])visit(node[key],season,false,depth+1);
    }
    for(const key of ["episodes","episode_list","episodeList","items","results","videos","chapters","data"]){
      if(node[key])visit(node[key],season,true,depth+1);
    }
    for(const [key,value] of Object.entries(node)){
      if(["seasons","season_list","seasonList","episodes","episode_list","episodeList","items","results","videos","chapters","data"].includes(key))continue;
      if(value && typeof value==="object"){
        const keySeason=numberFrom(key);
        visit(value,keySeason||season,inEpisodeList,depth+1);
      }
    }
  };
  visit(payload,null,Array.isArray(payload));
  return [...found.values()].sort((a,b)=>(a.season-b.season)||((a.episode||0)-(b.episode||0))||a.id.localeCompare(b.id));
}
module.exports = async function handler(req,res) {
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Methods","GET, OPTIONS");
  res.setHeader("Cache-Control","s-maxage=120, stale-while-revalidate=240");
  if(req.method==="OPTIONS")return res.status(204).end();
  if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
  if(!API_KEY)return res.status(503).json({provider:"UG MOV API",count:0,seasons:[],episodes:[],error:"UG MOV API key is not configured on the server."});
  const id=shaId(req.query.id||req.query.series||"");
  if(!id)return res.status(400).json({error:"A valid sha-<digits> series or episode ID is required"});
  try{
    const upstream=await fetch(API_ROOT+"/series/"+id,{
      headers:{"Accept":"application/json","User-Agent":"YAKAFLIX/1.0","x-api-key":API_KEY},
      redirect:"error",
      signal:AbortSignal.timeout(12000)
    });
    if(!upstream.ok)throw new Error("UG MOV API returned HTTP "+upstream.status);
    const body=await upstream.text();
    if(body.length>5_000_000)throw new Error("Series response exceeded the size limit");
    let payload;
    try{payload=JSON.parse(body);}catch{throw new Error("UG MOV API series route did not return JSON");}
    const episodes=flatten(payload);
    const seasonsMap=new Map();
    for(const ep of episodes){
      const number=ep.season||1;
      if(!seasonsMap.has(number))seasonsMap.set(number,[]);
      seasonsMap.get(number).push(ep);
    }
    const seasons=[...seasonsMap.entries()].sort((a,b)=>a[0]-b[0]).map(([season,items])=>({season,episodes:items}));
    return res.status(200).json({provider:"UG MOV API",seriesId:id,count:episodes.length,seasons,episodes,note:"Episode stream and download routes use the provider's documented endpoints."});
  }catch(error){
    return res.status(502).json({provider:"UG MOV API",seriesId:id,count:0,seasons:[],episodes:[],error:"Could not resolve this series.",detail:String(error?.message||error).slice(0,180)});
  }
};

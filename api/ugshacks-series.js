// UG SHACKS series resolver. Uses the documented GET /series/:id route.
const API_ROOT = "https://movie-api.shacks.tech";
function cleanText(value, max=300) {
  return String(value ?? "").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,max);
}
function shaId(value) {
  const id=String(value || "").trim();
  return /^sha-\d+$/.test(id) ? id : "";
}
function firstId(row) {
  for (const key of ["id","vid","episode_id","video_id","movie_id"]) {
    const id=shaId(row && row[key]);
    if(id)return id;
  }
  return "";
}
function flatten(payload) {
  const found=new Map();
  const visit=(node, seasonHint=null)=>{
    if(!node)return;
    if(Array.isArray(node)){node.forEach(x=>visit(x,seasonHint));return;}
    if(typeof node!=="object")return;
    const seasonValue=Number(node.season ?? node.season_number ?? node.seasonNo ?? seasonHint);
    const season=Number.isFinite(seasonValue)&&seasonValue>0?seasonValue:null;
    const id=firstId(node);
    const label=cleanText(node.title||node.name||node.episode_title||node.label||"",180);
    const code=cleanText(node.code||node.episode_code||"",30);
    const hasEpisodeMark=season!==null || node.episode!==undefined || node.episode_number!==undefined || /^S\d+E\d+$/i.test(code) || /episode/i.test(label);
    if(id && hasEpisodeMark) {
      const epNum=Number(node.episode ?? node.episode_number ?? node.episodeNo);
      found.set(id,{
        id,
        title:label || (code || "Episode"),
        season,
        episode:Number.isFinite(epNum)&&epNum>0?epNum:null,
        code,
        duration:cleanText(node.duration||"",40),
        description:cleanText(node.description||node.synopsis||"",1200),
        image:cleanText(node.image||node.poster||node.thumbnail||"",600),
        streamUrl:API_ROOT+"/stream/"+id,
        downloadUrl:API_ROOT+"/download/"+id
      });
    }
    for(const key of ["seasons","episodes","items","data","results","series","videos","chapters"]) {
      if(node[key]) visit(node[key], key==="seasons" ? season : seasonHint);
    }
  };
  visit(payload);
  const items=[...found.values()];
  const codeCounts=new Map();
  for(const item of items){
    const code=String(item.code||"").toUpperCase();
    if(code)codeCounts.set(code,(codeCounts.get(code)||0)+1);
  }
  const inferredEpisode=item=>{
    const match=String(item.title||"").match(/(\\d+)\\s*$/);
    return match?Number(match[1]):null;
  };
  return items.sort((a,b)=>{
    const seasonDiff=(a.season||0)-(b.season||0);
    if(seasonDiff)return seasonDiff;
    const aCode=String(a.code||"").toUpperCase(),bCode=String(b.code||"").toUpperCase();
    const duplicate=(codeCounts.get(aCode)||0)>1&&(codeCounts.get(bCode)||0)>1&&aCode===bCode;
    if(duplicate){
      const suffixDiff=(inferredEpisode(a)||a.episode||0)-(inferredEpisode(b)||b.episode||0);
      if(suffixDiff)return suffixDiff;
    }
    const episodeDiff=(a.episode||0)-(b.episode||0);
    return episodeDiff||a.id.localeCompare(b.id);
  });
}
module.exports = async function handler(req,res) {
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Methods","GET, OPTIONS");
  res.setHeader("Cache-Control","s-maxage=120, stale-while-revalidate=240");
  if(req.method==="OPTIONS")return res.status(204).end();
  if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
  const id=shaId(req.query.id||req.query.series||"");
  if(!id)return res.status(400).json({error:"A valid sha-<digits> series or episode ID is required"});
  try{
    const upstream=await fetch(API_ROOT+"/series/"+id,{
      headers:{"Accept":"application/json","User-Agent":"YAKAFLIX/1.0"},
      redirect:"error",
      signal:AbortSignal.timeout(12000)
    });
    if(!upstream.ok)throw new Error("UG SHACKS returned HTTP "+upstream.status);
    const body=await upstream.text();
    if(body.length>5_000_000)throw new Error("Series response exceeded the size limit");
    let payload;
    try{payload=JSON.parse(body);}catch{throw new Error("UG SHACKS series route did not return JSON");}
    const episodes=flatten(payload);
    const seasonsMap=new Map();
    for(const ep of episodes){
      const number=ep.season||1;
      if(!seasonsMap.has(number))seasonsMap.set(number,[]);
      seasonsMap.get(number).push(ep);
    }
    const seasons=[...seasonsMap.entries()].sort((a,b)=>a[0]-b[0]).map(([season,items])=>({season,episodes:items}));
    return res.status(200).json({provider:"UG SHACKS",seriesId:id,count:episodes.length,seasons,episodes,note:"Episode stream and download routes use the provider's documented endpoints."});
  }catch(error){
    return res.status(502).json({provider:"UG SHACKS",seriesId:id,count:0,seasons:[],episodes:[],error:"Could not resolve this series.",detail:String(error?.message||error).slice(0,180)});
  }
};

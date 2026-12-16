// Server-side PearlPix API bridge. The app credential never reaches the browser.
const ROOT = "https://api.pearlpix.xyz";
const RESOURCES = new Set(["movies", "series", "genres", "vj", "search", "movie", "movie-stream", "series-detail", "series-episode-stream"]);
const clean = (v, max=180) => String(v ?? "").trim().slice(0,max);
function id(v){const s=clean(v,100);return /^[A-Za-z0-9_-]+$/.test(s)?s:"";}
module.exports = async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Methods","GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers","Accept");
  if(req.method==="OPTIONS")return res.status(204).end();
  if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
  const token=process.env.PEARLPIX_API_TOKEN;
  if(!token)return res.status(503).json({error:"PearlPix connection is not configured"});
  const resource=clean(req.query?.resource,32);
  if(!RESOURCES.has(resource))return res.status(400).json({error:"Unsupported PearlPix resource"});
  let path="";
  const params=new URLSearchParams();
  for(const key of ["page","per_page","limit","q","genre","year","language","vj","cast"]){
    const value=clean(req.query?.[key],key==="q"?120:40);
    if(value)params.set(key,value);
  }
  if(resource==="movie"||resource==="movie-stream"){
    const movieId=id(req.query?.id);if(!movieId)return res.status(400).json({error:"Valid movie ID required"});
    path="/v1/movies/"+encodeURIComponent(movieId)+(resource==="movie-stream"?"/stream":"");
  }else if(resource==="series-detail"||resource==="series-episode-stream"){
    const seriesId=id(req.query?.id);if(!seriesId)return res.status(400).json({error:"Valid series ID required"});
    if(resource==="series-detail"){
      path="/v1/series/"+encodeURIComponent(seriesId);
    }else{
      const season=Number(req.query?.season_num),episode=Number(req.query?.episode_num);
      if(!Number.isInteger(season)||season<1||!Number.isInteger(episode)||episode<1){
        return res.status(400).json({error:"Positive season_num and episode_num are required"});
      }
      path="/v1/series/"+encodeURIComponent(seriesId)+"/seasons/"+season+"/episodes/"+episode+"/stream";
    }
  }else{
    path="/v1/"+resource;
    if(resource==="search"&&!params.has("q"))return res.status(400).json({error:"Search query required"});
  }
  const url=ROOT+path+(params.size?"?"+params.toString():"");
  try{
    const upstream=await fetch(url,{headers:{Accept:"application/json","Authorization":"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(15000)});
    const body=await upstream.text();
    if(body.length>8_000_000)return res.status(502).json({error:"PearlPix response too large"});
    let data;try{data=JSON.parse(body)}catch{return res.status(502).json({error:"PearlPix returned a non-JSON response",upstreamStatus:upstream.status})}
    if(!upstream.ok)return res.status(upstream.status).json({error:"PearlPix request failed",upstreamStatus:upstream.status,detail:clean(data?.message||data?.error||"",220)});
    return res.status(200).json(data);
  }catch(error){
    return res.status(502).json({error:"PearlPix is temporarily unavailable",detail:clean(error?.message||error,180)});
  }
};

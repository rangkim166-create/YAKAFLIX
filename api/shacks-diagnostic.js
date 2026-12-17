const ROOT="https://movie-api.shacks.tech";
module.exports=async function(req,res){
 try{
  const r=await fetch(ROOT+"/",{headers:{Accept:"text/html","User-Agent":"YAKAFLIX/1.0"},signal:AbortSignal.timeout(10000)});
  const html=await r.text();
  const links=[...html.matchAll(/(?:href|src)=["']([^"']+)["']/gi)].map(x=>x[1]).slice(0,80);
  const texts=[...html.matchAll(/https?:\\?\/\\?\/[^\\s"'<>]+/g)].map(x=>x[0]).slice(0,40);
  return res.status(200).json({status:r.status,title:(html.match(/<title[^>]*>(.*?)<\\/title>/is)||[])[1]||"",links,texts,body:html.slice(0,7000)});
 }catch(e){return res.status(502).json({error:String(e.message||e)});}
};
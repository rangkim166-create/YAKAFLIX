const ROOT="https://movie-api.shacks.tech";
module.exports=async function(req,res){
 const paths=["/","/dashboard","/api/dashboard","/movies","/api/movies","/catalog","/api/catalog","/all","/api","/search?q=Sacrifice","/api/search?q=Sacrifice"];
 const results=await Promise.all(paths.map(async path=>{
  try{const r=await fetch(ROOT+path,{headers:{Accept:"application/json","User-Agent":"YAKAFLIX/1.0"},redirect:"manual",signal:AbortSignal.timeout(8000)});const body=await r.text();return {path,status:r.status,type:r.headers.get("content-type"),sample:body.slice(0,350)};}
  catch(e){return {path,error:String(e.message||e)};}
 }));
 res.setHeader("Cache-Control","no-store");return res.status(200).json(results);
};
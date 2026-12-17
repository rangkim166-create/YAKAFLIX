module.exports=async function(req,res){
 const base="https://ugbigbrands.com";
 const paths=["/","/api","/api/","/api/movies","/api/dashboard","/dashboard","/movies","/movie-api","/api/channels","/robots.txt","/sitemap.xml"];
 const results=await Promise.all(paths.map(async path=>{
  try{const r=await fetch(base+path,{headers:{Accept:"application/json,text/html,*/*"},redirect:"manual",signal:AbortSignal.timeout(8000)});const body=await r.text();return {path,status:r.status,type:r.headers.get("content-type"),sample:body.slice(0,500)};}
  catch(e){return {path,error:String(e&&e.message||e)};}
 }));
 return res.status(200).json(results);
};
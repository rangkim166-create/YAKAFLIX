module.exports=async function(req,res){
 try{
  const r=await fetch("https://movie-api.shacks.tech/",{headers:{Accept:"text/html"},signal:AbortSignal.timeout(10000)});
  const html=await r.text();
  return res.status(200).json({status:r.status,html:html.slice(0,12000)});
 }catch(e){return res.status(502).json({error:String(e&&e.message||e)});}
};
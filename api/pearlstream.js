// Pearl Stream Uganda connector. Queries only non-Premium categories from the supplied APK.
// The legacy endpoint is HTTP-only; the API key stays in a Vercel server environment variable.
const API_ROOT = "http://137.184.0.250/api.php";
const FREE_CATEGORIES = ["Animation", "Horror", "Mini Series", "News", "Sci-Fi", "Trending Movies"];
const HEADERS = { Accept: "application/json", "User-Agent": "YAKAFLIX/1.0 (Pearl Stream free-category catalogue)" };
function clean(value, max = 1600) { return String(value ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, max); }
function firstValue(row, keys) {
 for (const key of keys) {
  const value=row&&row[key];
  if(value!==undefined&&value!==null&&value!==""){
   if(typeof value==="object"&&!Array.isArray(value)){const nested=value.url||value.src||value.file||value.path;if(nested)return nested;}
   if(typeof value!=="object")return value;
  }
 }
 return "";
}
function affirmative(value){if(value===true||value===1)return true;return /^(true|yes|1|paid|premium|locked|required|vip)$/i.test(String(value??"").trim());}
function positivePrice(value){
 if(value===undefined||value===null||value==="")return false;
 const text=String(value).trim();if(/^(free|0|0\.00|ugx\s*0)$/i.test(text))return false;
 const number=Number(text.replace(/[^0-9.]/g,""));return Number.isFinite(number)&&number>0;
}
function explicitlyPaid(row,category){
 if(/premium|paid|subscription|vip|locked|members?\s*only/i.test(category))return true;
 const flags=["premium","is_premium","isPremium","ispremium","paid","is_paid","isPaid","locked","is_locked","subscription_required","requires_subscription","vip"];
 if(flags.some(key=>affirmative(row?.[key])))return true;
 const access=clean(firstValue(row,["access","access_type","plan","membership","status"]),80);
 if(/premium|paid|subscription|required|locked|vip/i.test(access))return true;
 return ["price","amount","cost","subscription_price","premium_price"].some(key=>positivePrice(row?.[key]));
}
function safeHttps(value){
 try{const url=new URL(String(value||"").trim());if(url.protocol!=="https:"||url.username||url.password)return "";return url.href;}
 catch{return "";}
}
function hasTitle(row){return !!clean(firstValue(row,["movieName","movie_name","movieTitle","movie_title","title","name","seriesName"]),180);}
function rowsFrom(payload,category){
 const output=[],visited=new WeakSet();
 const visit=(node,inheritedCategory,depth=0)=>{
  if(!node||depth>10)return;
  if(Array.isArray(node)){for(const item of node)visit(item,inheritedCategory,depth+1);return;}
  if(typeof node!=="object"||visited.has(node))return;
  visited.add(node);
  const rowCategory=clean(firstValue(node,["category","category_name","genre","cat_name"])||inheritedCategory,100);
  if(hasTitle(node))output.push({...node,__category:rowCategory||category});
  for(const [key,value] of Object.entries(node))if(value&&typeof value==="object"){
   const keyCategory=FREE_CATEGORIES.find(item=>item.toLowerCase()===key.toLowerCase());
   visit(value,keyCategory||rowCategory||inheritedCategory,depth+1);
  }
 };
 visit(payload,category);return output;
}
function normalize(row,requestedCategory){
 const title=clean(firstValue(row,["movieName","movie_name","movieTitle","movie_title","title","name","seriesName"]),180);
 if(!title)return null;
 const category=clean(row.__category||firstValue(row,["category","category_name","genre"])||requestedCategory,100);
 if(explicitlyPaid(row,category)||/\badult\b|xxx|pornography/i.test(title+" "+category))return null;
 const rawType=clean(firstValue(row,["media_type","content_type","type","kind"]),40);
 const isSeries=/series|serial|episode|mini/i.test(rawType)||/mini\s*series/i.test(category);
 const rawId=clean(firstValue(row,["id","movie_id","movieId","video_id","content_id","movie_code","code"]),80);
 const slug=title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70);
 const providerId=rawId||slug;
 const poster=safeHttps(firstValue(row,["movie_poster","movieThumbnail","movie_thumbnail","poster","poster_url","image","image_url","thumbnail","thumbnail_url","thumb"]));
 const mediaUrl=safeHttps(firstValue(row,["streamurl","stream_url","live_url","video_url","videoUrl","movie_url","file_url","file","stream","video"]));
 return {
  id:"pearlstream-"+providerId,providerId,title,category,
  description:clean(firstValue(row,["description","movie_description","synopsis","overview"]),1800),poster,
  year:clean(firstValue(row,["year","release_year","releaseDate"]),20),
  duration:clean(firstValue(row,["duration","runtime","length"]),50),
  quality:clean(firstValue(row,["quality","resolution"]),40),
  size:clean(firstValue(row,["size","file_size"]),40),
  vj:clean(firstValue(row,["vj","narrator","translator"]),80),
  type:isSeries?"Series":"Movie",source:"Pearl Stream Uganda",
  sourceKind:isSeries?"series":"movies",isFree:true,streamUrl:mediaUrl,
  streamType:/\.m3u8(?:$|[?#])/i.test(mediaUrl)?"application/x-mpegURL":"video/mp4"
 };
}
async function fetchCategory(category,key){
 const url=new URL(API_ROOT);url.searchParams.set("key",key);url.searchParams.set("id","1");url.searchParams.set("cat",category);
 const response=await fetch(url.href,{headers:HEADERS,redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error("HTTP "+response.status);
 const body=await response.text();if(body.length>5000000)throw new Error("Category response exceeded 5 MB");
 let payload;try{payload=JSON.parse(body);}catch{throw new Error("Provider returned non-JSON data");}
 return {category,titles:rowsFrom(payload,category).map(row=>normalize(row,category)).filter(Boolean)};
}
module.exports=async function handler(req,res){
 res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Methods","GET, OPTIONS");
 res.setHeader("Cache-Control","s-maxage=300, stale-while-revalidate=600");
 if(req.method==="OPTIONS")return res.status(204).end();
 if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
 const apiKey=String(process.env.PEARLSTREAM_API_KEY||"").trim();
 if(!apiKey)return res.status(503).json({provider:"Pearl Stream Uganda",count:0,titles:[],error:"Pearl Stream connector is not configured on the server."});
 const results=await Promise.allSettled(FREE_CATEGORIES.map(category=>fetchCategory(category,apiKey)));
 const successful=results.filter(result=>result.status==="fulfilled").map(result=>result.value);
 const unavailable=results.map((result,index)=>result.status==="rejected"?{category:FREE_CATEGORIES[index],error:String(result.reason?.message||result.reason).slice(0,140)}:null).filter(Boolean);
 if(!successful.length)return res.status(502).json({provider:"Pearl Stream Uganda",count:0,titles:[],categories:[],unavailable,error:"Pearl Stream did not return any free-category catalogue data."});
 const unique=new Map();
 for(const result of successful)for(const item of result.titles){const keyId=String(item.providerId||item.title).toLowerCase();if(!unique.has(keyId))unique.set(keyId,item);}
 const limit=Math.max(1,Math.min(1200,Number(req.query.limit)||800)),titles=[...unique.values()].slice(0,limit);
 return res.status(200).json({
  provider:"Pearl Stream Uganda",count:titles.length,
  categories:successful.map(item=>({name:item.category,count:item.titles.length})),
  unavailable,titles,updatedAt:new Date().toISOString(),
  note:"Only the six non-Premium categories named in the supplied APK are queried. Records marked paid, premium, locked or with a positive price are excluded. A title is directly playable only when the provider supplies an HTTPS media URL."
 });
};

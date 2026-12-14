'use strict';

// Server-only MunoWatch API client based on the supplied APK's recovered
// Retrofit-style contract. Never expose this module or its credentials to
// browser code. The live base URL and key are intentionally not hard-coded.

const USER_AGENT = 'Android IOS v3.0';
const ROUTES = Object.freeze({
  'auth.firebase': ['POST','v2/auth/firebase',['oauth_uid','oauth_provider','first_name','last_name','email','picture','link','version','device_info'],false,true],
  'auth.requestPassword': ['POST','v2/auth/request-password',['email'],false,true],
  'auth.userToken': ['POST','protected/users/token',['user_id','instancetoken'],false,true],
  'auth.updatePassword': ['POST','v2/auth/update-password',['cp','np','cmp','user_id'],false,true],
  'auth.count': ['GET','protected/count/{id}',[],false,false],
  'auth.login': ['POST','v2/auth/login',['email','password','version','device_info','device'],false,true],
  'auth.refreshToken': ['POST','v2/auth/refresh-token',['refresh_token'],false,true],
  'auth.updateUser': ['POST','protected/users/update',null,false,true,'multipart'],
  'auth.deleteUser': ['DELETE','protected/users/delete/{id}',[],false,true],
  'auth.signup': ['POST','v2/auth/signup',['username','email','password','password1','version','device','device_info'],false,true],
  'catalogue.view': ['POST','protected/view',['uid','vid'],true,true],
  'catalogue.list': ['GET','protected/list/{pipe}/{pid}/{uid}/{lid}',[],true,true],
  'catalogue.episodes': ['GET','protected/episodes/range/{vid}/{scode}/{no}',[],true,true],
  'catalogue.myList': ['POST','protected/mylist',['uid','vid'],true,true],
  'catalogue.shows': ['GET','protected/shows/{pipe}/{pid}/{uid}/{lid}',[],true,true],
  'catalogue.listRange': ['GET','protected/list/{pipe}/{pid}/{range}/{uid}/{lid}',[],true,true],
  'catalogue.preview': ['GET','protected/preview/v2/{vid}/{uid}',[],true,true],
  'catalogue.like': ['POST','protected/like',['uid','vid'],true,true],
  'catalogue.download': ['POST','protected/download',['uid','vid','state'],true,true],
  'catalogue.duration': ['POST','protected/duration',['uid','vid','ldur'],true,true],
  'catalogue.search': ['GET','protected/search/{q}/{uid}/{lid}',[],true,true],
  'catalogue.browse': ['GET','protected/browse/{type}',[],true,true],
  'catalogue.dashboard': ['GET','protected/dashboard/v2/{id}',[],true,true],
  'account.subscriptionList': ['GET','protected/subscription/{id}/l',[],true,true],
  'account.countries': ['GET','protected/countries',[],true,true],
  'account.plans': ['GET','protected/plans',[],true,true],
  'account.cities': ['GET','protected/cities/{countryName}',[],true,true],
  'account.subscriptionStatus': ['GET','protected/subscription/{id}/s',[],true,true]
});

function createMunoWatchClient({baseUrl=process.env.MUNO_API_BASE_URL, apiKey=process.env.MUNO_API_KEY, fetchImpl=globalThis.fetch, extraHeaders={}}={}) {
  if (!baseUrl) throw new Error('MUNO_API_BASE_URL is required; confirm the active endpoint with the app owner.');
  const base = new URL(baseUrl);
  if (base.protocol !== 'https:') throw new Error('MUNO_API_BASE_URL must use HTTPS.');
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  base.search=''; base.hash='';
  if (!apiKey) throw new Error('MUNO_API_KEY is required; do not reuse the stale key embedded in the APK.');
  if (typeof fetchImpl !== 'function') throw new Error('fetch is unavailable.');

  async function call(name, {path={}, form={}, multipartBody, headers={}}={}) {
    const spec=ROUTES[name];
    if (!spec) throw new Error('Unsupported MunoWatch route: '+name);
    const [method,template,fields,needsKey,needsAgent,bodyType]=spec;
    const route=template.replace(/\{([A-Za-z0-9_]+)\}/g,(_m,k)=>{
      if(path[k]===undefined || path[k]===null || path[k]==='') throw new Error('Missing path parameter: '+k);
      return encodeURIComponent(String(path[k]));
    });
    const url=new URL(route,base);
    const h={Accept:'application/json',...extraHeaders,...headers};
    if(needsAgent) h['User-Agent']=USER_AGENT;
    if(needsKey) h['X-Api-Key']=apiKey;
    const opts={method,headers:h};
    if(bodyType==='multipart') {
      if(!multipartBody) throw new Error('multipartBody is required');
      opts.body=multipartBody; // Let fetch generate the multipart boundary.
    } else if(fields && fields.length) {
      const body=new URLSearchParams();
      for(const k of fields) if(form[k]!==undefined && form[k]!==null) body.set(k,String(form[k]));
      h['Content-Type']='application/x-www-form-urlencoded; charset=utf-8';
      opts.body=body.toString();
    }
    const response=await fetchImpl(url,opts);
    const raw=await response.text();
    let data=null;
    try { data=raw?JSON.parse(raw):null; }
    catch { throw new Error('MunoWatch returned non-JSON ('+response.status+'); body withheld.'); }
    if(!response.ok) throw new Error('MunoWatch API '+response.status+': '+String(data?.error_msg||data?.msg||data?.message||'request failed').slice(0,180));
    return data;
  }
  return Object.freeze({call, routes:ROUTES});
}

module.exports={createMunoWatchClient,ROUTES,USER_AGENT};

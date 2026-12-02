// Optional public-content proxy. Deploy as a separate Cloudflare Worker; attach only domains you control.
// CONTENT_ORIGIN = https://your-dashboard.vercel.app (no path); DOMAIN_MAP = {"site.example.com":"project-name"}
export default {async fetch(request,env){
 try{const url=new URL(request.url),origin=new URL(env.CONTENT_ORIGIN),map=JSON.parse(env.DOMAIN_MAP||'{}'),project=Object.hasOwn(map,url.hostname)?map[url.hostname]:null;
 if(origin.protocol!=='https:'||origin.pathname!=='/'||origin.search||origin.hash||origin.username||origin.password||origin.hostname===url.hostname||typeof project!=='string'||!(/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(project)))return new Response('Domain not configured',{status:404});
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 const prefix='/s/'+project+'/';let path=url.pathname;if(path==='/s/'+project)path=prefix;else if(!path.startsWith(prefix))path=prefix+path.replace(/^\//,'');
 // Build an absolute target on the fixed origin; never forward user-provided auth or cookies.
 const target=new URL(origin.origin);target.pathname=path;target.search='';const r=await fetch(target.toString(),{method:request.method,redirect:'manual',headers:{'Accept':request.headers.get('Accept')||'*/*'}});
 if(r.status===401)return new Response('Private sites are only available on the original hosting URL.',{status:401,headers:{'Cache-Control':'no-store'}});
 if(r.status>=300&&r.status<400)return new Response('Upstream redirect not supported',{status:502});
 const h=new Headers();for(const key of ['content-type','content-security-policy','x-content-type-options','referrer-policy','cross-origin-resource-policy'])if(r.headers.has(key))h.set(key,r.headers.get(key));h.set('Cache-Control','no-store');h.set('X-Content-Type-Options','nosniff');h.set('Referrer-Policy','no-referrer');h.set('Content-Security-Policy',"sandbox allow-scripts allow-forms allow-popups allow-modals allow-downloads; object-src 'none'; frame-ancestors 'self'");
 return new Response(request.method==='HEAD'?null:r.body,{status:r.status,headers:h});
 }catch{return new Response('Content service unavailable',{status:502})}
}};

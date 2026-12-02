import {redis,body,rawBody,userAuth,deleteSite,getConfig,limited,bump,log,safeRequest} from './_lib.js';
import {packFile,unpackFile,readZip,makeZip,validPath,MIME,MAX_FILE} from '../lib/archive.js';
import {validName,owned,activeKey,entries,publish,history,rollback} from '../lib/projects.js';
import {saveProjectSettings,analytics,revisionKey,cloneFiles} from '../lib/extras.js';
const fail=(res,status,error)=>res.status(status).json({error});
const textFile=p=>/\.(html?|css|m?js|json|txt|md|csv|xml|svg|webmanifest|map)$/i.test(p);
export async function remoteZip(repo,ref,max){
  if(!/^[\w.-]{1,100}\/[\w.-]{1,100}$/.test(repo)||repo.split('/').some(x=>x==='.'||x==='..')||!(/^[\w./-]{1,120}$/.test(ref))||ref.includes('..'))throw Error('Use owner/repo and a valid branch or tag');
  const r=await fetch('https://codeload.github.com/'+repo+'/zip/'+encodeURIComponent(ref),{redirect:'error',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Public GitHub archive not available');const chunks=[];let size=0;for await(const c of r.body){size+=c.length;if(size>max)throw Error('GitHub ZIP exceeds upload limit');chunks.push(Buffer.from(c));}return Buffer.concat(chunks);
}
export default async function handler(req,res){
  if(!safeRequest(req,res))return;
  try{
    if(req.method==='POST'&&req.query.action==='report'){if(await limited(req,'report',5,3600))return fail(res,429,'Try later');const b=body(req),n=String(b.name||'');if(!validName(n)||!await redis.hget(`site:${n}`,'owner'))return fail(res,404,'Site not found');const reasons=['phishing','malware','copyright','abuse','other'];if(!reasons.includes(b.reason))return fail(res,400,'Select a report reason');await redis.lpush('log',{t:Date.now(),type:'report',msg:`Report for ${n}: ${b.reason}`});await redis.ltrim('log',0,199);return res.json({ok:true});}
    const u=await userAuth(req);if(!u)return fail(res,401,'Login required');const cfg=await getConfig(),limit=Number(await redis.hget(`user:${u}`,'limit'))||cfg.maxSites;const n=String(req.query.name||body(req).name||'').trim().toLowerCase(),action=String(req.query.action||'');
    if(req.method==='GET'&&!action){const names=await redis.smembers(`usites:${u}`),p=redis.pipeline();names.forEach(n=>p.hgetall(`site:${n}`));const rows=await p.exec();return res.json({sites:names.map((name,i)=>({name,...rows[i]})).filter(s=>String(s.owner)===u),limit});}
    if(!validName(n))return fail(res,400,'Name must be 3–30 lowercase letters, numbers or hyphens');
    if(req.method==='DELETE'){if(!await deleteSite(n,u))return fail(res,403,'Project not found');await log('site',`${u} deleted ${n}`);return res.json({ok:true});}
    if(req.method==='GET'){
      const s=await owned(n,u),key=activeKey(n,s);
      if(action==='detail')return res.json({site:s,history:await history(n),paths:(await redis.hkeys(key)).filter(p=>p!=='@meta')});
      if(action==='file'){const path=String(req.query.path||'');if(!validPath(path)||!textFile(path))return fail(res,400,'Only text files are editable');const v=await redis.hget(key,path);if(!v)return fail(res,404,'File not found');return res.json({text:unpackFile(v).toString('utf8'),active:s.active||''});}
      if(action==='analytics')return res.json({days:await analytics(n,s),total:Number(s.visits)||0});
      if(action==='download'){const selected=await revisionKey(n,s,String(req.query.id||''));const zip=makeZip((await entries(selected)).map(([p,v])=>[p,unpackFile(v)]));if(zip.length>4*1024*1024)return fail(res,413,'ZIP export exceeds 4 MB response limit');res.setHeader('Content-Type','application/zip');res.setHeader('Content-Disposition',`attachment; filename="${n}${req.query.id?'-'+String(req.query.id):''}.zip"`);return res.end(zip);}
      return fail(res,400,'Unknown action');
    }
    if(req.method!=='POST')return res.status(405).end();if(cfg.maintenance)return fail(res,503,cfg.maintenanceMsg);if(await limited(req,'up',40,3600))return fail(res,429,'Deployment rate limit reached');
    if(cfg.blocked.split(',').map(x=>x.trim().toLowerCase()).includes(n))return fail(res,400,'Reserved name');
    const s=await redis.hgetall(`site:${n}`);if(s&&String(s.owner)!==u)return fail(res,409,'Name is taken');if(action==='rollback'){await owned(n,u);await rollback(n,u,String(body(req).id||''));await log('site',`${u} rolled back ${n}`);return res.json({ok:true});}
    if(action==='settings'){await owned(n,u);await saveProjectSettings(n,u,s,body(req));return res.json({ok:true});}
    if(!['','github','edit','remove','rename','clone','redeploy'].includes(action))return fail(res,400,'Unknown action');
    const files=new Map(),skipped=[];let reason=action||'upload';
    if(action==='clone'){if(s)return fail(res,409,'Choose a new project name');for(const [p,v] of await cloneFiles(String(body(req).source||''),u,cfg.maxFiles))files.set(p,v);}
    else if(action==='redeploy'){await owned(n,u);if(String(body(req).active??'')!==String(s.active||''))return fail(res,409,'Project changed; refresh');for(const [p,v] of await entries(activeKey(n,s)))files.set(p,v);}
    else if(['edit','remove','rename'].includes(action)){
      await owned(n,u);const b=body(req);if(String(b.active??'')!==String(s.active||''))return fail(res,409,'Project changed, reload editor');const path=String(b.path||'');if(!validPath(path))return fail(res,400,'Invalid path');for(const [p,v] of await entries(activeKey(n,s)))files.set(p,v);
      if(action==='edit'){if(!textFile(path)||typeof b.text!=='string')return fail(res,400,'Text file required');files.set(path,packFile(path,Buffer.from(b.text)));}
      if(action==='remove'){if(path==='index.html')return fail(res,400,'index.html is required');if(!files.delete(path))return fail(res,404,'File not found');}
      if(action==='rename'){const to=String(b.to||'');if(path==='index.html'||!files.has(path)||files.has(to)||!validPath(to))return fail(res,400,'Invalid rename');files.set(to,packFile(to,unpackFile(files.get(path))));files.delete(path);}
    }else{
      const max=cfg.maxZipMB*1024*1024;const kind=req.query.kind==='html'?'html':'zip';const buf=action==='github'?await remoteZip(String(body(req).repo||''),String(body(req).ref||'main'),max):await rawBody(req,max);if(!buf.length)return fail(res,400,'Empty upload');
      for(const [path,data] of (kind==='html'&&action!=='github'?[['index.html',buf]]:readZip(buf,cfg.maxFiles))){if(!MIME[path.split('.').pop().toLowerCase()]){skipped.push(path);continue;}files.set(path,packFile(path,data));}
    }
    if(files.size>cfg.maxFiles)return fail(res,400,'File count limit exceeded');const d=await publish(n,u,s,files,limit,reason);await Promise.allSettled([bump('s'),log('upload',`${u} deployed ${n}: ${d.id}`)]);return res.json({ok:true,url:`/s/${n}/`,...d,skipped:skipped.slice(0,10)});
  }catch(e){return fail(res,400,/Redis|fetch failed/i.test(e.message)?'Storage unavailable; retry later':String(e.message||'Request failed').slice(0,180));}
}

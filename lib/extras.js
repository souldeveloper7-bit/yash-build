import {redis,day} from '../api/_lib.js';
import {activeKey,entries,history,owned,revKey} from './projects.js';
export function cleanProjectSettings(b){
  if(typeof b.paused!=='boolean'||typeof b.spa!=='boolean'||typeof b.description!=='string'||b.description.length>240)throw Error('Invalid project settings');
  return {paused:b.paused?'1':'0',spa:b.spa?'1':'0',description:b.description.trim()};
}
export async function saveProjectSettings(n,u,s,b){
  const v=cleanProjectSettings(b);
  const r=await redis.eval(`local k='site:'..ARGV[1]; if redis.call('HGET',k,'owner')~=ARGV[2] or redis.call('HGET','user:'..ARGV[2],'banned')~='0' or (redis.call('HGET',k,'created') or '')~=ARGV[3] then return 0 end; redis.call('HSET',k,'paused',ARGV[4],'spa',ARGV[5],'description',ARGV[6]); return 1`,[],[n,u,s.created??'',v.paused,v.spa,v.description]);
  if(!r)throw Error('Project changed or access denied');
}
export function viewKey(n,s,d){return `pv:${n}:${s.created||0}:${d}`;}
export async function countView(n,s){
  return redis.eval(`if (redis.call('HGET',KEYS[1],'created') or '')~=ARGV[1] or redis.call('HGET',KEYS[1],'owner')~=ARGV[2] then return 0 end; redis.call('HINCRBY',KEYS[1],'visits',1); local x=redis.call('INCR',KEYS[2]); if x==1 then redis.call('EXPIRE',KEYS[2],1209600) end; return x`,[`site:${n}`,viewKey(n,s,day())],[s.created??'',s.owner]);
}
export async function analytics(n,s){const days=Array.from({length:7},(_,i)=>day(6-i));const values=await redis.mget(...days.map(d=>viewKey(n,s,d)));return days.map((date,i)=>({date,views:Number(values[i])||0}));}
export async function revisionKey(n,s,id){if(!id)return activeKey(n,s);if(!/^[a-f0-9]{24}$/.test(id)||!(await history(n)).some(x=>x.id===id))throw Error('Revision unavailable');return revKey(n,id);}
export async function cloneFiles(source,u,maxFiles){const s=await owned(source,u);const files=new Map(await entries(activeKey(source,s)));if(files.size>maxFiles)throw Error('File count limit exceeded');return files;}
export function spaFallback(path,spa){return String(spa)==='1'&&!path.split('/').pop().includes('.');}

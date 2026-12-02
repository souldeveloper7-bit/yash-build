// Minimal Upstash REST adapter; uses the same Redis keys and JSON encoding as v3.
const encode = v => typeof v === 'object' ? JSON.stringify(v) : String(v);
const decode = v => { if(typeof v !== 'string') return v; try{return JSON.parse(v)}catch{return v} };
const obj = a => Object.fromEntries(Array.from({length:(a||[]).length/2},(_,i)=>[a[i*2],decode(a[i*2+1])]));
function command(name,args){
  if(name==='hset') return ['HSET',args[0],...Object.entries(args[1]).flat()];
  if(name==='eval') return ['EVAL',args[0],args[1].length,...args[1],...args[2]];
  return [name.toUpperCase(),...args];
}
function result(name,r,args){
  if(name==='hgetall')return r && r.length?obj(r):null;
  if(name==='hmget')return Object.fromEntries(args.slice(1).map((k,i)=>[k,decode(r[i])]));
  if(['smembers','hkeys'].includes(name))return r||[];
  if(Array.isArray(r))return r.map(decode);
  return decode(r);
}
const methods=['get','set','incr','expire','del','hget','hgetall','hmget','hset','hsetnx','hdel','hkeys','hincrby','sadd','srem','smembers','scard','lpush','ltrim','lrange','mget','eval'];
export class Redis {
  constructor({url,token}){this.url=url;this.token=token;}
  async send(commands,pipeline=false){
    const r=await fetch(this.url+(pipeline?'/pipeline':''),{method:'POST',headers:{Authorization:'Bearer '+this.token,'Content-Type':'application/json'},body:JSON.stringify(pipeline?commands:commands[0]),signal:AbortSignal.timeout(15000)});
    if(!r.ok)throw Error('Redis HTTP '+r.status);
    const data=await r.json(); const rows=pipeline?data:[data];
    if(!Array.isArray(rows)||rows.length!==commands.length)throw Error('Invalid Redis response');
    return rows.map(x=>{if(x.error)throw Error(x.error);return x.result});
  }
  pipeline(){const queue=[];const p={exec:async()=>{if(!queue.length)return [];const values=await this.send(queue.map(([n,a])=>command(n,a).map(encode)),true);return values.map((v,i)=>result(queue[i][0],v,queue[i][1]));}};for(const n of methods)p[n]=(...a)=>{queue.push([n,a]);return p};return p;}
}
for(const n of methods)Redis.prototype[n]=async function(...a){const [v]=await this.send([command(n,a).map(encode)]);return result(n,v,a)};

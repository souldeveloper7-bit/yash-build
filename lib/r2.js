import crypto from 'node:crypto';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const hmac=(k,v)=>crypto.createHmac('sha256',k).update(v).digest();
export function r2Configured(e=process.env){return /^[a-f0-9]{32}$/i.test(e.R2_ACCOUNT_ID||'')&&/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(e.R2_BUCKET||'')&&Boolean(e.R2_ACCESS_KEY_ID&&e.R2_SECRET_ACCESS_KEY);}
export function signedR2(method,key,data,e=process.env,now=new Date()){
 if(!r2Configured(e)||!['GET','PUT'].includes(method)||!/^genius\/[a-z0-9-]+\/\d+\/latest\.zip$/.test(key))throw Error('Invalid R2 configuration or object');const host=`${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,path=`/${e.R2_BUCKET}/${key}`,date=now.toISOString().replace(/[:-]|\.\d{3}/g,''),short=date.slice(0,8),payload=sha(data||Buffer.alloc(0));
 const signed='host;x-amz-content-sha256;x-amz-date',canonical=`${method}\n${path}\n\nhost:${host}\nx-amz-content-sha256:${payload}\nx-amz-date:${date}\n\n${signed}\n${payload}`,scope=`${short}/auto/s3/aws4_request`,str=`AWS4-HMAC-SHA256\n${date}\n${scope}\n${sha(canonical)}`,k=hmac(hmac(hmac(hmac('AWS4'+e.R2_SECRET_ACCESS_KEY,short),'auto'),'s3'),'aws4_request'),signature=hmac(k,str).toString('hex');
 return {url:`https://${host}${path}`,headers:{'x-amz-content-sha256':payload,'x-amz-date':date,Authorization:`AWS4-HMAC-SHA256 Credential=${e.R2_ACCESS_KEY_ID}/${scope}, SignedHeaders=${signed}, Signature=${signature}`}};
}
export async function r2Request(method,key,data){const {url,headers}=signedR2(method,key,data);const r=await fetch(url,{method,headers,body:method==='PUT'?data:undefined,redirect:'error',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('R2 request failed: '+r.status);if(method==='PUT')return;const chunks=[];let n=0;for await(const c of r.body){n+=c.length;if(n>9*1024*1024)throw Error('Backup too large');chunks.push(Buffer.from(c))}return Buffer.concat(chunks);}

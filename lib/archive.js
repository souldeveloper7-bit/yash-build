import { inflateRawSync, deflateRawSync } from 'node:zlib';
export const MAX_FILE=600*1024, MAX_TOTAL=8*1024*1024;
export const MIME={html:'text/html; charset=utf-8',htm:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',json:'application/json',webmanifest:'application/manifest+json',txt:'text/plain; charset=utf-8',md:'text/plain; charset=utf-8',csv:'text/csv; charset=utf-8',xml:'application/xml',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',avif:'image/avif',ico:'image/x-icon',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',otf:'font/otf',pdf:'application/pdf',mp3:'audio/mpeg',mp4:'video/mp4',map:'application/json'};
export function validPath(p){return typeof p==='string'&&p.length>0&&p.length<=240&&p.split('/').every(x=>/^[a-zA-Z0-9_][a-zA-Z0-9_. -]*$/.test(x)&&!x.endsWith('.')&&!x.endsWith(' '))&&!p.includes('..');}
export function packFile(path,data){if(!validPath(path))throw Error('Invalid file path');const mime=MIME[path.split('.').pop().toLowerCase()];if(!mime)throw Error('Unsupported file type: '+path);if(data.length>MAX_FILE)throw Error('File exceeds 600 KB: '+path);return mime+'|'+data.toString('base64');}
export function unpackFile(v){return Buffer.from(v.slice(v.indexOf('|')+1),'base64')}
const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
export function crc32(b){let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export function readZip(b,maxFiles=200){
  if(b.length<22)throw Error('Invalid ZIP');let end=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(b.readUInt32LE(i)===0x06054b50&&i+22+b.readUInt16LE(i+20)===b.length){end=i;break;}
  if(end<0||b.readUInt16LE(end+4)||b.readUInt16LE(end+6))throw Error('Invalid or multi-disk ZIP');
  const count=b.readUInt16LE(end+10),offset=b.readUInt32LE(end+16),centralSize=b.readUInt32LE(end+12);if(count!==b.readUInt16LE(end+8)||offset+centralSize!==end||count>maxFiles*3+100)throw Error('ZIP directory limit');
  let at=offset,total=0;const entries=[],names=new Set();
  for(let i=0;i<count;i++){
    if(at+46>end||b.readUInt32LE(at)!==0x02014b50)throw Error('Invalid central directory');
    const flags=b.readUInt16LE(at+8),method=b.readUInt16LE(at+10),crc=b.readUInt32LE(at+16),cs=b.readUInt32LE(at+20),size=b.readUInt32LE(at+24),nl=b.readUInt16LE(at+28),ex=b.readUInt16LE(at+30),co=b.readUInt16LE(at+32),attrs=b.readUInt32LE(at+38),local=b.readUInt32LE(at+42);
    if(at+46+nl+ex+co>end||flags&1||![0,8].includes(method)||b.readUInt16LE(at+34)||((attrs>>>16)&0xf000)===0xa000)throw Error('Unsupported ZIP entry');
    const path=b.subarray(at+46,at+46+nl).toString('utf8');at+=46+nl+ex+co;
    if(path.includes('\\')||path.startsWith('/')||path.split('/').includes('..')||path.includes('\0'))throw Error('Unsafe ZIP path');
    if(path.endsWith('/')||path.split('/').some(x=>x.startsWith('.')||x==='__MACOSX'))continue;
    if(!validPath(path)||names.has(path))throw Error('Invalid or duplicate ZIP path');names.add(path);
    if(size>MAX_FILE||(total+=size)>MAX_TOTAL||entries.length>=maxFiles)throw Error('ZIP expanded size/file limit');
    if(local+30>offset||b.readUInt32LE(local)!==0x04034b50||b.readUInt16LE(local+8)!==method)throw Error('Invalid ZIP local header');
    const ln=b.readUInt16LE(local+26),start=local+30+ln+b.readUInt16LE(local+28);if(start+cs>offset||b.subarray(local+30,local+30+ln).toString('utf8')!==path)throw Error('Invalid ZIP data');
    const raw=b.subarray(start,start+cs);const data=method===0?raw:inflateRawSync(raw,{maxOutputLength:Math.max(1,size)});
    if(data.length!==size||crc32(data)!==crc)throw Error('ZIP integrity check failed');entries.push([path,data]);
  }
  if(at!==end)throw Error('Invalid ZIP directory length');
  const tops=new Set(entries.map(([p])=>p.split('/')[0]));const strip=tops.size===1&&entries.every(([p])=>p.includes('/'));
  return entries.map(([p,d])=>[strip?p.slice(p.indexOf('/')+1):p,d]);
}
export function makeZip(entries){const chunks=[],dir=[];let pos=0;for(const [path,b] of entries){if(!validPath(path))throw Error('Invalid ZIP path');const packed=deflateRawSync(b),compressed=packed.length<b.length,raw=compressed?packed:b;const n=Buffer.from(path),crc=crc32(b),h=Buffer.alloc(30),c=Buffer.alloc(46);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(compressed?8:0,8);h.writeUInt32LE(crc,14);h.writeUInt32LE(raw.length,18);h.writeUInt32LE(b.length,22);h.writeUInt16LE(n.length,26);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(compressed?8:0,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(raw.length,20);c.writeUInt32LE(b.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(pos,42);chunks.push(h,n,raw);dir.push(c,n);pos+=h.length+n.length+raw.length;}const d=Buffer.concat(dir),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50);e.writeUInt16LE(entries.length,8);e.writeUInt16LE(entries.length,10);e.writeUInt32LE(d.length,12);e.writeUInt32LE(pos,16);return Buffer.concat([...chunks,d,e]);}

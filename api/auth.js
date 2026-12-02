import crypto from "node:crypto";
import { safeRequest, redis, makeSession, setCookie, hashPw, checkPw, limited, body, userAuth, getConfig, bump, log } from './_lib.js';
export default async function handler(req, res) {
  if(!safeRequest(req,res))return;
  try {
    if (req.method === 'GET') { const u = await userAuth(req); return res.json({ user: u }); }
    if (req.method !== 'POST') return res.status(405).end();
    const { action, username, password } = body(req);
    if (action === 'logout') { setCookie(res, 'user', '', 0); return res.json({ ok: true }); }
    const cfg = await getConfig();
    if (cfg.maintenance) return res.status(503).json({ error: cfg.maintenanceMsg || 'Maintenance chal raha hai' });
    const u = String(username || '').toLowerCase().trim(), p = String(password || '');
    if (!/^[a-z0-9_]{3,20}$/.test(u)) return res.status(400).json({ error: 'Username 3-20 chars (a-z, 0-9, _)' });
    if (p.length < 8 || p.length > 100) return res.status(400).json({ error: 'Password kam se kam 8 characters ka ho' });
    let sessionVersion='';
    if(action==='password'){
      if(await limited(req,'password',5,900))return res.status(429).json({error:'Try later'});
      const who=await userAuth(req),d=await redis.hgetall(`user:${u}`);if(who!==u||!d||!checkPw(p,d.pass))return res.status(401).json({error:'Current password incorrect'});
      const next=String(body(req).newPassword||'');if(next.length<10||next.length>100)return res.status(400).json({error:'New password must be 10–100 characters'});
      const ver=crypto.randomBytes(16).toString('hex');const ok=await redis.eval("if redis.call('HGET',KEYS[1],'pass')~=ARGV[1] or redis.call('HGET',KEYS[1],'banned')~='0' then return 0 end;redis.call('HSET',KEYS[1],'pass',ARGV[2],'sessionVersion',ARGV[3]);return 1",[`user:${u}`],[d.pass,hashPw(next),ver]);if(!ok)return res.status(409).json({error:'Account changed; login again'});setCookie(res,'user',makeSession(u,'user',24,ver),86400);return res.json({ok:true});
    }
    if (action === 'signup') {
      if (!cfg.signupOpen) return res.status(403).json({ error: 'Signup abhi band hai' });
      if (await limited(req, 'signup', 5, 3600)) return res.status(429).json({ error: 'Bahut try ho gaye, baad mein aao' });
      sessionVersion=crypto.randomBytes(16).toString('hex');const now=Date.now();
      const ok=await redis.eval("if redis.call('EXISTS',KEYS[1])==1 then return 0 end;redis.call('HSET',KEYS[1],'pass',ARGV[1],'created',ARGV[2],'banned',0,'last',ARGV[2],'sessionVersion',ARGV[3]);redis.call('SADD','users:all',ARGV[4]);return 1",[`user:${u}`],[hashPw(p),now,sessionVersion,u]);
      if(!ok)return res.status(409).json({error:'Username already taken'});await Promise.allSettled([bump('u'),log('signup',`New user: ${u}`)]);
    } else if (action === 'login') {
      if (await limited(req, 'login', 10, 900)) return res.status(429).json({ error: 'Bahut try ho gaye, 15 min baad aao' });
      const d = await redis.hgetall(`user:${u}`);
      if (!d || !d.pass || !checkPw(p, d.pass)) return res.status(401).json({ error: 'Username ya password galat hai' });
      if (String(d.banned) === '1') return res.status(403).json({ error: 'Aapka account ban hai' });
      sessionVersion=String(d.sessionVersion??'');
      await redis.eval("if redis.call('EXISTS',KEYS[1])==1 then redis.call('HSET',KEYS[1],'last',ARGV[1]) end;return 1",[`user:${u}`],[Date.now()]);
    } else return res.status(400).json({ error: 'Bad action' });
    setCookie(res, 'user', makeSession(u, 'user',24,sessionVersion), 86400);
    return res.json({ ok: true, user: u });
  } catch (e) { return res.status(500).json({ error: 'Server error' }); }
}

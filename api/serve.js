import { redis, bump } from './_lib.js';
import {countView,spaFallback} from '../lib/extras.js';
import {getAdvanced,hasAccess,unlockPage} from '../lib/advanced.js';
import {validPath} from '../lib/archive.js';

const page = (res, code, title, msg) => {
  res.status(code).setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.end(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>${title}</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;color:#e8ecf5;font-family:system-ui,sans-serif;text-align:center"><div><div style="font-size:54px">🌐</div><h2 style="margin:8px 0">${title}</h2><p style="color:#8d97ad">${msg}</p><a style="color:#6ea0ff" href="/">← Home</a></div>`);
};

export default async function handler(req, res) {
  try {
    res.setHeader('Cache-Control','no-store');
    if(!['GET','HEAD'].includes(req.method))return res.status(405).end();
    const site = String(req.query.site || '').toLowerCase(); let path = String(req.query.path || '');
    if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(site) || path.includes('..')) return page(res, 404, 'Not found', 'Ye link galat hai.');
    const requestedPath=path;
    if (!path || path.endsWith('/')) path += 'index.html';
    if(!validPath(path))return page(res,404,'Not found','Invalid path');
    const d=await redis.hgetall(`site:${site}`);const dis=d?.disabled??null;const key=d?.active?`rev:${site}:${d.active}`:`files:${site}`;
    if (dis === null) return page(res, 404, 'Site nahi mili', 'Is naam ki koi site nahi hai.');
    if (String(dis) === '1') return page(res, 403, 'Site band hai', 'Ye site admin ne disable kar di hai.');
    if(String(d.paused)==='1')return page(res,503,'Site paused','The owner has temporarily paused this website.');
    const a=await getAdvanced(site,d);if(String(a.private)==='1'&&!requestedPath&&String(req.url||'').split('?')[0]===`/s/${site}`){res.setHeader('Location',`/s/${site}/`);return res.status(308).end();}if(!await hasAccess(req,site,d,a)){res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'");res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');return res.status(401).end(req.method==='HEAD'?undefined:unlockPage(site));}
    let file = await redis.hget(key,path);
    if (!file && !path.includes('.')) { path += '/index.html'; file = await redis.hget(key, path); }
    if(!file&&spaFallback(requestedPath,d.spa)){path='index.html';file=await redis.hget(key,path);}
    const missing=!file;
    if(missing){path='404.html';file=await redis.hget(key,path);}
    if (!file) return page(res, 404, 'File nahi mili', 'Is site mein ye page maujood nahi hai.');

    const i = String(file).indexOf('|'), mime = file.slice(0, i); let out = Buffer.from(file.slice(i + 1), 'base64');
    const isHtml = mime.startsWith('text/html'), isCss = mime.startsWith('text/css');
    if (isHtml && req.method==='GET') { await Promise.allSettled([countView(site,d),bump('v')]); }

    // make root-relative links ("/style.css") work inside /s/<site>/
    if (isHtml || isCss) {
      const base = `/s/${site}/`;
      let t = out.toString('utf8');
      t = t.replace(/(url\(\s*["']?)\/(?!\/)(?!s\/[a-z0-9-]+\/)/gi, `$1${base}`);
      if (isHtml) {
        t = t.replace(/(\s(?:href|src|action|poster)\s*=\s*["'])\/(?!\/)(?!s\/[a-z0-9-]+\/)/gi, `$1${base}`);
        if (!/<base[\s>]/i.test(t)) {
          const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/')).split('/').map(encodeURIComponent).join('/')+'/' : '';
          const tag = `<base href="${base}${dir}">`;
          t = /<head[^>]*>/i.test(t) ? t.replace(/<head[^>]*>/i, m => m + tag) : tag + t;
        }
      }
      out = Buffer.from(t, 'utf8');
    }
    res.setHeader('Content-Type', mime); res.setHeader('X-Content-Type-Options', 'nosniff');
    // user code runs in a sandbox (no access to our cookies / APIs)
    res.setHeader('Content-Security-Policy', "sandbox allow-scripts allow-forms allow-popups allow-modals allow-downloads; object-src 'none'; frame-ancestors 'self'");
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy','cross-origin');
    return res.status(missing?404:200).end(req.method==='HEAD'?undefined:out);
  } catch { return page(res, 500, 'Error', 'Kuch gadbad ho gayi. Thodi der baad try karo.'); }
}

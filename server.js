'use strict';
require('./check.js');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'));
http.createServer((req,res)=>{ const p=new URL(req.url,'http://localhost').pathname; res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');if(p==='/healthz'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({status:'ok',mode:'demo'}));}if(p!=='/'&&p!=='/index.html'){res.writeHead(404);return res.end('Not found');}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});res.end(html);}).listen(process.env.PORT||3000,'0.0.0.0');

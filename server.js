'use strict';
require('./check.js');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const directory=require('./directory.js');
const db=require('./database.js');
const html=fs.readFileSync(path.join(__dirname,'index.html'));
const client=fs.readFileSync(path.join(__dirname,'directory-client.js'));
new Function(client.toString());
const json=(res,data)=>{res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-cache'});res.end(JSON.stringify(data))};
http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
if(p==='/healthz')return json(res,{status:'ok',mode:'directory-preview'});
if(p==='/api/database/status')return json(res,db.status());
if(p==='/api/directory'){return json(res,directory.records())}
if(p==='/api/directory/status'){let d=directory.records();return json(res,{loading:d.loading,counts:d.counts,sources:d.sources,updatedAt:d.updatedAt})}
if(p==='/api/directory/osm'){let d=directory.records();return json(res,{license:'ODbL 1.0',attribution:'© OpenStreetMap contributors',source:'https://www.openstreetmap.org/copyright',records:d.osm,updatedAt:d.sources.osm.updatedAt||null})}
if(p==='/directory-client.js'){res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-cache'});return res.end(client)}
if(p!=='/'&&p!=='/index.html'){res.writeHead(404);return res.end('Not found')}
res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});res.end(html)
}).listen(process.env.PORT||3000,'0.0.0.0',async()=>{console.log('Shiok Side directory preview listening');await db.init();await directory.restoreFromDatabase();directory.refresh()});

'use strict';
const fs=require('node:fs'),path=require('node:path');
let pool=null, state={configured:!!process.env.DATABASE_URL,connected:false,counts:{},lastSync:null};
function status(){return {...state}}
async function init(){
 if(!state.configured)return false;
 try{
 const {Pool}=require('pg');
 pool=new Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:10000});
 await pool.query(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
 state.connected=true;await counts();console.log('DATABASE connected; schema ready');return true;
 }catch(e){console.warn('DATABASE initialization failed:',e.code||e.name);state.connected=false;return false}
}
async function counts(){if(!pool||!state.connected)return;const r=await pool.query('SELECT source_key,count(*)::int AS n FROM source_data.directory_records GROUP BY source_key');state.counts=Object.fromEntries(r.rows.map(x=>[x.source_key,x.n]));}
async function persist(key,rows,importedAt){
 if(!pool||!state.connected||!['nea','osm','mall','hawker','hpb'].includes(key)||!Array.isArray(rows)||!rows.length)return;
 const c=await pool.connect();
 try{
 await c.query('BEGIN');
 for(const row of rows){
 await c.query(`INSERT INTO source_data.directory_records(source_key,external_id,name,venue_type,latitude,longitude,address,source_url,attributes,last_seen_at)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
 ON CONFLICT(source_key,external_id) DO UPDATE SET name=EXCLUDED.name,venue_type=EXCLUDED.venue_type,latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,address=EXCLUDED.address,source_url=EXCLUDED.source_url,attributes=EXCLUDED.attributes,last_seen_at=EXCLUDED.last_seen_at`,
 [key,row.id,row.name,row.type,row.lat,row.lng,row.address||null,row.sourceUrl,JSON.stringify(row),importedAt]);
 await c.query(`INSERT INTO venues(name,venue_type,address,latitude,longitude,source_key,source_external_id)
 VALUES($1,$6,$2,$3,$4,$7,$5) ON CONFLICT(source_key,source_external_id) DO UPDATE SET name=EXCLUDED.name,address=EXCLUDED.address,latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,updated_at=now()`,[row.name,row.address||null,row.lat,row.lng,row.id, key==='nea'?'hawker_centre':key==='hawker'||row.type==='Hawker stall'?'stall':({'Restaurant':'restaurant','Café':'cafe','Food court':'food_court','Bakery':'bakery'}[row.type]||'other'),key]);
 }
 if(['hawker','nea','hpb'].includes(key))await c.query(`UPDATE venues v SET parent_venue_id=p.id,unit_number=nullif(d.attributes->>'unit','') FROM source_data.directory_records d JOIN source_data.directory_records n ON n.source_key='nea' AND n.attributes->>'postcode'=d.attributes->>'postcode' JOIN venues p ON p.source_key='nea' AND p.source_external_id=n.external_id WHERE v.source_key=d.source_key AND d.source_key IN ('hawker','hpb') AND v.venue_type='stall' AND v.source_external_id=d.external_id AND d.attributes->>'postcode'<>''`);
 await c.query('INSERT INTO source_data.import_runs(source_key,imported_at,record_count) VALUES($1,$2,$3) ON CONFLICT(source_key) DO UPDATE SET imported_at=EXCLUDED.imported_at,record_count=EXCLUDED.record_count',[key,importedAt,rows.length]);
 await c.query('COMMIT');state.lastSync=new Date().toISOString();await counts();console.log('DATABASE persisted '+key+' '+rows.length+' records');
 }catch(e){await c.query('ROLLBACK');console.warn('DATABASE import failed:',e.code||e.name)}finally{c.release()}
}
async function restore(){if(!state.connected)return null;const r=await pool.query('SELECT d.source_key,d.attributes,i.imported_at FROM source_data.directory_records d JOIN source_data.import_runs i USING(source_key) WHERE d.last_seen_at=i.imported_at');let out={nea:[],osm:[],mall:[],hawker:[],hpb:[],sources:{}};for(const x of r.rows){out[x.source_key].push(x.attributes);out.sources[x.source_key]={status:'stale',updatedAt:x.imported_at.toISOString()}}return out}
function query(sql,args=[]){if(!pool||!state.connected)throw Object.assign(Error('Database temporarily unavailable'),{status:503});return pool.query(sql,args)}
async function transaction(fn){if(!pool||!state.connected)throw Object.assign(Error('Database temporarily unavailable'),{status:503});const c=await pool.connect();try{await c.query('BEGIN');const r=await fn(c);await c.query('COMMIT');return r}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}
module.exports={init,status,persist,restore,query,transaction};

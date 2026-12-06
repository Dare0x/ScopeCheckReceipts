import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { postgresStore } from './postgres-store.mjs';

export async function createStore({localPath,hosted=Boolean(process.env.NETLIFY_DB_URL||process.env.NETLIFY==='true')}={}) {
  let query,close=async()=>{},label;
  if(hosted){
    const {getDatabase}=await import('@netlify/database');
    const db=getDatabase();
    query=(sql,values)=>db.pool.query(sql,values);
    label='Netlify Database';
  } else {
    const {PGlite}=await import('@electric-sql/pglite');
    if(localPath) await mkdir(localPath,{recursive:true});
    const db=new PGlite(localPath);
    await db.waitReady;
    await db.exec(await readFile(fileURLToPath(new URL('../netlify/database/migrations/001_workspaces.sql',import.meta.url)),'utf8'));
    query=(sql,values)=>db.query(sql,values);
    close=()=>db.close();
    label='Local Postgres · PGlite';
  }
  return postgresStore(query,label,close);
}

import { getDatabase } from '@netlify/database';
import { postgresStore } from './postgres-store.mjs';

export function createNetlifyStore() {
  const db=getDatabase();
  return postgresStore((sql,values)=>db.pool.query(sql,values),'Netlify Database');
}

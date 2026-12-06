import { Problem } from '../domain/receipts.mjs';

export function postgresStore(query,label,close=async()=>{}) {
  return {
    label,close,
    async get(hash){const result=await query('SELECT document, version FROM receipt_workspaces WHERE token_hash=$1 AND expires_at>CURRENT_TIMESTAMP',[hash]);return result.rows[0]??null;},
    async create(hash,document){
      await query('DELETE FROM receipt_workspaces WHERE expires_at<CURRENT_TIMESTAMP');
      await query('INSERT INTO receipt_workspaces (token_hash,document) VALUES ($1,$2::jsonb)',[hash,JSON.stringify(document)]);
      return {document,version:1};
    },
    async save(hash,version,document){
      const result=await query('UPDATE receipt_workspaces SET document=$1::jsonb,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE token_hash=$2 AND version=$3 AND expires_at>CURRENT_TIMESTAMP RETURNING version',[JSON.stringify(document),hash,version]);
      if(!result.rows.length) throw new Problem('Another tab updated this workspace. Reload before saving.',409);
      return result.rows[0].version;
    }
  };
}

import { access,readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const files=['app.mjs','server.mjs','domain/receipts.mjs','domain/example.mjs','adapters/store.mjs','adapters/github.mjs','netlify/functions/api.mjs','public/app.js'];
for(const file of files)execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
for(const file of ['public/index.html','public/style.css','netlify/database/migrations/001_workspaces.sql'])await access(file);
if(!(await readFile('netlify.toml','utf8')).includes('publish = "public"'))throw new Error('Netlify publish directory is missing.');
console.log('Build verified: browser assets, server modules, function and database migration.');

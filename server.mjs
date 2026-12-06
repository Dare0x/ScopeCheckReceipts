import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createApp } from './app.mjs';
import { createStore } from './adapters/store.mjs';

const port=Number(process.env.PORT??4195);
const store=await createStore({localPath:new URL('./.data/postgres',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
const handle=createApp(store);
const assets=new Map([['/','index.html'],['/app.js','app.js'],['/style.css','style.css'],['/fonts/dm-sans.woff2','fonts/dm-sans.woff2'],['/fonts/instrument-serif.woff2','fonts/instrument-serif.woff2']]);
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',woff2:'font/woff2'};
const server=http.createServer(async(req,res)=>{
  try{
    const origin=`http://127.0.0.1:${port}`;
    if(req.headers.host!==`127.0.0.1:${port}`&&req.headers.host!==`localhost:${port}`){res.writeHead(403);return res.end('Invalid host');}
    const url=new URL(req.url,origin);
    if(url.pathname.startsWith('/api/')) {
      let body='';
      for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>20000){res.writeHead(413);return res.end('Request too large');}}
      const request=new Request(new URL(req.url,`http://${req.headers.host}`),{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body}: {})});
      const response=await handle(request);
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
    }
    const asset=assets.get(url.pathname);
    if(!asset){res.writeHead(404);res.end('Not found');return;}
    res.writeHead(200,{'Content-Type':mime[asset.split('.').at(-1)],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});
    res.end(await readFile(new URL(`./public/${asset}`,import.meta.url)));
  }catch{res.writeHead(500);res.end('Server error');}
});
server.listen(port,'127.0.0.1',()=>console.log(`ScopeCheck Receipts: http://127.0.0.1:${port} · ${store.label}`));
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(async()=>{await store.close();process.exit(0);}));

import { createApp } from '../../app.mjs';
import { createNetlifyStore } from '../../adapters/netlify-store.mjs';

let application;
export default async function handler(request) {
  try {
    application??=Promise.resolve().then(()=>createApp(createNetlifyStore()));
    return (await application)(request);
  }catch{
    application=undefined;
    return Response.json({error:'The hosted database is not ready. Please try again shortly.'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
export const config={path:'/api/*',rateLimit:{action:'rate_limit',aggregateBy:'ip',windowSize:60,windowLimit:30}};

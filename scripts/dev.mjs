import http from 'node:http'
import app from '../worker/index.js'
http.createServer(async(req,res)=>{
 const r=await app.fetch(new Request('http://localhost'+req.url))
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())
}).listen(Number(process.env.PORT||3000),'0.0.0.0')

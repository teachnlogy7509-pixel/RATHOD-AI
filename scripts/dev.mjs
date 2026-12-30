import http from 'node:http'
import app from '../worker/index.js'
http.createServer(async(req,res)=>{
 try{
 const headers=new Headers(req.headers),base='http://'+req.headers.host
 if(headers.has('origin'))headers.set('origin',base)
 const r=await app.fetch(new Request(base+req.url,{headers,method:req.method,...(req.method==='POST'?{body:req,duplex:'half'}:{})}))
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
 }catch{res.writeHead(400);res.end()}
}).listen(Number(process.env.PORT||3000),'127.0.0.1')

import assert from 'node:assert/strict'
import app from '../worker/index.js'
const origin='https://example.org'
const call=async (route,body)=> (await app.fetch(new Request(origin+route,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)}))).json()
const page=await (await app.fetch(new Request(origin))).text()
assert.equal(new Set([...page.matchAll(/\bid=([\w-]+)/g)].map(m=>m[1])).has('settingsBtn'),true)
for(const name of ['RATHOD 3','RATHOD 3.6','RATHOD 5.6','Auto'])assert(page.includes('<option>'+name+'</option>'))
const member={token:'test'}
let images=0,chats=0,requested=[]
globalThis.fetch=async (url,opts={})=>{
 requested.push(url)
 if(url.endsWith('/rpc/rathod_usage')){
 const {kind}=JSON.parse(opts.body)
 if(kind==='image')images++
 if(kind==='chat')chats++
 return Response.json({daily:chats,weekly:chats,images,weekImages:images,ok:true})
 }
 if(url.includes('www.googleapis.com/youtube'))return Response.json({items:[{snippet:{title:'Short',description:'#abc',tags:['x','y']}}]})
 if(url.includes('instagram.com'))return new Response('<meta property="og:description" content="A &amp; B #India">')
 if(url.includes('youtube.com/watch'))return new Response('<meta content="Reel #abc" property="og:title"><meta property="og:video:tag" content="music">')
 if(url.includes('generateContent'))return Response.json({candidates:[{content:{parts:[{text:'read'}]}}]})
 if(url.includes('groq'))return Response.json({choices:[{message:{content:JSON.stringify({bg:'#111111',shapes:Array(4).fill(['#abc123','M0 1 L4 4 Z'])})}}]})
 return new Response('error',{status:429})
}
for(const path of ['/usage','/video','/image'])assert((await call(path,{})).error)
const chat={keys:['mock','','mock',''],messages:[{role:'user',content:'hello'}],provider:'Auto'}
assert((await call('/chat',chat)).name==='Groq')
assert.equal(chats,0)
assert((await call('/chat',{...chat,...member,provider:'Gemini'})).error)
assert.equal(chats,0)
for(const mimeType of ['audio/mpeg','application/pdf','image/jpeg']){
 const attachment={mimeType,data:'YQ=='}
 assert((await call('/chat',{...chat,attachment})).error)
 assert.equal((await call('/chat',{...chat,...member,attachment})).answer,'read')
}
assert.equal(chats,3)
let v=async(url,youtubeKey)=>call('/video',{...member,url,youtubeKey})
assert.deepEqual((await v('https://youtu.be/12345678901')).tags,['music'])
assert.deepEqual((await v('https://youtube.com/shorts/12345678901','demo')).tags,['x','y'])
assert.equal((await v('https://instagram.com/reel/abCDeF123/')).caption,'A & B #India')
assert((await v('https://instagram.com.local/reel/abcd/')).error)
assert((await call('/image',{...member,mode:'draw',keys:chat.keys,provider:'Groq',prompt:'kitten'})).shapes.length===4)
for(let n=2;n<=3;n++)assert.equal((await call('/image',{...member,mode:'poster',prompt:'mountain'})).usage.images,n)
assert((await call('/image',{...member,mode:'poster',prompt:'mountain'})).error)
assert.equal(images,3)
console.log('PASS: model selector, guest gates, provider fallback, attachments, link metadata, image and chat counters')

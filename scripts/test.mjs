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
const chat={keys:['mock-gemini','','mock-groq',''],messages:[{role:'user',content:'hello'}],provider:'Auto'}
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
const slots=Array.from({length:20},(_,n)=>({provider:'Groq',key:'fake-slot-'+n}))
let calls=0,recalls=0,trace
const mock=globalThis.fetch
globalThis.fetch=async(url,opts)=>{
 if(url.endsWith('/rpc/rathod_recall')){
   recalls++;return Response.json(Array.from({length:11},(_,n)=>({opening:'old-chat-'+n,relevant:'API key: privatevalue'})))
 }
 if(url.includes('groq')){
   calls++;trace=JSON.parse(opts.body)
   if(calls<20)return new Response('invalid',{status:401})
   return Response.json({choices:[{message:{content:'ok'}}]})
 }
 return mock(url,opts)
}
let long=Array.from({length:149},(_,n)=>({role:n%2?'assistant':'user',content:n===4?'blueberry project':n===148?'Tell me about blueberry':'Hi '+n}))
const msg={...member,provider:'Groq',style:'funny',memory:true,keys:slots,messages:long}
let r=await call('/chat',msg)
assert.equal(r.answer,'ok')
assert.equal(calls,20)
assert.equal(r.remembered,10)
assert.match(trace.messages[0].content,/witty/)
assert.match(JSON.stringify(trace),/old-chat-9/)
assert.doesNotMatch(JSON.stringify(trace),/old-chat-10|privatevalue/)
assert.match(JSON.stringify(trace),/blueberry project/)
assert((await call('/chat',{...msg,messages:[...long,long[0]]})).error)
assert((await call('/chat',{...msg,keys:[...slots,slots[0]]})).error)
await call('/chat',{...msg,memory:false})
await call('/chat',{...msg,token:''})
assert.equal(recalls,1)
assert.doesNotMatch(JSON.stringify(trace),/old-chat/)
const sharedEnv={RATHOD_KEYS:JSON.stringify(slots)}
const sharedCall=async token=>await(await app.fetch(new Request(origin+'/chat',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({...msg,keys:[],memory:false,token})}),sharedEnv)).json()
assert((await sharedCall('')).error)
assert.equal((await sharedCall('valid')).answer,'ok')
console.log('PASS: 20 slots, fallbacks, memory opt-in, 10-chat retrieval, 150-message limit, tone and member-only server keys')

let trialStatus=200,trialCalls=0,trialBody
const previousMock=globalThis.fetch
globalThis.fetch=async(url,opts)=>{
 if(url.includes('api.cerebras.ai')){
  trialCalls++;trialBody=JSON.parse(opts.body)
  assert.equal(opts.redirect,'error')
  return trialStatus===200?Response.json({choices:[{message:{content:'trial answer'}}]}):new Response('not available',{status:trialStatus})
 }
 return previousMock(url,opts)
}
const mixed={provider:'Rathod56',messages:[{role:'user',content:'Explain photosynthesis'}],keys:[{provider:'Gemini',key:'fake-gemini'},{provider:'Cerebras',key:'fake-cerebras'}]}
assert.equal((await call('/chat',mixed)).name,'Cerebras')
assert.equal(trialBody.model,'gpt-oss-120b')
assert.equal(trialCalls,1)
const onlyTrial={...mixed,keys:mixed.keys.slice(1)}
assert.equal((await call('/chat',onlyTrial)).answer,'trial answer')
assert((await call('/chat',{...onlyTrial,provider:'Auto'})).error)
assert((await call('/chat',{...onlyTrial,provider:'Cerebras'})).error)
assert((await call('/chat',{...onlyTrial,...member,attachment:{mimeType:'image/jpeg',data:'YQ=='}})).error)
assert.equal(trialCalls,2)
trialStatus=402
assert.match((await call('/chat',onlyTrial)).error,/402/)
trialStatus=429
assert.match((await call('/chat',onlyTrial)).error,/429/)
trialStatus=401
const before=trialCalls
assert.match((await call('/chat',{...onlyTrial,keys:[...onlyTrial.keys,{provider:'Cerebras',key:'fake-second-cerebras'}]})).error,/API key/)
assert.equal(trialCalls,before+1)
const trialEnv={RATHOD_KEYS:JSON.stringify(onlyTrial.keys)}
const trialShared=await (await app.fetch(new Request(origin+'/chat',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({...onlyTrial,...member,keys:[]})}),trialEnv)).json()
assert(trialShared.error)
assert.equal(trialCalls,before+1)
console.log('PASS: RATHOD 5.6 Gemini-to-Cerebras text fallback, trial-only personal keys, quota/auth error handling, no attachment or Auto trial requests')

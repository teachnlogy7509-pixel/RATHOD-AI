import assert from 'node:assert/strict'
import worker from '../worker/index.js'
import service from '../src/service.js'
const origin='https://example.org'
const env={SUPABASE_URL:'https://mock.supabase.test',SUPABASE_PUBLIC_KEY:'mock-public',GEMINI_API_KEY:'fake-gemini',GROQ_API_KEY:'fake-groq',OPENROUTER_API_KEY:'fake-router',YOUTUBE_API_KEY:'fake-youtube'}
const page=await (await worker.fetch(new Request(origin))).text()
for(const name of ['RATHOD 3','RATHOD 3.6','RATHOD 5.6','Auto'])assert(page.includes('<option>'+name+'</option>'))
assert.doesNotMatch(page,/id=keys\b|keyBox|API key|youtubeKey|credentials\(\)/)
for(const value of Object.values(env))assert(!page.includes(value))
const request=(body,token='valid')=>new Request('https://mock.supabase.test/functions/v1/rathod-ai',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
const call=(body,token='valid',config=env)=>service.fetch(request(body,token),config)
const chat={action:'chat',provider:'Rathod56',messages:[{role:'user',content:'hello'}]}
let chats=0,images=0,providerCalls=[],quotaActions=[],recalls=0,trace,forceLimit=false,groqStatus=200
globalThis.fetch=async(url,opts={})=>{
 if(url.endsWith('/functions/v1/rathod-ai')){
  assert(!JSON.parse(opts.body).token)
  return service.fetch(new Request(url,{method:'POST',headers:opts.headers,body:opts.body}),env)
 }
 if(url.endsWith('/auth/v1/user'))return opts.headers.Authorization==='Bearer valid'?Response.json({id:'member',is_anonymous:false}):new Response('invalid',{status:401})
 if(url.endsWith('/rpc/rathod_usage')){
  const {kind}=JSON.parse(opts.body);quotaActions.push(kind)
  if(forceLimit||kind==='chat'&&chats>=30||kind==='image'&&images>=3)return Response.json({daily:chats,weekly:chats,images,weekImages:images,ok:false})
  if(kind==='chat')chats++
  if(kind==='image')images++
  return Response.json({daily:chats,weekly:chats,images,weekImages:images,ok:true})
 }
 if(url.endsWith('/rpc/rathod_recall')){
  recalls++
  return Response.json(Array.from({length:11},(_,n)=>({opening:'old-chat-'+n,relevant:'API key: privatevalue'})))
 }
 if(url.includes('www.googleapis.com/youtube')){
  assert.equal(opts.headers['X-Goog-Api-Key'],env.YOUTUBE_API_KEY)
  return Response.json({items:[{snippet:{title:'Short',description:'#abc',tags:['x','y']}}]})
 }
 if(url.includes('instagram.com'))return new Response('<meta property="og:description" content="A &amp; B #India">')
 if(url.includes('generateContent')){
  providerCalls.push('gemini-file')
  assert.equal(opts.headers['x-goog-api-key'],env.GEMINI_API_KEY)
  return Response.json({candidates:[{content:{parts:[{text:'read'}]}}]})
 }
 if(url.includes('generativelanguage')){
  providerCalls.push('gemini')
  assert.equal(opts.headers.Authorization,'Bearer '+env.GEMINI_API_KEY)
  return new Response('rate limit',{status:429})
 }
 if(url.includes('groq')){
  providerCalls.push('groq');trace=JSON.parse(opts.body)
  assert.equal(opts.headers.Authorization,'Bearer '+env.GROQ_API_KEY)
  assert(chats>0||images>0)
  if(groqStatus!==200)return new Response('invalid',{status:groqStatus})
  return Response.json({choices:[{message:{content:JSON.stringify({bg:'#111111',shapes:Array(4).fill(['#abc123','M0 1 L4 4 Z'])})}}]})
 }
 if(url.includes('openrouter')){
  providerCalls.push('openrouter')
  assert.equal(opts.headers.Authorization,'Bearer '+env.OPENROUTER_API_KEY)
  return Response.json({choices:[{message:{content:'fallback'}}]})
 }
 throw Error('unexpected mock request')
}
assert.equal((await call(chat,'')).status,401)
assert.equal((await call(chat,'invalid')).status,401)
assert.equal((await call({...chat,keys:[{provider:'Gemini',key:'external'}]})).status,400)
assert.equal((await call({...chat,token:'valid'})).status,400)
assert.equal((await call({action:'video',url:'https://youtu.be/12345678901',youtubeKey:'external'})).status,400)
assert.equal(providerCalls.length,0)
const proxyCall=async(path,body)=>worker.fetch(new Request(origin+path,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)}))
assert.equal((await proxyCall('/chat',{...chat,token:''})).status,401)
assert.equal((await proxyCall('/chat',{...chat,token:'valid',keys:['external']})).status,400)
assert.equal((await call(chat,'valid',{SUPABASE_URL:env.SUPABASE_URL,SUPABASE_PUBLIC_KEY:env.SUPABASE_PUBLIC_KEY})).status,503)
assert.equal(chats,0)
assert.equal((await(await proxyCall('/chat',{...chat,token:'valid'})).json()).name,'Groq')
assert.deepEqual(providerCalls,['gemini','groq'])
assert.equal(chats,1)
groqStatus=429
assert.equal((await(await call(chat)).json()).answer,'fallback')
groqStatus=200
assert.deepEqual(providerCalls.slice(-3),['gemini','groq','openrouter'])
for(const mimeType of ['audio/mpeg','application/pdf','image/jpeg']){
 const r=await call({...chat,attachment:{mimeType,data:'YQ=='}})
 assert.equal((await r.json()).answer,'read')
 assert.equal(providerCalls.at(-1),'gemini-file')
}
assert.equal((await(await call({action:'usage'})).json()).available.join(','),'Gemini,Groq,OpenRouter')
forceLimit=true
const before=providerCalls.length
assert((await(await call(chat)).json()).error)
assert.equal(providerCalls.length,before)
forceLimit=false
assert.deepEqual((await(await call({action:'video',url:'https://youtu.be/12345678901'})).json()).tags,['x','y'])
assert.equal((await(await call({action:'video',url:'https://instagram.com/reel/abCDeF123/'})).json()).caption,'A & B #India')
assert.equal((await call({action:'video',url:'https://instagram.com.local/reel/abcd/'})).status,400)
assert.equal((await(await call({action:'image',mode:'draw',provider:'Groq',prompt:'kitten'})).json()).shapes.length,4)
for(let n=2;n<=3;n++)assert.equal((await(await call({action:'image',mode:'poster',prompt:'mountain'})).json()).usage.images,n)
assert((await(await call({action:'image',mode:'poster',prompt:'mountain'})).json()).error)
assert.equal(images,3)
let long=Array.from({length:149},(_,n)=>({role:n%2?'assistant':'user',content:n===4?'blueberry project':n===148?'Tell me about blueberry':'Hi '+n}))
let r=await(await call({...chat,provider:'Groq',memory:true,style:'funny',messages:long})).json()
assert.equal(r.remembered,10)
assert.match(trace.messages[0].content,/witty/)
assert.match(JSON.stringify(trace),/old-chat-9/)
assert.doesNotMatch(JSON.stringify(trace),/old-chat-10|privatevalue/)
assert.match(JSON.stringify(trace),/blueberry project/)
assert.equal((await call({...chat,messages:[...long,long[0]]})).status,400)
assert.equal(recalls,1)
assert.equal((await call({...chat,provider:'Cerebras'})).status,400)
assert(quotaActions.includes('read'))
console.log('PASS: no client key UI, signed-in Worker/Edge proxy, client key rejection, server-only configured models, pre-call quota, 5.6 fallback, media, image/metadata, memory')
const prior=globalThis.fetch
env.RESERVE_KEY='mock-reserve'
let allowed=true
globalThis.fetch=(url,opts)=>url.endsWith('/rpc/rathod_guest_reserve')?Response.json(allowed):prior(url,opts)
const guest={...chat,token:'',visitor:crypto.randomUUID()}
assert.equal((await(await proxyCall('/chat',guest)).json()).name,'Groq')
for(const extra of [{memory:true},{attachment:{}},{chatId:'other'}])assert.equal((await proxyCall('/chat',{...guest,...extra})).status,401)
allowed=false
assert.equal((await proxyCall('/chat',guest)).status,429)
console.log('PASS: guest chat, privacy and quota')
assert.doesNotMatch(page,/RATHOD (Voice|[467]\.0)|id=usagePanel hidden/)
const origFetch=globalThis.fetch
globalThis.fetch=(url,opts)=>{
 if(url.includes('/rest/v1/rathod_guest_counts?')){
 const day=new Date(Date.now()+19800000).toISOString().slice(0,10)
 return Response.json([{day,calls:url.includes('visitor=eq.')?2:9}])
 }
 return origFetch(url,opts)
}
assert.deepEqual(await(await proxyCall('/usage',{visitor:guest.visitor,token:''})).json(),{daily:2,weekly:2,sharedDaily:9})
for(const provider of ['CF4','CF6','CF7','Voice'])assert.equal((await call({...chat,provider})).status,400)
assert.doesNotMatch(page,/useMemory|loginMemory|लॉगिन के बाद AI मॉडल|Photo \/ PDF \/ Audio/)
assert.match(page,/<footer>.*id=files.*id=toolMenu.*id=send/)
for(const kind of ['all','pdf','photo','audio'])assert(page.includes('data-kind='+kind))
assert.match(page,/id=memoryToggle/)
assert.match(page,/id=voiceAssistant.*data:image\/webp/)
assert.doesNotMatch(page,/id=settingsBtn|id=bar>.*>Reels</)
assert.match(page,/\['Settings',\(\)=>openSettings\(\)\]/)
{
 const dom={},get=k=>dom[k]??={open:true,value:'',classList:{add(){},remove(){}}}
 let mic,spoken,tick
 const api={addEventListener(){},SpeechRecognition:class{start(){mic=this}abort(){}},speechSynthesis:{cancel(){},getVoices(){return []},speak(u){spoken=u}}}
 const source=page.slice(page.indexOf('const voicePanel='),page.indexOf('function reset()'))+page.slice(page.indexOf('function readAloud('),page.indexOf('let visitor'))
 new Function('$','window','document','speechSynthesis','SpeechSynthesisUtterance','setTimeout','clearTimeout',`
 const q={value:''},pending=null,attachment=null,fullChat=()=>false
 ${source}
 $('form').requestSubmit=()=>{voiceReply.ctrl={};q.value='';readAloud('hello',voiceReply);const c=voiceReply;Promise.resolve().then(()=>c.ctrl=null)}
 `)(get,api,api,api.speechSynthesis,class{},fn=>tick=fn,()=>tick=null)
 get('#dictate').onclick()
 const first=mic
 mic.onresult({results:[[{transcript:'hello'}]]})
 assert(!tick);await Promise.resolve();spoken.onend();tick();assert.notEqual(first,mic)
 get('#muteMic').onclick();mic.onend();assert(!tick)
 get('#muteMic').onclick();tick()
 mic.onresult({results:[[{transcript:'again'}]]})
 await Promise.resolve();get('#skipVoice').onclick();const late=tick
 get('#dictate').onclick();const last=mic;late();spoken.onend()
 assert.equal(last,mic);assert(!tick)
 console.log('PASS: voice restart, mute, interrupt and end')
}

let issued=0
globalThis.fetch=(url,opts)=>{
 if(!url.endsWith('/v1beta/auth_tokens'))return prior(url,opts)
 issued++
 const config=JSON.parse(opts.body)
 assert.equal(config.uses,1)
 assert.equal(config.bidiGenerateContentSetup.model,'models/gemini-live-1')
 assert.equal(opts.headers['x-goog-api-key'],env.GEMINI_API_KEY)
 return Response.json({name:'auth_tokens/mock'})
}
assert.equal((await proxyCall('/live',guest)).status,401)
assert.equal((await proxyCall('/live',{token:'bad'})).status,401)
forceLimit=true
await proxyCall('/live',{token:'valid'})
assert.equal(issued,0)
forceLimit=false
assert.deepEqual(await (await proxyCall('/live',{token:'valid'})).json(),{ticket:'auth_tokens/mock'})
assert.equal(issued,1)
console.log('PASS Live authentication, quota and one-use ticket')
{
 const dom={},get=k=>dom[k]??={setAttribute(){},play(){},videoWidth:640,videoHeight:480,readyState:4,classList:{add(){},remove(){}}}
 let socket,processor,frame,played=false
 const tracks=[],sent=[]
 class Socket{
  constructor(){socket=this;this.readyState=1;this.bufferedAmount=0}
  send(data){sent.push(JSON.parse(data))}
  close(){this.readyState=3}
 }
 class Audio{
  sampleRate=16000
  currentTime=0
  resume(){}
  async close(){}
  createMediaStreamSource(){return {connect(){},disconnect(){}}}
  createScriptProcessor(){return processor={connect(){},disconnect(){}}}
  createBuffer(){return {getChannelData:()=>new Float32Array(2),duration:.1}}
  createBufferSource(){return {connect(){},start(){played=true},stop(){}}}
 }
 const mediaDevices={async getUserMedia(){
  const track={enabled:true,stop(){this.stopped=true}}
  tracks.push(track)
  return {getTracks:()=>[track],getAudioTracks:()=>[track],getVideoTracks:()=>[track]}
 }}
 const api={AudioContext:Audio,addEventListener(){},createElement:()=>({getContext:()=>({drawImage(){}}),toDataURL:()=>'data:image/jpeg;base64,YQ=='})}
 const code=page.slice(page.indexOf('const liveStart='),page.lastIndexOf('</script>'))
 new Function('$','window','document','navigator','WebSocket','AudioContext','fetch','setInterval',`
 const token='valid',pending=null,session=null,voicePanel=window
 ${code}
 `)(get,api,api,{mediaDevices},Socket,Audio,async()=>Response.json({ticket:'auth_tokens/test'}),fn=>{frame=fn})
 await get('#liveStart').onclick()
 socket.onopen()
 const receive=msg=>socket.onmessage({data:JSON.stringify(msg)})
 receive({setupComplete:{}})
 const input={inputBuffer:{getChannelData:()=>[.2,.4]}}
 processor.onaudioprocess(input)
 assert(sent.at(-1).realtimeInput.audio)
 get('#liveMute').onclick()
 assert(!tracks[0].enabled)
 processor.onaudioprocess(input)
 assert(sent.at(-1).realtimeInput.audioStreamEnd)
 get('#liveCam').textContent='Camera on'
 await get('#liveCam').onclick()
 frame();assert(sent.at(-1).realtimeInput.video)
 get('#liveFlip').onclick();await Promise.resolve()
 assert(tracks[1].stopped)
 receive({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm',data:'AAAAAA=='}}]}}})
 assert(played)
 await get('#liveStart').onclick()
 assert(tracks.every(t=>t.stopped))
 assert.equal(socket.readyState,3)
 console.log('PASS Live mic, mute, camera, switch, playback and cleanup')
}
{
 const document={createElement:tag=>({tag,children:[],append(child){this.children.push(child)}})}
 const render=new Function('document',page.slice(page.indexOf('function formatReply('),page.indexOf('function append(m)'))+';return formatReply')(document)
 const root=document.createElement('div')
 render(root,'**Hello** <img>\\n| A | B |\\n|---|---|\\n| **C** | D |\\n`x ** y`'.replaceAll('\\n','\n'))
 assert.equal(root.children[0].children[1].tag,'strong')
 assert.equal(root.children[1].children[0].children.length,2)
 assert.equal(root.children[2].children[1].textContent,'x ** y')
 assert.match(trace.messages[0].content,/Hinglish in Latin letters/)
 console.log('PASS language instruction, emphasis, table and code')
}
assert.match(trace.messages[0].content,/candid and nonjudgmental/)
assert.match(trace.messages[0].content,/age-appropriate, non-erotic/)
assert.match(trace.messages[0].content,/Stay platonic/)

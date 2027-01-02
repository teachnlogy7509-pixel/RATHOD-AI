// The browser never receives a provider credential. The Worker sends only an
// account or limited text request to the fixed Supabase Edge Function, not arbitrary URLs.
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
export default {async fetch(req){
 const url=new URL(req.url)
 if(req.method==='GET'&&url.pathname==='/')return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}})
 const action=url.pathname.slice(1)
 if(req.method!=='POST'||!['chat','image','usage','video','live'].includes(action)||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return reply({error:'Unavailable'},403)
 if(Number(req.headers.get('content-length'))>6400000)return reply({error:'फ़ाइल बहुत बड़ी है।'},413)
 try{
 const raw=await req.text()
 if(raw.length>6400000)return reply({error:'फ़ाइल बहुत बड़ी है।'},413)
 const body=JSON.parse(raw)
 if(!body||typeof body!=='object'||Array.isArray(body))return reply({error:'अनुरोध जाँचें।'},400)
 if(['keys','youtubeKey','apiKey','key'].some(k=>Object.hasOwn(body,k)))return reply({error:'निजी API keys स्वीकार नहीं की जातीं।'},400)
 const {token,...payload}=body
 const guest=token===''&&['chat','usage'].includes(action)&&typeof payload.visitor==='string'
 if(typeof token!=='string'||(!token&&!guest)||token.length>10000||/\s/.test(token))return reply({error:'पहले लॉगिन करें।'},401)
 const r=await fetch(sb.url+'/functions/v1/rathod-ai',{method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),headers:{apikey:sb.publishable,...(guest?{}:{Authorization:'Bearer '+token}),'Content-Type':'application/json'},body:JSON.stringify({...payload,action})})
 const data=await r.json()
 if(!r.ok&&!data.error)return reply({error:'सर्वर AI कनेक्शन उपलब्ध नहीं है।'},r.status)
 return reply(data,r.status)
 }catch{return reply({error:'सर्वर AI से कनेक्ट नहीं हुआ। दोबारा कोशिश करें।'},503)}
}}

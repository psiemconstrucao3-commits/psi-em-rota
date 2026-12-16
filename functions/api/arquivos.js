export async function onRequest({request,env}) {
 const url=new URL(request.url), admin=!!env.ADMIN_PASSWORD && request.headers.get('Authorization')==='Bearer '+encodeURIComponent(env.ADMIN_PASSWORD);
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 try {
 if(request.method==='POST'){
 if(!admin)return reply({erro:'Acesso negado'},401);
 if(Number(request.headers.get('Content-Length'))>21*1024*1024)return reply({erro:'Arquivo muito grande'},413);
 const f=(await request.formData()).get('arquivo'); if(!(f instanceof File)||!f.size||f.size>20*1024*1024)return reply({erro:'Limite de 20 MB'},400);
 const bytes=new Uint8Array(await f.arrayBuffer()); const starts=(a)=>a.every((v,i)=>bytes[i]===v);
 const type=starts([37,80,68,70,45])?'application/pdf':starts([137,80,78,71,13,10,26,10])?'image/png':starts([255,216,255])?'image/jpeg':starts([82,73,70,70])&&String.fromCharCode(...bytes.slice(8,12))==='WEBP'?'image/webp':null;
 if(!type)return reply({erro:'Formato não permitido'},400);
 const key=crypto.randomUUID(); await env.MATERIAIS.put(key,bytes,{httpMetadata:{contentType:type}});return reply({key,type});
 }
 if(request.method!=='GET')return reply({erro:'Método inválido'},405);
 const key=url.searchParams.get('key');if(!/^[a-f0-9-]{36}$/.test(key||''))return reply({erro:'Arquivo não encontrado'},404);
 if(!admin){const row=await env.DB.prepare("SELECT id FROM conteudos WHERE status='publicado' AND COALESCE(json_extract(dados,'$.acesso'),'gratis')='gratis' AND (json_extract(dados,'$.arquivo.key')=? OR json_extract(dados,'$.capa.key')=?) LIMIT 1").bind(key,key).first();if(!row)return reply({erro:'Arquivo não encontrado'},404);}
 const obj=await env.MATERIAIS.get(key);if(!obj)return reply({erro:'Arquivo não encontrado'},404);
 const type=obj.httpMetadata?.contentType; if(!['application/pdf','image/png','image/jpeg','image/webp'].includes(type))return reply({erro:'Formato inválido'},415);
 return new Response(obj.body,{headers:{'Content-Type':type,'Content-Disposition':(url.searchParams.has('download')?'attachment':'inline')+'; filename="material.'+({'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[type])+'"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
 }catch{return reply({erro:'Falha no armazenamento. Verifique a vinculação MATERIAIS.'},500);}
}

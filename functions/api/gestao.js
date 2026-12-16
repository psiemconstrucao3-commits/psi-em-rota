export async function onRequest({request,env}){
 const url=new URL(request.url), admin=!!env.ADMIN_PASSWORD&&request.headers.get('Authorization')==='Bearer '+encodeURIComponent(env.ADMIN_PASSWORD);
 const reply=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 const publicRead=request.method==='GET'&&url.searchParams.has('publico');
 if(!admin&&!publicRead)return reply({erro:'Acesso negado'},401);
 try{
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS v8_gestao (id INTEGER PRIMARY KEY AUTOINCREMENT, tipo TEXT NOT NULL, dados TEXT NOT NULL)').run();
 if(publicRead){const rows=(await env.DB.prepare("SELECT id,dados FROM v8_gestao WHERE tipo='percurso' AND json_extract(dados,'$.publicado')=1 ORDER BY id").all()).results;return reply(rows.map(r=>{const d=JSON.parse(r.dados);return {id:r.id,titulo:d.titulo,objetivo:d.objetivo,etapas:d.etapas}}));}
 if(request.method==='GET'){
 if(url.searchParams.has('storage')){let cursor,bytes=0,count=0;do{const page=await env.MATERIAIS.list({limit:1000,cursor});for(const o of page.objects){bytes+=o.size;count++}cursor=page.truncated?page.cursor:undefined;}while(cursor&&count<10000);return reply({bytes,count,parcial:!!cursor});}
 return reply((await env.DB.prepare('SELECT * FROM v8_gestao ORDER BY id DESC').all()).results);}
 if(request.method==='DELETE'){const id=Number(url.searchParams.get('id'));if(!Number.isSafeInteger(id)||id<1)return reply({erro:'ID inválido'},400);await env.DB.prepare('DELETE FROM v8_gestao WHERE id=?').bind(id).run();return reply({ok:true});}
 if(request.method!=='POST')return reply({erro:'Método inválido'},405);
 const raw=await request.text();if(raw.length>100000)return reply({erro:'Registro extenso'},413);const x=JSON.parse(raw),d=x.dados;
 if(!['percurso','disciplina','capitulo'].includes(x.tipo)||!d||typeof d.titulo!=='string'||!d.titulo.trim()||d.titulo.length>300)return reply({erro:'Dados inválidos'},400);
 const clean={titulo:d.titulo.trim(),objetivo:String(d.objetivo||'').slice(0,10000),disciplina:String(d.disciplina||'').slice(0,300),publicado:d.publicado===true,etapas:Array.isArray(d.etapas)?[...new Set(d.etapas.filter(n=>Number.isSafeInteger(n)&&n>0))].slice(0,500):[]};
 if(x.id!=null){if(!Number.isSafeInteger(x.id)||x.id<1)return reply({erro:'ID inválido'},400);await env.DB.prepare('UPDATE v8_gestao SET dados=? WHERE id=? AND tipo=?').bind(JSON.stringify(clean),x.id,x.tipo).run();}else await env.DB.prepare('INSERT INTO v8_gestao(tipo,dados) VALUES(?,?)').bind(x.tipo,JSON.stringify(clean)).run();return reply({ok:true});
 }catch{return reply({erro:'Falha na gestão V8'},500)}
}

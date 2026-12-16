export async function onRequest({request,env}) {
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 try {
 const admin=!!env.ADMIN_PASSWORD && request.headers.get('Authorization')==='Bearer '+encodeURIComponent(env.ADMIN_PASSWORD);
 if(request.method==='GET' && new URL(request.url).searchParams.has('admin') && !admin)return reply({erro:'Acesso negado'},401);
 if(request.method!=='GET' && !admin)return reply({erro:'Acesso negado'},401);
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS disciplinas (id INTEGER PRIMARY KEY AUTOINCREMENT,nome TEXT NOT NULL UNIQUE)').run();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS conteudos (id INTEGER PRIMARY KEY AUTOINCREMENT,disciplina_id INTEGER NOT NULL,tipo TEXT NOT NULL,titulo TEXT NOT NULL,dados TEXT NOT NULL DEFAULT '{}',status TEXT NOT NULL DEFAULT 'rascunho',criado_em TEXT DEFAULT CURRENT_TIMESTAMP,atualizado_em TEXT DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY (disciplina_id) REFERENCES disciplinas(id))").run();
 if(request.method==='GET') {const all=new URL(request.url).searchParams.has('admin'); if(all&&!admin)return reply({erro:'Acesso negado'},401); return reply((await env.DB.prepare('SELECT c.*, d.nome AS disciplina FROM conteudos c JOIN disciplinas d ON d.id=c.disciplina_id '+(all?'':"WHERE c.status='publicado' AND COALESCE(json_extract(c.dados,'$.acesso'),'gratis')='gratis'")+' ORDER BY c.id DESC').all()).results);}
 if(!admin)return reply({erro:'Acesso negado'},401);
 if(request.method==='DELETE'){const id=Number(new URL(request.url).searchParams.get('id'));if(!Number.isInteger(id)||id<1)return reply({erro:'ID inválido'},400);await env.DB.prepare('DELETE FROM conteudos WHERE id=?').bind(id).run();return reply({ok:true});}
 if(request.method!=='POST')return reply({erro:'Método inválido'},405);
 const x=await request.json();const types=['material','resumo','questao','flashcard','simulado','mapa','estudo','infografico','ebook'];if(!types.includes(x.tipo)||!['rascunho','publicado'].includes(x.status)||typeof x.titulo!=='string'||!x.titulo.trim()||typeof x.disciplina!=='string'||!x.disciplina.trim()||!x.dados||typeof x.dados!=='object')return reply({erro:'Dados inválidos'},400);
 if(!['gratis','premium','privado'].includes(x.dados.acesso||'gratis'))return reply({erro:'Acesso inválido'},400); const dados=JSON.stringify(x.dados);if(dados.length>200000)return reply({erro:'Conteúdo muito grande'},400);
 await env.DB.prepare('INSERT OR IGNORE INTO disciplinas(nome) VALUES (?)').bind(x.disciplina.trim()).run();const d=await env.DB.prepare('SELECT id FROM disciplinas WHERE nome=?').bind(x.disciplina.trim()).first();
 if(x.id)await env.DB.prepare('UPDATE conteudos SET disciplina_id=?,tipo=?,titulo=?,dados=?,status=?,atualizado_em=CURRENT_TIMESTAMP WHERE id=?').bind(d.id,x.tipo,x.titulo,dados,x.status,x.id).run();else await env.DB.prepare('INSERT INTO conteudos(disciplina_id,tipo,titulo,dados,status) VALUES(?,?,?,?,?)').bind(d.id,x.tipo,x.titulo,dados,x.status).run();return reply({ok:true});
 }catch(e){return reply({erro:'Falha no servidor. Verifique a configuração DB.'},500);}
}

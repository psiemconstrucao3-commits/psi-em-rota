export async function onRequest({request,env}) {
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 if(!env.ADMIN_PASSWORD || request.headers.get('Authorization')!=='Bearer '+encodeURIComponent(env.ADMIN_PASSWORD))return reply({erro:'Acesso negado'},401);
 try {
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS academico (id INTEGER PRIMARY KEY AUTOINCREMENT, tipo TEXT NOT NULL, semestre TEXT NOT NULL, disciplina TEXT NOT NULL, titulo TEXT NOT NULL, texto TEXT NOT NULL, prazo TEXT NOT NULL, estado TEXT NOT NULL)').run();
 if(request.method==='GET')return reply((await env.DB.prepare('SELECT * FROM academico ORDER BY id DESC').all()).results);
 if(request.method==='DELETE'){const id=Number(new URL(request.url).searchParams.get('id'));if(!Number.isSafeInteger(id)||id<1)return reply({erro:'ID inválido'},400);await env.DB.prepare('DELETE FROM academico WHERE id=?').bind(id).run();return reply({ok:true});}
 if(request.method!=='POST')return reply({erro:'Método inválido'},405);
 const raw=await request.text();if(raw.length>120000)return reply({erro:'Registro extenso'},413);const x=JSON.parse(raw);
 const keys=['tipo','semestre','disciplina','titulo','texto','prazo','estado'];if(keys.some(k=>typeof x[k]!=='string')||!x.titulo.trim()||!['anotacao','leitura','agenda','planejamento'].includes(x.tipo)||!['pendente','em andamento','concluido'].includes(x.estado))return reply({erro:'Dados inválidos'},400);
 const v=keys.map(k=>x[k]);if(x.id!=null){if(!Number.isSafeInteger(x.id)||x.id<1)return reply({erro:'ID inválido'},400);await env.DB.prepare('UPDATE academico SET tipo=?,semestre=?,disciplina=?,titulo=?,texto=?,prazo=?,estado=? WHERE id=?').bind(...v,x.id).run();}else await env.DB.prepare('INSERT INTO academico(tipo,semestre,disciplina,titulo,texto,prazo,estado) VALUES(?,?,?,?,?,?,?)').bind(...v).run();return reply({ok:true});
 }catch{return reply({erro:'Falha no espaço acadêmico'},500);}
}

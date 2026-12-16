export async function onRequest({request,env}) {
 const reply=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store'}});
 const admin=!!env.ADMIN_PASSWORD && request.headers.get('Authorization')==='Bearer '+encodeURIComponent(env.ADMIN_PASSWORD);
 const url=new URL(request.url);
 try {
 await env.DB.prepare(`CREATE TABLE IF NOT EXISTS comunidade (id INTEGER PRIMARY KEY AUTOINCREMENT, material INTEGER, nome TEXT NOT NULL, texto TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pendente', resposta TEXT NOT NULL DEFAULT '', criado TEXT DEFAULT CURRENT_TIMESTAMP)`).run();
 if(request.method==='GET'){
 if(url.searchParams.has('admin')){if(!admin)return reply({erro:'Acesso negado'},401);return reply((await env.DB.prepare('SELECT * FROM comunidade ORDER BY id DESC LIMIT 200').all()).results);}
 return reply((await env.DB.prepare("SELECT c.id,c.material,c.nome,c.texto,c.resposta FROM comunidade c JOIN conteudos m ON m.id=c.material WHERE c.status='aprovado' AND m.status='publicado' AND COALESCE(json_extract(m.dados,'$.acesso'),'gratis')='gratis' ORDER BY c.id DESC LIMIT 200").all()).results);
 }
 if(request.method!=='POST')return reply({erro:'Método inválido'},405);
 if(Number(request.headers.get('Content-Length'))>12000)return reply({erro:'Mensagem extensa'},413);
 const raw=await request.text();if(raw.length>12000)return reply({erro:'Mensagem extensa'},413);const x=JSON.parse(raw);
 if(x.acao){if(!admin)return reply({erro:'Acesso negado'},401);if(x.acao==='excluir')await env.DB.prepare('DELETE FROM comunidade WHERE id=?').bind(x.id).run();else if(['aprovar','ocultar'].includes(x.acao))await env.DB.prepare('UPDATE comunidade SET status=?,resposta=? WHERE id=?').bind(x.acao==='aprovar'?'aprovado':'pendente',String(x.resposta||'').slice(0,2000),x.id).run();else return reply({erro:'Ação inválida'},400);return reply({ok:true});}
 if(x.site)return reply({erro:'Envio inválido'},400);
 const nome=String(x.nome||'Estudante').trim(),texto=String(x.texto||'').trim(),material=x.material==null?null:Number(x.material);
 if(!nome||nome.length>60||texto.length<5||texto.length>1500)return reply({erro:'Confira nome e mensagem (5 a 1500 caracteres).'},400);
 if(material!==null&&!await env.DB.prepare("SELECT id FROM conteudos WHERE id=? AND status='publicado' AND COALESCE(json_extract(dados,'$.acesso'),'gratis')='gratis'").bind(material).first())return reply({erro:'Material indisponível'},400);
 const recent=await env.DB.prepare("SELECT count(*) AS n FROM comunidade WHERE criado > datetime('now','-1 minute')").first();if(recent.n>=20)return reply({erro:'Muitos envios. Tente novamente em instantes.'},429);
 await env.DB.prepare('INSERT INTO comunidade(material,nome,texto) VALUES(?,?,?)').bind(material,nome,texto).run();return reply({ok:true});
 }catch(e){return reply({erro:'Não foi possível concluir a operação.'},500);}
}

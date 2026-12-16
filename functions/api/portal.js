const defaults={nome:'Psi em Rota',frase:'A vida, pétala por pétala.',chamada:'ENTRE O APRENDER, O VIVER E O FLORESCER',apresentacao:'Entre livros, perguntas e descobertas, um espaço para aprender Psicologia e cultivar a curiosidade.',rodape:'Psi em Rota · Projeto acadêmico independente, desenvolvido por estudante de Psicologia, com finalidade educacional. Os conteúdos não substituem avaliação, diagnóstico ou acompanhamento psicológico profissional.',instagram:'https://www.instagram.com/psicoemrota/',perfil:'@psicoemrota',sobre:'',privacidade:'',termos:''};
const validUrl=s=>{try{return ['https:','http:'].includes(new URL(s).protocol)}catch{return false}};
export async function onRequest({request,env}){
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 const url=new URL(request.url),admin=!!env.ADMIN_PASSWORD&&request.headers.get('Authorization')==='Bearer '+encodeURIComponent(env.ADMIN_PASSWORD),all=url.searchParams.has('admin');
 if((all||request.method!=='GET')&&!admin)return reply({erro:'Acesso negado'},401);
 try{
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS portal_config (id INTEGER PRIMARY KEY, dados TEXT NOT NULL)').run();
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS portal_links (id INTEGER PRIMARY KEY AUTOINCREMENT, titulo TEXT NOT NULL, url TEXT NOT NULL, categoria TEXT NOT NULL, nota TEXT NOT NULL, visibilidade TEXT NOT NULL)').run();
 if(request.method==='GET'){const row=await env.DB.prepare('SELECT dados FROM portal_config WHERE id=1').first();const links=(await env.DB.prepare('SELECT * FROM portal_links '+(all?'':"WHERE visibilidade='publico'")+' ORDER BY id DESC').all()).results;return reply({config:{...defaults,...(row?JSON.parse(row.dados):{})},links});}
 if(request.method==='DELETE'){const id=Number(url.searchParams.get('id'));if(!Number.isSafeInteger(id)||id<1)return reply({erro:'ID inválido'},400);await env.DB.prepare('DELETE FROM portal_links WHERE id=?').bind(id).run();return reply({ok:true});}
 if(request.method!=='POST')return reply({erro:'Método inválido'},405);
 const raw=await request.text();if(raw.length>60000)return reply({erro:'Dados extensos'},413);let x;try{x=JSON.parse(raw)}catch{return reply({erro:'JSON inválido'},400)}
 if(x.tipo==='config'){const d=x.dados;if(!d||Object.keys(defaults).some(k=>typeof d[k]!=='string'||d[k].length>12000)||!d.nome.trim()||!validUrl(d.instagram))return reply({erro:'Confira os campos e o link do Instagram'},400);const clean=Object.fromEntries(Object.keys(defaults).map(k=>[k,d[k].trim()]));await env.DB.prepare('INSERT INTO portal_config(id,dados) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET dados=excluded.dados').bind(JSON.stringify(clean)).run();}
 else if(x.tipo==='link'){const d=x.dados,keys=['titulo','url','categoria','nota','visibilidade'];if(!d||keys.some(k=>typeof d[k]!=='string'||d[k].length>4000)||!d.titulo.trim()||!validUrl(d.url)||!['privado','publico'].includes(d.visibilidade))return reply({erro:'Confira título, URL e visibilidade'},400);const v=keys.map(k=>d[k].trim());if(d.id!=null){if(!Number.isSafeInteger(d.id)||d.id<1)return reply({erro:'ID inválido'},400);await env.DB.prepare('UPDATE portal_links SET titulo=?,url=?,categoria=?,nota=?,visibilidade=? WHERE id=?').bind(...v,d.id).run();}else await env.DB.prepare('INSERT INTO portal_links(titulo,url,categoria,nota,visibilidade) VALUES(?,?,?,?,?)').bind(...v).run();}
 else return reply({erro:'Tipo inválido'},400);return reply({ok:true});
 }catch{return reply({erro:'Falha nas configurações do portal'},500)}
}

const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./tour-boas-vindas-5V4GgV3T.js","./tour-motor-BeDtj6px.js","./tour-paginas-Dgu04KcE.js"])))=>i.map(i=>d[i]);
import{_ as ve}from"./preload-helper-PPVm8Dsz.js";import{s as te,a as S,f as z,d as O,b as T,g as we,v as Ze,c as ke,e as Le,q as Ye,P as et,O as tt,u as ot,a3 as at,o as Ce,h as nt}from"./firebase-config-jDGsFXrl.js";import{P as rt,T as it}from"./conteudo-legal-padrao-BqhUlQtQ.js";import{a as st,b as ct}from"./resultado-teste-DDM5ddzJ.js";import{a as Ie,e as Ae}from"./notificacoes-util-BE-pPj56.js";import{a as lt}from"./vlibras-B4p27Asl.js";const dt={termos:{colecaoId:"termos-de-uso",titulo:"Termos de Uso",padrao:it},privacidade:{colecaoId:"politica-privacidade",titulo:"Política de Privacidade",padrao:rt}};async function ye(e){const{colecaoId:t,padrao:o}=dt[e];try{const a=await we(O(T,"configuracoes",t));return a.exists()&&a.data().versao?{versao:a.data().versao,html:a.data().html||o}:{versao:1,html:o}}catch(a){return console.error(`Erro ao buscar ${t}:`,a),{versao:1,html:o}}}function ut(){if(document.getElementById("gt-estilos"))return;const e=document.createElement("style");e.id="gt-estilos",e.textContent=`
        .gt-modal {
            border: none;
            border-radius: 18px;
            padding: 0;
            width: min(640px, 92vw);
            max-height: 88vh;
            box-shadow: 0 24px 60px -20px rgba(20, 24, 60, 0.45);
            font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
            color: var(--ink, #1b1f3b);
        }
        .gt-modal::backdrop { background: rgba(23, 27, 58, 0.65); }
        .gt-modal[open] { display: flex; flex-direction: column; margin: auto; }
        .gt-cabecalho {
            padding: 20px 22px 8px;
            flex-shrink: 0;
        }
        .gt-cabecalho h2 {
            font-family: 'Sora', 'Segoe UI', Arial, sans-serif;
            font-size: 18px;
            font-weight: 800;
        }
        .gt-tela { padding: 4px 22px 22px; overflow: auto; }
        .gt-tela p { font-size: 14px; line-height: 1.55; color: var(--ink-soft, #5b6084); margin-bottom: 14px; }
        .gt-botoes { display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px; }
        .gt-btn-ler {
            display: flex; align-items: center; gap: 8px;
            padding: 11px 14px; border: 1.5px solid var(--line, #e6e8f5); border-radius: 12px;
            background: var(--bg, #f6f7fc); color: var(--ink, #1b1f3b);
            font-family: inherit; font-size: 13px; font-weight: 600; text-align: left; cursor: pointer;
        }
        .gt-btn-ler:hover { border-color: var(--blue, #4e6ee8); }
        .gt-btn-ler--lido { border-color: #21a85c; background: #e8faf0; }
        .gt-aceite { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 16px; }
        .gt-aceite input[type="checkbox"] { width: 20px; height: 20px; flex-shrink: 0; margin-top: 1px; cursor: pointer; }
        .gt-aceite input[type="checkbox"]:disabled { cursor: not-allowed; }
        .gt-aceite label { font-size: 12.5px; line-height: 1.5; color: var(--ink-soft, #5b6084); }
        .gt-aceite a { color: var(--blue, #4e6ee8); font-weight: 600; }
        .gt-acoes { display: flex; gap: 10px; }
        .gt-btn-primario, .gt-btn-secundario {
            padding: 12px 18px; border-radius: 99px; font-family: 'Sora', sans-serif;
            font-size: 13.5px; font-weight: 700; cursor: pointer; border: none;
        }
        .gt-btn-primario { flex: 1; background: var(--blue, #4e6ee8); color: #fff; }
        .gt-btn-primario:disabled { opacity: 0.5; cursor: not-allowed; }
        .gt-btn-secundario { background: none; border: 1.5px solid var(--line, #e6e8f5); color: var(--ink-soft, #5b6084); }
        .gt-voltar {
            border: none; background: none; color: var(--blue, #4e6ee8); font-weight: 700;
            font-size: 13px; cursor: pointer; padding: 0 0 12px; display: block;
        }
        .gt-scroll {
            max-height: 44vh; overflow-y: auto; padding-right: 6px;
            border-top: 1px solid var(--line, #e6e8f5); border-bottom: 1px solid var(--line, #e6e8f5);
            margin-bottom: 10px; font-size: 13.5px; line-height: 1.6;
        }
        .gt-scroll h1 { font-size: 19px; margin: 14px 0 6px; }
        .gt-scroll h2 { font-size: 15px; margin: 18px 0 6px; }
        .gt-scroll p, .gt-scroll li { margin-bottom: 8px; }
        .gt-scroll .legal-atualizado { font-size: 11.5px; color: var(--ink-soft, #5b6084); }
        .gt-rodape { font-size: 12px; color: var(--ink-soft, #5b6084); text-align: center; }
        .gt-rodape.lido { color: #21a85c; font-weight: 600; }
    `,document.head.appendChild(e)}function mt(){const e=document.createElement("dialog");return e.id="gt-modal",e.className="gt-modal",e.innerHTML=`
        <div class="gt-cabecalho"><h2>Atualizamos nossos termos</h2></div>
        <div id="gt-tela-menu" class="gt-tela">
            <p>Para continuar usando o Futuro+, leia e aceite os documentos atualizados abaixo.</p>
            <div class="gt-botoes">
                <button type="button" class="gt-btn-ler" id="gt-btn-termos" data-chave="termos">○ Ler Termos de Uso</button>
                <button type="button" class="gt-btn-ler" id="gt-btn-privacidade" data-chave="privacidade">○ Ler Política de Privacidade</button>
            </div>
            <div class="gt-aceite">
                <input type="checkbox" id="gt-checkbox" disabled>
                <label id="gt-checkbox-label" for="gt-checkbox">Abra e leia os dois documentos acima até o fim para poder aceitar.</label>
            </div>
            <div class="gt-acoes">
                <button type="button" id="gt-sair" class="gt-btn-secundario">Sair da conta</button>
                <button type="button" id="gt-continuar" class="gt-btn-primario" disabled>Continuar usando o site</button>
            </div>
        </div>
        <div id="gt-tela-leitura" class="gt-tela" hidden>
            <button type="button" id="gt-voltar" class="gt-voltar">← Voltar</button>
            <div id="gt-leitura-conteudo" class="gt-scroll"></div>
            <div id="gt-leitura-aviso" class="gt-rodape">Role o texto até o fim para marcar como lido.</div>
        </div>
    `,document.body.appendChild(e),e}async function pt(e){const[t,o]=await Promise.all([ye("termos"),ye("privacidade")]),a=e.termosAceitos||{},i={termos:(a.termos||0)<t.versao,privacidade:(a.privacidade||0)<o.versao};if(!i.termos&&!i.privacidade)return;ut();const s=document.getElementById("gt-modal")||mt(),l={termos:t,privacidade:o},c={termos:!i.termos,privacidade:!i.privacidade};let d=null;const h=s.querySelector("#gt-checkbox"),I=s.querySelector("#gt-checkbox-label"),x=s.querySelector("#gt-continuar"),A=s.querySelector("#gt-tela-menu"),b=s.querySelector("#gt-tela-leitura"),E=s.querySelector("#gt-leitura-conteudo"),$=s.querySelector("#gt-leitura-aviso");function V(){const g=c.termos&&c.privacidade;h.disabled=!g,g&&(I.innerHTML='Li e concordo com os <a href="termos-de-uso.html" target="_blank">Termos de Uso</a> e a <a href="privacidade.html" target="_blank">Política de Privacidade</a> atualizados.')}function M(g){!g||c[g]||(c[g]=!0,s.querySelector(`#gt-btn-${g==="termos"?"termos":"privacidade"}`).classList.add("gt-btn-ler--lido"),d===g&&($.textContent="Lido! Você já pode voltar.",$.classList.add("lido")),V())}function k(){E.scrollHeight-(E.scrollTop+E.clientHeight)<40&&M(d)}function N(g){d=g,E.innerHTML=l[g].html,E.scrollTop=0,$.classList.remove("lido"),$.textContent=c[g]?"Lido! Você já pode voltar.":"Role o texto até o fim para marcar como lido.",A.hidden=!0,b.hidden=!1,k()}s.querySelector("#gt-btn-termos").addEventListener("click",()=>N("termos")),s.querySelector("#gt-btn-privacidade").addEventListener("click",()=>N("privacidade")),s.querySelector("#gt-voltar").addEventListener("click",()=>{b.hidden=!0,A.hidden=!1}),E.addEventListener("scroll",k),h.addEventListener("change",()=>{x.disabled=!h.checked}),s.querySelector("#gt-sair").addEventListener("click",async()=>{await te(S),window.location.href="login.html"}),x.addEventListener("click",async()=>{x.disabled=!0,x.textContent="Salvando...";try{await z(O(T,"usuarios",S.currentUser.uid),{termosAceitos:{termos:t.versao,privacidade:o.versao,aceitoEm:new Date().toISOString()}},{merge:!0}),s.close(),s.remove()}catch(g){console.error("Erro ao registrar aceite dos termos:",g),x.disabled=!1,x.textContent="Continuar usando o site",alert("Não consegui registrar seu aceite agora. Tente de novo.")}}),s.addEventListener("cancel",g=>g.preventDefault()),V(),s.showModal()}function ft(){if(document.getElementById("ge-estilos"))return;const e=document.createElement("style");e.id="ge-estilos",e.textContent=`
        .ge-modal {
            border: none;
            border-radius: 18px;
            padding: 0;
            width: min(440px, 92vw);
            box-shadow: 0 24px 60px -20px rgba(20, 24, 60, 0.45);
            font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
            color: var(--ink, #1b1f3b);
        }
        .ge-modal::backdrop { background: rgba(23, 27, 58, 0.65); }
        .ge-modal[open] { display: flex; flex-direction: column; margin: auto; }
        .ge-corpo { padding: 26px 24px 22px; text-align: center; }
        .ge-icone { font-size: 40px; margin-bottom: 6px; }
        .ge-corpo h2 {
            font-family: 'Sora', 'Segoe UI', Arial, sans-serif;
            font-size: 18px;
            font-weight: 800;
            margin-bottom: 8px;
        }
        .ge-corpo p { font-size: 13.5px; line-height: 1.55; color: var(--ink-soft, #5b6084); margin-bottom: 6px; }
        .ge-email { font-weight: 700; color: var(--ink, #1b1f3b); }
        .ge-status { font-size: 12.5px; margin: 12px 0 4px; min-height: 16px; }
        .ge-status.ok { color: #21a85c; font-weight: 600; }
        .ge-status.erro { color: var(--red, #dc2626); font-weight: 600; }
        .ge-acoes { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
        .ge-btn-primario, .ge-btn-secundario, .ge-btn-terciario {
            padding: 12px 18px; border-radius: 99px; font-family: 'Sora', sans-serif;
            font-size: 13.5px; font-weight: 700; cursor: pointer; border: none;
        }
        .ge-btn-primario { background: var(--blue, #4e6ee8); color: #fff; }
        .ge-btn-primario:disabled { opacity: 0.6; cursor: not-allowed; }
        .ge-btn-secundario { background: none; border: 1.5px solid var(--line, #e6e8f5); color: var(--ink-soft, #5b6084); }
        .ge-btn-terciario { background: none; color: var(--ink-soft, #5b6084); font-weight: 600; text-decoration: underline; padding: 4px; cursor: pointer; }
    `,document.head.appendChild(e)}function gt(e){const t=document.createElement("dialog");return t.id="ge-modal",t.className="ge-modal",t.innerHTML=`
        <div class="ge-corpo">
            <div class="ge-icone">📩</div>
            <h2>Confirme seu e-mail</h2>
            <p>Mandamos um link de confirmação para <span class="ge-email">${e}</span>. Abra sua caixa de entrada (e o spam, por garantia) e clique no link antes de continuar.</p>
            <div id="ge-status" class="ge-status"></div>
            <div class="ge-acoes">
                <button type="button" id="ge-ja-confirmei" class="ge-btn-primario">Já confirmei, continuar</button>
                <button type="button" id="ge-reenviar" class="ge-btn-terciario">Reenviar e-mail</button>
                <button type="button" id="ge-sair" class="ge-btn-secundario">Sair da conta</button>
            </div>
        </div>
    `,document.body.appendChild(t),t}async function ht(e){if(e.emailVerified)return!0;ft();const t=document.getElementById("ge-modal")||gt(e.email),o=t.querySelector("#ge-status"),a=t.querySelector("#ge-ja-confirmei"),i=t.querySelector("#ge-reenviar"),s=t.querySelector("#ge-sair");return a.addEventListener("click",async()=>{o.textContent="",o.className="ge-status",a.disabled=!0,a.textContent="Verificando...";try{if(await e.reload(),S.currentUser.emailVerified){t.close(),t.remove(),window.location.reload();return}o.textContent="Ainda não encontramos a confirmação. Clique no link do e-mail e tente de novo.",o.className="ge-status erro"}catch(l){console.error("Erro ao checar confirmação de e-mail:",l),o.textContent="Não consegui checar agora. Tente de novo.",o.className="ge-status erro"}finally{a.disabled=!1,a.textContent="Já confirmei, continuar"}}),i.addEventListener("click",async()=>{i.disabled=!0;const l=i.textContent;i.textContent="Enviando...";try{await Ze(e),o.textContent="E-mail reenviado!",o.className="ge-status ok"}catch(c){console.error("Erro ao reenviar e-mail de verificação:",c),o.textContent=c.code==="auth/too-many-requests"?"Muitas tentativas — espera um pouco antes de reenviar de novo.":"Não consegui reenviar agora. Tente de novo em instantes.",o.className="ge-status erro"}finally{i.disabled=!1,i.textContent=l}}),s.addEventListener("click",async()=>{await te(S),window.location.href="login.html"}),t.addEventListener("cancel",l=>l.preventDefault()),t.addEventListener("close",()=>{S.currentUser?.emailVerified||t.showModal()}),t.showModal(),!1}const bt=[{rotulo:"cidade no cadastro",completo:e=>!!(e.cadastro.cidade||e.cadastro.cep)},{rotulo:"seu momento nos estudos",completo:e=>!!e.perfil.escolaridade},{rotulo:"sua formação",completo:e=>!!(e.perfil.formacao||e.perfil.semFormacao)},{rotulo:"o curso que você quer",completo:e=>!!e.perfil.cursoDesejado},{rotulo:"suas áreas de interesse",completo:e=>(e.perfil.modalidades||[]).length>0},{rotulo:"seu estilo de aprendizado",completo:e=>(e.perfil.estilos||[]).length>0},{rotulo:"seu objetivo",completo:e=>!!e.perfil.objetivo},{rotulo:"fazer um teste",completo:e=>!!e.temTeste}];function vt(e){const t={modalidades:[],estilos:[],...e?.perfil||{}},o=!!(st(e)||ct(e)),a={cadastro:e||{},perfil:t,temTeste:o},i=bt.filter(s=>!s.completo(a)).map(s=>s.rotulo);return{completo:i.length===0,faltando:i}}const yt="notificacoes",qe="futuroplus_notif_vistas",Te="futuroplus_notif_limpas_em",$e="futuroplus_notif_sino_vistas_em";function P(e){return String(e??"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t])}function Be(e){const t=new Date(e||"");return Number.isNaN(t.getTime())?"":t.toLocaleDateString("pt-BR",{day:"2-digit",month:"short"})}function _e(){try{return JSON.parse(localStorage.getItem(qe))||[]}catch{return[]}}function xt(e){try{const t=_e();t.includes(e)||(t.push(e),localStorage.setItem(qe,JSON.stringify(t)))}catch{}}function Et(){try{return localStorage.getItem(Te)||""}catch{return""}}function St(e){try{localStorage.setItem(Te,e)}catch{}}function wt(){try{return localStorage.getItem($e)||""}catch{return""}}function kt(e){try{localStorage.setItem($e,e)}catch{}}let Q=null;function W(){if(!Q){const e=new Date().toISOString();Q=ke(Le(T,yt)).then(t=>t.docs.map(o=>({id:o.id,...o.data()})).filter(o=>o.ativo!==!1).filter(o=>!o.publicarEm||o.publicarEm<=e).sort((o,a)=>(a.criadoEm||"").localeCompare(o.criadoEm||"")))}return Q}function X(e,t){const o=e.publico||"logados";return o==="todos"?!0:t?o==="logados":o==="deslogados"}function Lt(){if(document.getElementById("nt-estilos"))return;const e=document.createElement("style");e.id="nt-estilos",e.textContent=`
        .nt-modal {
            border: none;
            border-radius: 18px;
            padding: 0;
            width: min(480px, 92vw);
            max-height: 80vh;
            box-shadow: 0 24px 60px -20px rgba(20, 24, 60, 0.45);
            font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
            color: var(--ink, #1b1f3b);
        }
        .nt-modal::backdrop { background: rgba(23, 27, 58, 0.65); }
        .nt-modal[open] { display: flex; flex-direction: column; margin: auto; }
        .nt-cabecalho { padding: 22px 22px 4px; flex-shrink: 0; }
        .nt-cabecalho h2 {
            font-family: 'Sora', 'Segoe UI', Arial, sans-serif;
            font-size: 18px;
            font-weight: 800;
        }
        .nt-corpo {
            padding: 4px 22px 22px;
            overflow: auto;
            font-size: 14px;
            line-height: 1.55;
            color: var(--ink-soft, #5b6084);
            white-space: pre-line;
        }
        .nt-acoes { display: flex; flex-direction: column; gap: 8px; padding: 0 22px 22px; }
        .nt-btn-primario,
        .nt-btn-secundario {
            display: block;
            width: 100%;
            padding: 12px 18px;
            border-radius: 99px;
            border: none;
            background: var(--blue, #4e6ee8);
            color: #fff;
            font-family: 'Sora', sans-serif;
            font-size: 13.5px;
            font-weight: 700;
            text-align: center;
            text-decoration: none;
            cursor: pointer;
        }
        .nt-btn-secundario {
            background: transparent;
            color: var(--ink-soft, #5b6084);
            box-shadow: inset 0 0 0 1.5px var(--line, #e6e8f5);
        }
        .nt-btn-primario[hidden] { display: none; }
    `,document.head.appendChild(e)}function Ct(){const e=document.createElement("dialog");return e.id="nt-modal",e.className="nt-modal",e.innerHTML=`
        <div class="nt-cabecalho"><h2 id="nt-titulo"></h2></div>
        <div class="nt-corpo" id="nt-corpo"></div>
        <div class="nt-acoes">
            <a id="nt-ler" class="nt-btn-primario" hidden>Ler a notícia</a>
            <button type="button" id="nt-fechar" class="nt-btn-primario">Entendi</button>
        </div>
    `,document.body.appendChild(e),e}async function Me(e,t,o){const a=e.find(d=>!t.has(d.id));if(!a)return;Lt();const i=document.getElementById("nt-modal")||Ct();i.querySelector("#nt-titulo").textContent=a.titulo||"Aviso",i.querySelector("#nt-corpo").textContent=a.mensagem||"";let s=!1;async function l(){if(!s){s=!0,i.close(),i.remove();try{await o(a.id)}catch(d){console.error("Erro ao marcar notificação como vista:",d)}}}i.querySelector("#nt-fechar").addEventListener("click",l),i.addEventListener("cancel",d=>{d.preventDefault(),l()});const c=Ie(a.link);if(c){const d=i.querySelector("#nt-ler"),h=i.querySelector("#nt-fechar");d.href=c,d.hidden=!1,h.textContent="Agora não",h.className="nt-btn-secundario",Ae(c)?(d.target="_blank",d.rel="noopener noreferrer",d.addEventListener("click",()=>{setTimeout(l,0)})):d.addEventListener("click",async I=>{I.preventDefault(),await Promise.race([l(),new Promise(x=>setTimeout(x,1500))]),window.location.href=c})}i.showModal()}async function It(e){const t=(await W()).filter(a=>a.mostrarModal&&X(a,!0)),o=new Set(e.notificacoesModalVistas||[]);await Me(t,o,a=>ot(O(T,"usuarios",S.currentUser.uid),{notificacoesModalVistas:at(a)}))}async function At(){const e=(await W()).filter(o=>o.mostrarModal&&X(o,!1)),t=new Set(_e());await Me(e,t,o=>xt(o))}function qt(e){const{completo:t,faltando:o}=vt(e);return t?null:{id:"perfil-incompleto",titulo:"Complete seu perfil",mensagem:`Falta ${o.join(", ")}. Perfis completos recebem recomendações de curso e de unidade mais certeiras.`,criadoEm:new Date().toISOString(),link:"perfil.html"}}function Tt(){return{id:"visitante-criar-conta",titulo:"Crie sua conta ou entre",mensagem:"Salve os resultados dos seus testes e receba recomendações de curso e unidade personalizadas.",criadoEm:new Date().toISOString(),acoes:[{rotulo:"Entrar",href:"login.html"},{rotulo:"Criar conta",href:"cadastro.html",destaque:!0}]}}function $t(e){return e?.length?`<div class="notif-item-acoes">${e.map(t=>`
        <a class="notif-item-botao${t.destaque?" notif-item-botao--destaque":""}" href="${P(t.href)}">${P(t.rotulo)}</a>`).join("")}</div>`:""}function Bt(e){const t=Math.max(0,Math.min(5,Number(e)||0));return t?`<span class="notif-item-estrelas" role="img" aria-label="nota ${t} de 5">${"★".repeat(t)}<i>${"★".repeat(5-t)}</i></span> `:""}function _t(e){const t=Ie(e.link),o=`
            ${e.equipe?'<span class="notif-item-tag">Para a equipe</span>':""}
            <strong class="notif-item-titulo">${P(e.titulo||"Aviso")}</strong>
            <p class="notif-item-mensagem">${Bt(e.estrelas)}${P(e.mensagem||"")}</p>
            ${$t(e.acoes)}
            ${t&&e.noticia?'<span class="notif-item-ler">Ler a notícia →</span>':""}
            ${t&&e.chamada?`<span class="notif-item-ler">${P(e.chamada)}</span>`:""}
            <span class="notif-item-data">${e.equipe?Mt(e.criadoEm):Be(e.criadoEm)}</span>`,a=Ae(t)?' target="_blank" rel="noopener noreferrer"':"",i=`notif-item${e.equipe?" notif-item--equipe":""}`;return t&&!e.acoes?`<a class="${i} notif-item--link" href="${P(t)}"${a}>${o}</a>`:`<div class="${i}">${o}</div>`}function Mt(e){const t=Math.round((Date.now()-new Date(e||"").getTime())/6e4);return Number.isNaN(t)?"":t<2?"agora há pouco":t<60?`há ${t} min`:t<1440?`há ${Math.round(t/60)} h`:Be(e)}function ee(e,t){const o=String(e||"").replace(/\s+/g," ").trim();return o.length<=t?o:`${o.slice(0,t-1).trimEnd()}…`}function Nt(e,t,o){const a=e.paginaTitulo||e.pagina||"do site";return{id:`equipe-${e.id}`,equipe:!0,jaVista:!!o&&t<=o,titulo:`${e.subtipo==="problema"?"Novo problema":"Nova sugestão"} na página ${a}`,estrelas:0,mensagem:`${e.nome||"Alguém"}: “${ee(e.texto,140)}”`,chamada:e.resolvido?"":"Ver no painel →",criadoEm:t,link:e.link||"admin-comunidade.html#relatos"}}async function Ot(e){if(e.admin!==!0)return[];try{const t=await ke(Ye(Le(T,"avisos_admin"),et("em","desc"),tt(5))),o=e.avisosAdminVistosEm||"";return t.docs.map(a=>({id:a.id,...a.data()})).filter(a=>!a.apagada).map(a=>{const i=a.em?.toDate?a.em.toDate().toISOString():"";if(a.tipo==="relato")return Nt(a,i,o);const s=a.unidadeNome||"uma instituição",l=/^(etec|fatec)\b/i.test(s),c=a.tipo==="avaliacao",d=a.nome||"Alguém";return{id:`equipe-${a.id}`,equipe:!0,jaVista:!!o&&i<=o,titulo:c?`Nova avaliação ${l?"na":"em"} ${s}`:`Nova dúvida ${l?"sobre a":"sobre"} ${s}`,estrelas:c?a.nota:0,mensagem:c?`${d}${a.curso?` · ${a.curso}`:""}: “${ee(a.texto,120)}”`:`${d}: “${ee(a.texto,140)}”`,chamada:!c&&!Number(a.respostas)?"Responder →":"",criadoEm:i,link:a.link||""}})}catch(t){return console.error("Erro ao ler os avisos da equipe:",t),[]}}const Dt='<p class="notif-vazio">Nenhuma notificação por enquanto.</p>';async function Ne(e,t,o,a,i){const s=document.getElementById("notif-lista"),l=document.getElementById("notif-ponto"),c=document.getElementById("notif-botao"),d=document.getElementById("notif-limpar");if(!s||!l||!d)return async()=>{};const h=e.filter(b=>(b.criadoEm||"")>t);let I=o;const x=b=>!b.jaVista&&(b.criadoEm||"")>I;function A(){const b=h.filter(x).length;s.innerHTML=h.length?h.map(_t).join(""):Dt,l.textContent=b>9?"9+":String(b),l.hidden=b===0,c?.classList.toggle("bell-icon--tem-notificacao",b>0),d.hidden=h.length===0,d.textContent=`Limpar (${h.length})`}return A(),d.onclick=async()=>{if(confirm("Isso limpa todas as notificações da lista. Você pode continuar recebendo novas depois. Confirma?")){d.disabled=!0;try{const b=new Date().toISOString();await a(b),h.length=0,A()}catch(b){console.error("Erro ao limpar notificações:",b),alert("Não consegui limpar as notificações agora. Tente de novo.")}finally{d.disabled=!1}}},async function(){if(!h.some(x))return;const E=new Date().toISOString();I=E,A();try{await i(E)}catch($){console.error("Erro ao marcar notificações como vistas:",$)}}}async function Pt(e,t){const[o,a]=await Promise.all([W(),Ot(t)]),i=[...a,...o.filter(d=>d.mostrarSino&&X(d,!0))].sort((d,h)=>(h.criadoEm||"").localeCompare(d.criadoEm||"")),s=qt(t),l=s?[s,...i]:i,c=d=>a.length||t.admin===!0?{notificacoesVistasEm:d,avisosAdminVistosEm:d}:{notificacoesVistasEm:d};return Ne(l,t.notificacoesLimpasEm||"",t.notificacoesVistasEm||"",d=>z(O(T,"usuarios",e),{notificacoesLimpasEm:d},{merge:!0}),d=>z(O(T,"usuarios",e),c(d),{merge:!0}))}async function Vt(){const e=(await W()).filter(a=>a.mostrarSino&&X(a,!1)),o=[Tt(),...e];return Ne(o,Et(),wt(),async a=>St(a),async a=>kt(a))}const Oe="futuroplus_chat_ja_abriu",zt=45e3,Ht=0,Rt=8e3;function U(){try{return sessionStorage.getItem(Oe)==="1"}catch{return!1}}function xe(){try{sessionStorage.setItem(Oe,"1")}catch{}}function jt({pausar:e=()=>!1}={}){const t=document.getElementById("chatbot-toggle");if(!t||U())return;const o=document.createElement("span");o.className="chat-notificacao-bolinha",t.appendChild(o),t.classList.add("chat-btn-pulsando");function a(){if(U()||e()||document.getElementById("chat-balao-fala"))return;const c=document.createElement("div");c.id="chat-balao-fala",c.className="chat-balao-fala",c.innerHTML='👋 Posso te ajudar a achar seu curso! <button type="button" class="chat-balao-fechar" aria-label="Fechar">×</button>',document.body.appendChild(c),c.querySelector(".chat-balao-fechar").addEventListener("click",d=>{d.stopPropagation(),c.remove(),xe(),o.remove(),t.classList.remove("chat-btn-pulsando"),clearTimeout(i),clearInterval(l)}),setTimeout(()=>c.remove(),Rt)}let i;function s(){if(!U()){if(e()){i=setTimeout(s,1e3);return}i=setTimeout(a,Ht)}}s();const l=setInterval(()=>{U()||e()||(t.classList.add("chat-btn-aceno"),setTimeout(()=>t.classList.remove("chat-btn-aceno"),900))},zt);t.addEventListener("click",()=>{xe(),o.remove(),t.classList.remove("chat-btn-pulsando"),document.getElementById("chat-balao-fala")?.remove(),clearTimeout(i),clearInterval(l)},{once:!0})}const Ft=location.hostname==="localhost"||location.hostname==="127.0.0.1"?"http://127.0.0.1:5001/futuroplus-bce54/southamerica-east1/enviar_relato":"https://southamerica-east1-futuroplus-bce54.cloudfunctions.net/enviar_relato";function Ut(){return new Promise(e=>{const t=Ce(S,o=>{t(),e(!!o)})})}async function Jt(e){const t=S.currentUser;if(!t)throw new Error("Entre na sua conta para mandar o relato.");const o=await fetch(Ft,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${await t.getIdToken()}`},body:JSON.stringify(e)}),a=await o.json().catch(()=>({}));if(!o.ok)throw new Error(a.erro||"Não deu para mandar agora. Tente de novo em alguns minutos.");return a}const Z=10,De=1e3,H={problema:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.2M12 17h.01"/></svg>',sugestao:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg>',pino:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>',certo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'},J={nenhum:{rotulo:"O que você quer contar?",dica:"Escolha acima se é um problema ou uma sugestão.",vaiCom:"Este relato vai com o endereço desta página:",enviar:"Enviar"},problema:{rotulo:"O que aconteceu?",dica:"Ex.: cliquei em “Ver unidades” e a lista não carregou.",vaiCom:"Este relato vai com o endereço desta página:",enviar:"Enviar relato",enviado:"Relato enviado. Obrigado!",depois:e=>`A equipe do Futuro+ vai olhar o que aconteceu na página ${e}.`},sugestao:{rotulo:"Qual é a sua ideia?",dica:"Ex.: poder filtrar os cursos por período.",vaiCom:"Esta sugestão vai com o endereço desta página:",enviar:"Enviar sugestão",enviado:"Sugestão enviada. Obrigado!",depois:e=>`A equipe do Futuro+ vai ler a sua ideia para a página ${e}.`}};function Ee(e=window.location){return`${e.pathname.split("/").pop()||"index.html"}${e.search}${e.hash}`}function Wt(e=document.title){return(String(e||"").split("|").map(o=>o.trim()).filter(o=>o&&o!=="Futuro+")[0]||"Início").replace(/: cursos, endereço e avaliações$/,"").replace(/\s+—\s+/g," · ").slice(0,120)}function Xt(e=navigator,t=window){const o=e.userAgent||"",a=/iPad/.test(o)||/Macintosh/.test(o)&&(e.maxTouchPoints||0)>1,i=!a&&/Mobi|iPhone|iPod|Android.+Mobile/i.test(o),s=a||!i&&/Android|Tablet/i.test(o);let l="";/iPhone|iPod/.test(o)||a?l="iOS":/Android/.test(o)?l="Android":/Windows/.test(o)?l="Windows":/CrOS/.test(o)?l="ChromeOS":/Macintosh|Mac OS X/.test(o)?l="Mac":/Linux/.test(o)&&(l="Linux");let c="";return/Edg(A|iOS)?\//.test(o)?c="Edge":/OPR\/|Opera/.test(o)?c="Opera":/SamsungBrowser/.test(o)?c="Samsung Internet":/Firefox\/|FxiOS/.test(o)?c="Firefox":/Chrome\/|CriOS/.test(o)?c="Chrome":/Safari\//.test(o)&&(c="Safari"),{tipo:i?"Celular":s?"Tablet":"Computador",sistema:l,navegador:c,largura:Math.round(t.innerWidth)||void 0,altura:Math.round(t.innerHeight)||void 0}}const w={tipo:null,texto:""};let f=null;function Gt(){document.querySelector(".menu-panel.aberto")?.classList.remove("aberto"),document.querySelector(".menu-overlay.ativo")?.classList.remove("ativo")}function Pe(){return`
        <div class="relato-cabecalho">
            <span class="relato-cabecalho-icone" aria-hidden="true"></span>
            <div>
                <h2 id="relato-titulo">Relatar problema ou sugestão</h2>
                <p>A equipe do Futuro+ lê tudo o que chega por aqui.</p>
            </div>
            <button type="button" class="relato-fechar" data-fechar aria-label="Fechar">&times;</button>
        </div>`}function Kt(){const e=(t,o,a)=>`
        <label class="relato-tipo relato-tipo--${t}">
            <input type="radio" name="relato-tipo" value="${t}">
            <span class="relato-tipo-icone">${H[t]}</span>
            <span><strong>${o}</strong><small>${a}</small></span>
        </label>`;return`${Pe()}
        <form class="relato-form" novalidate>
            <div class="relato-corpo">
                <fieldset class="relato-grupo">
                    <legend class="relato-legenda">O que você quer enviar?</legend>
                    <div class="relato-tipos">
                        ${e("problema","Problema","Algo não funciona ou está errado")}
                        ${e("sugestao","Sugestão","Uma ideia para melhorar o site")}
                    </div>
                </fieldset>
                <div class="relato-campo">
                    <label class="relato-legenda" for="relato-texto"></label>
                    <textarea id="relato-texto" rows="4" maxlength="${De}"></textarea>
                    <div class="relato-contador"></div>
                </div>
                <div class="relato-pagina">
                    <span class="relato-pagina-icone">${H.pino}</span>
                    <div>
                        <strong><span class="relato-vai-com"></span> <span class="relato-pagina-nome"></span></strong>
                        <span class="relato-endereco"></span>
                        <small class="relato-junto"></small>
                    </div>
                </div>
                <p class="relato-erro" role="alert" hidden></p>
            </div>
            <div class="relato-rodape">
                <button type="button" class="relato-btn relato-btn--secundario" data-fechar>Cancelar</button>
                <button type="submit" class="relato-btn relato-btn--primario"></button>
            </div>
        </form>`}function Qt(){return`${Pe()}
        <div class="relato-corpo relato-convite">
            <p>Para mandar um problema ou uma sugestão, entre na sua conta. Assim a equipe sabe quem mandou e consegue entender melhor o que aconteceu.</p>
        </div>
        <div class="relato-rodape">
            <a class="relato-btn relato-btn--secundario" href="cadastro.html">Criar conta</a>
            <a class="relato-btn relato-btn--primario" href="login.html">Entrar</a>
        </div>`}function Zt(e){return`
        <div class="relato-enviado">
            <span class="relato-enviado-icone">${H.certo}</span>
            <h2 id="relato-titulo" tabindex="-1">${J[e].enviado}</h2>
            <p class="relato-enviado-texto"></p>
        </div>
        <div class="relato-rodape">
            <button type="button" class="relato-btn relato-btn--primario" data-fechar>Fechar</button>
        </div>`}function Yt(e){return[...e.querySelectorAll("a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled])")].filter(t=>t.offsetParent!==null||t.type==="radio")}function Ve(){if(!f||f.enviando)return;const{fundo:e,quemAbriu:t}=f;f=null,e.remove(),document.body.classList.remove("relato-aberto"),document.removeEventListener("keydown",ze,!0),t?.isConnected&&t.focus()}function ze(e){if(!f)return;if(e.key==="Escape"){e.preventDefault(),e.stopPropagation(),Ve();return}if(e.key!=="Tab")return;const t=!!f.caixa.querySelector('input[name="relato-tipo"]:checked'),o=Yt(f.caixa).filter(s=>s.type!=="radio"||s.checked||!t&&s.value==="problema");if(!o.length)return;const a=o[0],i=o.at(-1);e.shiftKey&&document.activeElement===a?(e.preventDefault(),i.focus()):!e.shiftKey&&document.activeElement===i?(e.preventDefault(),a.focus()):f.caixa.contains(document.activeElement)||(e.preventDefault(),a.focus())}function D(e){const t=f?.caixa.querySelector(".relato-erro");t&&(t.textContent=e,t.hidden=!e)}function Y(){const{caixa:e}=f,t=J[w.tipo]||J.nenhum;e.querySelector('label[for="relato-texto"]').textContent=t.rotulo,e.querySelector("#relato-texto").placeholder=t.dica,e.querySelector(".relato-vai-com").textContent=t.vaiCom,e.querySelector('button[type="submit"]').textContent=t.enviar}function Se(){const e=f.caixa.querySelector("#relato-texto");f.caixa.querySelector(".relato-contador").textContent=`${e.value.length}/${De}`}function eo(e){const t=e.querySelector("#relato-texto"),o=Xt(),a=Wt();e.querySelector(".relato-pagina-nome").textContent=a,e.querySelector(".relato-endereco").textContent=`${location.host}/${Ee()}`;const i=[o.tipo.toLowerCase(),o.navegador].filter(Boolean).join(", ");e.querySelector(".relato-junto").textContent=`Vão junto também o seu nome e o tipo de aparelho (${i}), para a equipe ver a página do mesmo jeito que você.`,e.querySelectorAll('input[name="relato-tipo"]').forEach(s=>{s.checked=s.value===w.tipo,s.addEventListener("change",()=>{w.tipo=s.value,D(""),Y()})}),t.value=w.texto,t.addEventListener("input",()=>{w.texto=t.value,t.value.trim().length>=Z&&D(""),Se()}),Y(),Se(),e.querySelector(".relato-form").addEventListener("submit",async s=>{if(s.preventDefault(),f?.enviando)return;if(!w.tipo){D("Escolha se é um problema ou uma sugestão."),e.querySelector('input[name="relato-tipo"]').focus();return}if(t.value.trim().length<Z){D(`Escreva um pouco mais (pelo menos ${Z} caracteres).`),t.focus();return}const l=e.querySelector('button[type="submit"]'),c=w.tipo;f.enviando=!0,l.disabled=!0,l.setAttribute("aria-busy","true"),l.textContent="Enviando…",D("");try{await Jt({tipo:c,texto:t.value.trim(),pagina:Ee(),paginaTitulo:a,aparelho:o}),w.tipo=null,w.texto="",f.enviando=!1,e.innerHTML=Zt(c),e.querySelector(".relato-enviado-texto").textContent=J[c].depois(a),e.querySelector("#relato-titulo").focus()}catch(d){f.enviando=!1,l.disabled=!1,l.removeAttribute("aria-busy"),Y(),D(d?.message||"Não deu para mandar agora. Tente de novo em alguns minutos.")}})}async function He(e=null,t=document.activeElement){if(f)return;Gt(),e&&(w.tipo=e);const o=document.createElement("div");o.className="relato-fundo",o.innerHTML='<div class="relato-caixa" role="dialog" aria-modal="true" aria-labelledby="relato-titulo"></div>';const a=o.querySelector(".relato-caixa");f={fundo:o,caixa:a,quemAbriu:t,enviando:!1};const i=await Ut().catch(()=>!1);if(!f||f.fundo!==o)return;a.innerHTML=i?Kt():Qt(),i&&eo(a),o.addEventListener("pointerdown",l=>{f&&(f.comecouFora=l.target===o)}),o.addEventListener("click",l=>{(l.target.closest("[data-fechar]")||l.target===o&&f?.comecouFora)&&Ve()}),document.addEventListener("keydown",ze,!0),document.body.appendChild(o),document.body.classList.add("relato-aberto"),(i?a.querySelector(w.tipo?"#relato-texto":'input[name="relato-tipo"]'):a.querySelector(".relato-btn--primario"))?.focus()}function to(){const e=document.querySelector('.menu-navegacao .menu-item[href="perfil.html"]');if(!e||document.querySelector(".menu-item--relatar"))return;e.insertAdjacentHTML("afterend",`
        <span class="menu-secao">Ajuda</span>
        <button type="button" class="menu-item menu-item--relatar">Relatar problema ou sugestão</button>`);const t=document.querySelector(".menu-item--relatar");t.addEventListener("click",()=>He(null,t))}function oo(){const e=document.querySelector(".main");!e||e.querySelector(".relato-faixa")||(e.insertAdjacentHTML("beforeend",`
        <section class="relato-faixa" aria-labelledby="relato-faixa-titulo">
            <span class="relato-faixa-icone" aria-hidden="true"></span>
            <div class="relato-faixa-texto">
                <h2 class="relato-faixa-titulo" id="relato-faixa-titulo">Viu algo errado nesta página ou tem uma ideia?</h2>
                <p>Conte para a equipe do Futuro+. O relato já vai com o endereço desta página.</p>
            </div>
            <div class="relato-faixa-acoes">
                <button type="button" class="relato-faixa-btn" data-relato="problema">${H.problema}Relatar problema</button>
                <button type="button" class="relato-faixa-btn relato-faixa-btn--sugestao" data-relato="sugestao">${H.sugestao}Dar sugestão</button>
            </div>
        </section>`),e.querySelectorAll(".relato-faixa [data-relato]").forEach(t=>{t.addEventListener("click",()=>He(t.dataset.relato,t))}))}function ao(){to(),oo()}lt();ao();document.addEventListener("DOMContentLoaded",()=>{"serviceWorker"in navigator&&navigator.serviceWorker.getRegistrations().then(n=>{for(let r of n)r.unregister()});function e(n){return(n||"?").trim().split(/\s+/).filter(Boolean).slice(0,2).map(u=>u[0].toUpperCase()).join("")||"?"}let t=async()=>{};function o(n,r=""){const u=document.getElementById("saudacao");u&&(n==="visitante"?u.innerHTML='Boas-vindas ao <span class="marca-futuro">Futuro<span class="marca-mais">+</span><span class="marca-exclamacao">!</span></span>':u.textContent=r?`Olá, ${r} 👋`:"Olá! 👋",document.body.dataset.sessao=n)}Ce(S,async n=>{const r=document.getElementById("avatar-menu"),u=document.getElementById("avatar-iniciais"),p=document.getElementById("nav-auth"),m=document.getElementById("menu-nav-auth"),L=document.getElementById("notif-menu");if(n){if(console.log("Usuário logado UID:",n.uid),!await ht(n))return;let _="",K="";try{const F=O(T,"usuarios",n.uid),be=await we(F);if(be.exists()){const C=be.data();console.log("Dados encontrados no Firestore:",C),C.exclusao&&(await z(F,{exclusao:nt()},{merge:!0}),alert("Você tinha pedido para excluir sua conta. Como você entrou de novo, esse pedido foi cancelado e sua conta continua normal.")),pt(C).catch(q=>console.error("Erro ao checar termos:",q)),It(C).catch(q=>console.error("Erro ao checar notificações:",q)),Pt(n.uid,C).then(q=>{t=q}).catch(q=>console.error("Erro ao carregar o sino de notificações:",q)),_=[C.nome,C.sobrenome].filter(Boolean).join(" ").trim(),K=String(C.nome||"").trim(),K||console.warn("O campo 'nome' não existe no documento do Firestore."),C.admin===!0&&document.querySelectorAll(".menu-admin-area").forEach(q=>{q.hidden=!1}),ge(C.permissoes?.localizacaoChatbot?.concedida===!0)}else console.warn("Nenhum documento encontrado na coleção 'usuarios' para este UID.")}catch(F){console.error("Erro ao buscar dados no Firestore:",F)}o("logado",K),u&&(u.textContent=e(_||n.email)),r&&(r.hidden=!1),L&&(L.hidden=!1),p&&(p.hidden=!0),m&&(m.hidden=!0),E()}else console.log("Nenhum usuário logado. Modo visitante ativado."),o("visitante"),At().catch(y=>console.error("Erro ao checar notificações:",y)),Vt().then(y=>{t=y}).catch(y=>console.error("Erro ao carregar o sino de notificações:",y)),r&&(r.hidden=!0),L&&(L.hidden=!1),p&&(p.hidden=!1),m&&(m.hidden=!1),s(),d(),$()});const a=document.getElementById("avatar-botao"),i=document.getElementById("avatar-dropdown");function s(){!i||i.hidden||(i.hidden=!0,a?.setAttribute("aria-expanded","false"))}a&&i&&(a.addEventListener("click",n=>{n.stopPropagation(),d(),document.getElementById("tour-dica-balao")?.remove();const r=i.hidden;i.hidden=!r,a.setAttribute("aria-expanded",String(r))}),document.addEventListener("click",n=>{!i.hidden&&!n.target.closest("#avatar-menu")&&s()}),document.addEventListener("keydown",n=>{n.key==="Escape"&&s()}));const l=document.getElementById("notif-botao"),c=document.getElementById("notif-dropdown");function d(){!c||c.hidden||(c.hidden=!0,l?.setAttribute("aria-expanded","false"))}l&&c&&(l.addEventListener("click",n=>{n.stopPropagation(),s(),document.getElementById("tour-dica-balao")?.remove();const r=c.hidden;c.hidden=!r,l.setAttribute("aria-expanded",String(r)),r&&t()}),document.addEventListener("click",n=>{!c.hidden&&!n.target.closest("#notif-menu")&&d()}),document.addEventListener("keydown",n=>{n.key==="Escape"&&d()})),jt({pausar:()=>window.__tourAtivo===!0});async function h(){if(document.getElementById("card-vocacional")){const{iniciarTourBoasVindas:p}=await ve(async()=>{const{iniciarTourBoasVindas:m}=await import("./tour-boas-vindas-5V4GgV3T.js");return{iniciarTourBoasVindas:m}},__vite__mapDeps([0,1]),import.meta.url);p({forcar:!0});return}const{iniciarTourDaPagina:n,temTourNaPagina:r}=await ve(async()=>{const{iniciarTourDaPagina:p,temTourNaPagina:m}=await import("./tour-paginas-Dgu04KcE.js");return{iniciarTourDaPagina:p,temTourNaPagina:m}},__vite__mapDeps([2,1]),import.meta.url);!await n({forcar:!0})&&!r()&&(window.location.href="index.html?tour=1")}document.getElementById("btn-repetir-tour")?.addEventListener("click",h),document.getElementById("btn-tour-menu")?.addEventListener("click",()=>{M?.classList.contains("aberto")&&N(),h()});const I="futuroplus_tour_dica_fechada",x=[document.getElementById("btn-repetir-tour"),document.getElementById("btn-tour-menu")].filter(Boolean);let A=!1;function b(){try{return localStorage.getItem(I)==="1"}catch{return!1}}function E(){x.forEach(n=>n.classList.remove("tour-cta-destaque"))}function $(){if(b()||(x.forEach(m=>m.classList.add("tour-cta-destaque")),A))return;A=!0;const n=document.getElementById("btn-repetir-tour");if(!n||window.__tourAtivo||document.getElementById("tour-dica-balao"))return;const r=document.createElement("div");r.id="tour-dica-balao",r.className="tour-dica-balao",r.innerHTML='Clique em mim 😎 <span class="tour-dica-fechar" role="button" tabindex="0" aria-label="Fechar">×</span>',n.appendChild(r);const u=m=>{m.stopPropagation(),r.remove();try{localStorage.setItem(I,"1")}catch{}E()},p=r.querySelector(".tour-dica-fechar");p.addEventListener("click",u),p.addEventListener("keydown",m=>{(m.key==="Enter"||m.key===" ")&&u(m)}),n.addEventListener("click",()=>r.remove(),{once:!0}),setTimeout(()=>r.remove(),8e3)}const V=document.querySelector(".hamburger"),M=document.querySelector(".menu-panel"),k=document.createElement("div");k.classList.add("menu-overlay"),document.body.appendChild(k);function N(){M&&M.classList.toggle("aberto"),k&&k.classList.toggle("ativo")}V&&k&&(V.addEventListener("click",N),k.addEventListener("click",N),document.addEventListener("keydown",n=>{n.key==="Escape"&&M?.classList.contains("aberto")&&N()}));const g=window.matchMedia("(min-width: 1024px)"),oe=()=>{g.matches&&(M?.classList.remove("aberto"),k?.classList.remove("ativo"))};g.addEventListener("change",oe),oe();const R=document.getElementById("busca-topo");if(R){let n=function(){const r=R.value.trim();if(!r)return;const u=document.getElementById("busca-cursos");u?(u.value=r,u.dispatchEvent(new Event("input")),u.scrollIntoView({behavior:"smooth",block:"center"})):window.location.href=`instituicoes.html?curso=${encodeURIComponent(r)}`};R.addEventListener("keydown",r=>{r.key==="Enter"&&n()}),R.parentElement.querySelector("svg")?.addEventListener("click",n)}const ae=document.getElementById("logout-btn");ae&&ae.addEventListener("click",async()=>{try{Fe(),await te(S),window.location.href="login.html"}catch(n){console.error("Erro ao fazer logout:",n),alert("Não foi possível encerrar a sessão. Tente novamente.")}});const ne=document.getElementById("chatbot-toggle"),re=document.getElementById("chatbot-window"),ie=document.getElementById("close-chat"),j=document.getElementById("chat-input"),se=document.getElementById("send-chat"),v=document.getElementById("chat-messages"),G="futuroplus_chat_historico",Re=60;function ce(){try{return JSON.parse(sessionStorage.getItem(G))||[]}catch{return[]}}function je(n){try{sessionStorage.setItem(G,JSON.stringify(n.slice(-Re)))}catch{}}function Fe(){try{sessionStorage.removeItem(G)}catch{}}const le=()=>{re&&re.classList.toggle("oculta")};ne&&ne.addEventListener("click",le),ie&&ie.addEventListener("click",le);function Ue(n){return n.replace(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g,"$2").replace(/^#{1,6}\s+/gm,"").replace(/\*\*(.*?)\*\*/g,"$1").replace(/\*(.*?)\*/g,"$1").replace(/`([^`]+)`/g,"$1")}function Je(n,r){r.split(/(https?:\/\/[^\s<>"')\]]+)/g).forEach((p,m)=>{if(m%2===0){p&&n.appendChild(document.createTextNode(p));return}const[,L,y]=p.match(/^(.*?)([.,;:!?]*)$/),_=document.createElement("a");_.href=L,_.textContent=L,_.target="_blank",_.rel="noopener noreferrer",n.appendChild(_),y&&n.appendChild(document.createTextNode(y))})}function B(n,r,{salvarNoHistorico:u=!0}={}){if(!n.trim()||!v)return;const p=document.createElement("div");if(p.classList.add("msg",r),r==="bot"?Je(p,Ue(n)):p.textContent=n,v.appendChild(p),v.scrollTop=v.scrollHeight,u){const m=ce();m.push({texto:n,remetente:r}),je(m)}}(function(){const r=ce();!r.length||!v||(v.innerHTML="",r.forEach(({texto:u,remetente:p})=>B(u,p,{salvarNoHistorico:!1})))})();const We=["https://www.vestibulinhoetec.com.br","https://www.vestibularfatec.com.br"];function Xe(n){try{const r=new URL(n);return We.some(u=>r.origin===new URL(u).origin)}catch{return!1}}function de(n){if(!v||!Array.isArray(n)||!n.length)return;const r=document.createElement("div");r.className="chat-links-site",n.forEach(({texto:u,url:p})=>{if(typeof p!="string")return;const m=/^[a-z0-9-]+\.html(\?[^\s<>"']*)?$/i.test(p),L=!m&&Xe(p);if(!m&&!L)return;const y=document.createElement("a");y.className="chat-link-site",y.href=p,L&&(y.target="_blank",y.rel="noopener noreferrer"),y.textContent=`${u} →`,r.appendChild(y)}),r.children.length&&(v.appendChild(r),v.scrollTop=v.scrollHeight)}function Ge(){if(!v)return;const n=document.createElement("div");n.classList.add("msg","bot"),n.textContent="Digitando...",n.id="typing-indicator",v.appendChild(n),v.scrollTop=v.scrollHeight}function ue(){document.getElementById("typing-indicator")?.remove()}const Ke=location.hostname==="localhost"||location.hostname==="127.0.0.1"?"http://127.0.0.1:5001/futuroplus-bce54/southamerica-east1/chat_bot":"https://southamerica-east1-futuroplus-bce54.cloudfunctions.net/chat_bot";async function me(n){B(n,"user");const r=S.currentUser;if(!r){B("Opa, essa parte eu só consigo fazer com você logado 😊 Entra na sua conta rapidinho que te ajudo na hora!","bot"),de([{texto:"Entrar na conta",url:"login.html"}]);return}Ge();try{const u=await r.getIdToken(),m=await(await fetch(Ke,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+u},body:JSON.stringify({mensagem:n})})).json();ue(),B(m.resposta||m.erro||"Erro ao obter resposta.","bot"),de(m.links),Array.isArray(m.acoes)&&m.acoes.includes("pedir_permissao_localizacao")&&Qe()}catch(u){console.error("Erro ao chamar o chatbot:",u),ue(),B("Não consegui me conectar agora. Tente novamente.","bot")}}const pe=()=>{const n=j.value.trim();n&&(j.value="",me(n))};async function fe(n){const r=S.currentUser;if(!r)return!1;try{return await z(O(T,"usuarios",r.uid),{permissoes:{localizacaoChatbot:{concedida:n,atualizadoEm:new Date().toISOString()}}},{merge:!0}),ge(n),!0}catch(u){return console.error("Erro ao salvar a permissão de localização:",u),B("Não consegui salvar sua escolha agora. Tente novamente.","bot"),!1}}function Qe(){if(!v||document.getElementById("cartao-permissao-localizacao"))return;const n=document.createElement("div");n.id="cartao-permissao-localizacao",n.className="msg bot cartao-permissao",n.innerHTML=`
            <p><strong>📍 Usar a localização do seu perfil?</strong></p>
            <p>O assistente usa só a distância até as unidades. Seu endereço não aparece na conversa, e você pode desativar quando quiser.</p>
            <div class="cartao-permissao-botoes">
                <button type="button" class="btn-permitir">Permitir</button>
                <button type="button" class="btn-agora-nao">Agora não</button>
            </div>
        `,n.querySelector(".btn-permitir").addEventListener("click",async()=>{n.querySelectorAll("button").forEach(r=>{r.disabled=!0}),await fe(!0)?(n.remove(),me("Pode usar a localização do meu perfil.")):n.querySelectorAll("button").forEach(r=>{r.disabled=!1})}),n.querySelector(".btn-agora-nao").addEventListener("click",()=>{n.remove(),B("Tudo bem! Se preferir, me diga a sua cidade que eu procuro as unidades de lá.","bot")}),v.appendChild(n),v.scrollTop=v.scrollHeight}function ge(n){const r=document.getElementById("chat-permissao-localizacao");r&&(r.hidden=!n)}const he=document.getElementById("desativar-localizacao-chat");he&&he.addEventListener("click",async()=>{await fe(!1)&&B("Pronto, não vou mais usar a localização do seu perfil. Se quiser, é só me dizer uma cidade.","bot")}),se&&se.addEventListener("click",pe),j&&j.addEventListener("keypress",n=>{n.key==="Enter"&&pe()})});export{bt as I};

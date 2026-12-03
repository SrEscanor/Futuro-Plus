function J(e){const r=[];let t="",a=!1;for(let o=0;o<e.length;o++){const n=e[o];a?n==='"'?e[o+1]==='"'?(t+='"',o++):a=!1:t+=n:n==='"'?a=!0:n===";"?(r.push(t),t=""):t+=n}return r.push(t),r}function p(e){return String(e??"").replace(/[&<>"']/g,r=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[r])}function M(e){return e==null||e===""||e===!1?!0:Array.isArray(e)?e.length===0:typeof e=="object"?Object.values(e).every(M):!1}function I(e){return Array.isArray(e)?e.map(I):e&&typeof e=="object"?Object.keys(e).sort().reduce((r,t)=>(r[t]=I(e[t]),r),{}):e}function O(e,r){return JSON.stringify(I(e))===JSON.stringify(I(r))}function h(e){return Array.isArray(e)?e.map(h).filter(Boolean).join("; "):e&&typeof e=="object"?Object.entries(e).map(([r,t])=>{const a=h(t);return a?t&&typeof t=="object"?`${r}: ${a}`:a:""}).filter(Boolean).join(" · "):typeof e=="boolean"?e?"sim":"não":String(e??"")}function V({zona:e,botao:r,input:t,aoReceber:a}){const o=document.getElementById(e),n=document.getElementById(t);document.getElementById(r).addEventListener("click",()=>n.click()),n.addEventListener("change",s=>{const c=s.target.files[0];s.target.value="",c&&a(c)}),["dragenter","dragover"].forEach(s=>o.addEventListener(s,c=>{c.preventDefault(),o.classList.add("zona-arquivo--sobre")})),["dragleave","drop"].forEach(s=>o.addEventListener(s,c=>{c.preventDefault(),o.classList.remove("zona-arquivo--sobre")})),o.addEventListener("drop",s=>{const c=s.dataTransfer?.files?.[0];c&&a(c)})}function P(e,r){const t={novos:[],preencher:[],substituir:[],iguais:0};return e.forEach(({id:a,nome:o,dados:n})=>{const s=r.get(a);if(!s){t.novos.push({id:a,nome:o,dados:n});return}let c=!1;Object.keys(n).forEach(l=>{const d=n[l];if(M(d))return;const f=s[l];if(O(f,d))return;c=!0;const g={id:a,nome:o,campo:l,novo:d};M(f)?t.preencher.push(g):t.substituir.push({...g,atual:f,manual:(s.camposEditados||[]).includes(l)})}),c||(t.iguais+=1)}),t}function F(e,r,t){const a=new Map,o=n=>(a.has(n)||a.set(n,{}),a.get(n));return e.novos.forEach(({id:n,dados:s})=>a.set(n,{...s})),e.preencher.forEach(n=>{o(n.id)[n.campo]=n.novo}),e.substituir.forEach(n=>{if(r.has(`${n.id}:${n.campo}`))return;const s=o(n.id);if(s[n.campo]=n.novo,n.manual){const c=s.camposEditados||[...t.get(n.id)?.camposEditados||[]];s.camposEditados=c.filter(l=>l!==n.campo),s.editadoManualmente=s.camposEditados.length>0}}),a}function H(){let e=document.getElementById("modal-previa");return e||(e=document.createElement("div"),e.id="modal-previa",e.className="modal-overlay",e.innerHTML=`
        <div class="modal modal--largo" role="dialog" aria-modal="true" aria-labelledby="previa-titulo">
            <div class="modal-cabecalho">
                <div>
                    <h2 id="previa-titulo">Revisar antes de importar</h2>
                    <p class="previa-arquivo" id="previa-arquivo"></p>
                </div>
                <button type="button" id="btn-fechar-previa" class="btn-fechar-modal" aria-label="Cancelar">&times;</button>
            </div>

            <div class="modal-corpo">
                <div class="previa-resumo" id="previa-resumo"></div>

                <section class="previa-secao" id="previa-substituir" hidden>
                    <div class="previa-secao-topo">
                        <div>
                            <h3>Informações que seriam substituídas</h3>
                            <p id="previa-substituir-texto"></p>
                        </div>
                        <div class="previa-atalhos">
                            <button type="button" class="btn-link" id="btn-previa-todos">Marcar todos</button>
                            <button type="button" class="btn-link" id="btn-previa-nenhum">Desmarcar todos</button>
                            <button type="button" class="btn-link" id="btn-previa-manter-meus" hidden>Manter os que editei à mão</button>
                        </div>
                    </div>
                    <div id="previa-lista-substituir"></div>
                </section>

                <details class="previa-secao previa-detalhes" id="previa-novos" hidden>
                    <summary></summary>
                    <ul class="previa-lista-simples"></ul>
                </details>

                <details class="previa-secao previa-detalhes" id="previa-preencher" hidden>
                    <summary></summary>
                    <ul class="previa-lista-simples"></ul>
                </details>

                <p class="previa-nada" id="previa-nada" hidden>O arquivo não traz nada diferente do que já está
                    gravado. Não há o que importar.</p>
            </div>

            <div class="modal-rodape">
                <span class="previa-contagem" id="previa-contagem"></span>
                <button type="button" id="btn-cancelar-previa" class="btn btn-secundario">Cancelar</button>
                <button type="button" id="btn-aplicar-previa" class="btn btn-primario">Importar</button>
            </div>
        </div>`,document.body.appendChild(e),e)}function N(e,r){if(!Array.isArray(e)||!Array.isArray(r))return"";const t=r.filter(n=>!e.some(s=>O(n,s))),a=e.filter(n=>!r.some(s=>O(n,s)));if(!t.length&&!a.length)return"";const o=(n,s,c)=>s.length?`<span class="${c}"><strong>${n} (${s.length}):</strong> ${p(s.map(h).join("; "))}</span>`:"";return`<div class="previa-diferenca">
        ${o("Entram",t,"previa-entra")}
        ${o("Saem",a,"previa-sai")}
    </div>`}function Z(e,{descricao:r,rotulos:t={},termos:a}){return new Promise(o=>{const n=H(),s=document.getElementById("previa-lista-substituir"),c=document.getElementById("btn-aplicar-previa"),l=i=>t[i]||i,d=e.substituir.length,f=e.substituir.filter(i=>i.manual).length,g=e.novos.length+e.preencher.length+d>0;document.getElementById("previa-arquivo").textContent=r,document.getElementById("previa-resumo").innerHTML=[[e.novos.length,a.novos,"entram por inteiro","novo"],[e.preencher.length,"campo(s) vazio(s)","serão preenchidos","preencher"],[d,"informação(ões) diferente(s)","você escolhe abaixo","substituir"],[e.iguais,a.iguais,"nada muda","igual"]].map(([i,u,m,z])=>`
            <div class="previa-numero previa-numero--${z}${i?"":" previa-numero--zero"}">
                <strong>${i}</strong>
                <span>${u}</span>
                <small>${m}</small>
            </div>`).join(""),document.getElementById("previa-substituir").hidden=!d,document.getElementById("previa-substituir-texto").textContent="Estes campos já têm um valor no Futuro+ e o arquivo traz outro. Marcado: o valor do arquivo entra no lugar. Desmarcado: fica como está hoje."+(f?` ${f} deles foram editados à mão aqui no painel.`:""),document.getElementById("btn-previa-manter-meus").hidden=!f;const y=new Map;e.substituir.forEach((i,u)=>{y.has(i.id)||y.set(i.id,{nome:i.nome,campos:[]}),y.get(i.id).campos.push({...i,indice:u})}),s.innerHTML=[...y.values()].map(i=>`
            <div class="previa-curso">
                <div class="previa-curso-nome">${p(i.nome)}</div>
                ${i.campos.map(u=>`
                <label class="previa-item">
                    <input type="checkbox" data-indice="${u.indice}" ${u.manual?"data-manual":""} checked>
                    <div class="previa-item-corpo">
                        <div class="previa-campo">
                            ${p(l(u.campo))}
                            ${u.manual?'<span class="previa-selo-manual">editado à mão</span>':""}
                        </div>
                        ${N(u.atual,u.novo)}
                        <div class="previa-valores">
                            <div class="previa-valor">
                                <span class="previa-rotulo">Hoje no Futuro+</span>
                                ${p(h(u.atual))}
                            </div>
                            <div class="previa-valor previa-valor--novo">
                                <span class="previa-rotulo">No arquivo</span>
                                ${p(h(u.novo))}
                            </div>
                        </div>
                    </div>
                </label>`).join("")}
            </div>`).join("");const $=document.getElementById("previa-novos");$.hidden=!e.novos.length,$.open=!1,$.querySelector("summary").textContent=`Ver: ${e.novos.length} ${a.novos}`,$.querySelector("ul").innerHTML=e.novos.map(i=>`<li>${p(i.nome)}</li>`).join("");const E=document.getElementById("previa-preencher");E.hidden=!e.preencher.length,E.open=!1,E.querySelector("summary").textContent=`Ver: ${e.preencher.length} campo(s) vazio(s) que serão preenchidos`,E.querySelector("ul").innerHTML=e.preencher.map(i=>{const u=h(i.novo);return`<li><strong>${p(i.nome)}</strong> · ${p(l(i.campo))}:
                ${p(u.slice(0,140))}${u.length>140?"…":""}</li>`}).join(""),document.getElementById("previa-nada").hidden=g;const k=()=>[...s.querySelectorAll('input[type="checkbox"]')],B=()=>{const i=k().filter(m=>m.checked).length,u=[];e.novos.length&&u.push(`${e.novos.length} novo(s)`),e.preencher.length&&u.push(`${e.preencher.length} preenchido(s)`),d&&u.push(`${i} de ${d} substituição(ões)`),document.getElementById("previa-contagem").textContent=u.join(" · "),c.disabled=e.novos.length+e.preencher.length+i===0,g?i?c.textContent=`Importar e substituir ${i}`:c.textContent="Importar sem substituir nada":c.textContent="Nada a importar"},L=i=>{k().forEach(u=>{u.checked=i(u)}),B()},S=new AbortController,v=(i,u,m)=>document.getElementById(i).addEventListener(u,m,{signal:S.signal}),x=i=>{n.classList.remove("aberto"),S.abort(),o(i)};s.addEventListener("change",B,{signal:S.signal}),v("btn-previa-todos","click",()=>L(()=>!0)),v("btn-previa-nenhum","click",()=>L(()=>!1)),v("btn-previa-manter-meus","click",()=>L(i=>!("manual"in i.dataset))),v("btn-cancelar-previa","click",()=>x(null)),v("btn-fechar-previa","click",()=>x(null)),v("btn-aplicar-previa","click",()=>{const i=new Set;k().forEach(u=>{if(u.checked)return;const m=e.substituir[Number(u.dataset.indice)];i.add(`${m.id}:${m.campo}`)}),x(i)}),B(),n.classList.add("aberto"),n.querySelector(".modal-corpo").scrollTop=0})}const C=500;function j(e){return String(e??"").replace(/[&<>"']/g,r=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[r])}const Q=(e,r,t)=>`${e} ${e===1?r:t}`;function b(e){return e==null||e===""||e===!1?!0:Array.isArray(e)?e.length===0:typeof e=="object"?Object.values(e).every(b):!1}function q(e){return Array.isArray(e)?e.map(q):e&&typeof e=="object"?Object.fromEntries(Object.keys(e).sort().map(r=>[r,q(e[r])])):e}function D(e){return!e||typeof e!="object"||Array.isArray(e)?A(e):e.nome&&e.email?`${e.nome} (${e.email})`:String(e.nome||e.titulo||e.rede||e.email||e.url||A(e))}function A(e){return typeof e=="boolean"?e?"sim":"não":b(e)?"":Array.isArray(e)?e.map(D).filter(Boolean).join(", ").slice(0,C):typeof e=="object"?Object.entries(e).map(([r,t])=>b(t)?"":`${r}: ${D(t)}`).filter(Boolean).join("; ").slice(0,C):String(e).slice(0,C)}function R(e={},r={},{fora:t=[]}={}){return Object.entries(r).filter(([a])=>!t.includes(a)).filter(([a,o])=>!(b(o)&&b(e[a]))&&JSON.stringify(q(o))!==JSON.stringify(q(e[a]))).map(([a,o])=>({campo:a,antes:A(e[a]),depois:A(o)})).filter(a=>a.antes!==a.depois)}function T(e,r=180){const t=String(e??"").replace(/\s+/g," ").trim();return t.length<=r?t:`${t.slice(0,r-1).trimEnd()}…`}function w({campo:e,antes:r,depois:t},{rotulos:a={},enderecos:o={}}={}){const n=`<strong>${j(a[e]||e)}</strong>`;if(!r&&!t)return`<li>${n} mudou</li>`;if(o[e]){const c=o[e];let l=`trocad${c}`;r?t||(l=`tirad${c}`):l=`colocad${c}`;const d=/^https:\/\//i.test(t||"")?` <a href="${j(t)}" target="_blank" rel="noopener">abrir</a>`:"";return`<li>${n}: ${l}${d}</li>`}const s=(c,l)=>`<span class="${l}">${c?`“${j(T(c))}”`:"vazio"}</span>`;return`<li>${n}: ${s(r,"mudanca-antes")} → ${s(t,"mudanca-depois")}</li>`}function _(e,r){return e?.length?`<ul class="historico-mudancas">${e.map(t=>w(t,r)).join("")}</ul>`:""}function G(e,{um:r,varios:t}){return e?.length?`
        <details class="historico-cursos-importados">
            <summary>${e.length===1?r:t(e.length)}</summary>
            <p>${j(e.join(", "))}</p>
        </details>`:""}export{G as a,_ as b,Q as c,P as d,F as e,V as l,R as m,J as p,Z as r,M as v};

const r="https://vlibras.gov.br/app",o=`
    @media (min-width: 1024px) {
        #vlibras-access {
            top: var(--futuroplus-vlibras-topo, calc(50vh - 20px));
            right: var(--futuroplus-vlibras-direita, 10px);
        }
    }

    @media (max-width: 1023px) {
        #vlibras-access {
            top: auto;
            right: auto;
            bottom: 45px;
            left: 25px;
            flex-direction: row-reverse;
        }

        #vlibras-button {
            right: auto;
            left: 0;
        }
    }

    @media (max-width: 640px) {
        #vlibras-access {
            bottom: 35px;
        }
    }`;function a(){const e=document.getElementById("vlibras-access-wrapper")?.shadowRoot;if(!e||e.getElementById("futuroplus-posicao"))return!!e;const t=document.createElement("style");return t.id="futuroplus-posicao",t.textContent=o,e.appendChild(t),!0}function i(){if(document.getElementById("vlibras-carregador"))return;const e=()=>{const t=document.createElement("script");t.id="vlibras-carregador",t.src=`${r}/vlibras-plugin.js`,t.async=!0,t.onload=()=>{window.VLibras?.Widget&&new window.VLibras.Widget(r),a()||setTimeout(a,300)},t.onerror=()=>console.warn("Não deu para carregar o VLibras agora."),document.head.appendChild(t)};document.readyState==="complete"?setTimeout(e,0):window.addEventListener("load",e,{once:!0})}export{i as a};

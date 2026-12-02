// Botão "Relatar problema ou sugestão" de todas as páginas que têm o menu
// lateral (dashboard.js chama iniciarRelatos()), em dois lugares:
//
//   no menu   seção "Ajuda" logo depois de Perfil (no celular, dentro do ≡)
//   no fim    faixa "Viu algo errado nesta página ou tem uma ideia?" no fim
//             do conteúdo, com "Relatar problema" e "Dar sugestão"
//
// Os dois abrem o mesmo formulário: a pessoa escolhe problema ou sugestão,
// escreve e manda. O relato vai com o endereço exato da página (com a busca
// e a parte depois do #), o título dela, o nome da conta e o aparelho, e
// chega para os admins no painel Admin · Comunidade (filtro "Problemas e
// sugestões"), no sino do site e no push (functions/relatos.py). Só quem
// tem conta manda; visitante vê o convite para entrar.
//
// Os dados passam só por relatos-dados.js (o roteiro de teste troca esse
// arquivo por uma cópia de mentira).
import { enviarRelato, temConta } from './relatos-dados.js';

// os mesmos números de functions/relatos.py
const TEXTO_MINIMO = 10;
const TEXTO_MAXIMO = 1000;

const ICONES = {
    problema: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.2M12 17h.01"/></svg>',
    sugestao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg>',
    pino: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>',
    certo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
};

// textos que mudam com a escolha (sem escolha ainda: "nenhum")
const TEXTOS = {
    nenhum: {
        rotulo: 'O que você quer contar?',
        dica: 'Escolha acima se é um problema ou uma sugestão.',
        vaiCom: 'Este relato vai com o endereço desta página:',
        enviar: 'Enviar'
    },
    problema: {
        rotulo: 'O que aconteceu?',
        dica: 'Ex.: cliquei em “Ver unidades” e a lista não carregou.',
        vaiCom: 'Este relato vai com o endereço desta página:',
        enviar: 'Enviar relato',
        enviado: 'Relato enviado. Obrigado!',
        depois: (pagina) => `A equipe do Futuro+ vai olhar o que aconteceu na página ${pagina}.`
    },
    sugestao: {
        rotulo: 'Qual é a sua ideia?',
        dica: 'Ex.: poder filtrar os cursos por período.',
        vaiCom: 'Esta sugestão vai com o endereço desta página:',
        enviar: 'Enviar sugestão',
        enviado: 'Sugestão enviada. Obrigado!',
        depois: (pagina) => `A equipe do Futuro+ vai ler a sua ideia para a página ${pagina}.`
    }
};

// ========================================================
// O que vai junto com o relato
// ========================================================

// "cursos.html?eixo=gestao-e-negocios", com a parte depois do # (a página
// pode estar numa parte, como instituicao.html?u=12#duvidas)
export function enderecoDaPagina(local = window.location) {
    const arquivo = local.pathname.split('/').pop() || 'index.html';
    return `${arquivo}${local.search}${local.hash}`;
}

// "Cursos", "Etec Jorge Street", "Administração · Curso Técnico", o título
// da notícia...: o título da aba, sem o "Futuro+"
export function tituloDaPagina(titulo = document.title) {
    const partes = String(titulo || '').split('|').map((parte) => parte.trim()).filter((parte) => parte && parte !== 'Futuro+');
    return (partes[0] || 'Início')
        .replace(/: cursos, endereço e avaliações$/, '')
        .replace(/\s+—\s+/g, ' · ')
        .slice(0, 120);
}

// Celular, tablet ou computador, o sistema, o navegador e o tamanho da
// janela: com isso a equipe abre a página do mesmo jeito que a pessoa viu.
export function aparelhoAtual(nav = navigator, janela = window) {
    const ua = nav.userAgent || '';
    const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints || 0) > 1);
    const celular = !ipad && /Mobi|iPhone|iPod|Android.+Mobile/i.test(ua);
    const tablet = ipad || (!celular && /Android|Tablet/i.test(ua));
    let sistema = '';
    if (/iPhone|iPod/.test(ua) || ipad) sistema = 'iOS';
    else if (/Android/.test(ua)) sistema = 'Android';
    else if (/Windows/.test(ua)) sistema = 'Windows';
    else if (/CrOS/.test(ua)) sistema = 'ChromeOS';
    else if (/Macintosh|Mac OS X/.test(ua)) sistema = 'Mac';
    else if (/Linux/.test(ua)) sistema = 'Linux';
    // a ordem importa: Edge, Opera e Samsung também dizem "Chrome"
    let navegador = '';
    if (/Edg(A|iOS)?\//.test(ua)) navegador = 'Edge';
    else if (/OPR\/|Opera/.test(ua)) navegador = 'Opera';
    else if (/SamsungBrowser/.test(ua)) navegador = 'Samsung Internet';
    else if (/Firefox\/|FxiOS/.test(ua)) navegador = 'Firefox';
    else if (/Chrome\/|CriOS/.test(ua)) navegador = 'Chrome';
    else if (/Safari\//.test(ua)) navegador = 'Safari';
    return {
        tipo: celular ? 'Celular' : (tablet ? 'Tablet' : 'Computador'),
        sistema,
        navegador,
        largura: Math.round(janela.innerWidth) || undefined,
        altura: Math.round(janela.innerHeight) || undefined
    };
}

// ========================================================
// O formulário
// ========================================================

// o que a pessoa escreveu continua aqui se ela fechar sem mandar
const rascunho = { tipo: null, texto: '' };
let aberto = null;

function fecharMenuDoCelular() {
    document.querySelector('.menu-panel.aberto')?.classList.remove('aberto');
    document.querySelector('.menu-overlay.ativo')?.classList.remove('ativo');
}

function cabecalho() {
    return `
        <div class="relato-cabecalho">
            <span class="relato-cabecalho-icone" aria-hidden="true"></span>
            <div>
                <h2 id="relato-titulo">Relatar problema ou sugestão</h2>
                <p>A equipe do Futuro+ lê tudo o que chega por aqui.</p>
            </div>
            <button type="button" class="relato-fechar" data-fechar aria-label="Fechar">&times;</button>
        </div>`;
}

function htmlDoFormulario() {
    const tipo = (valor, titulo, texto) => `
        <label class="relato-tipo relato-tipo--${valor}">
            <input type="radio" name="relato-tipo" value="${valor}">
            <span class="relato-tipo-icone">${ICONES[valor]}</span>
            <span><strong>${titulo}</strong><small>${texto}</small></span>
        </label>`;
    return `${cabecalho()}
        <form class="relato-form" novalidate>
            <div class="relato-corpo">
                <fieldset class="relato-grupo">
                    <legend class="relato-legenda">O que você quer enviar?</legend>
                    <div class="relato-tipos">
                        ${tipo('problema', 'Problema', 'Algo não funciona ou está errado')}
                        ${tipo('sugestao', 'Sugestão', 'Uma ideia para melhorar o site')}
                    </div>
                </fieldset>
                <div class="relato-campo">
                    <label class="relato-legenda" for="relato-texto"></label>
                    <textarea id="relato-texto" rows="4" maxlength="${TEXTO_MAXIMO}"></textarea>
                    <div class="relato-contador"></div>
                </div>
                <div class="relato-pagina">
                    <span class="relato-pagina-icone">${ICONES.pino}</span>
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
        </form>`;
}

function htmlDoConvite() {
    return `${cabecalho()}
        <div class="relato-corpo relato-convite">
            <p>Para mandar um problema ou uma sugestão, entre na sua conta. Assim a equipe sabe quem mandou e consegue entender melhor o que aconteceu.</p>
        </div>
        <div class="relato-rodape">
            <a class="relato-btn relato-btn--secundario" href="cadastro.html">Criar conta</a>
            <a class="relato-btn relato-btn--primario" href="login.html">Entrar</a>
        </div>`;
}

function htmlDoEnviado(tipo) {
    return `
        <div class="relato-enviado">
            <span class="relato-enviado-icone">${ICONES.certo}</span>
            <h2 id="relato-titulo" tabindex="-1">${TEXTOS[tipo].enviado}</h2>
            <p class="relato-enviado-texto"></p>
        </div>
        <div class="relato-rodape">
            <button type="button" class="relato-btn relato-btn--primario" data-fechar>Fechar</button>
        </div>`;
}

function focaveis(caixa) {
    return [...caixa.querySelectorAll('a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled])')]
        .filter((el) => el.offsetParent !== null || el.type === 'radio');
}

function fechar() {
    if (!aberto || aberto.enviando) return;
    const { fundo, quemAbriu } = aberto;
    aberto = null;
    fundo.remove();
    document.body.classList.remove('relato-aberto');
    document.removeEventListener('keydown', aoTeclar, true);
    if (quemAbriu?.isConnected) quemAbriu.focus();
}

function aoTeclar(evento) {
    if (!aberto) return;
    if (evento.key === 'Escape') {
        evento.preventDefault();
        evento.stopPropagation();
        fechar();
        return;
    }
    if (evento.key !== 'Tab') return;
    // o Tab fica dando a volta dentro do formulário (do par de opções, só a
    // marcada entra na volta, ou a primeira se nenhuma estiver marcada)
    const algumaMarcada = Boolean(aberto.caixa.querySelector('input[name="relato-tipo"]:checked'));
    const lista = focaveis(aberto.caixa).filter((el) => el.type !== 'radio' || el.checked
        || (!algumaMarcada && el.value === 'problema'));
    if (!lista.length) return;
    const primeiro = lista[0];
    const ultimo = lista.at(-1);
    if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault();
        ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primeiro.focus();
    } else if (!aberto.caixa.contains(document.activeElement)) {
        evento.preventDefault();
        primeiro.focus();
    }
}

function mostrarErro(texto) {
    const erro = aberto?.caixa.querySelector('.relato-erro');
    if (!erro) return;
    erro.textContent = texto;
    erro.hidden = !texto;
}

// rótulo, dica, botão e o "vai com" acompanham a escolha
function desenharEscolha() {
    const { caixa } = aberto;
    const textos = TEXTOS[rascunho.tipo] || TEXTOS.nenhum;
    caixa.querySelector('label[for="relato-texto"]').textContent = textos.rotulo;
    caixa.querySelector('#relato-texto').placeholder = textos.dica;
    caixa.querySelector('.relato-vai-com').textContent = textos.vaiCom;
    caixa.querySelector('button[type="submit"]').textContent = textos.enviar;
}

function desenharContador() {
    const campo = aberto.caixa.querySelector('#relato-texto');
    aberto.caixa.querySelector('.relato-contador').textContent = `${campo.value.length}/${TEXTO_MAXIMO}`;
}

function prepararFormulario(caixa) {
    const campo = caixa.querySelector('#relato-texto');
    const aparelho = aparelhoAtual();
    const nomeDaPagina = tituloDaPagina();

    caixa.querySelector('.relato-pagina-nome').textContent = nomeDaPagina;
    caixa.querySelector('.relato-endereco').textContent = `${location.host}/${enderecoDaPagina()}`;
    const doAparelho = [aparelho.tipo.toLowerCase(), aparelho.navegador].filter(Boolean).join(', ');
    caixa.querySelector('.relato-junto').textContent = `Vão junto também o seu nome e o tipo de aparelho (${doAparelho}), `
        + 'para a equipe ver a página do mesmo jeito que você.';

    caixa.querySelectorAll('input[name="relato-tipo"]').forEach((opcao) => {
        opcao.checked = opcao.value === rascunho.tipo;
        opcao.addEventListener('change', () => {
            rascunho.tipo = opcao.value;
            mostrarErro('');
            desenharEscolha();
        });
    });
    campo.value = rascunho.texto;
    campo.addEventListener('input', () => {
        rascunho.texto = campo.value;
        if (campo.value.trim().length >= TEXTO_MINIMO) mostrarErro('');
        desenharContador();
    });
    desenharEscolha();
    desenharContador();

    caixa.querySelector('.relato-form').addEventListener('submit', async (evento) => {
        evento.preventDefault();
        if (aberto?.enviando) return;
        if (!rascunho.tipo) {
            mostrarErro('Escolha se é um problema ou uma sugestão.');
            caixa.querySelector('input[name="relato-tipo"]').focus();
            return;
        }
        if (campo.value.trim().length < TEXTO_MINIMO) {
            mostrarErro(`Escreva um pouco mais (pelo menos ${TEXTO_MINIMO} caracteres).`);
            campo.focus();
            return;
        }

        const botao = caixa.querySelector('button[type="submit"]');
        const tipo = rascunho.tipo;
        aberto.enviando = true;
        botao.disabled = true;
        botao.setAttribute('aria-busy', 'true');
        botao.textContent = 'Enviando…';
        mostrarErro('');
        try {
            await enviarRelato({
                tipo,
                texto: campo.value.trim(),
                pagina: enderecoDaPagina(),
                paginaTitulo: nomeDaPagina,
                aparelho
            });
            rascunho.tipo = null;
            rascunho.texto = '';
            aberto.enviando = false;
            caixa.innerHTML = htmlDoEnviado(tipo);
            caixa.querySelector('.relato-enviado-texto').textContent = TEXTOS[tipo].depois(nomeDaPagina);
            caixa.querySelector('#relato-titulo').focus();
        } catch (erro) {
            aberto.enviando = false;
            botao.disabled = false;
            botao.removeAttribute('aria-busy');
            desenharEscolha();
            mostrarErro(erro?.message || 'Não deu para mandar agora. Tente de novo em alguns minutos.');
        }
    });
}

// tipo: 'problema', 'sugestao' ou null (pelo menu: a pessoa escolhe).
// quemAbriu recebe o foco de volta quando o formulário fecha.
export async function abrirRelato(tipo = null, quemAbriu = document.activeElement) {
    if (aberto) return;
    fecharMenuDoCelular();
    if (tipo) rascunho.tipo = tipo;

    const fundo = document.createElement('div');
    fundo.className = 'relato-fundo';
    fundo.innerHTML = '<div class="relato-caixa" role="dialog" aria-modal="true" aria-labelledby="relato-titulo"></div>';
    const caixa = fundo.querySelector('.relato-caixa');
    aberto = { fundo, caixa, quemAbriu, enviando: false };

    const logado = await temConta().catch(() => false);
    if (!aberto || aberto.fundo !== fundo) return;
    caixa.innerHTML = logado ? htmlDoFormulario() : htmlDoConvite();
    if (logado) prepararFormulario(caixa);

    // Clique fora da caixa fecha (o que foi escrito fica guardado), mas só
    // se começou fora: arrastar para selecionar o texto e soltar fora não
    // conta.
    fundo.addEventListener('pointerdown', (evento) => {
        if (aberto) aberto.comecouFora = evento.target === fundo;
    });
    fundo.addEventListener('click', (evento) => {
        if (evento.target.closest('[data-fechar]') || (evento.target === fundo && aberto?.comecouFora)) fechar();
    });
    document.addEventListener('keydown', aoTeclar, true);
    document.body.appendChild(fundo);
    document.body.classList.add('relato-aberto');

    const primeiro = logado
        ? caixa.querySelector(rascunho.tipo ? '#relato-texto' : 'input[name="relato-tipo"]')
        : caixa.querySelector('.relato-btn--primario');
    primeiro?.focus();
}

// ========================================================
// O item do menu e a faixa do fim da página
// ========================================================

function colocarNoMenu() {
    const perfil = document.querySelector('.menu-navegacao .menu-item[href="perfil.html"]');
    if (!perfil || document.querySelector('.menu-item--relatar')) return;
    perfil.insertAdjacentHTML('afterend', `
        <span class="menu-secao">Ajuda</span>
        <button type="button" class="menu-item menu-item--relatar">Relatar problema ou sugestão</button>`);
    const botao = document.querySelector('.menu-item--relatar');
    botao.addEventListener('click', () => abrirRelato(null, botao));
}

function colocarNoFim() {
    const principal = document.querySelector('.main');
    if (!principal || principal.querySelector('.relato-faixa')) return;
    principal.insertAdjacentHTML('beforeend', `
        <section class="relato-faixa" aria-labelledby="relato-faixa-titulo">
            <span class="relato-faixa-icone" aria-hidden="true"></span>
            <div class="relato-faixa-texto">
                <h2 class="relato-faixa-titulo" id="relato-faixa-titulo">Viu algo errado nesta página ou tem uma ideia?</h2>
                <p>Conte para a equipe do Futuro+. O relato já vai com o endereço desta página.</p>
            </div>
            <div class="relato-faixa-acoes">
                <button type="button" class="relato-faixa-btn" data-relato="problema">${ICONES.problema}Relatar problema</button>
                <button type="button" class="relato-faixa-btn relato-faixa-btn--sugestao" data-relato="sugestao">${ICONES.sugestao}Dar sugestão</button>
            </div>
        </section>`);
    principal.querySelectorAll('.relato-faixa [data-relato]').forEach((botao) => {
        botao.addEventListener('click', () => abrirRelato(botao.dataset.relato, botao));
    });
}

export function iniciarRelatos() {
    colocarNoMenu();
    colocarNoFim();
}

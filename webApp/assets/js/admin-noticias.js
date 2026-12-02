// Painel Admin · Notícias: a fila do que a busca automática trouxe. O
// administrador aprova, recusa ou corrige, e só o que ele aprova aparece na
// página Notícias.
//
// Os dados chegam só por noticias-dados.js (os roteiros de teste trocam esse
// arquivo por uma cópia de mentira). Título, resumo, link e imagem vêm de
// sites de fora: passam por escapeHtml, linkSeguro e imagemSegura antes de
// entrar na página.
//
// A aba No site mostra também as notícias do Futuro+ (painel Notícias
// próprias), com o card azul: elas não têm os botões das de fora, porque
// tirar do site e editar são lá, onde fica o histórico delas. Toda notícia no
// site tem "Notificar", que abre o painel Notificações com ela escolhida,
// "Destacar", que põe ela no carrossel "Destaques para você" da Início (até
// 3), e "Fixar", que põe ela no alto da página Notícias (até 5); os quadros
// no alto da aba mostram a ordem e as vagas livres das duas listas. A aba
// Histórico mostra quem fez o quê, com o e-mail.
import {
    LIMITE_RESUMO, LIMITE_TITULO, apagarRecusadas, aprovarNoticias, buscarNoticiasAgora, contarFila,
    devolverParaPendentes, lerDestaques, lerFixadas, lerUltimaColeta, listarFila, listarHistoricoNoticiasPagina,
    listarLimpezas, listarNoticiasPropriasPendentes, mudarDestaques, mudarFixadas, observarAdmin, recusarNoticias,
    sairDaConta, salvarEdicao, tirarDoSite
} from './noticias-dados.js';
import {
    capaDesenhada, dataCurta, dominioDoLink, escapeHtml, imagemSegura, linkSeguro, rotulosDaNoticia, tempoRelativo
} from './noticias-util.js';
import { ETIQUETAS, dataHora, haQuantoTempo, linkDaMateria } from './noticias-proprias-util.js';
import { MAXIMO_DESTAQUES, MAXIMO_FIXADAS, destaquesDoCarrossel, estaNoSite } from './destaques-util.js';
import { campoAcao, campoQuem, historicoComFiltros } from './historico-filtros.js';

// O que cada aba diz quando está vazia e os botões de cada notícia dela:
// [ação, texto do botão, classes].
const ABAS = {
    pendente: {
        vazio: 'Nada para aprovar agora.',
        dica: 'As próximas chegam sozinhas na busca automática. Se quiser, use “Buscar notícias agora”.',
        botoes: [
            ['aprovar', 'Aprovar', 'btn-primario'],
            ['recusar', 'Recusar', 'btn-secundario btn-recusar'],
            ['editar', 'Editar', 'btn-secundario']
        ]
    },
    aprovada: {
        vazio: 'Nenhuma notícia no site ainda.',
        dica: 'Aprove alguma na aba Pendentes e ela aparece na página Notícias.',
        botoes: [
            ['tirar', 'Tirar do site', 'btn-secundario btn-recusar'],
            ['editar', 'Editar', 'btn-secundario']
        ]
    },
    recusada: {
        vazio: 'Nenhuma notícia recusada.',
        dica: 'Uma recusada fica aqui até alguém apagar ou até fazer 30 dias. Mesmo apagada, ela não volta nas próximas buscas.',
        botoes: [['devolver', 'Voltar para pendentes', 'btn-secundario']]
    }
};

// O que cada ação grava, como mexe nos números das abas e o que avisa depois.
// "Tirar do site" e "Voltar para pendentes" gravam a mesma coisa; só mudam a
// aba de onde a notícia sai e o aviso.
const ACOES = {
    aprovar: {
        gravar: aprovarNoticias,
        numeros: { pendente: -1, aprovada: 1 },
        gravando: 'Aprovando…',
        uma: (titulo) => `Aprovada e já no site: ${titulo}`,
        varias: (quantas) => `${quantas} notícias aprovadas e já no site.`
    },
    recusar: {
        gravar: recusarNoticias,
        numeros: { pendente: -1, recusada: 1 },
        gravando: 'Recusando…',
        uma: (titulo) => `Recusada: ${titulo}`,
        varias: (quantas) => `${quantas} notícias recusadas.`
    },
    tirar: {
        gravar: tirarDoSite,
        numeros: { aprovada: -1, pendente: 1 },
        gravando: 'Tirando…',
        uma: (titulo) => `Fora do site e de volta nas pendentes: ${titulo}`,
        varias: (quantas) => `${quantas} notícias fora do site e de volta nas pendentes.`
    },
    devolver: {
        gravar: devolverParaPendentes,
        numeros: { recusada: -1, pendente: 1 },
        gravando: 'Voltando…',
        uma: (titulo) => `De volta nas pendentes: ${titulo}`,
        varias: (quantas) => `${quantas} notícias de volta nas pendentes.`
    }
};

// Histórico: o texto de cada ação e a cor (verde, vermelho ou azul).
const ACOES_HISTORICO = {
    aprovou: ['aprovou e pôs no site', 'positiva'],
    recusou: ['recusou', 'negativa'],
    tirou: ['tirou do site', 'negativa'],
    voltou: ['voltou para as pendentes', 'neutra'],
    editou: ['editou', 'neutra'],
    buscou: ['buscou notícias agora', 'neutra'],
    limpou: ['apagou as recusadas', 'negativa'],
    tirou_antigas: ['tirou do site as notícias antigas', 'negativa'],
    destacou: ['pôs no carrossel da Início', 'positiva'],
    tirou_destaque: ['tirou do carrossel da Início', 'negativa'],
    reordenou: ['mudou a ordem do carrossel', 'neutra'],
    fixou: ['fixou no alto da página Notícias', 'positiva'],
    desafixou: ['desafixou da página Notícias', 'negativa'],
    reordenou_fixadas: ['mudou a ordem das fixadas', 'neutra']
};

// Ícone de traço de "abre outro site", o mesmo da página Notícias.
const ICONE_SAIR = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M18 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4.5M14 4h6v6M20 4l-9 9"/></svg>`;

// "Quem limpou" (aba Recusadas): lixeira para quem clicou no botão, relógio
// para a limpeza automática dos 30 dias
const ICONE_LIXEIRA = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>`;
const ICONE_RELOGIO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`;

// Carrossel da Início: a estrela do botão Destacar (vazia ou cheia) e os
// ícones de mover e tirar das vagas. No celular as vagas ficam uma embaixo
// da outra e as setas giram para cima e para baixo (admin-noticias.css).
const ESTRELA = (cheia) => `<svg viewBox="0 0 24 24" fill="${cheia ? 'currentColor' : 'none'}" stroke="currentColor"
    stroke-width="2" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"/></svg>`;
// o alfinete do botão Fixar (o mesmo da etiqueta "Fixada" da página Notícias)
const ALFINETE = (cheio) => `<svg viewBox="0 0 24 24" fill="${cheio ? 'currentColor' : 'none'}" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M9 3h6l-.8 5.5 2.8 3V14H7v-2.5l2.8-3z"/><path d="M12 14v7" fill="none"/></svg>`;
const ICONE_VAGA = {
    antes: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    depois: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    tirar: '<path d="M7 7l10 10M17 7L7 17"/>'
};
const iconeDaVaga = (acao) => `<svg class="destaque-vaga-icone destaque-vaga-icone--${acao}" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONE_VAGA[acao]}</svg>`;

// As duas listas de notícias escolhidas da aba No site, cada uma com o seu
// quadro de vagas e o seu botão nos cards (ver "Carrossel da Início e
// fixadas", lá embaixo): o carrossel "Destaques para você" da Início (até 3)
// e as fixadas no alto da página Notícias (até 5). entrar: a ação do botão
// do card (e da gravação) que põe a notícia na lista.
const LISTAS = {
    destaques: {
        maximo: MAXIMO_DESTAQUES,
        entrar: 'destacar',
        ler: lerDestaques,
        mudar: mudarDestaques,
        painel: 'destaques-painel',
        vagas: 'destaques-vagas',
        contagem: 'destaques-contagem',
        nome: 'o carrossel da Início',
        icone: ESTRELA,
        botao: ['Destacar', (vaga) => `Na Início (${vaga})`],
        rotulo: ['Destacar no carrossel da Início', (vaga) => `Na vaga ${vaga} do carrossel da Início. Tirar do carrossel`],
        dica: 'Tirar do carrossel da Início',
        lendo: 'Lendo o carrossel da Início…',
        erroAoLer: 'Não deu para ler o carrossel agora.',
        foraDoSite: 'Não aparece no carrossel. Tire daqui para liberar a vaga.',
        agendada: (quando) => `Entra no carrossel quando for publicada (${quando}).`,
        tirar: (nome) => `Tirar ${nome} do carrossel`,
        cheia: `O carrossel da Início já tem ${MAXIMO_DESTAQUES} notícias. Tire uma delas no quadro do carrossel, `
            + 'no alto desta aba, para destacar esta.',
        erroAoMudar: 'Não foi possível mudar o carrossel. Tente de novo.',
        avisos: {
            tirou: (nome) => `Fora do carrossel da Início: ${nome}`,
            mudou: 'O carrossel da Início foi atualizado.',
            entrou: (nome, vaga) => `Na vaga ${vaga} do carrossel da Início: ${nome}`,
            moveu: (nome, vaga) => `${nome} agora está na vaga ${vaga} do carrossel.`
        },
        nomeDaSaida: 'do carrossel da Início'
    },
    fixadas: {
        maximo: MAXIMO_FIXADAS,
        entrar: 'fixar',
        ler: lerFixadas,
        mudar: mudarFixadas,
        painel: 'fixadas-painel',
        vagas: 'fixadas-vagas',
        contagem: 'fixadas-contagem',
        nome: 'as fixadas da página Notícias',
        icone: ALFINETE,
        botao: ['Fixar', (vaga) => `Fixada (${vaga})`],
        rotulo: ['Fixar no alto da página Notícias', (vaga) => `Na vaga ${vaga} das fixadas da página Notícias. Desafixar`],
        dica: 'Desafixar da página Notícias',
        lendo: 'Lendo as fixadas da página Notícias…',
        erroAoLer: 'Não deu para ler as fixadas agora.',
        foraDoSite: 'Não aparece na página Notícias. Tire daqui para liberar a vaga.',
        agendada: (quando) => `Aparece fixada quando for publicada (${quando}).`,
        tirar: (nome) => `Desafixar ${nome}`,
        cheia: `A página Notícias já tem ${MAXIMO_FIXADAS} notícias fixadas. Tire uma delas no quadro das fixadas, `
            + 'no alto desta aba, para fixar esta.',
        erroAoMudar: 'Não foi possível mudar as fixadas. Tente de novo.',
        avisos: {
            tirou: (nome) => `Desafixada da página Notícias: ${nome}`,
            mudou: 'As fixadas da página Notícias foram atualizadas.',
            entrou: (nome, vaga) => `Fixada na vaga ${vaga} da página Notícias: ${nome}`,
            moveu: (nome, vaga) => `${nome} agora está na vaga ${vaga} das fixadas.`
        },
        nomeDaSaida: 'das fixadas da página Notícias'
    }
};

const ESQUELETO = `
    <li class="noticia-item noticia-item--esqueleto" aria-hidden="true">
        <span class="noticia-esqueleto-capa"></span>
        <span class="noticia-item-topo noticia-esqueleto-linhas">
            <span class="noticia-esqueleto-linha noticia-esqueleto-linha--curta"></span>
            <span class="noticia-esqueleto-linha"></span>
        </span>
        <span class="noticia-item-texto noticia-esqueleto-linhas">
            <span class="noticia-esqueleto-linha"></span>
            <span class="noticia-esqueleto-linha noticia-esqueleto-linha--curta"></span>
        </span>
    </li>`;

const estado = {
    iniciado: false,
    aba: 'pendente',
    situacao: 'carregando',     // da lista aberta: 'carregando', 'pronta' ou 'erro'
    erro: '',
    lista: [],
    numeros: { pendente: null, aprovada: null, recusada: null },
    selecionadas: new Set(),    // ids marcados na aba Pendentes
    ocupadas: new Set(),        // ids com uma gravação em andamento
    pedido: 0,
    buscando: false,
    editando: null,
    salvando: false,
    focoAntesDoModal: null,
    relogioDoStatus: 0,
    relogioDaPrevia: 0,
    limpando: false,            // o botão "Apagar todas as recusadas" está esperando o servidor
    // "Quem limpou", na aba Recusadas
    limpezas: { situacao: 'carregando', itens: [], pedido: 0 },
    // as listas da aba No site: o carrossel da Início e as fixadas da página Notícias
    listas: {
        destaques: novaListaEscolhida(),
        fixadas: novaListaEscolhida()
    }
};

function novaListaEscolhida() {
    return {
        situacao: 'carregando', // 'carregando', 'pronta' ou 'erro'
        itens: [],              // [{ id, titulo, noticia }] na ordem da lista; noticia null = saiu do site
        gravando: false,
        pedido: 0
    };
}

// O navegador (e o roteiro de teste) carrega este arquivo com a página já
// pronta, então iniciar() costuma rodar nesta linha mesmo. Por isso as
// constantes ficam acima dela.
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
else iniciar();

function el(id) {
    return document.getElementById(id);
}

function idDe(noticia) {
    return String(noticia?.id ?? '');
}

function tituloDe(noticia) {
    return String(noticia?.titulo || '').trim() || 'Notícia sem título';
}

function entreAspas(texto) {
    return `“${texto.length > 90 ? `${texto.slice(0, 87).trimEnd()}…` : texto}”`;
}

function semAnimacao() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function iniciar() {
    if (!el('admin-app')) return;

    el('f-titulo').maxLength = LIMITE_TITULO;
    el('f-resumo').maxLength = LIMITE_RESUMO;

    el('logout-btn').addEventListener('click', sair);
    el('btn-buscar').addEventListener('click', buscarAgora);
    el('btn-limpar-recusadas').addEventListener('click', limparRecusadas);
    el('btn-ver-limpezas').addEventListener('click', () => {
        abrirAba('historico', { filtros: { acao: 'limpou' } });
        el('aba-historico').focus();
    });
    el('btn-fechar-status').addEventListener('click', esconderStatus);

    // abas: clique ou setas do teclado
    const abas = [...document.querySelectorAll('.noticias-aba')];
    abas.forEach((aba, indice) => {
        aba.addEventListener('click', () => abrirAba(aba.dataset.aba));
        aba.addEventListener('keydown', (evento) => {
            const passo = { ArrowRight: 1, ArrowLeft: -1 }[evento.key];
            if (!passo) return;
            evento.preventDefault();
            const vizinha = abas[(indice + passo + abas.length) % abas.length];
            vizinha.focus();
            abrirAba(vizinha.dataset.aba);
        });
    });

    for (const vagas of [el('destaques-vagas'), el('fixadas-vagas')]) {
        vagas.addEventListener('click', aoClicarNasVagas);
        vagas.addEventListener('error', trocarFotoQuebrada, true);
    }

    const lista = el('lista-noticias');
    lista.addEventListener('click', aoClicarNaLista);
    lista.addEventListener('change', aoMarcarNaLista);
    // O "error" de uma imagem não sobe pela página como o clique: de fora,
    // só dá para ouvir na fase de captura (o "true" no fim).
    lista.addEventListener('error', trocarFotoQuebrada, true);

    el('selecionar-todas').addEventListener('change', (evento) => selecionarTodas(evento.target.checked));
    el('btn-aprovar-selecionadas').addEventListener('click', () => agirNasSelecionadas('aprovar'));
    el('btn-recusar-selecionadas').addEventListener('click', () => agirNasSelecionadas('recusar'));

    el('form-editar').addEventListener('submit', salvarFormulario);
    el('btn-fechar-editar').addEventListener('click', fecharEdicao);
    el('btn-cancelar-editar').addEventListener('click', fecharEdicao);
    el('modal-editar').addEventListener('keydown', teclasDoModal);
    el('f-titulo').addEventListener('input', atualizarContadores);
    el('f-resumo').addEventListener('input', atualizarContadores);
    // título é uma linha só: o Enter não quebra linha
    el('f-titulo').addEventListener('keydown', (evento) => {
        if (evento.key === 'Enter') evento.preventDefault();
    });
    el('f-imagem').addEventListener('input', () => {
        clearTimeout(estado.relogioDaPrevia);
        estado.relogioDaPrevia = setTimeout(atualizarPrevia, 400);
    });
    el('f-etec').addEventListener('change', atualizarPrevia);
    el('f-fatec').addEventListener('change', atualizarPrevia);

    window.addEventListener('resize', medirTopo);
    medirTopo();

    observarAdmin(aoMudarLogin);
}

// O aviso e a barra de seleção ficam presos logo abaixo do cabeçalho. No
// computador o cabeçalho também é preso e a altura dele muda com a tela; no
// celular ele rola junto com a página (ver admin-instituicoes.css).
function medirTopo() {
    const topo = document.querySelector('.topo-admin');
    const preso = topo && getComputedStyle(topo).position === 'sticky';
    document.documentElement.style.setProperty('--topo-admin', `${preso ? topo.offsetHeight : 0}px`);
}

// ========================================================
// Login
// ========================================================

function aoMudarLogin({ usuario, ehAdmin }) {
    if (!usuario) {
        window.location.href = 'login.html';
        return;
    }

    if (!ehAdmin) {
        el('admin-app').style.display = 'none';
        el('acesso-negado').style.display = 'flex';
        return;
    }

    el('acesso-negado').style.display = 'none';
    el('admin-email').textContent = usuario.email || '';
    el('admin-app').style.display = 'block';
    medirTopo();

    if (estado.iniciado) return;
    estado.iniciado = true;
    atualizarNumeros();
    carregarColeta();
    abrirAba('pendente');
}

async function sair() {
    try {
        await sairDaConta();
        window.location.href = 'login.html';
    } catch (erro) {
        console.error('Erro ao sair da conta:', erro);
        mostrarStatus('Não foi possível sair da conta. Tente de novo.', 'erro');
    }
}

// ========================================================
// Aviso do que acabou de acontecer
// ========================================================

// tipo: 'ok', 'erro' ou vazio (aviso neutro, de espera)
function mostrarStatus(mensagem, tipo = '') {
    const caixa = el('status-noticias');
    caixa.className = tipo ? `status-importacao status-importacao--${tipo}` : 'status-importacao';
    caixa.querySelector('.status-texto').textContent = mensagem;
    caixa.style.display = 'flex';

    // o que deu certo some sozinho; erro fica até ser fechado ou trocado
    clearTimeout(estado.relogioDoStatus);
    if (tipo === 'ok') estado.relogioDoStatus = setTimeout(esconderStatus, 10000);
}

function esconderStatus() {
    clearTimeout(estado.relogioDoStatus);
    el('status-noticias').style.display = 'none';
}

// ========================================================
// Números das abas
// ========================================================

async function atualizarNumeros() {
    try {
        estado.numeros = { ...estado.numeros, ...(await contarFila()) };
    } catch (erro) {
        console.error('Erro ao contar as notícias:', erro);
    }
    desenharNumeros();
}

function desenharNumeros() {
    Object.entries(estado.numeros).forEach(([aba, numero]) => {
        const alvo = el(`numero-${aba}`);
        if (alvo) alvo.textContent = numero ?? '–';
    });
    desenharBotaoLimpar();
}

// mudancas: { pendente: -1, aprovada: 1 }, vezes a quantidade de notícias
function mexerNosNumeros(mudancas, quantas) {
    Object.entries(mudancas).forEach(([aba, passo]) => {
        if (estado.numeros[aba] == null) return;
        estado.numeros[aba] = Math.max(0, estado.numeros[aba] + passo * quantas);
    });
    desenharNumeros();
}

// ========================================================
// Busca
// ========================================================

async function carregarColeta() {
    try {
        desenharColeta(await lerUltimaColeta());
    } catch (erro) {
        console.error('Erro ao ler a última busca:', erro);
        el('coleta-resumo').textContent = `Não deu para ler a última busca: ${erro?.message || 'erro desconhecido'}`;
        el('coleta-fontes').hidden = true;
    }
}

// coleta: o resumo de lerUltimaColeta() ou buscarNoticiasAgora(); null se
// nenhuma busca rodou ainda.
function desenharColeta(coleta) {
    const resumo = el('coleta-resumo');
    const fontes = el('coleta-fontes');

    if (!coleta) {
        resumo.textContent = 'Ainda não houve nenhuma busca. A primeira roda sozinha em até 6 horas, ou comece agora pelo botão.';
        fontes.innerHTML = '';
        fontes.hidden = true;
        return;
    }

    const novas = Number(coleta.novas) || 0;
    const textoNovas = novas === 0 ? 'nenhuma nova' : novas === 1 ? '1 nova' : `${novas} novas`;
    const origem = coleta.origem === 'painel' ? 'pelo painel' : 'automática';
    const quando = tempoRelativo(coleta.coletadaEm) || 'em data desconhecida';
    resumo.innerHTML = `<strong>Última busca:</strong> ${escapeHtml(quando)} (${origem}) · ${textoNovas}`;

    // as que falharam primeiro, com o motivo
    const lista = (Array.isArray(coleta.fontes) ? [...coleta.fontes] : [])
        .sort((a, b) => Boolean(b.erro) - Boolean(a.erro));
    fontes.innerHTML = lista.map((fonte) => {
        const nome = escapeHtml(fonte.nome || fonte.id || 'Fonte');
        return fonte.erro
            ? `<li class="coleta-fonte coleta-fonte--erro"><strong>${nome} falhou:</strong> ${escapeHtml(fonte.erro)}</li>`
            : `<li class="coleta-fonte">${nome} <strong>${Number(fonte.encontradas) || 0}</strong></li>`;
    }).join('');
    fontes.hidden = !lista.length;
}

async function buscarAgora() {
    if (estado.buscando) return;
    estado.buscando = true;

    const botao = el('btn-buscar');
    botao.disabled = true;
    botao.classList.add('btn--esperando');
    botao.setAttribute('aria-busy', 'true');
    botao.textContent = 'Buscando…';
    mostrarStatus('Buscando notícias nos sites. Isso pode levar uns 20 segundos…');

    try {
        const coleta = await buscarNoticiasAgora();
        desenharColeta(coleta);

        const novas = Number(coleta?.novas) || 0;
        const falharam = (coleta?.fontes || []).filter((fonte) => fonte.erro).length;
        let mensagem = 'Nenhuma notícia nova.';
        if (novas === 1) mensagem = '1 notícia nova na fila.';
        if (novas > 1) mensagem = `${novas} notícias novas na fila.`;
        if (falharam === 1) mensagem += ' Uma fonte falhou (veja no bloco da busca).';
        if (falharam > 1) mensagem += ` ${falharam} fontes falharam (veja no bloco da busca).`;
        mostrarStatus(mensagem, 'ok');

        // números das abas e, se for a aba aberta, a lista de pendentes
        await Promise.all([atualizarNumeros(), estado.aba === 'pendente' ? carregarLista() : null]);
    } catch (erro) {
        console.error('Erro ao buscar notícias:', erro);
        mostrarStatus(erro?.message || 'Não deu para buscar agora. Tente de novo.', 'erro');
    } finally {
        estado.buscando = false;
        botao.disabled = false;
        botao.classList.remove('btn--esperando');
        botao.removeAttribute('aria-busy');
        botao.textContent = 'Buscar notícias agora';
    }
}

// ========================================================
// Limpeza das recusadas (aba Recusadas)
// ========================================================

// Apaga na hora todas as recusadas, de qualquer data. Quem apaga é o
// servidor, que deixa um rastro de cada uma para a mesma notícia não voltar
// na próxima busca e registra no histórico quem clicou.
async function limparRecusadas() {
    const quantas = estado.numeros.recusada;
    if (quantas === 0) return;
    const pergunta = (quantas === 1 ? 'Apagar a notícia recusada agora?'
        : quantas ? `Apagar as ${quantas} notícias recusadas agora?` : 'Apagar todas as notícias recusadas agora?')
        + '\n\nElas somem do painel e não dá para desfazer. A mesma notícia não volta nas próximas buscas.';
    if (!window.confirm(pergunta)) return;

    const botao = el('btn-limpar-recusadas');
    estado.limpando = true;
    botao.textContent = 'Apagando…';
    botao.setAttribute('aria-busy', 'true');
    desenharBotaoLimpar();
    mostrarStatus('Apagando as recusadas…');

    try {
        const { apagadas } = await apagarRecusadas();
        mostrarStatus(apagadas
            ? `${apagadas === 1 ? '1 notícia recusada apagada' : `${apagadas} notícias recusadas apagadas`}. Elas não voltam nas próximas buscas.`
            : 'Não havia nenhuma recusada para apagar.', 'ok');
        await Promise.all([
            atualizarNumeros(),
            estado.aba === 'recusada' ? carregarLista() : null,
            carregarLimpezas()
        ]);
    } catch (erro) {
        console.error('Erro ao apagar as notícias recusadas:', erro);
        mostrarStatus(erro?.message || 'Não deu para apagar agora. Tente de novo.', 'erro');
    } finally {
        estado.limpando = false;
        botao.textContent = 'Apagar todas as recusadas';
        botao.removeAttribute('aria-busy');
        desenharBotaoLimpar();
    }
}

// sem recusada nenhuma não tem o que apagar
function desenharBotaoLimpar() {
    el('btn-limpar-recusadas').disabled = estado.limpando || estado.numeros.recusada === 0;
}

// "Quem limpou": as últimas limpezas do histórico (botão e automáticas)
async function carregarLimpezas() {
    const pedido = ++estado.limpezas.pedido;
    estado.limpezas.situacao = 'carregando';
    desenharLimpezas();
    try {
        const itens = await listarLimpezas(5);
        if (pedido !== estado.limpezas.pedido) return;
        estado.limpezas = { ...estado.limpezas, situacao: 'pronta', itens };
    } catch (erro) {
        if (pedido !== estado.limpezas.pedido) return;
        console.error('Erro ao ler as limpezas das recusadas:', erro);
        estado.limpezas.situacao = 'erro';
    }
    desenharLimpezas();
}

// o detalhe vem do servidor: "12 recusadas", "3 recusadas com mais de 30
// dias" (automática) ou "nenhuma recusada para apagar"
function textoDaLimpeza(registro) {
    const detalhe = String(registro.detalhe || '').trim();
    if (!detalhe) return 'apagou as recusadas';
    return detalhe.startsWith('nenhuma') ? `clicou para limpar: ${detalhe}` : `apagou ${detalhe}`;
}

function desenharLimpezas() {
    const lista = el('limpezas-lista');
    const { situacao, itens } = estado.limpezas;
    lista.setAttribute('aria-busy', String(situacao === 'carregando' && !itens.length));
    if (situacao === 'carregando' && !itens.length) {
        lista.innerHTML = '<li class="limpezas-vazio">Lendo as limpezas…</li>';
        return;
    }
    if (situacao === 'erro' && !itens.length) {
        lista.innerHTML = '<li class="limpezas-vazio">Não deu para ler as limpezas agora.</li>';
        return;
    }
    if (!itens.length) {
        lista.innerHTML = '<li class="limpezas-vazio">Ninguém limpou as recusadas ainda.</li>';
        return;
    }
    lista.innerHTML = itens.map((registro) => {
        const automatica = registro.email === 'automático';
        const quem = automatica ? 'Limpeza automática' : registro.email || 'Alguém da equipe';
        return `
            <li class="limpeza${automatica ? ' limpeza--automatica' : ''}">
                <span class="limpeza-icone" aria-hidden="true">${automatica ? ICONE_RELOGIO : ICONE_LIXEIRA}</span>
                <span class="limpeza-texto"><strong>${escapeHtml(quem)}</strong> ${escapeHtml(textoDaLimpeza(registro))}</span>
                <time class="limpeza-quando" datetime="${escapeHtml(registro.em || '')}" title="${escapeHtml(haQuantoTempo(registro.em))}">${escapeHtml(dataHora(registro.em))}</time>
            </li>`;
    }).join('');
}

// ========================================================
// Abas e lista
// ========================================================

// filtros: só para o Histórico, já aberto filtrado (o "Ver tudo no
// Histórico" do quadro "Quem limpou" abre com { acao: 'limpou' })
function abrirAba(aba, { filtros = null } = {}) {
    if (!(aba in ABAS) && aba !== 'historico') return;
    estado.aba = aba;
    estado.selecionadas.clear();
    el('noticias-recusadas-acoes').hidden = aba !== 'recusada';
    if (aba === 'recusada' && !estado.limpando) carregarLimpezas();

    document.querySelectorAll('.noticias-aba').forEach((botao) => {
        const ativa = botao.dataset.aba === aba;
        botao.classList.toggle('noticias-aba--ativa', ativa);
        botao.setAttribute('aria-selected', String(ativa));
        botao.tabIndex = ativa ? 0 : -1;
    });

    // Histórico: uma tabela no lugar da lista
    const historico = aba === 'historico';
    el('painel-noticias').hidden = historico;
    el('painel-historico').hidden = !historico;
    carregarPropriasPendentes(aba === 'pendente');

    // os quadros do carrossel da Início e das fixadas e a regra dos 90 dias
    // ficam no alto da aba No site
    for (const qual of Object.keys(LISTAS)) {
        el(LISTAS[qual].painel).hidden = aba !== 'aprovada';
        if (aba === 'aprovada' && !estado.listas[qual].gravando) carregarEscolhidas(qual);
    }
    el('regra-no-site').hidden = aba !== 'aprovada';
    if (historico) {
        estado.pedido += 1; // uma lista que ainda estava chegando não desenha mais
        desenharSelecao();
        carregarHistorico(filtros);
        return;
    }
    el('painel-noticias').setAttribute('aria-labelledby', `aba-${aba}`);
    carregarLista();
}

// ========================================================
// Histórico
// ========================================================

function linhaDoHistorico(registro) {
    const [texto, cor] = ACOES_HISTORICO[registro.acao] || [registro.acao, 'neutra'];
    // a busca e as limpezas não são de uma notícia só
    const alvo = registro.titulo || (['buscou', 'limpou', 'tirou_antigas'].includes(registro.acao) ? '—' : '');
    const quem = registro.email === 'automático' ? 'Automático (a cada 6 horas)' : registro.email || '—';
    return `
        <tr>
            <td class="historico-quando"><strong>${escapeHtml(dataHora(registro.em))}</strong><small>${escapeHtml(haQuantoTempo(registro.em))}</small></td>
            <td class="historico-quem">${escapeHtml(quem)}</td>
            <td><span class="historico-acao historico-acao--${cor}">${escapeHtml(texto)}</span>${registro.detalhe
                ? ` <small class="historico-detalhe">${escapeHtml(registro.detalhe)}</small>` : ''}</td>
            <td>${escapeHtml(alvo)}</td>
        </tr>`;
}

function desenharHistorico(registros, { filtrando, carregando, erro }) {
    const vazio = (texto) => `<tr><td colspan="4" class="tabela-vazia">${texto}</td></tr>`;
    let html;
    if (carregando) html = vazio('Carregando histórico...');
    else if (erro) html = vazio('Não foi possível carregar o histórico agora.');
    else if (registros.length) html = registros.map(linhaDoHistorico).join('');
    else html = vazio(filtrando ? 'Nenhum registro com esses filtros.'
        : 'Nada registrado ainda. O histórico começa na próxima aprovação, recusa ou edição.');
    el('historico-corpo').innerHTML = html;
}

// A barra de filtros (Quando, Quem, O que fez e busca pelo título) é montada
// na primeira vez que a aba abre; nas outras, só lê de novo.
let historico = null;
function carregarHistorico(filtros = null) {
    historico ||= historicoComFiltros({
        barra: el('historico-filtros'),
        botaoMais: el('historico-mais'),
        buscarPagina: (cursor) => listarHistoricoNoticiasPagina({ depois: cursor }),
        desenhar: desenharHistorico,
        busca: { dica: 'Título da notícia…', texto: (r) => `${r.titulo || ''} ${r.detalhe || ''}` },
        campos: [
            campoQuem({ rotuloDoEmail: (email) => (email === 'automático' ? 'Automático (a cada 6 horas)' : email) }),
            campoAcao(ACOES_HISTORICO)
        ]
    });
    if (filtros) historico.escolherFiltros(filtros);
    historico.recarregar();
}

// As notícias próprias que esperam aprovação ficam no alto da aba Pendentes,
// sempre em primeiro, com o card azul. A revisão é no painel Notícias
// próprias (o botão leva direto para ela).
async function carregarPropriasPendentes(mostrar) {
    const secao = el('proprias-pendentes');
    if (!mostrar) {
        secao.hidden = true;
        return;
    }
    try {
        const lista = await listarNoticiasPropriasPendentes();
        if (estado.aba !== 'pendente') return;
        el('proprias-pendentes-numero').textContent = `(${lista.length})`;
        el('proprias-pendentes-lista').innerHTML = lista.map(cartaoPropriaPendente).join('');
        secao.hidden = !lista.length;
    } catch (erro) {
        console.error('Erro ao carregar as notícias próprias pendentes:', erro);
        secao.hidden = true;
    }
}

function cartaoPropriaPendente(noticia) {
    const imagem = imagemSegura(noticia.imagem?.url);
    // o mesmo "há 40 minutos" do painel Notícias próprias
    const quando = haQuantoTempo(noticia.enviadaEm);
    return `
        <li class="propria-pendente">
            <span class="propria-pendente-capa">${imagem ? `<img src="${escapeHtml(imagem)}" alt="" loading="lazy">` : ''}</span>
            <div class="propria-pendente-texto">
                <span class="propria-pendente-selo">Notícia do Futuro+ · pendente</span>
                <strong>${escapeHtml(noticia.titulo || '(sem título)')}</strong>
                <span class="propria-pendente-meta">Enviada ${escapeHtml(quando || '')}${noticia.enviadaPor ? ` por ${escapeHtml(noticia.enviadaPor)}` : ''}</span>
            </div>
            <a class="btn propria-pendente-revisar" href="admin-noticias-proprias.html?revisar=${encodeURIComponent(noticia.id)}">Revisar e aprovar</a>
        </li>`;
}

// A lista é lida de novo toda vez que a aba abre: o que foi aprovado ou
// recusado em outra aba já aparece no lugar certo.
async function carregarLista() {
    const pedido = estado.pedido += 1;
    const aba = estado.aba;
    estado.situacao = 'carregando';
    estado.lista = [];
    desenharLista();

    try {
        const lista = await listarFila(aba);
        if (pedido !== estado.pedido) return;
        estado.lista = Array.isArray(lista) ? lista : [];
        estado.situacao = 'pronta';
        // a lista de pendentes vem inteira, então ela é a contagem certa
        if (aba === 'pendente' || estado.numeros[aba] == null) {
            estado.numeros[aba] = estado.lista.length;
            desenharNumeros();
        }
    } catch (erro) {
        if (pedido !== estado.pedido) return;
        console.error('Erro ao carregar a lista de notícias:', erro);
        estado.erro = erro?.message || '';
        estado.situacao = 'erro';
    }
    desenharLista();
}

function desenharLista() {
    const lista = el('lista-noticias');
    lista.setAttribute('aria-busy', String(estado.situacao === 'carregando'));

    if (estado.situacao === 'carregando') {
        lista.innerHTML = ESQUELETO.repeat(3);
    } else if (estado.situacao === 'erro') {
        lista.innerHTML = avisoHtml('Não deu para carregar esta lista',
            estado.erro || 'Confira sua internet e tente de novo.', true);
    } else if (!estado.lista.length) {
        lista.innerHTML = avisoHtml(ABAS[estado.aba].vazio, ABAS[estado.aba].dica, false);
    } else {
        lista.innerHTML = estado.lista.map(itemHtml).join('');
        marcarOcupadas();
        return;
    }
    desenharSelecao();
}

function avisoHtml(titulo, texto, comBotao) {
    return `
        <li class="noticias-aviso">
            <strong>${escapeHtml(titulo)}</strong>
            <p>${escapeHtml(texto)}</p>
            ${comBotao ? '<button type="button" class="btn btn-primario" data-acao="tentar">Tentar de novo</button>' : ''}
        </li>`;
}

// "Notificar": abre o painel Notificações com uma notificação nova já ligada
// a esta notícia (quem clicar no aviso vai para ela).
function botaoNotificarHtml(noticia) {
    return `<a class="btn btn-secundario" href="admin-notificacoes.html?noticia=${encodeURIComponent(idDe(noticia))}">Notificar</a>`;
}

// Notícia do Futuro+ na aba No site: card azul, com o link da matéria no
// próprio site. Tirar do site e editar são no painel Notícias próprias (que
// também cuida da cópia do site e do histórico dela).
function itemProprioHtml(noticia) {
    const titulo = tituloDe(noticia);
    const resumo = String(noticia.resumo || '').trim();
    const foto = imagemSegura(noticia.imagem);
    const etiquetas = (noticia.instituicoes || []).filter((id) => id in ETIQUETAS)
        .map((id) => `<span class="noticia-etiqueta noticia-etiqueta--${id}">${escapeHtml(ETIQUETAS[id])}</span>`)
        .join('');
    const data = dataCurta(noticia.publicadaEm);
    const relativo = tempoRelativo(noticia.publicadaEm);
    const quando = data && relativo && relativo !== data ? `${data} (${relativo})` : data;
    return `
        <li class="noticia-item noticia-item--propria" data-id="${escapeHtml(idDe(noticia))}" tabindex="-1">
            <div class="noticia-item-capa">${foto
                ? `<img src="${escapeHtml(foto)}" alt="" loading="lazy" decoding="async">`
                : capaDesenhada(noticia)}</div>
            <div class="noticia-item-topo">
                <div class="noticia-item-etiquetas"><span class="noticia-etiqueta noticia-etiqueta--propria">Notícia do Futuro+</span>${etiquetas}</div>
                <p class="noticia-item-meta"><strong>${escapeHtml(noticia.autor || 'Futuro+')}</strong>${quando ? ` · ${escapeHtml(quando)}` : ''}</p>
            </div>
            <div class="noticia-item-texto">
                <h3 class="noticia-item-titulo">${escapeHtml(titulo)}</h3>
                <p class="noticia-item-resumo">${resumo ? escapeHtml(resumo) : '<em>Sem linha de apoio.</em>'}</p>
                <p class="noticia-item-origem">
                    <a class="noticia-item-link" href="${escapeHtml(linkDaMateria(idDe(noticia)))}" target="_blank" rel="noopener">Ver no site ${ICONE_SAIR}</a>
                </p>
            </div>
            <div class="noticia-item-acoes">
                ${botoesDasListasHtml(noticia)}
                ${botaoNotificarHtml(noticia)}
                <a class="btn btn-primario" href="admin-noticias-proprias.html?revisar=${encodeURIComponent(idDe(noticia))}">Abrir no Blog</a>
            </div>
        </li>`;
}

function itemHtml(noticia) {
    if (noticia.propria) return itemProprioHtml(noticia);
    const comCaixa = estado.aba === 'pendente';
    const marcada = comCaixa && estado.selecionadas.has(idDe(noticia));
    const titulo = tituloDe(noticia);
    const resumo = String(noticia.resumo || '').trim();
    const fonte = String(noticia.fonte || '').trim() || 'Fonte não informada';
    const link = linkSeguro(noticia.link);
    const foto = imagemSegura(noticia.imagem);

    const etiquetas = rotulosDaNoticia(noticia)
        .map((rotulo) => `<span class="noticia-etiqueta noticia-etiqueta--${rotulo.id}">${escapeHtml(rotulo.texto)}</span>`)
        .join('');

    // "13 de nov. de 2026 (há 3 horas)"; depois de uma semana, só a data
    const data = dataCurta(noticia.publicadaEm);
    const relativo = tempoRelativo(noticia.publicadaEm);
    const quando = data && relativo && relativo !== data ? `${data} (${relativo})` : data;
    let linhaRevisao = '';
    if (estado.aba === 'recusada' && noticia.recusadaEm) {
        linhaRevisao = `Recusada${noticia.recusadaPor ? ` por ${escapeHtml(noticia.recusadaPor)}` : ''} em ${escapeHtml(dataCurta(noticia.recusadaEm))}`;
    } else if (estado.aba === 'aprovada' && noticia.aprovadaEm) {
        linhaRevisao = `Aprovada${noticia.aprovadaPor ? ` por ${escapeHtml(noticia.aprovadaPor)}` : ''} em ${escapeHtml(dataCurta(noticia.aprovadaEm))}`;
    }

    const origem = link
        ? `<a class="noticia-item-link" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">Abrir matéria ${ICONE_SAIR}</a>
           <span>${escapeHtml(dominioDoLink(link))}</span>`
        : 'Sem link válido: não dá para aprovar.';

    const botoes = (estado.aba === 'aprovada' ? botoesDasListasHtml(noticia) + botaoNotificarHtml(noticia) : '') + ABAS[estado.aba].botoes
        .map(([acao, texto, classes]) => `<button type="button" class="btn ${classes}" data-acao="${acao}">${texto}</button>`)
        .join('');

    return `
        <li class="noticia-item${comCaixa ? ' noticia-item--com-caixa' : ''}${marcada ? ' noticia-item--marcada' : ''}"
            data-id="${escapeHtml(idDe(noticia))}" tabindex="-1">
            ${comCaixa ? `<label class="noticia-item-caixa">
                <input type="checkbox"${marcada ? ' checked' : ''} aria-label="Selecionar: ${escapeHtml(titulo)}">
            </label>` : ''}
            <div class="noticia-item-capa">${foto
                ? `<img src="${escapeHtml(foto)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
                : capaDesenhada(noticia)}</div>
            <div class="noticia-item-topo">
                <div class="noticia-item-etiquetas">${etiquetas}</div>
                <p class="noticia-item-meta"><strong>${escapeHtml(fonte)}</strong>${quando ? ` · ${escapeHtml(quando)}` : ''}</p>
                ${linhaRevisao ? `<p class="noticia-item-meta">${linhaRevisao}</p>` : ''}
            </div>
            <div class="noticia-item-texto">
                <h3 class="noticia-item-titulo">${escapeHtml(titulo)}</h3>
                <p class="noticia-item-resumo">${resumo ? escapeHtml(resumo) : '<em>Sem resumo.</em>'}</p>
                <p class="noticia-item-origem${link ? '' : ' noticia-item-origem--sem-link'}">${origem}</p>
            </div>
            <div class="noticia-item-acoes">${botoes}</div>
        </li>`;
}

function itensDaTela() {
    return [...document.querySelectorAll('#lista-noticias .noticia-item[data-id]')];
}

function noticiaDoItem(elemento) {
    const id = elemento?.closest('.noticia-item')?.dataset.id;
    return id === undefined ? null : estado.lista.find((noticia) => idDe(noticia) === id) || null;
}

// Foto que não carregou: entra a capa desenhada no lugar (no card ou na vaga
// do carrossel ou das fixadas).
function trocarFotoQuebrada(evento) {
    const caixa = evento.target instanceof HTMLImageElement
        ? evento.target.closest('.noticia-item-capa, .destaque-vaga-capa')
        : null;
    if (!caixa) return;
    const noticia = caixa.classList.contains('destaque-vaga-capa')
        ? itemDaLista(caixa.closest('[data-lista]')?.dataset.lista, caixa.closest('.destaque-vaga')?.dataset.id)?.noticia
        : noticiaDoItem(caixa);
    caixa.innerHTML = capaDesenhada(noticia || {});
}

// ========================================================
// Ações
// ========================================================

function aoClicarNaLista(evento) {
    const botao = evento.target.closest('button[data-acao]');
    if (!botao) return;

    const acao = botao.dataset.acao;
    if (acao === 'tentar') {
        carregarLista();
        return;
    }

    const noticia = noticiaDoItem(botao);
    if (!noticia) return;
    // Destacar e Fixar: põem na lista ou, se ela já está lá, tiram. O botão
    // fica desligado enquanto grava e perde o foco: depois, ele volta.
    const lista = Object.keys(LISTAS).find((qual) => LISTAS[qual].entrar === acao);
    if (lista) {
        mexerNaLista(lista, posicaoNaLista(lista, noticia) === -1 ? acao : 'tirar', noticia).then(() => {
            const semFoco = !document.activeElement || document.activeElement === document.body;
            if (semFoco && botao.isConnected && !botao.disabled) botao.focus();
        });
    } else if (acao === 'editar') abrirEdicao(noticia, botao);
    else if (acao in ACOES) executar(acao, [noticia], botao);
}

// Grava a ação e, se der certo, tira as notícias da lista sem recarregar
// nada. Se der erro, elas continuam onde estavam e o motivo aparece no aviso.
async function executar(nome, noticias, botao) {
    const acao = ACOES[nome];
    const ids = noticias.map(idDe);
    if (!acao || !ids.length || ids.some((id) => estado.ocupadas.has(id))) return;

    const abaDaAcao = estado.aba;
    const itemComFoco = document.activeElement?.closest?.('.noticia-item') || null;
    const textoDoBotao = botao?.textContent;

    ids.forEach((id) => estado.ocupadas.add(id));
    marcarOcupadas();
    if (botao) botao.textContent = acao.gravando;

    try {
        await acao.gravar(noticias);
    } catch (erro) {
        console.error(`Erro ao gravar (${nome}):`, erro);
        ids.forEach((id) => estado.ocupadas.delete(id));
        if (botao) botao.textContent = textoDoBotao;
        marcarOcupadas();
        mostrarStatus(erro?.message || 'Não foi possível gravar. Tente de novo.', 'erro');
        return;
    }

    ids.forEach((id) => {
        estado.ocupadas.delete(id);
        estado.selecionadas.delete(id);
    });
    mexerNosNumeros(acao.numeros, ids.length);
    const mensagem = ids.length === 1 ? acao.uma(entreAspas(tituloDe(noticias[0]))) : acao.varias(ids.length);
    mostrarStatus(mensagem, 'ok');
    if (nome === 'tirar') tirarDasListas(noticias, mensagem);

    // a pessoa trocou de aba enquanto gravava: a lista aberta é lida de novo
    if (abaDaAcao !== estado.aba) {
        carregarLista();
        return;
    }
    estado.lista = estado.lista.filter((noticia) => !ids.includes(idDe(noticia)));
    tirarDaTela(ids, itemComFoco);
}

function marcarOcupadas() {
    itensDaTela().forEach((item) => {
        const ocupada = estado.ocupadas.has(item.dataset.id);
        item.classList.toggle('noticia-item--ocupada', ocupada);
        if (ocupada) item.setAttribute('aria-busy', 'true');
        else item.removeAttribute('aria-busy');
        item.querySelectorAll('button, input').forEach((controle) => { controle.disabled = ocupada; });
    });
    atualizarBotoesDasListas();
    desenharSelecao();
}

function tirarDaTela(ids, itemComFoco) {
    const saindo = itensDaTela().filter((item) => ids.includes(item.dataset.id));

    // quem usa teclado não pode perder o lugar: o foco vai para a notícia
    // seguinte (ou a anterior, ou a lista)
    let destino = null;
    if (itemComFoco && saindo.includes(itemComFoco)) {
        const fica = (item) => item && !saindo.includes(item);
        let vizinho = itemComFoco.nextElementSibling;
        while (vizinho && !fica(vizinho)) vizinho = vizinho.nextElementSibling;
        if (!vizinho) {
            vizinho = itemComFoco.previousElementSibling;
            while (vizinho && !fica(vizinho)) vizinho = vizinho.previousElementSibling;
        }
        destino = vizinho || el('painel-noticias');
    }

    const terminar = () => {
        saindo.forEach((item) => item.remove());
        if (!estado.lista.length && estado.situacao === 'pronta') desenharLista();
        else desenharSelecao();
        if (destino?.isConnected) destino.focus({ preventScroll: true });
    };

    if (!saindo.length || semAnimacao()) {
        terminar();
        return;
    }
    saindo.forEach((item) => item.classList.add('noticia-item--saindo'));
    setTimeout(terminar, 200);
}

// ========================================================
// Seleção de várias (aba Pendentes)
// ========================================================

function aoMarcarNaLista(evento) {
    if (!evento.target.matches('.noticia-item-caixa input')) return;
    const item = evento.target.closest('.noticia-item');
    const noticia = noticiaDoItem(item);
    if (!noticia) return;

    if (evento.target.checked) estado.selecionadas.add(idDe(noticia));
    else estado.selecionadas.delete(idDe(noticia));
    item.classList.toggle('noticia-item--marcada', evento.target.checked);
    desenharSelecao();
}

function selecionarTodas(marcar) {
    estado.selecionadas = new Set(marcar ? estado.lista.map(idDe) : []);
    itensDaTela().forEach((item) => {
        const caixa = item.querySelector('.noticia-item-caixa input');
        if (!caixa) return;
        caixa.checked = marcar;
        item.classList.toggle('noticia-item--marcada', marcar);
    });
    desenharSelecao();
}

function desenharSelecao() {
    const visivel = estado.aba === 'pendente' && estado.situacao === 'pronta' && estado.lista.length > 0;
    el('barra-selecao').hidden = !visivel;

    // o que saiu da lista sai da seleção
    const naLista = new Set(estado.lista.map(idDe));
    estado.selecionadas.forEach((id) => {
        if (!naLista.has(id)) estado.selecionadas.delete(id);
    });

    const quantas = estado.selecionadas.size;
    const todas = el('selecionar-todas');
    todas.checked = quantas > 0 && quantas === estado.lista.length;
    todas.indeterminate = quantas > 0 && quantas < estado.lista.length;

    // No celular só cabe "Aprovar (3)"; o nome inteiro continua no aria-label.
    const gravando = [...estado.selecionadas].some((id) => estado.ocupadas.has(id));
    [['btn-aprovar-selecionadas', 'Aprovar'], ['btn-recusar-selecionadas', 'Recusar']].forEach(([id, verbo]) => {
        const botao = el(id);
        botao.innerHTML = `${verbo}<span class="so-largo"> selecionadas</span> (${quantas})`;
        botao.setAttribute('aria-label', `${verbo} selecionadas (${quantas})`);
        botao.disabled = quantas === 0 || gravando;
    });
}

function agirNasSelecionadas(acao) {
    const noticias = estado.lista.filter((noticia) => estado.selecionadas.has(idDe(noticia)));
    if (!noticias.length) return;

    if (acao === 'recusar' && noticias.length > 1) {
        const pergunta = `Recusar ${noticias.length} notícias de uma vez?\n\n`
            + 'Elas não vão para o site e ficam guardadas na aba Recusadas.';
        if (!window.confirm(pergunta)) return;
    }
    executar(acao, noticias);
}

// ========================================================
// Editar (modal)
// ========================================================

function abrirEdicao(noticia, origem) {
    estado.editando = noticia;
    estado.focoAntesDoModal = origem || null;

    el('f-titulo').value = String(noticia.titulo || '');
    el('f-resumo').value = String(noticia.resumo || '');
    el('f-imagem').value = String(noticia.imagem || '');
    el('f-etec').checked = (noticia.instituicoes || []).includes('etec');
    el('f-fatec').checked = (noticia.instituicoes || []).includes('fatec');

    mostrarErroDoFormulario('');
    atualizarContadores();
    atualizarPrevia();

    el('modal-editar').classList.add('aberto');
    document.body.classList.add('modal-aberto');
    el('f-titulo').focus();
}

function fecharEdicao() {
    if (estado.salvando) return;
    clearTimeout(estado.relogioDaPrevia);
    el('modal-editar').classList.remove('aberto');
    document.body.classList.remove('modal-aberto');
    el('previa-imagem').innerHTML = '';
    estado.editando = null;

    const voltarPara = estado.focoAntesDoModal;
    estado.focoAntesDoModal = null;
    if (voltarPara?.isConnected) voltarPara.focus();
}

// Esc fecha; Tab dá a volta dentro do formulário em vez de ir para a página atrás.
function teclasDoModal(evento) {
    if (evento.key === 'Escape') {
        evento.preventDefault();
        fecharEdicao();
        return;
    }
    if (evento.key !== 'Tab') return;

    const focaveis = [...el('modal-editar').querySelectorAll('button, input, textarea')]
        .filter((controle) => !controle.disabled && controle.offsetParent !== null);
    if (!focaveis.length) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault();
        ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primeiro.focus();
    }
}

function etiquetasMarcadas() {
    return ['etec', 'fatec'].filter((id) => el(`f-${id}`).checked);
}

function atualizarContadores() {
    [['f-titulo', LIMITE_TITULO], ['f-resumo', LIMITE_RESUMO]].forEach(([id, limite]) => {
        const usados = el(id).value.length;
        const contador = el(`${id}-contador`);
        contador.textContent = `${usados}/${limite}`;
        contador.classList.toggle('campo-contador--cheio', usados >= limite);
    });
}

// Mostra como a capa vai ficar no cartão: a imagem do endereço digitado ou,
// se ele estiver vazio, errado ou a imagem não carregar, a capa desenhada.
function atualizarPrevia() {
    if (!estado.editando) return;
    const caixa = el('previa-imagem');
    const legenda = el('previa-legenda');
    const desenhada = capaDesenhada({ ...estado.editando, instituicoes: etiquetasMarcadas() });
    const dizer = (texto, aviso) => {
        legenda.textContent = texto;
        legenda.classList.toggle('previa-legenda--aviso', aviso);
    };

    const digitado = el('f-imagem').value.trim();
    if (!digitado) {
        caixa.innerHTML = desenhada;
        dizer('Sem imagem, o cartão mostra esta capa desenhada.', false);
        return;
    }

    const segura = imagemSegura(digitado);
    if (!segura) {
        caixa.innerHTML = desenhada;
        dizer('O endereço da imagem precisa começar com https://', true);
        return;
    }

    caixa.innerHTML = `<img src="${escapeHtml(segura)}" alt="" referrerpolicy="no-referrer">`;
    dizer('É assim que a imagem aparece no cartão.', false);
    caixa.querySelector('img').addEventListener('error', () => {
        caixa.innerHTML = desenhada;
        dizer('Essa imagem não carregou. Se salvar assim, o cartão mostra a capa desenhada.', true);
    }, { once: true });
}

function mostrarErroDoFormulario(mensagem) {
    const caixa = el('status-editar');
    caixa.textContent = mensagem;
    caixa.style.display = mensagem ? 'block' : 'none';
}

async function salvarFormulario(evento) {
    evento.preventDefault();
    const noticia = estado.editando;
    if (!noticia || estado.salvando) return;

    const campos = {
        titulo: el('f-titulo').value.replace(/\s+/g, ' ').trim(),
        resumo: el('f-resumo').value.replace(/\s+/g, ' ').trim(),
        imagem: el('f-imagem').value.trim(),
        instituicoes: etiquetasMarcadas()
    };

    const botao = el('btn-salvar-editar');
    estado.salvando = true;
    botao.disabled = true;
    botao.textContent = 'Salvando…';
    mostrarErroDoFormulario('');

    let salva;
    try {
        salva = await salvarEdicao(noticia, campos);
    } catch (erro) {
        console.error('Erro ao salvar a notícia:', erro);
        mostrarErroDoFormulario(erro?.message || 'Não foi possível salvar. Tente de novo.');
        return;
    } finally {
        estado.salvando = false;
        botao.disabled = false;
        botao.textContent = 'Salvar';
    }

    // o cartão da lista é trocado pelo novo, sem recarregar a aba
    const id = idDe(noticia);
    const indice = estado.lista.findIndex((item) => idDe(item) === id);
    if (indice !== -1) {
        estado.lista[indice] = salva;
        const antigo = itensDaTela().find((item) => item.dataset.id === id);
        if (antigo) {
            antigo.insertAdjacentHTML('afterend', itemHtml(salva));
            estado.focoAntesDoModal = antigo.nextElementSibling.querySelector('[data-acao="editar"]');
            antigo.remove();
        }
    }

    // no carrossel e nas fixadas, a vaga dela mostra o título e a imagem novos
    for (const qual of Object.keys(LISTAS)) {
        const escolhida = itemDaLista(qual, id);
        if (!escolhida?.noticia) continue;
        escolhida.noticia = { ...escolhida.noticia, ...salva };
        desenharVagas(qual);
    }

    fecharEdicao();
    mostrarStatus(salva?.status === 'aprovada'
        ? 'Alterações salvas. A notícia no site já foi atualizada.'
        : 'Alterações salvas.', 'ok');
}

// ========================================================
// Carrossel da Início e fixadas da página Notícias (aba No site)
// ========================================================
// Cada lista tem um quadro no alto da aba, com as vagas na ordem (LISTAS,
// lá em cima, tem os textos de cada uma), e um botão em cada card: Destacar
// (ou "Na Início (2)", que tira) e Fixar (ou "Fixada (1)", que tira). Cada
// mudança é gravada na hora, com o registro do histórico (noticias-dados.js).
// No carrossel, vaga livre mostra um destaque padrão do site
// (destaques-util.js).

function itemDaLista(qual, id) {
    return estado.listas[qual]?.itens.find((item) => item.id === String(id ?? '')) || null;
}

function posicaoNaLista(qual, noticia) {
    const id = idDe(noticia);
    return estado.listas[qual].itens.findIndex((item) => item.id === id);
}

// Enquanto a lista não chegou ou uma mudança está sendo gravada, os botões
// dela ficam parados.
function listaTravada(qual) {
    const lista = estado.listas[qual];
    return lista.situacao !== 'pronta' || lista.gravando;
}

async function carregarEscolhidas(qual) {
    const lista = estado.listas[qual];
    const pedido = lista.pedido += 1;
    lista.situacao = 'carregando';
    desenharVagas(qual);
    try {
        const { itens } = await LISTAS[qual].ler();
        if (pedido !== lista.pedido) return;
        lista.itens = itens;
        lista.situacao = 'pronta';
    } catch (erro) {
        if (pedido !== lista.pedido) return;
        console.error(`Erro ao ler ${LISTAS[qual].nome}:`, erro);
        lista.situacao = 'erro';
    }
    desenharVagas(qual);
}

// ---- botões dos cards ----

function estadoDoBotao(qual, posicao) {
    const { icone, botao, rotulo, dica } = LISTAS[qual];
    if (posicao === -1) return { classe: '', conteudo: `${icone(false)}${botao[0]}`, rotulo: rotulo[0], dica: '' };
    return {
        classe: ' btn-destacar--ativo',
        conteudo: `${icone(true)}${botao[1](posicao + 1)}`,
        rotulo: rotulo[1](posicao + 1),
        dica
    };
}

const classeDoBotao = (qual, classe) => `btn btn-destacar${qual === 'fixadas' ? ' btn-fixar' : ''}${classe}`;

function botaoDaListaHtml(qual, noticia) {
    const { classe, conteudo, rotulo, dica } = estadoDoBotao(qual, posicaoNaLista(qual, noticia));
    return `<button type="button" class="${classeDoBotao(qual, classe)}" data-acao="${LISTAS[qual].entrar}" aria-label="${rotulo}"${
        dica ? ` title="${dica}"` : ''}${listaTravada(qual) ? ' disabled' : ''}>${conteudo}</button>`;
}

// os botões Destacar e Fixar de um card da aba No site
function botoesDasListasHtml(noticia) {
    return Object.keys(LISTAS).map((qual) => botaoDaListaHtml(qual, noticia)).join('');
}

// Atualiza os botões no lugar (sem trocar o elemento): quem usa teclado não
// perde o foco ao destacar, fixar ou tirar.
function atualizarBotoesDasListas() {
    itensDaTela().forEach((item) => {
        for (const qual of Object.keys(LISTAS)) {
            const botao = item.querySelector(`[data-acao="${LISTAS[qual].entrar}"]`);
            if (!botao) continue;
            const { classe, conteudo, rotulo, dica } = estadoDoBotao(qual, posicaoNaLista(qual, { id: item.dataset.id }));
            botao.className = classeDoBotao(qual, classe);
            botao.innerHTML = conteudo;
            botao.setAttribute('aria-label', rotulo);
            if (dica) botao.title = dica;
            else botao.removeAttribute('title');
            botao.disabled = listaTravada(qual) || estado.ocupadas.has(item.dataset.id);
        }
    });
}

// ---- os quadros com as vagas ----

function desenharVagas(qual) {
    const config = LISTAS[qual];
    const { situacao, itens } = estado.listas[qual];
    const vagas = el(config.vagas);
    el(config.contagem).textContent = situacao === 'pronta' ? `${itens.length} de ${config.maximo}` : '';

    if (situacao === 'carregando') {
        vagas.innerHTML = `<li class="destaques-vagas-aviso">${config.lendo}</li>`;
    } else if (situacao === 'erro') {
        vagas.innerHTML = `
            <li class="destaques-vagas-aviso">${config.erroAoLer}
                <button type="button" class="btn btn-secundario" data-vaga="tentar">Tentar de novo</button></li>`;
    } else {
        const agora = new Date();
        // no carrossel, a vaga livre diz qual destaque padrão aparece nela
        const naInicio = qual === 'destaques' ? destaquesDoCarrossel(itens.map((item) => item.noticia), agora) : [];
        vagas.innerHTML = Array.from({ length: config.maximo }, (_, posicao) => (itens[posicao]
            ? vagaHtml(qual, itens[posicao], posicao, itens.length, agora)
            : vagaLivreHtml(qual, posicao, naInicio[posicao]))).join('');
    }
    atualizarBotoesDasListas();
}

function vagaHtml(qual, item, posicao, quantas, agora) {
    const config = LISTAS[qual];
    const noticia = item.noticia;
    const titulo = String(noticia?.titulo || item.titulo || '').trim() || 'Notícia sem título';
    let selo;
    let aviso = '';
    if (!noticia) {
        selo = '<span class="destaque-vaga-selo destaque-vaga-selo--aviso">Saiu do site</span>';
        aviso = config.foraDoSite;
    } else if (!estaNoSite(noticia, agora)) {
        selo = '<span class="destaque-vaga-selo destaque-vaga-selo--aviso">Agendada</span>';
        aviso = config.agendada(dataHora(noticia.publicarEm));
    } else if (noticia.propria) {
        selo = '<span class="destaque-vaga-selo destaque-vaga-selo--propria">Futuro+</span>';
    } else {
        selo = `<span class="destaque-vaga-selo">${escapeHtml(String(noticia.fonte || '').trim() || 'Notícia')}</span>`;
    }

    const foto = noticia ? imagemSegura(noticia.imagem) : '';
    const capa = noticia
        ? `<span class="destaque-vaga-capa">${foto
            ? `<img src="${escapeHtml(foto)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
            : capaDesenhada(noticia)}</span>`
        : '';

    const travado = listaTravada(qual);
    const nome = entreAspas(titulo);
    const botao = (acao, texto, rotulo, desligado) => `
        <button type="button" class="btn destaque-vaga-botao destaque-vaga-botao--${acao}" data-vaga="${acao}"
            aria-label="${escapeHtml(rotulo)}"${desligado || travado ? ' disabled' : ''}>${acao === 'depois'
            ? `<span>${texto}</span>${iconeDaVaga(acao)}` : `${iconeDaVaga(acao)}<span>${texto}</span>`}</button>`;

    return `
        <li class="destaque-vaga${noticia ? '' : ' destaque-vaga--fora'}" data-id="${escapeHtml(item.id)}">
            <span class="destaque-vaga-numero" aria-hidden="true">${posicao + 1}</span>
            ${capa}
            <div class="destaque-vaga-texto">
                ${selo}
                <strong>${escapeHtml(titulo)}</strong>
                ${aviso ? `<small>${escapeHtml(aviso)}</small>` : ''}
            </div>
            <div class="destaque-vaga-botoes">
                ${botao('antes', 'Antes', `Passar ${nome} para a vaga ${posicao}`, posicao === 0)}
                ${botao('depois', 'Depois', `Passar ${nome} para a vaga ${posicao + 2}`, posicao >= quantas - 1)}
                ${botao('tirar', 'Tirar', config.tirar(nome), false)}
            </div>
        </li>`;
}

function vagaLivreHtml(qual, posicao, padrao) {
    return `
        <li class="destaque-vaga destaque-vaga--livre">
            <span class="destaque-vaga-numero" aria-hidden="true">${posicao + 1}</span>
            <div class="destaque-vaga-texto">
                <b>Vaga livre</b>
                <small>${qual === 'destaques'
                    ? `Enquanto estiver livre, o carrossel mostra o destaque padrão “${escapeHtml(padrao?.titulo || '')}”.`
                    : 'Use o botão Fixar de uma notícia abaixo.'}</small>
            </div>
        </li>`;
}

function aoClicarNasVagas(evento) {
    const qual = evento.currentTarget.dataset.lista;
    const botao = evento.target.closest('button[data-vaga]');
    if (!botao || botao.disabled || !LISTAS[qual]) return;
    const acao = botao.dataset.vaga;
    if (acao === 'tentar') {
        carregarEscolhidas(qual);
        return;
    }
    const item = itemDaLista(qual, botao.closest('.destaque-vaga')?.dataset.id);
    if (!item) return;
    mexerNaLista(qual, acao, item.noticia || { id: item.id, titulo: item.titulo }, { foco: acao });
}

// ---- gravação ----

// A lista que volta da gravação só tem { id, titulo }: a notícia de cada um
// vem do que o quadro já tinha ou da lista da aba No site.
function juntarComNoticias(qual, itens) {
    const conhecidas = new Map(estado.listas[qual].itens.map((item) => [item.id, item.noticia]));
    if (estado.aba === 'aprovada') estado.lista.forEach((noticia) => conhecidas.set(idDe(noticia), noticia));
    return itens.map((item) => ({ ...item, noticia: conhecidas.get(item.id) ?? null }));
}

function avisoDaLista(qual, acao, noticia) {
    const { avisos, entrar } = LISTAS[qual];
    const nome = entreAspas(tituloDe(noticia));
    const posicao = posicaoNaLista(qual, noticia);
    if (acao === 'tirar') return avisos.tirou(nome);
    if (posicao === -1) return avisos.mudou;
    if (acao === entrar) return avisos.entrou(nome, posicao + 1);
    return avisos.moveu(nome, posicao + 1);
}

// qual: 'destaques' ou 'fixadas'. acao: 'destacar' ou 'fixar' (o "entrar"
// da lista), 'tirar', 'antes' ou 'depois'. opcoes: { motivo (vai para o
// histórico), quieto (sem aviso), foco (botão da vaga que volta a ter o
// foco) }. Devolve true se gravou.
async function mexerNaLista(qual, acao, noticia, opcoes = {}) {
    const config = LISTAS[qual];
    const lista = estado.listas[qual];
    if (listaTravada(qual)) return false;
    if (acao === config.entrar && posicaoNaLista(qual, noticia) === -1 && lista.itens.length >= config.maximo) {
        mostrarStatus(config.cheia, 'erro');
        return false;
    }

    lista.gravando = true;
    desenharVagas(qual);
    try {
        const itens = await config.mudar(acao, noticia, { motivo: opcoes.motivo || '' });
        lista.itens = juntarComNoticias(qual, itens);
    } catch (erro) {
        console.error(`Erro ao mudar ${config.nome}:`, erro);
        lista.gravando = false;
        desenharVagas(qual);
        if (!opcoes.quieto) mostrarStatus(erro?.message || config.erroAoMudar, 'erro');
        return false;
    }
    lista.gravando = false;
    desenharVagas(qual);
    if (opcoes.foco) devolverFocoNaVaga(qual, idDe(noticia), opcoes.foco);
    if (!opcoes.quieto) mostrarStatus(avisoDaLista(qual, acao, noticia), 'ok');
    return true;
}

// Depois de mover ou tirar, o quadro é desenhado de novo: o foco volta para
// o mesmo botão (a notícia mudou de vaga), para o outro de mover ou para o
// quadro, em vez de sumir.
function devolverFocoNaVaga(qual, id, acao) {
    const vaga = [...el(LISTAS[qual].vagas).querySelectorAll('.destaque-vaga[data-id]')]
        .find((elemento) => elemento.dataset.id === id);
    const alvo = vaga && [acao, acao === 'antes' ? 'depois' : 'antes', 'tirar']
        .map((nome) => vaga.querySelector(`[data-vaga="${nome}"]`))
        .find((botao) => botao && !botao.disabled);
    (alvo || el(LISTAS[qual].painel)).focus();
}

// Notícia que sai do site sai também do carrossel da Início e das fixadas.
// Se não der para tirar, o quadro mostra a vaga como "Saiu do site", e nem a
// Início nem a página Notícias mostram a notícia (ela não está mais no site).
async function tirarDasListas(noticias, mensagem) {
    const ids = noticias.map(idDe);
    const saiuDe = [];
    const falhouEm = [];
    const quaisSairam = new Set();
    for (const qual of Object.keys(LISTAS)) {
        estado.listas[qual].itens.forEach((item) => {
            if (ids.includes(item.id)) item.noticia = null;
        });
        const escolhidas = noticias.filter((noticia) => posicaoNaLista(qual, noticia) !== -1);
        if (!escolhidas.length) continue;

        let deuCerto = true;
        for (const noticia of escolhidas) {
            const tirou = await mexerNaLista(qual, 'tirar', noticia, { motivo: 'saiu do site', quieto: true });
            if (tirou) quaisSairam.add(idDe(noticia));
            deuCerto = tirou && deuCerto;
        }
        desenharVagas(qual);
        (deuCerto ? saiuDe : falhouEm).push(LISTAS[qual].nomeDaSaida);
    }
    if (!saiuDe.length && !falhouEm.length) return;

    const frase = /[.!?]$/.test(mensagem) ? mensagem : `${mensagem}.`;
    if (falhouEm.length) {
        mostrarStatus(`${frase} Mas não deu para tirar ${falhouEm.join(' nem ')}: use “Tirar” no quadro, no alto desta aba.`, 'erro');
    } else {
        mostrarStatus(`${frase} ${quaisSairam.size === 1 ? 'Ela também saiu' : 'Elas também saíram'} ${saiuDe.join(' e ')}.`, 'ok');
    }
}

// Painel Admin · Comunidade: o que acontece nos comentários (com nota) e nas
// dúvidas das páginas das instituições, e os problemas e sugestões que
// chegam pelo botão "Relatar" de todas as páginas do site.
//
//   Novidades  avaliações, dúvidas, problemas e sugestões novos (os que
//              chegaram depois do último "Marcar tudo como visto" ficam em
//              destaque), com atalho para responder na página da
//              instituição. O filtro "Problemas e sugestões" lê só os
//              relatos (mesmo que tenham chegado muitas avaliações depois),
//              com "Marcar como resolvido" e "Abrir a página", e uma caixa
//              em cada um para escolher quais apagar ("Apagar
//              selecionados"; o Histórico guarda quem apagou e uma cópia).
//              Abre direto nele com admin-comunidade.html#relatos (link do
//              push e do sino).
//   Histórico  tudo, inclusive o que foi apagado (com o texto guardado) e
//              quem apagou, com busca e filtros (Quando, Quem, O que fez e
//              Instituição). Abre direto com admin-comunidade.html#historico.
//              O admin marca registros para apagar ou limpa tudo; no lugar
//              fica um registro de quem limpou e quantos eram.
//
// Quem grava é o servidor (functions/comunidade.py e functions/relatos.py).
// Os dados chegam só por comunidade-dados.js (o roteiro de teste troca esse
// arquivo por uma cópia de mentira).
import {
    apagarRelatos, limparHistorico, listarAvisos, listarHistoricoPagina, listarRelatos, marcarAvisosVistos, observarAdmin,
    resolverRelato, sairDaConta
} from './comunidade-dados.js';
import {
    ACOES_COMUNIDADE, APAGADOS, avisoNovo, chaveDoConteudo, chavesApagadas, corDaAcao, detalheDaAcao, diaDoAviso,
    linkDaUnidade, paginaDoRelato, preposicaoNa, preposicaoSobre, relatoAberto, situacaoDaDuvida, textoDaAcao,
    textoDeBusca, textoDoAparelho
} from './comunidade-util.js';
import { historicoComFiltros, unicos } from './historico-filtros.js';
import { dataHora, haQuantoTempo } from './noticias-proprias-util.js';

const el = (id) => document.getElementById(id);

const estado = {
    iniciado: false,
    vistosEm: '',
    avisos: [],
    cursorAvisos: null,
    haMaisAvisos: false,
    carregandoAvisos: false,
    erroAvisos: false,
    mostrar: 'tudo',
    // filtro "Problemas e sugestões": lido à parte, com a própria paginação
    relatos: { itens: [], cursor: null, haMais: false, carregando: false, erro: false },
    // relatos com "Marcar como resolvido" ou "Reabrir" a caminho do servidor
    salvando: new Set(),
    // ids marcados para "Apagar selecionados" (só no filtro dos relatos;
    // zera ao trocar de filtro ou ler a lista de novo)
    selecionados: new Set(),
    apagando: false,
    historico: null,
    // aba Histórico: os registros na tela agora (depois dos filtros), os
    // marcados para "Apagar selecionados" e se uma limpeza está a caminho
    historicoMostrados: [],
    historicoSelecionados: new Set(),
    limpandoHistorico: false
};

// o servidor apaga até 100 relatos por pedido (functions/relatos.py)
const APAGAR_POR_VEZ = 100;
// e até 500 registros do histórico (functions/comunidade.py)
const LIMPAR_POR_VEZ = 500;

const ICONES = {
    problema: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.2M12 17h.01"/></svg>',
    sugestao: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg>',
    pino: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>',
    aparelho: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/></svg>'
};

function escapeHtml(texto) {
    return String(texto ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function estrelas(nota, rotulo = true) {
    const cheias = Math.max(0, Math.min(5, Number(nota) || 0));
    if (!cheias) return '';
    const aria = rotulo ? ` role="img" aria-label="nota ${cheias} de 5"` : ' aria-hidden="true"';
    return `<span class="com-estrelas"${aria}>${'★'.repeat(cheias)}<i>${'★'.repeat(5 - cheias)}</i></span>`;
}

function trecho(texto, limite) {
    const limpo = String(texto || '').replace(/\s+/g, ' ').trim();
    return limpo.length <= limite ? limpo : `${limpo.slice(0, limite - 1).trimEnd()}…`;
}

const linkExterno = (href, texto, classe = '') => `<a${classe ? ` class="${classe}"` : ''} href="${escapeHtml(href)}" target="_blank" rel="noopener">${texto}</a>`;

// ========================================================
// Novidades
// ========================================================

// problema ou sugestão do botão "Relatar": quem mandou, de qual página
// (com o endereço exato) e de qual aparelho
function cartaoDoRelato(aviso) {
    const tipo = aviso.subtipo === 'problema' ? 'problema' : 'sugestao';
    const problema = tipo === 'problema';
    const nova = avisoNovo(aviso, estado.vistosEm);
    const resolvido = aviso.resolvido === true;
    const pagina = paginaDoRelato(aviso.pagina);
    const titulo = escapeHtml(aviso.paginaTitulo || aviso.pagina || 'do site');
    const nomeDaPagina = pagina ? linkExterno(pagina, titulo) : `<strong>${titulo}</strong>`;

    // a hora em que foi resolvido fica no balão do mouse: ao lado da hora do
    // relato, duas horas na mesma linha confundiam
    const quem = aviso.resolvidoPor ? ` por ${escapeHtml(aviso.resolvidoPor)}` : '';
    const quando = aviso.resolvidoEm ? ` title="Resolvido em ${escapeHtml(dataHora(aviso.resolvidoEm))}"` : '';
    const situacao = resolvido
        ? `<span class="com-situacao com-situacao--ok"${quando}>Resolvido${quem}</span>`
        : '<span class="com-situacao com-situacao--aberto">Aberto</span>';

    const salvando = estado.salvando.has(aviso.id);
    const ocupado = salvando ? ' disabled aria-busy="true"' : '';
    const botao = resolvido
        ? `<button type="button" class="btn btn-secundario" data-resolver="${escapeHtml(aviso.id)}" data-valor="nao"${ocupado}>${salvando ? 'Salvando…' : 'Reabrir'}</button>`
        : `<button type="button" class="btn btn-primario" data-resolver="${escapeHtml(aviso.id)}" data-valor="sim"${ocupado}>${salvando ? 'Salvando…' : 'Marcar como resolvido'}</button>`;
    const abrir = pagina ? linkExterno(pagina, 'Abrir a página', 'btn btn-secundario') : '';

    const aparelho = textoDoAparelho(aviso.aparelho);
    const meta = [
        aviso.pagina ? `<span>${ICONES.pino}<code>${escapeHtml(aviso.pagina)}</code></span>` : '',
        aparelho ? `<span>${ICONES.aparelho}${escapeHtml(aparelho)}</span>` : ''
    ].join('');

    // a caixa para escolher quais apagar, só no filtro Problemas e sugestões
    const selecionavel = estado.mostrar === 'relatos';
    const selecionado = selecionavel && estado.selecionados.has(aviso.id);
    const rotulo = `Selecionar ${problema ? 'o problema' : 'a sugestão'} de ${aviso.nome || 'alguém'} na página ${aviso.paginaTitulo || aviso.pagina || 'do site'}`;
    const caixa = selecionavel
        ? `<label class="com-selecionar"><input type="checkbox" data-selecionar="${escapeHtml(aviso.id)}"${selecionado ? ' checked' : ''}${estado.apagando ? ' disabled' : ''} aria-label="${escapeHtml(rotulo)}"></label>`
        : '';
    const classes = ['com-novidade', nova && 'com-novidade--nova', resolvido && 'com-novidade--resolvida',
        selecionavel && 'com-novidade--selecionavel', selecionado && 'com-novidade--selecionada'].filter(Boolean).join(' ');

    return `
        <li class="${classes}">
            ${caixa}
            <span class="com-novidade-icone com-novidade-icone--${tipo}" aria-hidden="true">${ICONES[tipo]}</span>
            <div class="com-novidade-corpo">
                <div class="com-novidade-topo">
                    <span class="com-tipo com-tipo--${tipo}">${problema ? 'Problema' : 'Sugestão'}</span>
                    ${situacao}
                    ${nova ? '<span class="com-nova">Nova</span>' : ''}
                    <time datetime="${escapeHtml(aviso.em || '')}" title="${escapeHtml(dataHora(aviso.em))}">${escapeHtml(haQuantoTempo(aviso.em))}</time>
                </div>
                <p class="com-novidade-titulo"><strong>${escapeHtml(aviso.nome || 'Alguém')}</strong> ${problema ? 'relatou um problema' : 'deu uma sugestão'} na página ${nomeDaPagina}</p>
                ${aviso.texto ? `<p class="com-texto">${escapeHtml(aviso.texto)}</p>` : ''}
                ${meta ? `<p class="com-relato-meta">${meta}</p>` : ''}
            </div>
            <div class="com-novidade-acoes">${resolvido ? abrir + botao : botao + abrir}</div>
        </li>`;
}

function cartaoDoAviso(aviso) {
    if (aviso.tipo === 'relato') return cartaoDoRelato(aviso);
    const avaliacao = aviso.tipo === 'avaliacao';
    const nova = avisoNovo(aviso, estado.vistosEm);
    const unidade = escapeHtml(aviso.unidadeNome || 'a instituição');
    const pagina = aviso.link || linkDaUnidade(aviso.unidadeId, avaliacao ? 'quem-estudou' : 'duvidas');
    const nome = `<strong>${escapeHtml(aviso.nome || 'Alguém')}</strong>`;
    const linkDaPagina = linkExterno(pagina, unidade);

    let titulo;
    let extra;
    let acoes = linkExterno(pagina, 'Ver na página', 'btn btn-secundario');
    if (avaliacao) {
        const curso = aviso.curso ? ` <strong>${escapeHtml(aviso.curso)}</strong>${aviso.ano ? ` (${escapeHtml(aviso.ano)})` : ''}` : '';
        titulo = `${nome} avaliou${curso} ${preposicaoNa(aviso.unidadeNome)} ${linkDaPagina}`;
        extra = estrelas(aviso.nota)
            + (aviso.apagada ? '<span class="com-situacao com-situacao--apagada">Apagada</span>' : '')
            + (aviso.editada && !aviso.apagada ? '<span class="com-editada">editada</span>' : '');
    } else {
        const [situacao, classe] = situacaoDaDuvida(aviso);
        titulo = `${nome} perguntou ${preposicaoSobre(aviso.unidadeNome)} ${linkDaPagina}`;
        extra = `<span class="com-situacao com-situacao--${classe}">${situacao}</span>`;
        if (classe === 'sem') acoes = linkExterno(pagina, 'Responder', 'btn btn-primario') + acoes;
    }

    return `
        <li class="com-novidade${nova ? ' com-novidade--nova' : ''}${aviso.apagada ? ' com-novidade--apagada' : ''}">
            <span class="com-novidade-icone com-novidade-icone--${avaliacao ? 'avaliacao' : 'duvida'}" aria-hidden="true">${avaliacao ? '★' : '?'}</span>
            <div class="com-novidade-corpo">
                <div class="com-novidade-topo">
                    <span class="com-tipo com-tipo--${avaliacao ? 'avaliacao' : 'duvida'}">${avaliacao ? 'Avaliação' : 'Dúvida'}</span>
                    ${extra}
                    ${nova ? '<span class="com-nova">Nova</span>' : ''}
                    <time datetime="${escapeHtml(aviso.em || '')}" title="${escapeHtml(dataHora(aviso.em))}">${escapeHtml(haQuantoTempo(aviso.em))}</time>
                </div>
                <p class="com-novidade-titulo">${titulo}</p>
                ${aviso.texto ? `<p class="com-texto">${escapeHtml(aviso.texto)}</p>` : ''}
            </div>
            <div class="com-novidade-acoes">${acoes}</div>
        </li>`;
}

const semResposta = (aviso) => aviso.tipo === 'duvida' && !aviso.apagada && !Number(aviso.respostas);

function avisosVisiveis() {
    if (estado.mostrar === 'avaliacoes') return estado.avisos.filter((a) => a.tipo === 'avaliacao');
    if (estado.mostrar === 'sem-resposta') return estado.avisos.filter(semResposta);
    if (estado.mostrar === 'relatos') return estado.relatos.itens;
    return estado.avisos;
}

function desenharContadores() {
    const novas = estado.avisos.filter((a) => avisoNovo(a, estado.vistosEm)).length;
    const texto = novas && novas === estado.avisos.length && estado.haMaisAvisos ? `${novas}+` : String(novas);
    const contador = el('com-aba-contador');
    contador.textContent = texto;
    contador.hidden = novas === 0;
    el('com-marcar-vistos').disabled = novas === 0;
    const pendentes = estado.avisos.filter(semResposta).length;
    el('com-sem-resposta').textContent = pendentes ? `(${pendentes})` : '';
    const abertos = estado.relatos.itens.filter(relatoAberto).length;
    el('com-relatos-abertos').textContent = abertos ? `(${abertos})` : '';
}

function desenharNovidades() {
    const lista = el('com-novidades');
    desenharContadores();
    desenharSelecao();
    const relatos = estado.mostrar === 'relatos';
    // o filtro dos relatos tem a própria lista; os outros filtram as novidades
    const fonte = relatos ? estado.relatos : {
        itens: estado.avisos, carregando: estado.carregandoAvisos, erro: estado.erroAvisos, haMais: estado.haMaisAvisos
    };
    el('com-novidades-mais').hidden = !fonte.haMais || fonte.erro;
    el('com-novidades-mais').disabled = fonte.carregando;

    if (fonte.carregando && !fonte.itens.length) {
        lista.innerHTML = `<p class="com-vazio">${relatos ? 'Carregando problemas e sugestões...' : 'Carregando novidades...'}</p>`;
        return;
    }
    if (fonte.erro && !fonte.itens.length) {
        lista.innerHTML = `<p class="com-vazio">Não foi possível carregar ${relatos ? 'os problemas e sugestões' : 'as novidades'} agora.</p>`;
        return;
    }
    const avisos = avisosVisiveis();
    if (!avisos.length) {
        const vazio = {
            tudo: 'Nada por aqui ainda. Avaliações e dúvidas aparecem assim que alguém escrever na página de uma '
                + 'instituição, e problemas e sugestões quando alguém usar o botão “Relatar” de qualquer página.',
            avaliacoes: 'Nenhuma avaliação entre as novidades carregadas.',
            'sem-resposta': 'Nenhuma dúvida esperando resposta. 🎉',
            relatos: 'Nenhum problema ou sugestão ainda. Eles aparecem aqui quando alguém usa o botão “Relatar problema '
                + 'ou sugestão”, que fica no menu e no fim de cada página do site.'
        };
        lista.innerHTML = `<p class="com-vazio">${vazio[estado.mostrar]}</p>`;
        return;
    }

    // separadas por dia: Hoje, Ontem, 16 de novembro...
    const grupos = [];
    for (const aviso of avisos) {
        const dia = diaDoAviso(aviso.em);
        if (grupos.at(-1)?.dia !== dia) grupos.push({ dia, avisos: [] });
        grupos.at(-1).avisos.push(aviso);
    }
    lista.innerHTML = grupos.map((g) => `
        <h3 class="com-dia">${escapeHtml(g.dia)}</h3>
        <ul class="com-novidades">${g.avisos.map(cartaoDoAviso).join('')}</ul>`).join('');
}

async function carregarAvisos({ doZero = false } = {}) {
    if (estado.carregandoAvisos) return;
    if (doZero) {
        estado.avisos = [];
        estado.cursorAvisos = null;
    }
    estado.carregandoAvisos = true;
    estado.erroAvisos = false;
    desenharNovidades();
    try {
        const pagina = await listarAvisos({ depois: estado.cursorAvisos });
        estado.avisos.push(...pagina.registros);
        estado.cursorAvisos = pagina.cursor;
        estado.haMaisAvisos = Boolean(pagina.haMais);
    } catch (erro) {
        console.error('Erro ao carregar as novidades da comunidade:', erro);
        estado.erroAvisos = true;
    } finally {
        estado.carregandoAvisos = false;
        desenharNovidades();
    }
}

async function carregarRelatos({ doZero = false } = {}) {
    const relatos = estado.relatos;
    if (relatos.carregando) return;
    if (doZero) {
        relatos.itens = [];
        relatos.cursor = null;
        estado.selecionados = new Set();
    }
    relatos.carregando = true;
    relatos.erro = false;
    desenharNovidades();
    try {
        const pagina = await listarRelatos({ depois: relatos.cursor });
        relatos.itens.push(...pagina.registros);
        relatos.cursor = pagina.cursor;
        relatos.haMais = Boolean(pagina.haMais);
    } catch (erro) {
        console.error('Erro ao carregar os problemas e sugestões:', erro);
        relatos.erro = true;
    } finally {
        relatos.carregando = false;
        desenharNovidades();
    }
}

// "Marcar como resolvido" ou "Reabrir": o mesmo relato pode estar nas duas
// listas (Tudo e Problemas e sugestões)
async function resolver(id, resolvido) {
    if (estado.salvando.has(id)) return;
    estado.salvando.add(id);
    desenharNovidades();
    try {
        const gravado = await resolverRelato(id, resolvido);
        const campos = resolvido
            ? { resolvido: true, resolvidoPor: gravado.resolvidoPor || '', resolvidoEm: gravado.resolvidoEm || new Date().toISOString() }
            : { resolvido: false, resolvidoPor: '', resolvidoEm: '' };
        for (const aviso of [...estado.avisos, ...estado.relatos.itens]) {
            if (aviso.id === id) Object.assign(aviso, campos);
        }
    } catch (erro) {
        console.error('Erro ao marcar o relato:', erro);
        alert(erro?.message || 'Não deu para salvar agora. Tente de novo.');
    } finally {
        estado.salvando.delete(id);
        desenharNovidades();
        // o botão foi desenhado de novo: o foco vai para o novo do mesmo relato
        el('com-novidades').querySelector(`[data-resolver="${CSS.escape(id)}"]`)?.focus();
    }
}

// ========================================================
// Apagar problemas e sugestões (só no filtro deles)
// ========================================================

// a barra "Selecionar todos · Só os resolvidos · N selecionados · Apagar
// selecionados", que só aparece no filtro dos relatos e com algum na lista
function desenharSelecao() {
    const itens = estado.relatos.itens;
    const mostrar = estado.mostrar === 'relatos' && itens.length > 0;
    el('com-selecao').hidden = !mostrar;
    if (!mostrar) return;

    // o que saiu da lista sai da seleção também
    const naLista = new Set(itens.map((relato) => relato.id));
    for (const id of estado.selecionados) {
        if (!naLista.has(id)) estado.selecionados.delete(id);
    }
    const quantos = estado.selecionados.size;
    const todos = el('com-selecionar-todos');
    todos.checked = quantos > 0 && quantos === itens.length;
    todos.indeterminate = quantos > 0 && quantos < itens.length;
    todos.disabled = estado.apagando;
    el('com-selecionar-resolvidos').disabled = estado.apagando || !itens.some((relato) => relato.resolvido === true);
    el('com-selecao-quantos').textContent = quantos === 0 ? 'Nenhum selecionado'
        : `${quantos} ${quantos === 1 ? 'selecionado' : 'selecionados'}`;

    const apagar = el('com-apagar-selecionados');
    apagar.disabled = quantos === 0 || estado.apagando;
    apagar.toggleAttribute('aria-busy', estado.apagando);
    apagar.textContent = estado.apagando ? 'Apagando…' : `Apagar selecionados${quantos ? ` (${quantos})` : ''}`;
}

function mostrarAvisoDaSelecao(texto) {
    const aviso = el('com-selecao-aviso');
    aviso.textContent = texto;
    aviso.hidden = !texto;
}

// marcar ou desmarcar um relato: só o cartão e a barra mudam (desenhar a
// lista de novo tiraria o foco da caixa)
function marcar(id, marcado) {
    if (marcado) estado.selecionados.add(id);
    else estado.selecionados.delete(id);
    mostrarAvisoDaSelecao('');
    el('com-novidades').querySelector(`[data-selecionar="${CSS.escape(id)}"]`)
        ?.closest('.com-novidade')?.classList.toggle('com-novidade--selecionada', marcado);
    desenharSelecao();
}

function selecionar(ids) {
    estado.selecionados = new Set(ids);
    mostrarAvisoDaSelecao('');
    desenharNovidades();
}

async function apagarSelecionados() {
    const ids = [...estado.selecionados];
    if (!ids.length || estado.apagando) return;
    const pergunta = ids.length === 1
        ? 'Apagar 1 relato?\n\nEle some do painel, do sino e da contagem, e não dá para desfazer. '
            + 'No Histórico fica quem apagou e uma cópia dele.'
        : `Apagar ${ids.length} relatos?\n\nEles somem do painel, do sino e da contagem, e não dá para desfazer. `
            + 'No Histórico fica quem apagou e uma cópia de cada um.';
    if (!confirm(pergunta)) return;

    estado.apagando = true;
    mostrarAvisoDaSelecao('');
    desenharNovidades();
    try {
        let apagados = 0;
        for (let inicio = 0; inicio < ids.length; inicio += APAGAR_POR_VEZ) {
            apagados += (await apagarRelatos(ids.slice(inicio, inicio + APAGAR_POR_VEZ))).apagados || 0;
        }
        // os que outra pessoa já tinha apagado também somem da lista
        const sairam = new Set(ids);
        estado.avisos = estado.avisos.filter((aviso) => !sairam.has(aviso.id));
        estado.relatos.itens = estado.relatos.itens.filter((relato) => !sairam.has(relato.id));
        estado.selecionados = new Set();
        mostrarAvisoDaSelecao(apagados === 1
            ? '1 relato apagado. O Histórico guarda quem apagou e uma cópia dele.'
            : `${apagados} relatos apagados. O Histórico guarda quem apagou e uma cópia de cada um.`);
    } catch (erro) {
        console.error('Erro ao apagar os relatos:', erro);
        alert(erro?.message || 'Não deu para apagar agora. Tente de novo.');
        // com mais de 100 escolhidos, a primeira parte pode ter saído: lê de novo
        if (ids.length > APAGAR_POR_VEZ) {
            estado.apagando = false;
            carregarAvisos({ doZero: true });
            carregarRelatos({ doZero: true });
            return;
        }
    } finally {
        estado.apagando = false;
        desenharNovidades();
    }
}

function escolherFiltro(mostrar) {
    estado.mostrar = mostrar;
    estado.selecionados = new Set();
    mostrarAvisoDaSelecao('');
    document.querySelectorAll('.com-chip').forEach((chip) => {
        const ativo = chip.dataset.mostrar === mostrar;
        chip.classList.toggle('com-chip--ativo', ativo);
        chip.setAttribute('aria-pressed', String(ativo));
    });
    // o push e o sino dos relatos abrem admin-comunidade.html#relatos
    history.replaceState(null, '', mostrar === 'relatos' ? '#relatos' : location.pathname + location.search);
    desenharNovidades();
}

async function marcarTudoComoVisto() {
    const botao = el('com-marcar-vistos');
    botao.disabled = true;
    try {
        estado.vistosEm = await marcarAvisosVistos();
        document.querySelectorAll('.admin-nav-contador').forEach((c) => { c.hidden = true; });
    } catch (erro) {
        console.error('Erro ao marcar as novidades como vistas:', erro);
        alert('Não consegui marcar como visto agora. Tente de novo.');
    }
    desenharNovidades();
}

// ========================================================
// Histórico
// ========================================================

function quemFez(registro) {
    if (registro.sistema) return '<span class="com-nome">Sistema</span> <small>Console do Firebase ou servidor</small>';
    if (registro.admin) {
        return `${escapeHtml(registro.email || registro.nome || '—')} <span class="com-papel">admin</span>`;
    }
    return `<span class="com-nome">${escapeHtml(registro.nome || 'Conta sem nome')}</span>`;
}

// "apagou problemas e sugestões": não é de instituição nenhuma, então tem o
// próprio desenho, com a cópia de cada relato apagado
function relatosApagados(registro) {
    const itens = registro.relatosApagados || [];
    const quantos = Number(registro.quantos) || itens.length;
    const linhas = itens.map((relato) => {
        const tipo = relato.subtipo === 'problema' ? 'Problema' : 'Sugestão';
        const pagina = escapeHtml(relato.paginaTitulo || relato.pagina || 'do site');
        const de = relato.nome ? `, de ${escapeHtml(relato.nome)}` : '';
        return `
            <li><strong>${tipo}</strong> na página ${pagina}${de}${relato.resolvido ? ' (resolvido)' : ''}
                ${relato.texto ? `“${escapeHtml(relato.texto)}”` : ''}
                ${relato.escritoEm ? `<small>${escapeHtml(dataHora(relato.escritoEm))}</small>` : ''}</li>`;
    }).join('');
    return `
        <div class="com-apagado">
            <span class="com-apagado-rotulo">${quantos === 1 ? 'Relato apagado' : `${quantos} relatos apagados`}</span>
            ${linhas ? `
            <details class="com-respostas-apagadas">
                <summary>Ver ${itens.length === 1 ? 'o relato apagado' : `os ${itens.length} relatos apagados`}</summary>
                <ul>${linhas}</ul>
            </details>` : ''}
        </div>`;
}

// "limpou o histórico": quantos registros saíram e de quando a quando eram
function limpezaDoHistorico(registro) {
    const quantos = Number(registro.quantos) || 0;
    let rotulo = quantos === 1 ? '1 registro apagado' : `${quantos} registros apagados`;
    if (registro.tudo) rotulo = `Todo o histórico foi limpo (${rotulo})`;
    let periodo = '';
    if (registro.de && registro.ate) {
        const de = dataHora(registro.de);
        const ate = dataHora(registro.ate);
        periodo = de === ate ? `${quantos === 1 ? 'Era um registro' : 'Eram registros'} de ${de}` : `Eram registros de ${de} a ${ate}`;
    }
    return `
        <div class="com-apagado">
            <span class="com-apagado-rotulo">${escapeHtml(rotulo)}</span>
            ${periodo ? `<span class="com-meta">${escapeHtml(periodo)}</span>` : ''}
        </div>`;
}

function conteudo(registro, apagadoDepois) {
    if (registro.acao === 'apagou_relatos') return relatosApagados(registro);
    if (registro.acao === 'limpou_historico') return limpezaDoHistorico(registro);
    const unidade = linkExterno(linkDaUnidade(registro.unidadeId, registro.tipo === 'comentario' ? 'quem-estudou' : 'duvidas'),
        escapeHtml(registro.unidadeNome || 'Instituição'), 'com-unidade');
    const tag = apagadoDepois ? '<span class="com-apagado-depois">apagado depois</span>' : '';
    const meta = (partes) => {
        const texto = partes.filter(Boolean).join(' · ');
        return texto ? `<span class="com-meta">${texto}</span>` : '';
    };
    const cursoEAno = [escapeHtml(registro.curso), registro.ano ? escapeHtml(registro.ano) : ''];
    const naDuvida = registro.perguntaTexto
        ? `na dúvida de ${escapeHtml(registro.perguntaAutorNome || 'alguém')}: “${escapeHtml(trecho(registro.perguntaTexto, 140))}”`
        : '';
    const citacao = (texto) => (texto ? `<p class="com-citacao">“${escapeHtml(trecho(texto, 260))}”</p>` : '');
    const apagado = (rotulo, partes) => `
        <div class="com-apagado">
            <span class="com-apagado-rotulo">${rotulo}</span>
            ${registro.texto ? `<p>“${escapeHtml(registro.texto)}”</p>` : ''}
            ${meta(partes)}
        </div>`;
    const escrito = (palavra) => (registro.escritoEm ? `${palavra} em ${escapeHtml(dataHora(registro.escritoEm))}` : '');

    switch (registro.acao) {
        case 'comentou':
            return `${unidade}${tag}${citacao(registro.texto)}${meta(cursoEAno)}`;
        case 'editou_comentario':
            return `${unidade}${citacao(registro.texto)}${meta([
                registro.textoAntes && registro.textoAntes !== registro.texto ? `antes: “${escapeHtml(trecho(registro.textoAntes, 140))}”` : '',
                ...cursoEAno
            ])}`;
        case 'apagou_comentario':
            return unidade + apagado(`Comentário apagado${registro.nota ? ` · nota ${estrelas(registro.nota, false)}` : ''}`,
                [escapeHtml(registro.autorNome), ...cursoEAno, escrito('escrito')]);
        case 'perguntou':
            return `${unidade}${tag}${citacao(registro.texto)}`;
        case 'apagou_duvida': {
            const respostas = registro.respostasApagadas || [];
            const lista = respostas.length ? `
                <details class="com-respostas-apagadas">
                    <summary>Ver ${respostas.length === 1 ? 'a resposta apagada' : `as ${respostas.length} respostas apagadas`}</summary>
                    <ul>${respostas.map((r) => `
                        <li><strong>${escapeHtml(r.equipe ? `${r.autorNome || 'Equipe'} (Equipe Futuro+)` : r.autorNome || 'Alguém')}</strong>
                            “${escapeHtml(r.texto || '')}”
                            ${r.escritoEm ? `<small>${escapeHtml(dataHora(r.escritoEm))}</small>` : ''}</li>`).join('')}</ul>
                </details>` : '';
            return unidade + apagado('Dúvida apagada', [escapeHtml(registro.autorNome), escrito('perguntou')]) + lista;
        }
        case 'respondeu':
            return `${unidade}${tag}${citacao(registro.texto)}${meta([naDuvida])}`;
        case 'editou_resposta':
            return `${unidade}${citacao(registro.texto)}${meta([
                registro.textoAntes ? `antes: “${escapeHtml(trecho(registro.textoAntes, 140))}”` : '', naDuvida
            ])}`;
        case 'apagou_resposta':
            return unidade + apagado('Resposta apagada', [escapeHtml(registro.autorNome), naDuvida, escrito('escrita')]);
        default:
            return `${unidade}${citacao(registro.texto)}`;
    }
}

function linhaDoHistorico(registro, apagados) {
    const detalhe = detalheDaAcao(registro);
    const comNota = registro.acao === 'comentou' ? ` ${estrelas(registro.nota)}` : '';
    const apagadoDepois = !APAGADOS.includes(registro.acao) && apagados.has(chaveDoConteudo(registro));
    const marcado = estado.historicoSelecionados.has(registro.id);
    const caixa = `<input type="checkbox" data-registro="${escapeHtml(registro.id)}"${marcado ? ' checked' : ''}${
        estado.limpandoHistorico ? ' disabled' : ''} aria-label="Selecionar o registro de ${escapeHtml(dataHora(registro.em))}">`;
    return `
        <tr${marcado ? ' class="com-registro--marcado"' : ''}>
            <td class="historico-quando"><div class="com-registro-quando">${caixa}<span><strong>${escapeHtml(dataHora(registro.em))}</strong><small>${escapeHtml(haQuantoTempo(registro.em))}</small></span></div></td>
            <td class="historico-quem">${quemFez(registro)}</td>
            <td><span class="historico-acao historico-acao--${corDaAcao(registro)}">${escapeHtml(textoDaAcao(registro))}</span>${comNota}${detalhe
                ? ` <small class="historico-detalhe">${escapeHtml(detalhe)}</small>` : ''}</td>
            <td class="com-conteudo">${conteudo(registro, apagadoDepois)}</td>
        </tr>`;
}

function desenharHistorico(registros, { filtrando, carregando, erro }) {
    const vazio = (texto) => `<tr><td colspan="4" class="tabela-vazia">${texto}</td></tr>`;
    const apagados = chavesApagadas(estado.historico ? estado.historico.registros : registros);
    let html;
    if (carregando) html = vazio('Carregando histórico...');
    else if (erro) html = vazio('Não foi possível carregar o histórico agora.');
    else if (registros.length) html = registros.map((r) => linhaDoHistorico(r, apagados)).join('');
    else html = vazio(filtrando ? 'Nenhum registro com esses filtros.'
        : 'Nada registrado ainda. O histórico começa no próximo comentário, nota ou dúvida das instituições.');
    estado.historicoMostrados = carregando || erro ? [] : registros;
    el('historico-corpo').innerHTML = html;
    desenharSelecaoDoHistorico();
}

// a barra "Selecionar todos os mostrados · N selecionados · Apagar
// selecionados · Limpar todo o histórico", que aparece com algum registro
// carregado. Só dá para marcar o que está na tela: o que um filtro esconde
// sai da seleção, para nunca apagar sem ver.
function desenharSelecaoDoHistorico() {
    const mostrados = estado.historicoMostrados;
    const carregados = estado.historico?.registros?.length || 0;
    el('historico-selecao').hidden = carregados === 0;
    const naTela = new Set(mostrados.map((registro) => registro.id));
    for (const id of estado.historicoSelecionados) {
        if (!naTela.has(id)) estado.historicoSelecionados.delete(id);
    }
    const quantos = estado.historicoSelecionados.size;
    const todos = el('historico-selecionar-todos');
    todos.checked = quantos > 0 && quantos === mostrados.length;
    todos.indeterminate = quantos > 0 && quantos < mostrados.length;
    todos.disabled = estado.limpandoHistorico || !mostrados.length;
    el('historico-selecao-quantos').textContent = quantos === 0 ? 'Nenhum selecionado'
        : `${quantos} ${quantos === 1 ? 'selecionado' : 'selecionados'}`;
    const apagar = el('historico-apagar-selecionados');
    apagar.disabled = quantos === 0 || estado.limpandoHistorico;
    apagar.toggleAttribute('aria-busy', estado.limpandoHistorico);
    apagar.textContent = estado.limpandoHistorico ? 'Apagando…' : `Apagar selecionados${quantos ? ` (${quantos})` : ''}`;
    el('historico-limpar-tudo').disabled = estado.limpandoHistorico;
}

function avisoDoHistorico(texto) {
    const aviso = el('historico-selecao-aviso');
    aviso.textContent = texto;
    aviso.hidden = !texto;
}

// marcar ou desmarcar: só a linha e a barra mudam (desenhar a tabela de novo
// tiraria o foco da caixa)
function marcarRegistros(ids, marcado) {
    for (const id of ids) {
        if (marcado) estado.historicoSelecionados.add(id);
        else estado.historicoSelecionados.delete(id);
        const caixa = el('historico-corpo').querySelector(`[data-registro="${CSS.escape(id)}"]`);
        if (caixa) caixa.checked = marcado;
        caixa?.closest('tr')?.classList.toggle('com-registro--marcado', marcado);
    }
    avisoDoHistorico('');
    desenharSelecaoDoHistorico();
}

// "Apagar selecionados" ou, com tudo, "Limpar todo o histórico"
async function apagarDoHistorico({ tudo = false } = {}) {
    const ids = [...estado.historicoSelecionados];
    if (estado.limpandoHistorico || (!tudo && !ids.length)) return;
    let pergunta;
    if (tudo) {
        pergunta = 'Limpar todo o histórico da Comunidade?\n\nTodos os registros somem de vez, inclusive as cópias do '
            + 'que foi apagado nos comentários, dúvidas e relatos, e não dá para desfazer. Fica só um registro dizendo '
            + 'quem limpou e quantos eram.';
    } else if (ids.length === 1) {
        pergunta = 'Apagar 1 registro do histórico?\n\nEle some de vez e não dá para desfazer. Fica um registro dizendo '
            + 'quem apagou.';
    } else {
        pergunta = `Apagar ${ids.length} registros do histórico?\n\nEles somem de vez e não dá para desfazer. Fica um `
            + 'registro dizendo quem apagou e quantos eram.';
    }
    if (!confirm(pergunta)) return;

    estado.limpandoHistorico = true;
    avisoDoHistorico('');
    desenharSelecaoDoHistorico();
    el('historico-corpo').querySelectorAll('[data-registro]').forEach((caixa) => { caixa.disabled = true; });
    try {
        let apagados = 0;
        if (tudo) {
            apagados = (await limparHistorico({ tudo: true })).apagados || 0;
        } else {
            for (let inicio = 0; inicio < ids.length; inicio += LIMPAR_POR_VEZ) {
                apagados += (await limparHistorico({ ids: ids.slice(inicio, inicio + LIMPAR_POR_VEZ) })).apagados || 0;
            }
        }
        estado.historicoSelecionados = new Set();
        avisoDoHistorico(apagados === 1
            ? '1 registro apagado. No lugar ficou um registro de quem apagou.'
            : `${apagados} registros apagados. No lugar ficou um registro de quem apagou e quantos eram.`);
    } catch (erro) {
        console.error('Erro ao apagar registros do histórico:', erro);
        alert(erro?.message || 'Não deu para apagar agora. Tente de novo.');
    } finally {
        estado.limpandoHistorico = false;
        // lê de novo: some o que saiu e aparece o registro da limpeza
        estado.historico.recarregar();
    }
}

const maiuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

const CAMPOS = [
    {
        chave: 'quem',
        rotulo: 'Quem',
        todos: 'Todo mundo',
        opcoes: (registros) => [
            ['equipe', 'Só a equipe (admins)'],
            ...unicos(registros.filter((r) => r.admin).map((r) => r.email)).sort((a, b) => a.localeCompare(b)).map((e) => [e, e])
        ],
        testar: (registro, valor) => (valor === 'equipe' ? registro.admin === true : registro.email === valor)
    },
    {
        chave: 'acao',
        rotulo: 'O que fez',
        todos: 'Tudo',
        opcoes: () => [
            ['apagados', 'Tudo o que foi apagado'],
            ...Object.entries(ACOES_COMUNIDADE).map(([chave, [texto]]) => [chave, maiuscula(texto)])
        ],
        testar: (registro, valor) => (valor === 'apagados' ? APAGADOS.includes(registro.acao) : registro.acao === valor)
    },
    {
        chave: 'unidade',
        rotulo: 'Instituição',
        todos: 'Todas',
        opcoes: (registros) => {
            const nomes = new Map(registros.map((r) => [r.unidadeId, r.unidadeNome || r.unidadeId]));
            return [...nomes].filter(([id]) => id).sort((a, b) => a[1].localeCompare(b[1]));
        },
        testar: (registro, valor) => registro.unidadeId === valor
    }
];

function carregarHistorico() {
    estado.historico ||= historicoComFiltros({
        barra: el('historico-filtros'),
        botaoMais: el('historico-mais'),
        buscarPagina: (cursor) => listarHistoricoPagina({ depois: cursor }),
        desenhar: desenharHistorico,
        busca: { dica: 'Nome, instituição, curso ou texto…', texto: textoDeBusca },
        campos: CAMPOS
    });
    estado.historico.recarregar();
}

// ========================================================
// Abas
// ========================================================

function abrirAba(aba, { focar = false } = {}) {
    const abas = ['novidades', 'historico'];
    if (!abas.includes(aba)) return;
    for (const nome of abas) {
        const botao = el(`aba-${nome}`);
        const ativa = nome === aba;
        botao.classList.toggle('aba-admin--ativa', ativa);
        botao.setAttribute('aria-selected', String(ativa));
        botao.tabIndex = ativa ? 0 : -1;
        el(`painel-${nome}`).hidden = !ativa;
        if (ativa && focar) botao.focus();
    }
    const endereco = estado.mostrar === 'relatos' ? '#relatos' : location.pathname + location.search;
    history.replaceState(null, '', aba === 'historico' ? '#historico' : endereco);
    if (aba === 'historico') {
        carregarHistorico();
        return;
    }
    carregarAvisos({ doZero: true });
    carregarRelatos({ doZero: true });
}

// ========================================================
// Inicialização
// ========================================================

function aoMudarLogin({ usuario, ehAdmin, vistosEm }) {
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

    if (estado.iniciado) return;
    estado.iniciado = true;
    estado.vistosEm = vistosEm || '';
    if (location.hash === '#relatos') escolherFiltro('relatos');
    abrirAba(location.hash === '#historico' ? 'historico' : 'novidades');
}

function ligarEventos() {
    el('logout-btn').addEventListener('click', async () => {
        await sairDaConta();
        window.location.href = 'login.html';
    });

    document.querySelectorAll('.aba-admin').forEach((botao) => {
        botao.addEventListener('click', () => abrirAba(botao.dataset.aba));
    });
    // setas trocam de aba, como nos outros painéis
    document.querySelector('.abas-admin').addEventListener('keydown', (evento) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(evento.key)) return;
        const atual = el('aba-novidades').getAttribute('aria-selected') === 'true' ? 'novidades' : 'historico';
        abrirAba(atual === 'novidades' ? 'historico' : 'novidades', { focar: true });
    });

    document.querySelectorAll('.com-chip').forEach((chip) => {
        chip.addEventListener('click', () => escolherFiltro(chip.dataset.mostrar));
    });

    el('com-novidades').addEventListener('click', (evento) => {
        const botao = evento.target.closest('[data-resolver]');
        if (botao) resolver(botao.dataset.resolver, botao.dataset.valor === 'sim');
    });
    el('com-novidades').addEventListener('change', (evento) => {
        const caixa = evento.target.closest('[data-selecionar]');
        if (caixa) marcar(caixa.dataset.selecionar, caixa.checked);
    });

    el('com-selecionar-todos').addEventListener('change', (evento) => {
        selecionar(evento.target.checked ? estado.relatos.itens.map((relato) => relato.id) : []);
    });
    el('com-selecionar-resolvidos').addEventListener('click', () => {
        selecionar(estado.relatos.itens.filter((relato) => relato.resolvido === true).map((relato) => relato.id));
    });
    el('com-apagar-selecionados').addEventListener('click', apagarSelecionados);

    // aba Histórico: marcar registros, apagar os marcados ou limpar tudo
    el('historico-corpo').addEventListener('change', (evento) => {
        const caixa = evento.target.closest('[data-registro]');
        if (caixa) marcarRegistros([caixa.dataset.registro], caixa.checked);
    });
    el('historico-selecionar-todos').addEventListener('change', (evento) => {
        const todos = estado.historicoMostrados.map((registro) => registro.id);
        if (evento.target.checked) marcarRegistros(todos, true);
        else marcarRegistros([...estado.historicoSelecionados], false);
    });
    el('historico-apagar-selecionados').addEventListener('click', () => apagarDoHistorico());
    el('historico-limpar-tudo').addEventListener('click', () => apagarDoHistorico({ tudo: true }));

    el('com-marcar-vistos').addEventListener('click', marcarTudoComoVisto);
    el('com-novidades-mais').addEventListener('click', () => (estado.mostrar === 'relatos' ? carregarRelatos() : carregarAvisos()));
}

ligarEventos();
observarAdmin(aoMudarLogin);

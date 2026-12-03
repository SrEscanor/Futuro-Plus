import { auth, db } from './firebase-config.js';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { localizarUnidade } from './geocodificacao.js';
import { parseCsvLine } from './csv.js';
import {
    escritasDoPlano, ligarZonaDeArquivo, planejarImportacao, revisarImportacao
} from './importacao-csv.js';
import { logoPadraoPorTipo, LOGO_FALLBACK } from './card-unidade.js';
import { casarFotos, listarUnidadesDoCps } from './fotos-cps.js';
import {
    collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch
} from 'firebase/firestore';
import { listarHistoricoUnidades, registrarNoHistorico } from './unidades-historico.js';
import { contar, listaDeMudancas, listaRecolhida, mudancasEntre } from './historico-edicoes.js';
import { campoAcao, campoQuem, historicoComFiltros, periodo } from './historico-filtros.js';
import { dataHora, haQuantoTempo } from './noticias-proprias-util.js';

// Painel Admin · Unidades, em duas abas:
//
//   Unidades   a importação do CSV, as ações em lote e a tabela das
//              unidades. Unidade editada à mão mostra quem editou e quando,
//              e o filtro "Editados à mão" escolhe também o período.
//   Histórico  tudo o que muda por aqui (instituicoes_historico, ver
//              unidades-historico.js), com busca e filtros (Quando, Quem, O
//              que fez e Unidade). Abre direto com admin-instituicoes.html#historico.
//              Registros:
//                criou / excluiu   unidadeId, unidadeNome, codigo
//                editou            unidadeId, unidadeNome, mudancas [{ campo, antes, depois }]
//                importou          arquivo, detalhe, unidades (nomes das que mudaram)
//                definiu_tipo      tipo, unidades
//                extraiu_logos / buscou_fotos / localizou   detalhe

const INSTITUICOES_COLLECTION = 'instituicoes';

// URL da function que baixa o .zip oficial da Etec, extrai a logo e sobe pro
// Storage — mesmo padrão de troca localhost/produção usado no chatbot.
const EXTRAIR_LOGO_URL = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://127.0.0.1:5001/futuroplus-bce54/southamerica-east1/extrair_logo_etec'
    : 'https://southamerica-east1-futuroplus-bce54.cloudfunctions.net/extrair_logo_etec';

// Tipo de instituição: hoje só há Etec, mas o campo é texto livre (com
// sugestões) para caber Fatec e, depois, faculdades particulares.
const TIPO_PADRAO = 'Etec';
const TIPOS_SUGERIDOS = ['Etec', 'Fatec'];

let instituicoesCache = [];
let editandoId = null;
let redesSociaisAtual = [];
let documentosAtual = [];
let cursosAtual = [];

// ========================================================
// Utilidades de texto (limpeza dos campos vindos do CSV)
// ========================================================

function limpar(txt) {
    return (txt || '').replace(/\s+/g, ' ').trim();
}

function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

// "Sem valor" pro tipo do campo: usado para não contar como "editado à mão"
// um campo que sempre esteve vazio (ex: lista nunca preenchida comparada
// com um campo que nunca existiu no Firestore).
function valorVazio(v) {
    if (v == null || v === '' || v === false) return true;
    if (Array.isArray(v)) return v.length === 0;
    if (typeof v === 'object') return Object.values(v).every(valorVazio);
    return false;
}

function urlSegura(url) {
    return /^https?:\/\//i.test(url || '') ? url : '';
}

function extrairNomeEmail(txt) {
    const t = txt || '';
    const emailMatch = t.match(/[\w.+-]+@[\w.-]+\.\w+/);
    const email = emailMatch ? emailMatch[0] : '';
    const nome = limpar(email ? t.replace(email, '') : t);
    return { nome, email };
}

function extrairTelefone(txt) {
    const partes = (txt || '').split(/Discagem Abreviada:/i);
    return {
        telefone: limpar(partes[0] || ''),
        discagemAbreviada: limpar(partes[1] || '')
    };
}

function extrairRedesSociais(txt) {
    const redes = ['Facebook', 'Instagram', 'Linkedin', 'Youtube', 'Tiktok', 'Whatsapp', 'X'];
    const regex = new RegExp(`\\b(${redes.join('|')})\\s*:\\s*(\\S+)`, 'gi');
    const out = [];
    let m;
    while ((m = regex.exec(txt || '')) !== null) {
        const rede = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
        out.push({ rede, url: m[2] });
    }
    return out;
}

function extrairDocumentos(txt) {
    const regex = /([A-ZÀ-Ý][a-zà-ÿ]+(?:\s+de\s+[A-ZÀ-Ýa-zà-ÿ]+)+)\s*:\s*([^-]+?)\s*-\s*(https?:\/\/\S+)/g;
    const out = [];
    let m;
    while ((m = regex.exec(txt || '')) !== null) {
        out.push({ tipo: limpar(m[1]), descricao: limpar(m[2]), url: m[3].trim() });
    }
    return out;
}

// As Etecs exportam "Cursos Técnicos" etc.; as Fatecs exportam "Cursos
// Superiores de Tecnologia Presenciais/EaD" — o CSV é o mesmo formato de
// colunas, só muda o vocabulário das categorias dentro da coluna "Cursos".
const CATEGORIA_GATILHOS = [
    'Cursos Técnicos', 'Ensino Médio', 'Articulação dos Ensinos', 'Especialização Técnica',
    'Cursos Superiores de Tecnologia Presenciais', 'Cursos Superiores de Tecnologia EaD'
];

// Duas categorias podem aparecer coladas separadas só por espaços (sem curso
// entre elas), o que a heurística de transição minúscula->maiúscula não
// detecta (não há transição, só espaço). Aqui procuramos um novo cabeçalho
// começando no meio do token e quebramos ali também.
function dividirCabecalhosColados(tokens) {
    const resultado = [];
    for (const tok of tokens) {
        let restante = tok;
        while (true) {
            let menorIdx = -1;
            for (const gatilho of CATEGORIA_GATILHOS) {
                const idx = restante.toLowerCase().indexOf(gatilho.toLowerCase(), 1);
                if (idx !== -1 && (menorIdx === -1 || idx < menorIdx)) menorIdx = idx;
            }
            if (menorIdx === -1) {
                const limpo = restante.trim();
                if (limpo) resultado.push(limpo);
                break;
            }
            const antes = restante.slice(0, menorIdx).trim();
            if (antes) resultado.push(antes);
            restante = restante.slice(menorIdx);
        }
    }
    return resultado;
}

function extrairCursos(txt) {
    const t = (txt || '').trim();
    if (!t) return [];
    // "EaD" é uma sigla estilizada (Educação a Distância) com maiúscula no
    // meio da palavra, o que confundiria a heurística de fronteira abaixo.
    // Normalizamos para "Ead" antes de dividir e devolvemos a grafia
    // original depois de tokenizar.
    const normalizado = t.replace(/\bEaD(?=[A-ZÀ-Ú]|\b)/g, 'Ead');
    // O CSV concatena categoria+cursos sem separador algum. A principal pista
    // de fronteira entre itens é a transição de uma letra minúscula/dígito/")"
    // direto para uma maiúscula (sem espaço) — texto normal sempre tem
    // espaço antes de uma palavra capitalizada, exceto exatamente aí.
    const comSeparadores = normalizado.replace(/(?<=[a-zà-úçã0-9)])(?=[A-ZÀ-Ú])/g, '');
    const tokensBrutos = comSeparadores.split('')
        .map((s) => s.trim().replace(/\bEad\b/g, 'EaD'))
        .filter(Boolean);
    const tokens = dividirCabecalhosColados(tokensBrutos);

    const ehCategoria = (tok) =>
        /^Cursos T[ée]cnicos/i.test(tok) ||
        /^Ensino M[ée]dio/i.test(tok) ||
        /^Articula[cç][aã]o dos Ensinos/i.test(tok) ||
        /^Especializa[cç][aã]o T[ée]cnica/i.test(tok) ||
        /^Cursos Superiores de Tecnologia/i.test(tok);

    const cursos = [];
    let categoriaAtual = '';
    for (const tok of tokens) {
        if (ehCategoria(tok)) {
            categoriaAtual = tok;
        } else if (categoriaAtual) {
            cursos.push({ categoria: categoriaAtual, nome: tok });
        }
    }
    return cursos;
}

// O CSV de unidades (tanto o das Etecs quanto o das Fatecs) não tem uma
// coluna de tipo — mas o próprio nome já vem com o prefixo, então dá pra
// detectar sem precisar do "Definir tipo" em lote depois de importar.
function detectarTipoPeloNome(nome) {
    const n = (nome || '').trim();
    if (/^fatec\b/i.test(n)) return 'Fatec';
    if (/^etec\b/i.test(n)) return 'Etec';
    return TIPO_PADRAO;
}

function sanitizarId(texto) {
    const base = (texto || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    return base || `instituicao_${Date.now()}`;
}

// ========================================================
// Parser de CSV (";" delimitado, com campos entre aspas)
// ========================================================


function parseLinhaInstituicao(linha, tipoForcado) {
    const campos = parseCsvLine(linha);
    if (campos.length < 17) return null;

    const [
        codigo, nome, historico, cnpj, regiao, municipio,
        direcaoTxt, direcaoAdmTxt, direcaoAcadTxt,
        telefoneTxt, aniversario, endereco, site,
        redesTxt, documentosTxt, logotipoZipTxt, cursosTxt
    ] = campos;

    if (!limpar(nome)) return null;

    const { telefone, discagemAbreviada } = extrairTelefone(telefoneTxt);

    return {
        codigo: limpar(codigo),
        nome: limpar(nome),
        // o CSV é a exportação oficial do CPS, tanto para Etecs quanto Fatecs.
        // Se o admin escolheu o tipo na importação (útil quando o nome não
        // vem com o prefixo "Etec"/"Fatec"), ele vale para o arquivo inteiro.
        tipo: tipoForcado || detectarTipoPeloNome(nome),
        historico: limpar(historico),
        cnpj: limpar(cnpj),
        regiao: limpar(regiao),
        municipio: limpar(municipio),
        endereco: limpar(endereco),
        site: limpar(site),
        aniversarioCidade: limpar(aniversario),
        telefone,
        discagemAbreviada,
        direcao: {
            geral: extrairNomeEmail(direcaoTxt),
            administrativa: extrairNomeEmail(direcaoAdmTxt),
            academica: extrairNomeEmail(direcaoAcadTxt),
        },
        redesSociais: extrairRedesSociais(redesTxt),
        documentos: extrairDocumentos(documentosTxt),
        cursos: extrairCursos(cursosTxt),
        // O campo "Logotipo" do CSV é um link para um .zip (não uma imagem
        // pronta) com a logo oficial da unidade em 3 versões. Guardamos o
        // link aqui para o botão "Extrair logos" processar depois — não
        // definimos logotipoUrl diretamente para não sobrescrever um link
        // que o admin já tenha cadastrado manualmente.
        logotipoZipUrl: urlSegura(limpar(logotipoZipTxt)),
    };
}

function csvParaInstituicoes(texto, tipoForcado) {
    const semBom = texto.replace(/^﻿/, '');
    const linhas = semBom.split(/\r\n|\n|\r/).filter((l) => l.trim().length > 0);
    if (linhas.length < 2) return [];
    return linhas.slice(1).map((linha) => parseLinhaInstituicao(linha, tipoForcado)).filter(Boolean);
}

// ========================================================
// Renderização
// ========================================================

const DESCRICAO_PRECISAO = {
    escola: 'Localizada pelo prédio da escola no mapa',
    numero: 'Localizada pela rua e número',
    rua: 'Localizada só pela rua',
    manual: 'Coordenadas informadas manualmente',
    cidade: 'Só o centro da cidade: confira o endereço ou cole as coordenadas'
};

// ok | so_cidade | nao_encontrada | nao_localizada
function situacaoLocalizacao(instituicao) {
    const loc = instituicao.localizacao;
    if (loc?.lat != null) return loc.precisao === 'cidade' ? 'so_cidade' : 'ok';
    // a falha só vale para o endereço tentado; se o admin corrigir, tenta de novo
    if (loc?.naoEncontrada && (loc.endereco || '') === (instituicao.endereco || '')) return 'nao_encontrada';
    return 'nao_localizada';
}

function indicadorLocalizacao(instituicao) {
    switch (situacaoLocalizacao(instituicao)) {
        case 'ok': return { icone: '📍', titulo: DESCRICAO_PRECISAO[instituicao.localizacao.precisao] || 'Localizada' };
        case 'so_cidade': return { icone: '≈', titulo: DESCRICAO_PRECISAO.cidade };
        case 'nao_encontrada': return { icone: '✕', titulo: 'Não encontrada pelo endereço: cole as coordenadas do Google Maps' };
        default: return { icone: '—', titulo: 'Ainda não localizada no mapa' };
    }
}

// Pendentes para o botão: nunca localizadas, ou cujo endereço mudou desde a
// última localização automática. Não encontradas não são repetidas (daria o
// mesmo resultado) e coordenadas manuais nunca são sobrescritas.
function precisaLocalizar(instituicao) {
    const situacao = situacaoLocalizacao(instituicao);
    if (situacao === 'nao_localizada') return true;
    if (situacao === 'nao_encontrada') return false;
    const loc = instituicao.localizacao;
    return loc.precisao !== 'manual' && (loc.endereco || '') !== (instituicao.endereco || '');
}

// Substitui o campo inteiro (updateDoc), para não sobrar marca de falha
// antiga junto de coordenadas novas, ou coordenadas velhas junto de uma falha.
function gravarLocalizacao(id, unidade, localizacao) {
    const valor = localizacao || {
        naoEncontrada: true,
        endereco: unidade.endereco || '',
        tentadoEm: new Date().toISOString()
    };
    return updateDoc(doc(db, INSTITUICOES_COLLECTION, id), { localizacao: valor }).then(() => valor);
}

let filtroSemLocalizacao = false;
let filtroEditados = false;
// período do filtro dos editados à mão: '', 'hoje', '7', '30' ou 'antigos'
let filtroEditadosQuando = '';

const DIA = 24 * 60 * 60 * 1000;

// Quando a unidade foi editada à mão pela última vez. Unidade editada antes
// de "editadoEm" existir usa a última gravação feita no painel.
function editadoEm(unidade) {
    return unidade.editadoEm || unidade.atualizadoEm || '';
}

// O período do filtro "Editados à mão": as opções dos históricos (hoje, 7 e
// 30 dias) e "há mais de 30 dias"
function editadaNoPeriodo(unidade) {
    if (!filtroEditadosQuando) return true;
    const tempo = new Date(editadoEm(unidade) || 0).getTime() || 0;
    if (filtroEditadosQuando === 'antigos') return tempo < Date.now() - 30 * DIA;
    const [inicio] = periodo({ quando: filtroEditadosQuando });
    return inicio === null || tempo >= inicio;
}

// Ordem usada quando a coluna "Mapa" é clicada: localizadas primeiro (crescente).
const RANK_LOCALIZACAO = { ok: 0, so_cidade: 1, nao_encontrada: 2, nao_localizada: 3 };

const EXTRATORES_ORDENACAO = {
    codigo: (e) => e.codigo || '',
    nome: (e) => e.nome || '',
    municipio: (e) => e.municipio || '',
    regiao: (e) => e.regiao || '',
    cursos: (e) => (e.cursos || []).length,
    mapa: (e) => RANK_LOCALIZACAO[situacaoLocalizacao(e)],
    // sem coluna própria: é a ordem enquanto o filtro "Editados à mão" está ligado
    editadoEm: (e) => new Date(editadoEm(e) || 0).getTime() || 0
};

let ordenacao = { coluna: 'nome', direcao: 'asc' };

function atualizarSetasOrdenacao() {
    document.querySelectorAll('.th-ordenavel').forEach((th) => {
        const seta = th.querySelector('.seta-ordenacao');
        if (!seta) return;
        seta.textContent = th.dataset.coluna === ordenacao.coluna
            ? (ordenacao.direcao === 'asc' ? '▲' : '▼')
            : '';
    });
}

function renderizarAlertaLocalizacao() {
    const alerta = document.getElementById('alerta-localizacao');
    const contagem = { so_cidade: 0, nao_encontrada: 0, nao_localizada: 0 };
    instituicoesCache.forEach((e) => {
        const situacao = situacaoLocalizacao(e);
        if (situacao !== 'ok') contagem[situacao]++;
    });
    const total = contagem.so_cidade + contagem.nao_encontrada + contagem.nao_localizada;

    alerta.hidden = total === 0;
    if (total === 0) {
        filtroSemLocalizacao = false;
        return;
    }

    const itens = [];
    if (contagem.nao_localizada) {
        itens.push(`<li><strong>${contagem.nao_localizada}</strong> ainda não localizada(s) (—): clique em <strong>📍 Localizar unidades</strong>.</li>`);
    }
    if (contagem.nao_encontrada) {
        itens.push(`<li><strong>${contagem.nao_encontrada}</strong> não encontrada(s) pelo endereço (✕).</li>`);
    }
    if (contagem.so_cidade) {
        itens.push(`<li><strong>${contagem.so_cidade}</strong> só com o centro da cidade (≈).</li>`);
    }
    const dicaManual = contagem.nao_encontrada || contagem.so_cidade
        ? '<p>Nas marcadas com ✕ ou ≈, clique em ✏️ e cole as coordenadas do Google Maps (botão direito no local → clique nos números).</p>'
        : '';

    document.getElementById('alerta-localizacao-texto').innerHTML = `
        <strong>⚠️ ${total} unidade(s) sem localização precisa no mapa</strong>
        <p>Elas não entram direito nas buscas por Etecs mais próximas, no site e no assistente.</p>
        <ul>${itens.join('')}</ul>
        ${dicaManual}`;

    document.getElementById('btn-filtrar-sem-localizacao').textContent =
        filtroSemLocalizacao ? 'Mostrar todas as unidades' : 'Mostrar só essas';
}

// As unidades que estão na tela agora (busca + filtro de localização).
// Usada pela tabela e pela ação de definir tipo em lote.
function unidadesVisiveis() {
    const filtro = (document.getElementById('busca-unidade').value || '').trim().toLowerCase();

    return instituicoesCache
        .filter((e) => !filtroSemLocalizacao || situacaoLocalizacao(e) !== 'ok')
        .filter((e) => !filtroEditados || ((e.camposEditados || []).length && editadaNoPeriodo(e)))
        .filter((e) => !filtro
            || (e.nome || '').toLowerCase().includes(filtro)
            || (e.municipio || '').toLowerCase().includes(filtro)
            || (e.codigo || '').toLowerCase().includes(filtro))
        .sort((a, b) => {
            const extrator = EXTRATORES_ORDENACAO[ordenacao.coluna] || EXTRATORES_ORDENACAO.nome;
            const va = extrator(a);
            const vb = extrator(b);
            const comparacao = typeof va === 'number'
                ? va - vb
                : String(va).localeCompare(String(vb), 'pt-BR');
            return ordenacao.direcao === 'asc' ? comparacao : -comparacao;
        });
}

// Marcar linhas serve para agir em um grupo que a busca não isola sozinha
// (ex.: escolher 12 unidades espalhadas e definir o tipo só nelas).
// Guardamos os ids, então a marcação sobrevive a filtrar e buscar de novo.
const selecionadas = new Set();

function atualizarBarraSelecao() {
    const barra = document.getElementById('barra-selecao');
    barra.hidden = selecionadas.size === 0;
    document.getElementById('qtd-selecionadas').textContent = selecionadas.size;

    const visiveis = unidadesVisiveis();
    const marcadaTodas = visiveis.length > 0 && visiveis.every((e) => selecionadas.has(e.id));
    const checkTodas = document.getElementById('check-todas');
    checkTodas.checked = marcadaTodas;
    checkTodas.indeterminate = !marcadaTodas && visiveis.some((e) => selecionadas.has(e.id));
}

// Rótulos exibidos no selo "editado à mão" — mesmo padrão usado no
// catálogo de cursos.
const ROTULO_CAMPO = {
    codigo: 'código',
    nome: 'nome',
    tipo: 'tipo',
    historico: 'histórico',
    cnpj: 'CNPJ',
    regiao: 'região',
    municipio: 'município',
    endereco: 'endereço',
    telefone: 'telefone',
    discagemAbreviada: 'discagem abreviada',
    aniversarioCidade: 'aniversário da cidade',
    site: 'site',
    logotipoUrl: 'logotipo',
    direcao: 'direção',
    redesSociais: 'redes sociais',
    documentos: 'documentos',
    cursos: 'cursos oferecidos'
};

// "✏️ editado à mão por ana@... em 02/12/2026 15h30: endereço, telefone"
function seloDeEditada(unidade) {
    const campos = unidade.camposEditados || [];
    if (!campos.length) return '';
    const quem = unidade.atualizadoPor ? ` por ${escapeHtml(unidade.atualizadoPor)}` : '';
    const quando = editadoEm(unidade) ? ` em ${escapeHtml(dataHora(editadoEm(unidade)))}` : '';
    return `<div class="pendencia pendencia--manual">✏️ editado à mão${quem}${quando}: ${escapeHtml(campos.map((x) => ROTULO_CAMPO[x] || x).join(', '))}</div>`;
}

function renderizarTabela() {
    const corpo = document.getElementById('tabela-instituicoes-corpo');

    renderizarAlertaLocalizacao();
    atualizarSetasOrdenacao();

    const linhas = unidadesVisiveis();

    if (!linhas.length) {
        corpo.innerHTML = `<tr><td colspan="8" class="tabela-vazia">Nenhuma unidade encontrada.</td></tr>`;
        atualizarBarraSelecao();
        return;
    }

    corpo.innerHTML = linhas.map((e) => {
        const logo = e.logotipoUrl ? escapeHtml(e.logotipoUrl) : logoPadraoPorTipo(e.tipo);
        const mapa = indicadorLocalizacao(e);
        return `
        <tr>
            <td class="col-selecao">
                <input type="checkbox" class="check-unidade" data-id="${escapeHtml(e.id)}"
                    aria-label="Selecionar ${escapeHtml(e.nome)}" ${selecionadas.has(e.id) ? 'checked' : ''}>
            </td>
            <td>${escapeHtml(e.codigo)}</td>
            <td>
                <div class="cel-unidade">
                    <img src="${logo}" alt="" onerror="this.onerror=null;this.src='${LOGO_FALLBACK}';">
                    <span>
                        ${e.tipo ? `<span class="tag-tipo">${escapeHtml(e.tipo)}</span>` : ''}
                        ${escapeHtml(e.nome)}
                        ${seloDeEditada(e)}
                    </span>
                </div>
            </td>
            <td>${escapeHtml(e.municipio)}</td>
            <td>${escapeHtml(e.regiao)}</td>
            <td>${(e.cursos || []).length}</td>
            <td class="col-mapa" title="${escapeHtml(mapa.titulo)}">${mapa.icone}</td>
            <td class="col-acoes">
                <button type="button" class="btn-icone" data-acao="editar" data-id="${escapeHtml(e.id)}" title="Editar">✏️</button>
                <button type="button" class="btn-icone" data-acao="excluir" data-id="${escapeHtml(e.id)}" title="Excluir">🗑️</button>
            </td>
        </tr>`;
    }).join('');

    atualizarBarraSelecao();
}

function renderizarListaRedes() {
    const container = document.getElementById('lista-redes');
    if (!redesSociaisAtual.length) {
        container.innerHTML = '<p class="lista-vazia">Nenhuma rede social adicionada.</p>';
        return;
    }
    container.innerHTML = redesSociaisAtual.map((item, i) => {
        const url = urlSegura(item.url);
        const linkOuTexto = url
            ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(item.url)}</a>`
            : escapeHtml(item.url);
        return `
        <div class="linha-lista">
            <span class="texto-item"><strong>${escapeHtml(item.rede)}</strong> — ${linkOuTexto}</span>
            <button type="button" class="btn-remover" data-tipo="redes" data-idx="${i}">Remover</button>
        </div>`;
    }).join('');
}

function renderizarListaDocumentos() {
    const container = document.getElementById('lista-documentos');
    if (!documentosAtual.length) {
        container.innerHTML = '<p class="lista-vazia">Nenhum documento adicionado.</p>';
        return;
    }
    container.innerHTML = documentosAtual.map((item, i) => {
        const url = urlSegura(item.url);
        const linkOuTexto = url
            ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">link</a>`
            : '';
        return `
        <div class="linha-lista">
            <span class="texto-item"><strong>${escapeHtml(item.tipo)}</strong> — ${escapeHtml(item.descricao)} ${linkOuTexto}</span>
            <button type="button" class="btn-remover" data-tipo="documentos" data-idx="${i}">Remover</button>
        </div>`;
    }).join('');
}

function renderizarListaCursos() {
    const container = document.getElementById('lista-cursos');
    if (!cursosAtual.length) {
        container.innerHTML = '<p class="lista-vazia">Nenhum curso adicionado.</p>';
        return;
    }
    container.innerHTML = cursosAtual.map((item, i) => `
        <div class="linha-lista">
            <span class="texto-item"><span class="badge-categoria">${escapeHtml(item.categoria)}</span>${escapeHtml(item.nome)}</span>
            <button type="button" class="btn-remover" data-tipo="cursos" data-idx="${i}">Remover</button>
        </div>`).join('');
}

function renderizarListasDinamicas() {
    renderizarListaRedes();
    renderizarListaDocumentos();
    renderizarListaCursos();
}

// ========================================================
// Firestore
// ========================================================

async function carregarInstituicoes() {
    const snap = await getDocs(collection(db, INSTITUICOES_COLLECTION));
    instituicoesCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderizarTabela();
}

// Grava no histórico sem travar nada: a mudança em si já foi salva
function anotar(registro) {
    registrarNoHistorico(registro).catch((erro) => console.warn('A mudança foi salva, mas não entrou no histórico:', erro));
}

// O que vai para o histórico: os campos de controle ficam de fora, e a
// localização entra só quando as coordenadas foram coladas à mão
const FORA_DO_HISTORICO = ['atualizadoEm', 'atualizadoPor', 'camposEditados', 'editadoManualmente', 'editadoEm', 'localizacao'];
const coordenadasEmTexto = (local) => (local && Number.isFinite(local.lat) && Number.isFinite(local.lng)
    ? `${local.lat}, ${local.lng}` : '');

function mudancasDaUnidade(antes, dados) {
    const mudancas = mudancasEntre(antes, dados, { fora: FORA_DO_HISTORICO });
    if (dados.localizacao) {
        const de = coordenadasEmTexto(antes.localizacao);
        const para = coordenadasEmTexto(dados.localizacao);
        if (de !== para) mudancas.push({ campo: 'localizacao', antes: de, depois: para });
    }
    return mudancas;
}

async function salvarInstituicao(event) {
    event.preventDefault();

    const codigo = document.getElementById('f-codigo').value.trim();
    const nome = document.getElementById('f-nome').value.trim();
    if (!codigo || !nome) {
        alert('Código e nome da unidade são obrigatórios.');
        return;
    }

    const dados = {
        codigo,
        nome,
        tipo: document.getElementById('f-tipo').value.trim() || TIPO_PADRAO,
        historico: document.getElementById('f-historico').value.trim(),
        cnpj: document.getElementById('f-cnpj').value.trim(),
        regiao: document.getElementById('f-regiao').value.trim(),
        municipio: document.getElementById('f-municipio').value.trim(),
        endereco: document.getElementById('f-endereco').value.trim(),
        telefone: document.getElementById('f-telefone').value.trim(),
        discagemAbreviada: document.getElementById('f-discagem').value.trim(),
        aniversarioCidade: document.getElementById('f-aniversario').value.trim(),
        site: document.getElementById('f-site').value.trim(),
        logotipoUrl: document.getElementById('f-logotipo').value.trim(),
        direcao: {
            geral: {
                nome: document.getElementById('f-dir-nome').value.trim(),
                email: document.getElementById('f-dir-email').value.trim()
            },
            administrativa: {
                nome: document.getElementById('f-adm-nome').value.trim(),
                email: document.getElementById('f-adm-email').value.trim()
            },
            academica: {
                nome: document.getElementById('f-acad-nome').value.trim(),
                email: document.getElementById('f-acad-email').value.trim()
            }
        },
        redesSociais: redesSociaisAtual,
        documentos: documentosAtual,
        cursos: cursosAtual,
        atualizadoEm: new Date().toISOString()
    };

    const id = editandoId || sanitizarId(codigo);
    const existente = instituicoesCache.find((e) => e.id === id);

    // Guarda QUAIS campos foram mexidos à mão nesse painel, e quem mexeu —
    // mesmo selo que já existe no catálogo de cursos.
    const mexidos = Object.keys(dados).filter((campo) => {
        if (campo === 'atualizadoEm') return false;
        const novo = dados[campo];
        const velho = existente?.[campo];
        if (valorVazio(novo) && valorVazio(velho)) return false;
        return JSON.stringify(novo) !== JSON.stringify(velho);
    });
    dados.camposEditados = [...new Set([...(existente?.camposEditados || []), ...mexidos])];
    dados.editadoManualmente = dados.camposEditados.length > 0;
    dados.atualizadoPor = auth.currentUser?.email || '';
    // a data do "editado à mão" só anda quando algum campo mudou de verdade
    if (mexidos.length) dados.editadoEm = dados.atualizadoEm;

    const textoCoordenadas = document.getElementById('f-coordenadas').value.trim();
    const coordenadas = lerCoordenadas(textoCoordenadas);
    if (textoCoordenadas && !coordenadas) {
        alert('Coordenadas inválidas. Use o formato "latitude, longitude", por exemplo: -23.5048, -46.6594');
        return;
    }

    let localizarDepois = false;
    if (coordenadas) {
        const mesmas = existente?.localizacao
            && existente.localizacao.lat === coordenadas.lat
            && existente.localizacao.lng === coordenadas.lng;
        if (!mesmas) {
            dados.localizacao = { ...coordenadas, precisao: 'manual', endereco: dados.endereco };
        } else {
            localizarDepois = precisaLocalizar({ ...existente, endereco: dados.endereco });
        }
    } else {
        // campo vazio (nunca localizada, ou o admin apagou para refazer)
        localizarDepois = true;
    }

    const mudancas = existente ? mudancasDaUnidade(existente, dados) : [];
    try {
        // merge:true preserva campos que não estão neste formulário (ex:
        // logotipoZipUrl, vindo da importação do CSV) em vez de apagá-los.
        await setDoc(doc(db, INSTITUICOES_COLLECTION, id), dados, { merge: true });
        // a unidade já está salva: se o histórico falhar, fica só o aviso no console
        if (!existente) {
            anotar({ acao: 'criou', unidadeId: id, unidadeNome: dados.nome, codigo: dados.codigo });
        } else if (mudancas.length) {
            anotar({ acao: 'editou', unidadeId: id, unidadeNome: dados.nome || existente.nome || id, mudancas });
        }
        fecharFormulario();
        await carregarInstituicoes();

        if (localizarDepois && dados.endereco && dados.municipio) {
            localizarUmaUnidade(id, dados);
        }
    } catch (err) {
        console.error('Erro ao salvar unidade:', err);
        alert('Erro ao salvar a unidade: ' + err.message);
    }
}

// Aceita o formato copiado do Google Maps: "-23.50484, -46.65944"
function lerCoordenadas(texto) {
    const partes = (texto || '').split(',').map((p) => Number(p.trim()));
    if (partes.length !== 2 || partes.some((n) => !Number.isFinite(n))) return null;
    const [lat, lng] = partes;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { lat, lng };
}

async function localizarUmaUnidade(id, unidade) {
    const status = document.getElementById('status-importacao');
    status.style.display = 'block';
    status.textContent = `Localizando "${unidade.nome}" no mapa...`;

    const localizacao = await localizarUnidade(unidade);

    try {
        await gravarLocalizacao(id, unidade, localizacao);
        status.textContent = localizacao
            ? `"${unidade.nome}" localizada: ${DESCRICAO_PRECISAO[localizacao.precisao].toLowerCase()}.`
            : `Não foi possível localizar "${unidade.nome}" pelo endereço. Edite a unidade e cole as coordenadas do Google Maps.`;
        await carregarInstituicoes();
    } catch (err) {
        console.error('Erro ao salvar localização:', err);
        status.textContent = 'Erro ao salvar a localização: ' + err.message;
    }
}

async function localizarUnidadesPendentes() {
    const pendentes = instituicoesCache.filter(precisaLocalizar).filter((e) => e.endereco && e.municipio);
    if (!pendentes.length) {
        alert('Todas as unidades já estão localizadas no mapa.');
        return;
    }

    const minutos = Math.max(1, Math.round((pendentes.length * 2) / 60));
    const confirmar = confirm(
        `${pendentes.length} unidade(s) para localizar no mapa.\n` +
        `O serviço gratuito (OpenStreetMap) aceita 1 consulta por segundo, então isso leva uns ${minutos} min. ` +
        `Mantenha esta aba aberta até terminar.\n\nComeçar agora?`
    );
    if (!confirmar) return;

    const botao = document.getElementById('btn-localizar-unidades');
    const status = document.getElementById('status-importacao');
    status.style.display = 'block';
    botao.disabled = true;

    const soCidade = [];
    const naoEncontradas = [];

    for (let i = 0; i < pendentes.length; i++) {
        const instituicao = pendentes[i];
        status.textContent = `Localizando ${i + 1}/${pendentes.length}: ${instituicao.nome}...`;

        const localizacao = await localizarUnidade(instituicao);
        if (!localizacao) naoEncontradas.push(instituicao.nome);
        else if (localizacao.precisao === 'cidade') soCidade.push(instituicao.nome);

        try {
            instituicao.localizacao = await gravarLocalizacao(instituicao.id, instituicao, localizacao);
            renderizarTabela();
        } catch (err) {
            console.error(`Erro ao salvar localização de ${instituicao.nome}:`, err);
            if (localizacao) naoEncontradas.push(instituicao.nome);
        }
    }

    botao.disabled = false;
    const precisas = pendentes.length - soCidade.length - naoEncontradas.length;
    anotar({
        acao: 'localizou',
        detalhe: [
            `${precisas} com precisão`,
            soCidade.length ? `${soCidade.length} só pela cidade` : '',
            naoEncontradas.length ? contar(naoEncontradas.length, 'não encontrada', 'não encontradas') : ''
        ].filter(Boolean).join(', ')
    });
    let resumo = `Concluído: ${precisas} localizadas com precisão`;
    if (soCidade.length) resumo += ` · ${soCidade.length} só pelo centro da cidade (≈): ${soCidade.join(', ')}`;
    if (naoEncontradas.length) resumo += ` · ${naoEncontradas.length} não encontradas: ${naoEncontradas.join(', ')}`;
    if (soCidade.length || naoEncontradas.length) resumo += '. Para essas, edite a unidade e cole as coordenadas do Google Maps.';
    status.textContent = resumo;
}

// As sugestões do campo são os tipos padrão mais os que já existem no
// cadastro, então um tipo novo só precisa ser digitado uma vez.
function atualizarSugestoesDeTipo() {
    const tipos = [...new Set([
        ...TIPOS_SUGERIDOS,
        ...instituicoesCache.map((e) => (e.tipo || '').trim()).filter(Boolean)
    ])].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    document.getElementById('lista-tipos-instituicao').innerHTML =
        tipos.map((t) => `<option value="${escapeHtml(t)}"></option>`).join('');
}

// Define o tipo de várias unidades de uma vez: serve tanto para o caso
// original (as 229 Etecs importadas antes deste campo existir) quanto para
// um lote novo — busque "Fatec", confira na tela e aplique nas que apareceram.
function unidadesSemTipo() {
    return instituicoesCache.filter((e) => !(e.tipo || '').trim());
}

function abrirModalTipo() {
    atualizarSugestoesDeTipo();

    document.getElementById('qtd-sem-tipo').textContent = unidadesSemTipo().length;
    document.getElementById('qtd-visiveis').textContent = unidadesVisiveis().length;
    document.getElementById('qtd-marcadas').textContent = selecionadas.size;
    document.getElementById('f-tipo-lote').value = TIPO_PADRAO;

    // com unidades marcadas, essa é a opção mais provável
    const opcaoMarcadas = document.querySelector('.opcao-marcadas');
    opcaoMarcadas.hidden = selecionadas.size === 0;
    document.querySelector(`input[name="alvo-tipo"][value="${selecionadas.size ? 'marcadas' : 'sem-tipo'}"]`).checked = true;
    document.getElementById('aviso-tipo').textContent = '';
    document.getElementById('modal-tipo').classList.add('aberto');
    document.getElementById('f-tipo-lote').focus({ preventScroll: true });
}

function fecharModalTipo() {
    document.getElementById('modal-tipo').classList.remove('aberto');
}

async function aplicarTipoEmLote() {
    const tipo = document.getElementById('f-tipo-lote').value.trim();
    const aviso = document.getElementById('aviso-tipo');

    if (!tipo) {
        aviso.textContent = 'Escolha uma opção ou digite um tipo.';
        return;
    }

    const alvo = document.querySelector('input[name="alvo-tipo"]:checked').value;
    const porAlvo = {
        'sem-tipo': () => unidadesSemTipo(),
        visiveis: () => unidadesVisiveis(),
        marcadas: () => instituicoesCache.filter((e) => selecionadas.has(e.id))
    };
    const unidades = porAlvo[alvo]().filter((e) => (e.tipo || '').trim() !== tipo);

    if (!unidades.length) {
        aviso.textContent = 'Nenhuma unidade para alterar com essa escolha.';
        return;
    }

    // Trocar o tipo de uma unidade que já tinha outro é o caso em que dá para
    // estragar dados sem querer, então esse é confirmado à parte.
    const jaTinhamTipo = unidades.filter((e) => (e.tipo || '').trim()).length;
    if (jaTinhamTipo && !confirm(
        `${jaTinhamTipo} unidade(s) já têm outro tipo e serão alteradas para "${tipo}". Continuar?`)) {
        return;
    }

    const botao = document.getElementById('btn-aplicar-tipo');
    const status = document.getElementById('status-importacao');
    status.style.display = 'block';
    status.textContent = `Definindo o tipo de ${unidades.length} unidade(s)...`;
    botao.disabled = true;

    try {
        const TAMANHO_LOTE = 400;
        for (let i = 0; i < unidades.length; i += TAMANHO_LOTE) {
            const batch = writeBatch(db);
            unidades.slice(i, i + TAMANHO_LOTE).forEach((instituicao) => {
                batch.set(doc(db, INSTITUICOES_COLLECTION, instituicao.id), { tipo }, { merge: true });
            });
            await batch.commit();
        }
        anotar({ acao: 'definiu_tipo', tipo, unidades: unidades.map((e) => e.nome || e.id).slice(0, 300) });
        fecharModalTipo();
        if (alvo === 'marcadas') selecionadas.clear();
        await carregarInstituicoes();
        // o tipo digitado agora existe no cadastro, então passa a ser sugerido
        atualizarSugestoesDeTipo();
        status.textContent = `Pronto: ${unidades.length} unidade(s) marcada(s) como ${tipo}.`;
    } catch (err) {
        console.error('Erro ao definir o tipo das unidades:', err);
        status.textContent = 'Erro ao definir o tipo: ' + err.message;
    } finally {
        botao.disabled = false;
    }
}

async function excluirInstituicao(id) {
    const instituicao = instituicoesCache.find((e) => e.id === id);
    if (!confirm(`Excluir a unidade "${instituicao ? instituicao.nome : id}"? Essa ação não pode ser desfeita.`)) return;
    try {
        await deleteDoc(doc(db, INSTITUICOES_COLLECTION, id));
        anotar({ acao: 'excluiu', unidadeId: id, unidadeNome: instituicao?.nome || id, codigo: instituicao?.codigo || '' });
        await carregarInstituicoes();
    } catch (err) {
        console.error('Erro ao excluir unidade:', err);
        alert('Erro ao excluir a unidade: ' + err.message);
    }
}

// Dá um id a cada unidade do arquivo.
//
// O próprio CSV do CPS às vezes repete um código entre uma unidade em
// funcionamento e uma "a implantar" que ainda não tem código definitivo
// (ex.: duas Fatecs com código "309"). Se as duas caíssem no mesmo id,
// a segunda sobrescreveria a primeira sem aviso. Aqui, ao achar um
// código repetido dentro do próprio arquivo, a partir da segunda
// ocorrência o id passa a vir do nome, para não colidir.
function unidadesComId(instituicoes) {
    const idsUsados = new Set();
    const colisoes = [];
    const comId = instituicoes.map((instituicao) => {
        let id = sanitizarId(instituicao.codigo || instituicao.nome);
        if (idsUsados.has(id)) {
            colisoes.push(instituicao.nome);
            id = sanitizarId(instituicao.nome);
        }
        idsUsados.add(id);
        return { id, instituicao };
    });
    return { comId, colisoes };
}

// escritas: Map(id -> campos a gravar), já decididas na janela de revisão.
async function gravarEmLotes(escritas) {
    const TAMANHO_LOTE = 400;
    const lista = [...escritas.entries()].filter(([, dados]) => Object.keys(dados).length);
    const agora = new Date().toISOString();

    for (let i = 0; i < lista.length; i += TAMANHO_LOTE) {
        const batch = writeBatch(db);
        lista.slice(i, i + TAMANHO_LOTE).forEach(([id, dados]) => {
            batch.set(doc(db, INSTITUICOES_COLLECTION, id), { ...dados, atualizadoEm: agora }, { merge: true });
        });
        await batch.commit();
    }
    return lista.length;
}

// ========================================================
// Extração de logos a partir do pacote .zip oficial do CPS
// ========================================================

async function extrairLogoUnidade(instituicao) {
    const user = auth.currentUser;
    if (!user || !instituicao.logotipoZipUrl) return null;

    try {
        const token = await user.getIdToken();
        const resp = await fetch(EXTRAIR_LOGO_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + token
            },
            body: JSON.stringify({ zipUrl: instituicao.logotipoZipUrl, codigo: instituicao.codigo })
        });
        const dados = await resp.json().catch(() => ({}));
        if (!resp.ok || !dados.url) {
            console.warn(`Falha ao extrair logo da unidade ${instituicao.codigo}:`, dados.erro || resp.status);
            return null;
        }
        return dados.url;
    } catch (err) {
        console.warn(`Erro ao extrair logo da unidade ${instituicao.codigo}:`, err);
        return null;
    }
}

async function extrairLogosPendentes() {
    const pendentes = instituicoesCache.filter((e) => e.logotipoZipUrl && !e.logotipoUrl);
    if (!pendentes.length) {
        alert('Não há unidades pendentes: ou todas já têm logo, ou nenhuma tem o link do pacote (unidades cadastradas manualmente não têm esse link).');
        return;
    }

    const status = document.getElementById('status-importacao');
    status.style.display = 'block';

    const CONCORRENCIA = 4;
    let concluidos = 0;
    let falhas = 0;

    const atualizarStatus = () => {
        status.textContent = `Extraindo logos: ${concluidos}/${pendentes.length} (${falhas} falharam até agora)...`;
    };
    atualizarStatus();

    async function processarFila(fila) {
        for (const instituicao of fila) {
            const url = await extrairLogoUnidade(instituicao);
            if (url) {
                try {
                    await setDoc(doc(db, INSTITUICOES_COLLECTION, instituicao.id), { logotipoUrl: url }, { merge: true });
                    instituicao.logotipoUrl = url;
                } catch (err) {
                    console.error('Erro ao salvar logo extraída:', err);
                    falhas++;
                }
            } else {
                falhas++;
            }
            concluidos++;
            atualizarStatus();
            renderizarTabela();
        }
    }

    const filas = Array.from({ length: CONCORRENCIA }, () => []);
    pendentes.forEach((instituicao, i) => filas[i % CONCORRENCIA].push(instituicao));
    await Promise.all(filas.map(processarFila));

    const atualizadas = pendentes.length - falhas;
    if (atualizadas) {
        anotar({
            acao: 'extraiu_logos',
            detalhe: contar(atualizadas, 'logo atualizada', 'logos atualizadas') + (falhas ? `, ${contar(falhas, 'falhou', 'falharam')}` : '')
        });
    }
    status.textContent = `Extração concluída: ${pendentes.length - falhas} logos atualizadas, ${falhas} falharam.`;
}

// Foto da fachada de cada unidade, para o topo da página da instituição:
// lê a lista pública do site do CPS (fotos-cps.js), acha cada unidade pelo
// nome e grava só o que mudou (foto e paginaCps), em lotes. Pode rodar de
// novo quando quiser: o que já está igual não é regravado.
async function buscarFotosDoCps() {
    const botao = document.getElementById('btn-buscar-fotos');
    const status = document.getElementById('status-importacao');
    status.style.display = 'block';
    status.className = 'status-importacao';
    status.textContent = 'Buscando as fotos no site do Centro Paula Souza...';
    botao.disabled = true;
    try {
        const itens = await listarUnidadesDoCps();
        const { mudancas, semPar } = casarFotos(instituicoesCache, itens);
        status.textContent = `Gravando ${mudancas.length} unidades...`;
        // o Firestore aceita até 500 gravações por lote
        for (let i = 0; i < mudancas.length; i += 400) {
            const lote = writeBatch(db);
            mudancas.slice(i, i + 400).forEach(({ id, foto, paginaCps }) => {
                lote.set(doc(db, INSTITUICOES_COLLECTION, id), { foto, paginaCps }, { merge: true });
            });
            await lote.commit();
        }
        mudancas.forEach(({ id, foto, paginaCps }) => {
            const unidade = instituicoesCache.find((u) => u.id === id);
            if (unidade) Object.assign(unidade, { foto, paginaCps });
        });
        if (mudancas.length) {
            anotar({ acao: 'buscou_fotos', detalhe: contar(mudancas.length, 'unidade atualizada', 'unidades atualizadas') });
        }
        const comFoto = instituicoesCache.filter((u) => u.foto?.url).length;
        const partes = [
            mudancas.length ? `${mudancas.length} unidades atualizadas` : 'Nada mudou desde a última busca',
            `${comFoto} de ${instituicoesCache.length} têm foto`
        ];
        if (semPar.length) {
            partes.push(`${semPar.length} não foram achadas no site do CPS pelo nome (${semPar.slice(0, 5).join('; ')}${semPar.length > 5 ? '; ...' : ''})`);
        }
        status.textContent = `${partes.join('. ')}.`;
    } catch (erro) {
        console.error('Erro ao buscar as fotos no site do CPS:', erro);
        status.className = 'status-importacao status-importacao--erro';
        status.textContent = `Não deu para buscar as fotos: ${erro.message}. Nada foi gravado depois do erro.`;
    } finally {
        botao.disabled = false;
    }
}

// ========================================================
// Formulário (modal)
// ========================================================

function abrirFormulario(instituicao) {
    editandoId = instituicao ? instituicao.id : null;
    document.getElementById('form-titulo').textContent = instituicao ? 'Editar unidade' : 'Nova unidade';
    document.getElementById('form-instituicao').reset();

    redesSociaisAtual = instituicao?.redesSociais ? instituicao.redesSociais.map((r) => ({ ...r })) : [];
    documentosAtual = instituicao?.documentos ? instituicao.documentos.map((d) => ({ ...d })) : [];
    cursosAtual = instituicao?.cursos ? instituicao.cursos.map((c) => ({ ...c })) : [];
    renderizarListasDinamicas();

    document.getElementById('f-codigo').value = instituicao?.codigo || '';
    // Só trava quem já tem código (pra não virar um ID novo por acidente).
    // Unidade sem código ainda pode receber um — não muda o ID do documento,
    // que já foi gerado a partir do nome quando o código estava vazio.
    document.getElementById('f-codigo').disabled = !!(instituicao && instituicao.codigo);
    document.getElementById('f-nome').value = instituicao?.nome || '';
    document.getElementById('f-tipo').value = instituicao?.tipo || TIPO_PADRAO;
    atualizarSugestoesDeTipo();
    document.getElementById('f-historico').value = instituicao?.historico || '';
    document.getElementById('f-cnpj').value = instituicao?.cnpj || '';
    document.getElementById('f-regiao').value = instituicao?.regiao || '';
    document.getElementById('f-municipio').value = instituicao?.municipio || '';
    document.getElementById('f-aniversario').value = instituicao?.aniversarioCidade || '';
    document.getElementById('f-endereco').value = instituicao?.endereco || '';
    document.getElementById('f-telefone').value = instituicao?.telefone || '';
    document.getElementById('f-discagem').value = instituicao?.discagemAbreviada || '';
    document.getElementById('f-site').value = instituicao?.site || '';
    document.getElementById('f-logotipo').value = instituicao?.logotipoUrl || '';
    document.getElementById('f-coordenadas').value = instituicao?.localizacao?.lat != null
        ? `${instituicao.localizacao.lat}, ${instituicao.localizacao.lng}`
        : '';
    const ajudaPorSituacao = {
        ok: `${DESCRICAO_PRECISAO[instituicao?.localizacao?.precisao] || 'Localizada'}. Apague para localizar de novo pelo endereço.`,
        so_cidade: 'Só o centro da cidade foi encontrado. No Google Maps, clique com o botão direito na escola, copie os números e cole aqui.',
        nao_encontrada: 'Não foi encontrada pelo endereço. No Google Maps, clique com o botão direito na escola, copie os números e cole aqui (ou corrija o endereço).',
        nao_localizada: 'Deixe em branco para localizar automaticamente pelo endereço ao salvar.'
    };
    document.getElementById('f-coordenadas-ajuda').textContent = ajudaPorSituacao[instituicao ? situacaoLocalizacao(instituicao) : 'nao_localizada'];

    document.getElementById('f-dir-nome').value = instituicao?.direcao?.geral?.nome || '';
    document.getElementById('f-dir-email').value = instituicao?.direcao?.geral?.email || '';
    document.getElementById('f-adm-nome').value = instituicao?.direcao?.administrativa?.nome || '';
    document.getElementById('f-adm-email').value = instituicao?.direcao?.administrativa?.email || '';
    document.getElementById('f-acad-nome').value = instituicao?.direcao?.academica?.nome || '';
    document.getElementById('f-acad-email').value = instituicao?.direcao?.academica?.email || '';

    document.getElementById('modal-form').classList.add('aberto');
}

function fecharFormulario() {
    document.getElementById('modal-form').classList.remove('aberto');
    document.getElementById('f-codigo').disabled = false;
    editandoId = null;
}

// ========================================================
// Importação de CSV
// ========================================================

function lerArquivoComoTexto(arquivo) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(arquivo, 'utf-8');
    });
}

function mostrarStatusDaImportacao(texto, tipo = '') {
    const status = document.getElementById('status-importacao');
    status.textContent = texto;
    status.className = `status-importacao${tipo ? ` status-importacao--${tipo}` : ''}`;
    status.style.display = texto ? 'block' : 'none';
}

// Nada é gravado direto: o arquivo é comparado com o cadastro e a janela de
// revisão mostra as unidades novas, os campos vazios que seriam preenchidos
// e cada informação que seria substituída.
async function importarCsvDeUnidades(arquivo) {
    mostrarStatusDaImportacao(`Lendo ${arquivo.name}...`);
    const tipoForcado = document.querySelector('input[name="tipo-csv"]:checked').value;

    try {
        const texto = await lerArquivoComoTexto(arquivo);
        const instituicoes = csvParaInstituicoes(texto, tipoForcado);

        if (!instituicoes.length) {
            mostrarStatusDaImportacao(
                'Nenhuma unidade encontrada no arquivo. Verifique se é o CSV de unidades exportado do CPS.', 'erro');
            return;
        }

        const existentes = new Map(instituicoesCache.map((e) => [e.id, e]));
        const { comId, colisoes } = unidadesComId(instituicoes);
        const itens = comId.map(({ id, instituicao }) => {
            const dados = { ...instituicao };
            // Quando o nome não começa com "Etec" ou "Fatec" e ninguém escolheu
            // o tipo do arquivo, o tipo lido é só um palpite: não vale trocar
            // o que já está no cadastro por ele.
            const tipoIncerto = !tipoForcado && !/^(etec|fatec)\b/i.test(instituicao.nome);
            if (tipoIncerto && existentes.has(id)) delete dados.tipo;
            return { id, nome: instituicao.nome, dados };
        });

        const plano = planejarImportacao(itens, existentes);
        mostrarStatusDaImportacao('Arquivo lido. Revise na janela o que vai mudar...');
        const descricao = `${arquivo.name} · ${instituicoes.length} unidade(s)`
            + (tipoForcado ? ` · todas como ${tipoForcado}` : '');
        const manter = await revisarImportacao(plano, {
            descricao,
            rotulos: { ...ROTULO_CAMPO, logotipoZipUrl: 'pacote do logotipo' },
            termos: { novos: 'unidade(s) nova(s)', iguais: 'unidade(s) igual(is)' }
        });
        if (manter === null) {
            mostrarStatusDaImportacao('Importação cancelada. Nada foi alterado.');
            return;
        }

        mostrarStatusDaImportacao('Gravando...');
        const escritas = escritasDoPlano(plano, manter, existentes);
        const gravadas = await gravarEmLotes(escritas);
        await carregarInstituicoes();

        const substituidas = plano.substituir.length - manter.size;
        if (gravadas) {
            anotar({
                acao: 'importou',
                arquivo: descricao.slice(0, 200),
                detalhe: [
                    contar(plano.novos.length, 'unidade nova', 'unidades novas'),
                    contar(plano.preencher.length, 'campo preenchido', 'campos preenchidos'),
                    contar(substituidas, 'informação substituída', 'informações substituídas')
                ].join(', '),
                unidades: [...escritas.entries()].filter(([, dados]) => Object.keys(dados).length)
                    .map(([id, dados]) => existentes.get(id)?.nome || dados.nome || id).slice(0, 300)
            });
        }
        mostrarStatusDaImportacao(
            `Importação concluída: ${plano.novos.length} unidade(s) nova(s), `
            + `${plano.preencher.length} campo(s) preenchido(s), ${substituidas} informação(ões) substituída(s)`
            + (manter.size ? ` e ${manter.size} mantida(s) como estava(m).` : '.')
            + (colisoes.length
                ? ` ${colisoes.length} tinham código repetido no próprio CSV (ficaram com id pelo nome, para não sobrescrever a outra unidade): ${colisoes.join(', ')}.`
                : ''),
            'ok');
    } catch (err) {
        console.error('Erro ao importar CSV:', err);
        mostrarStatusDaImportacao('Erro ao importar o CSV: ' + err.message, 'erro');
    }
}

// ========================================================
// Histórico (instituicoes_historico)
// ========================================================

// [texto, cor] de cada ação (as cores são as dos outros históricos)
const ACOES_UNIDADES = {
    criou: ['cadastrou a unidade', 'positiva'],
    editou: ['editou a unidade', 'neutra'],
    excluiu: ['excluiu a unidade', 'negativa'],
    importou: ['importou o CSV', 'positiva'],
    definiu_tipo: ['definiu o tipo', 'neutra'],
    extraiu_logos: ['extraiu os logos', 'positiva'],
    buscou_fotos: ['buscou as fotos no site do CPS', 'positiva'],
    localizou: ['localizou no mapa', 'positiva']
};

const ROTULO_NO_HISTORICO = { ...ROTULO_CAMPO, historico: 'histórico da unidade', localizacao: 'localização no mapa' };
// campos que guardam um endereço: o histórico diz só se foi colocado, trocado ou tirado
const CAMPOS_DE_ENDERECO = { site: 'o', logotipoUrl: 'o' };

const nomeDaUnidade = (registro) => escapeHtml(registro.unidadeNome || registro.unidadeId || 'Unidade');
const codigoDaUnidade = (registro) => (registro.codigo ? ` <small class="historico-detalhe">código ${escapeHtml(registro.codigo)}</small>` : '');
const linkDaUnidade = (registro) => `<a class="historico-curso" href="instituicao.html?u=${encodeURIComponent(registro.unidadeId || '')}"
    target="_blank" rel="noopener">${nomeDaUnidade(registro)}</a>`;

function conteudoDoRegistro(registro) {
    switch (registro.acao) {
        case 'criou':
            return linkDaUnidade(registro) + codigoDaUnidade(registro);
        case 'editou':
            return linkDaUnidade(registro) + listaDeMudancas(registro.mudancas, { rotulos: ROTULO_NO_HISTORICO, enderecos: CAMPOS_DE_ENDERECO });
        case 'excluiu':
            // a página dela não existe mais: fica só o nome
            return `<strong>${nomeDaUnidade(registro)}</strong>${codigoDaUnidade(registro)}`;
        case 'importou':
            return `<span class="historico-arquivo">${escapeHtml(registro.arquivo || 'Arquivo CSV')}</span>`
                + listaRecolhida(registro.unidades, { um: 'Ver a unidade que mudou', varios: (quantas) => `Ver as ${quantas} unidades que mudaram` });
        case 'definiu_tipo':
            return `Tipo <strong>${escapeHtml(registro.tipo || '')}</strong>`
                + listaRecolhida(registro.unidades, { um: 'Ver a unidade', varios: (quantas) => `Ver as ${quantas} unidades` });
        default:
            // extraiu_logos, buscou_fotos e localizou: o resumo
            return registro.detalhe ? escapeHtml(registro.detalhe) : '';
    }
}

function linhaDoHistorico(registro) {
    const [texto, cor] = ACOES_UNIDADES[registro.acao] || [registro.acao || 'fez algo', 'neutra'];
    let detalhe = '';
    if (registro.acao === 'editou') detalhe = contar((registro.mudancas || []).length, 'campo', 'campos');
    if (registro.acao === 'importou') detalhe = registro.detalhe || '';
    if (registro.acao === 'definiu_tipo') detalhe = contar((registro.unidades || []).length, 'unidade', 'unidades');
    return `
        <tr>
            <td class="historico-quando"><strong>${escapeHtml(dataHora(registro.em))}</strong><small>${escapeHtml(haQuantoTempo(registro.em))}</small></td>
            <td class="historico-quem">${escapeHtml(registro.email || 'sem e-mail')}</td>
            <td><span class="historico-acao historico-acao--${cor}">${escapeHtml(texto)}</span>${detalhe
                ? ` <small class="historico-detalhe">${escapeHtml(detalhe)}</small>` : ''}</td>
            <td class="historico-conteudo">${conteudoDoRegistro(registro)}</td>
        </tr>`;
}

function desenharHistorico(registros, { filtrando, carregando, erro }) {
    const vazio = (texto) => `<tr><td colspan="4" class="tabela-vazia">${texto}</td></tr>`;
    let html;
    if (carregando) html = vazio('Carregando histórico...');
    else if (erro) html = vazio('Não foi possível carregar o histórico agora.');
    else if (registros.length) html = registros.map(linhaDoHistorico).join('');
    else {
        html = vazio(filtrando ? 'Nenhum registro com esses filtros.'
            : 'Nada registrado ainda. O histórico começa na próxima unidade cadastrada, editada, excluída ou importada neste painel.');
    }
    document.getElementById('historico-corpo').innerHTML = html;
}

// onde a busca procura: unidade, código, e-mail, tipo, arquivo e os textos que mudaram
function textoDeBusca(registro) {
    return [
        registro.unidadeNome, registro.codigo, registro.email, registro.tipo, registro.arquivo, registro.detalhe,
        ...(registro.unidades || []),
        ...(registro.mudancas || []).flatMap((m) => [ROTULO_NO_HISTORICO[m.campo] || m.campo, m.antes, m.depois])
    ].filter(Boolean).join(' ');
}

let historicoDoPainel = null;
function carregarHistorico() {
    historicoDoPainel ||= historicoComFiltros({
        barra: document.getElementById('historico-filtros'),
        botaoMais: document.getElementById('historico-mais'),
        buscarPagina: (cursor) => listarHistoricoUnidades({ depois: cursor }),
        desenhar: desenharHistorico,
        busca: { dica: 'Unidade, campo, texto ou e-mail…', texto: textoDeBusca },
        campos: [
            campoQuem(),
            campoAcao(ACOES_UNIDADES),
            {
                // pelo nome: assim a importação e o tipo em lote que mexeram na unidade também aparecem
                chave: 'unidade',
                rotulo: 'Unidade',
                todos: 'Todas',
                opcoes: (registros) => [...new Set(registros.map((r) => r.unidadeNome).filter(Boolean))]
                    .sort((a, b) => a.localeCompare(b, 'pt-BR')).map((nome) => [nome, nome]),
                testar: (registro, valor) => registro.unidadeNome === valor || (registro.unidades || []).includes(valor)
            }
        ]
    });
    historicoDoPainel.recarregar();
}

function abrirAba(aba, { focar = false } = {}) {
    const abas = ['unidades', 'historico'];
    if (!abas.includes(aba)) return;
    for (const nome of abas) {
        const botao = document.getElementById(`aba-${nome}`);
        const ativa = nome === aba;
        botao.classList.toggle('aba-admin--ativa', ativa);
        botao.setAttribute('aria-selected', String(ativa));
        botao.tabIndex = ativa ? 0 : -1;
        document.getElementById(`painel-${nome}`).hidden = !ativa;
        if (ativa && focar) botao.focus();
    }
    history.replaceState(null, '', aba === 'historico' ? '#historico' : location.pathname + location.search);
    if (aba === 'historico') carregarHistorico();
}

// ========================================================
// Inicialização
// ========================================================

document.addEventListener('DOMContentLoaded', () => {

    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            window.location.href = 'login.html';
            return;
        }

        try {
            const snap = await getDoc(doc(db, 'usuarios', user.uid));
            const ehAdmin = snap.exists() && snap.data().admin === true;

            if (!ehAdmin) {
                document.getElementById('admin-app').style.display = 'none';
                document.getElementById('acesso-negado').style.display = 'flex';
                return;
            }

            document.getElementById('admin-email').textContent = user.email || '';
            document.getElementById('admin-app').style.display = 'block';
            if (location.hash === '#historico') abrirAba('historico');
            await carregarInstituicoes();
        } catch (err) {
            console.error('Erro ao verificar acesso de administrador:', err);
            document.getElementById('admin-app').style.display = 'none';
            document.getElementById('acesso-negado').style.display = 'flex';
        }
    });

    document.getElementById('logout-btn').addEventListener('click', async () => {
        await signOut(auth);
        window.location.href = 'login.html';
    });

    document.getElementById('btn-nova-unidade').addEventListener('click', () => abrirFormulario(null));
    document.getElementById('btn-fechar-form').addEventListener('click', fecharFormulario);
    document.getElementById('btn-cancelar-form').addEventListener('click', fecharFormulario);
    document.getElementById('form-instituicao').addEventListener('submit', salvarInstituicao);
    document.getElementById('busca-unidade').addEventListener('input', renderizarTabela);

    document.getElementById('btn-filtrar-editados').addEventListener('click', (e) => {
        filtroEditados = !filtroEditados;
        const botao = e.currentTarget;
        botao.classList.toggle('btn-primario', filtroEditados);
        botao.classList.toggle('btn-secundario', !filtroEditados);
        botao.textContent = filtroEditados ? '✏️ Mostrando as editadas' : '✏️ Editadas à mão';
        document.getElementById('filtro-editados-quando-area').hidden = !filtroEditados;
        // com o filtro ligado, as editadas mais recentes vêm primeiro
        if (filtroEditados) ordenacao = { coluna: 'editadoEm', direcao: 'desc' };
        else if (ordenacao.coluna === 'editadoEm') ordenacao = { coluna: 'nome', direcao: 'asc' };
        renderizarTabela();
    });
    document.getElementById('filtro-editados-quando').addEventListener('change', (e) => {
        filtroEditadosQuando = e.target.value;
        e.target.closest('.filtro-historico').classList.toggle('filtro-historico--ativo', Boolean(filtroEditadosQuando));
        renderizarTabela();
    });

    document.querySelectorAll('.aba-admin').forEach((botao) => {
        botao.addEventListener('click', () => abrirAba(botao.dataset.aba));
    });
    // setas trocam de aba, como nos outros painéis
    document.querySelector('.abas-admin').addEventListener('keydown', (evento) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(evento.key)) return;
        const atual = document.getElementById('aba-unidades').getAttribute('aria-selected') === 'true' ? 'unidades' : 'historico';
        abrirAba(atual === 'unidades' ? 'historico' : 'unidades', { focar: true });
    });
    document.querySelectorAll('.th-ordenavel').forEach((th) => {
        th.addEventListener('click', () => {
            const coluna = th.dataset.coluna;
            if (ordenacao.coluna === coluna) {
                ordenacao.direcao = ordenacao.direcao === 'asc' ? 'desc' : 'asc';
            } else {
                ordenacao = { coluna, direcao: 'asc' };
            }
            renderizarTabela();
        });
    });
    document.getElementById('btn-filtrar-sem-localizacao').addEventListener('click', () => {
        filtroSemLocalizacao = !filtroSemLocalizacao;
        renderizarTabela();
    });

    ligarZonaDeArquivo({
        zona: 'zona-csv', botao: 'btn-importar-csv', input: 'input-csv', aoReceber: importarCsvDeUnidades
    });
    document.getElementById('btn-extrair-logos').addEventListener('click', extrairLogosPendentes);
    document.getElementById('btn-buscar-fotos').addEventListener('click', buscarFotosDoCps);
    document.getElementById('btn-localizar-unidades').addEventListener('click', localizarUnidadesPendentes);
    document.getElementById('btn-definir-tipo').addEventListener('click', abrirModalTipo);

    document.getElementById('tabela-instituicoes-corpo').addEventListener('change', (e) => {
        const caixa = e.target.closest('.check-unidade');
        if (!caixa) return;
        if (caixa.checked) selecionadas.add(caixa.dataset.id);
        else selecionadas.delete(caixa.dataset.id);
        atualizarBarraSelecao();
    });

    document.getElementById('check-todas').addEventListener('change', (e) => {
        unidadesVisiveis().forEach((unidade) => {
            if (e.target.checked) selecionadas.add(unidade.id);
            else selecionadas.delete(unidade.id);
        });
        renderizarTabela();
    });

    document.getElementById('btn-limpar-selecao').addEventListener('click', () => {
        selecionadas.clear();
        renderizarTabela();
    });

    document.getElementById('btn-tipo-selecionadas').addEventListener('click', abrirModalTipo);
    document.getElementById('btn-fechar-tipo').addEventListener('click', fecharModalTipo);
    document.getElementById('btn-cancelar-tipo').addEventListener('click', fecharModalTipo);
    document.getElementById('btn-aplicar-tipo').addEventListener('click', aplicarTipoEmLote);
    document.getElementById('modal-tipo').addEventListener('click', (e) => {
        if (e.target.id === 'modal-tipo') fecharModalTipo();
    });

    document.getElementById('tabela-instituicoes-corpo').addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-icone');
        if (!btn) return;
        const id = btn.dataset.id;
        if (btn.dataset.acao === 'editar') {
            const instituicao = instituicoesCache.find((x) => x.id === id);
            if (instituicao) abrirFormulario(instituicao);
        } else if (btn.dataset.acao === 'excluir') {
            excluirInstituicao(id);
        }
    });

    document.getElementById('btn-add-rede').addEventListener('click', () => {
        const rede = document.getElementById('add-rede-nome').value.trim();
        const url = document.getElementById('add-rede-url').value.trim();
        if (!rede || !url) { alert('Preencha a rede social e o link.'); return; }
        redesSociaisAtual.push({ rede, url });
        document.getElementById('add-rede-nome').value = '';
        document.getElementById('add-rede-url').value = '';
        renderizarListaRedes();
    });

    document.getElementById('btn-add-doc').addEventListener('click', () => {
        const tipo = document.getElementById('add-doc-tipo').value.trim();
        const descricao = document.getElementById('add-doc-descricao').value.trim();
        const url = document.getElementById('add-doc-url').value.trim();
        if (!tipo || !descricao) { alert('Preencha ao menos o tipo e a descrição do documento.'); return; }
        documentosAtual.push({ tipo, descricao, url });
        document.getElementById('add-doc-tipo').value = '';
        document.getElementById('add-doc-descricao').value = '';
        document.getElementById('add-doc-url').value = '';
        renderizarListaDocumentos();
    });

    document.getElementById('btn-add-curso').addEventListener('click', () => {
        const categoria = document.getElementById('add-curso-categoria').value.trim();
        const nome = document.getElementById('add-curso-nome').value.trim();
        if (!categoria || !nome) { alert('Preencha a categoria e o nome do curso.'); return; }
        cursosAtual.push({ categoria, nome });
        document.getElementById('add-curso-nome').value = '';
        renderizarListaCursos();
    });

    document.getElementById('modal-form').addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-remover');
        if (!btn) return;
        const idx = Number(btn.dataset.idx);
        if (btn.dataset.tipo === 'redes') redesSociaisAtual.splice(idx, 1);
        else if (btn.dataset.tipo === 'documentos') documentosAtual.splice(idx, 1);
        else if (btn.dataset.tipo === 'cursos') cursosAtual.splice(idx, 1);
        renderizarListasDinamicas();
    });
});

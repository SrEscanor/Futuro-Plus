import { auth, db } from './firebase-config.js';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, deleteField, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { parseCsvLine } from './csv.js';
import {
    escritasDoPlano, ligarZonaDeArquivo, planejarImportacao, revisarImportacao, valorVazio
} from './importacao-csv.js';
import { duracaoDaMatriz } from './matriz-curricular.js';
import { resumoDaDemanda } from './demanda-curso.js';
import { capaDoEixo, carregarFotosDosEixos } from './capas-eixos.js';
import { enviarCapa, removerCapaDoEixo } from './enviar-capa.js';
import { enviarMatriz } from './enviar-matriz.js';
import {
    ligarMatrizes, limparMatrizes, matrizesParaSalvar, prepararMatrizesDoCurso, problemaParaSalvar,
    receberPdfDaMatriz as receberPdfNosCartoes
} from './admin-matriz.js';
import { listarHistoricoCursos, registrarNoHistorico } from './cursos-historico.js';
import { campoAcao, campoQuem, historicoComFiltros, periodo } from './historico-filtros.js';
import { dataHora, haQuantoTempo } from './noticias-proprias-util.js';

// Painel Admin · Catálogo de cursos, em duas abas:
//
//   Catálogo   as três fontes de dados de um curso (CSV do catálogo oficial,
//              matriz curricular e capas dos eixos) e a tabela dos cursos.
//              Curso editado à mão mostra quem editou e quando, e o filtro
//              "Editados à mão" escolhe também o período.
//   Histórico  tudo o que muda por aqui (cursos_historico, ver
//              cursos-historico.js), com busca e filtros (Quando, Quem, O
//              que fez e Curso). Abre direto com admin-cursos.html#historico.
//              Registros:
//                editou        cursoId, cursoNome, mudancas [{ campo, antes, depois }]
//                importou      arquivo, detalhe, cursos (nomes dos que mudaram)
//                enviou_capa   eixo
//                removeu_capa  eixo

const CURSOS_COLLECTION = 'cursos';
const INSTITUICOES_COLLECTION = 'instituicoes';

// Campos que a página pública usa; servem para dizer se um curso está completo.
// O CSV da Fatec (cursos superiores) não publica carga horária, só duração
// em anos/semestres — cobrar esse campo neles marcaria todo curso superior
// como incompleto para sempre.
const CAMPOS_ESPERADOS = [
    ['descricao', 'descrição'],
    ['duracao', 'duração'],
    ['cargaHoraria', 'carga horária']
];

// Campos que o painel grava mas que não vêm do catálogo oficial: mexer neles
// não é "corrigir o catálogo à mão", então não entram na lista de editados.
const CAMPOS_FORA_DO_CATALOGO = ['atualizadoEm', 'matrizes', 'matrizFatec', 'matrizesEtec', 'imagemUrl'];

// Curso com matriz: as interativas (Etec e Fatec) ou a do SIGA salva antes
function temMatriz(curso) {
    return (curso.matrizes || []).length > 0 || (curso.matrizFatec?.disciplinas || []).length > 0
        || (curso.matrizesEtec || []).length > 0;
}

function camposEsperadosPara(curso) {
    return curso.nivel === 'superior'
        ? CAMPOS_ESPERADOS.filter(([campo]) => campo !== 'cargaHoraria')
        : CAMPOS_ESPERADOS;
}

let cursosCache = [];
let unidadesPorCurso = new Map();
let editandoId = null;
let matrizesEmEdicao = [];
let filtroIncompletos = false;
let filtroEditados = false;
// período do filtro dos editados à mão: '', 'hoje', '7', '30' ou 'antigos'
let filtroEditadosQuando = '';
let filtroSemMatriz = false;

const DIA = 24 * 60 * 60 * 1000;

// Quando o curso foi editado à mão pela última vez. Curso editado antes de
// "editadoEm" existir usa a última gravação feita no painel.
function editadoEm(curso) {
    return curso.editadoEm || curso.atualizadoEm || '';
}

// O período do filtro "Editados à mão": as opções dos históricos (hoje, 7 e
// 30 dias) e "há mais de 30 dias"
function editadoNoPeriodo(curso) {
    if (!filtroEditadosQuando) return true;
    const tempo = new Date(editadoEm(curso) || 0).getTime() || 0;
    if (filtroEditadosQuando === 'antigos') return tempo < Date.now() - 30 * DIA;
    const [inicio] = periodo({ quando: filtroEditadosQuando });
    return inicio === null || tempo >= inicio;
}
// imagens já enviadas para cada eixo: { slug: endereço }
let fotosDosEixos = {};

// Ordenação da tabela, por coluna clicada no cabeçalho (mesmo padrão de
// admin-instituicoes.js). Curso sem demanda coletada fica com -1, pra sempre
// ordenar abaixo de quem tem demanda de verdade (0 ou mais).
const EXTRATORES_ORDENACAO = {
    nome: (c) => c.nome || '',
    eixo: (c) => (c.eixos || []).join(', '),
    duracao: (c) => c.duracao || '',
    cargaHoraria: (c) => c.cargaHoraria || 0,
    demanda: (c) => resumoDaDemanda(c.demanda)?.porVaga ?? -1,
    unidades: (c) => unidadesPorCurso.get(normalizar(c.nome)) || 0,
    // sem coluna própria: é a ordem enquanto o filtro "Editados à mão" está ligado
    editadoEm: (c) => new Date(editadoEm(c) || 0).getTime() || 0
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

function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function normalizar(texto) {
    return (texto || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

// As mensagens de erro do servidor já vêm com ponto; aqui elas entram no meio
// de uma frase.
function semPontoFinal(texto) {
    return String(texto ?? '').replace(/\.+$/, '');
}

function faltando(curso) {
    return camposEsperadosPara(curso).filter(([campo]) => !curso[campo]).map(([, rotulo]) => rotulo);
}

function mostrarStatus(id, texto, tipo = '') {
    const status = document.getElementById(id);
    status.textContent = texto;
    status.className = `status-importacao${tipo ? ` status-importacao--${tipo}` : ''}`;
    status.style.display = texto ? 'block' : 'none';
}

// ========================================================
// Carregamento
// ========================================================

async function carregarCursos() {
    const [cursosSnap, unidadesSnap] = await Promise.all([
        getDocs(collection(db, CURSOS_COLLECTION)),
        getDocs(collection(db, INSTITUICOES_COLLECTION))
    ]);

    cursosCache = cursosSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));

    unidadesPorCurso = new Map();
    unidadesSnap.docs.forEach((d) => {
        (d.data().cursos || []).forEach((c) => {
            if (!c?.nome) return;
            const chave = normalizar(c.nome);
            unidadesPorCurso.set(chave, (unidadesPorCurso.get(chave) || 0) + 1);
        });
    });

    renderizarTabela();
}

// ========================================================
// Tabela
// ========================================================

function renderizarAlerta() {
    const incompletos = cursosCache.filter((c) => faltando(c).length);
    const alerta = document.getElementById('alerta-incompletos');

    if (!incompletos.length) {
        alerta.style.display = 'none';
        filtroIncompletos = false;
        return;
    }

    alerta.style.display = 'flex';
    const semDuracao = cursosCache.filter((c) => !c.duracao).length;
    document.getElementById('alerta-incompletos-texto').innerHTML = `
        <strong>⚠️ ${incompletos.length} curso(s) com informação faltando</strong>
        <p>O catálogo oficial não publica tudo: ${semDuracao} curso(s) estão sem duração.
        Complete aqui o que você confirmar na unidade ou no plano de curso.</p>`;

    document.getElementById('btn-filtrar-incompletos').textContent =
        filtroIncompletos ? 'Mostrar todos' : 'Mostrar só esses';
}

function renderizarSituacaoDasMatrizes() {
    const comMatriz = cursosCache.filter(temMatriz).length;
    document.getElementById('matriz-situacao').innerHTML = cursosCache.length
        ? `<div><strong>${comMatriz} de ${cursosCache.length}</strong> cursos têm matriz cadastrada.</div>`
        : 'Importe o catálogo primeiro.';
}

function celulaDemanda(curso) {
    const resumo = resumoDaDemanda(curso.demanda);
    if (!resumo) return '—';
    return `<strong>${escapeHtml(resumo.porVagaTexto)}</strong> por vaga
        <div class="celula-nota">${escapeHtml(resumo.nivel.rotulo)} · ${escapeHtml(String(resumo.ano))}</div>`;
}

function renderizarTabela() {
    const filtro = normalizar(document.getElementById('busca-curso').value);
    const corpo = document.getElementById('tabela-cursos-corpo');

    renderizarAlerta();
    renderizarSituacaoDasMatrizes();
    renderizarCapasDosEixos();
    atualizarSetasOrdenacao();

    const linhas = cursosCache
        .filter((c) => !filtroIncompletos || faltando(c).length)
        .filter((c) => !filtroEditados || ((c.camposEditados || []).length && editadoNoPeriodo(c)))
        .filter((c) => !filtroSemMatriz || !temMatriz(c))
        .filter((c) => !filtro || normalizar([
            c.nome, (c.eixos || []).join(' '), (c.modalidades || []).join(' ')
        ].join(' ')).includes(filtro))
        .sort((a, b) => {
            const extrator = EXTRATORES_ORDENACAO[ordenacao.coluna] || EXTRATORES_ORDENACAO.nome;
            const va = extrator(a);
            const vb = extrator(b);
            const comparacao = typeof va === 'number'
                ? va - vb
                : String(va).localeCompare(String(vb), 'pt-BR');
            return ordenacao.direcao === 'asc' ? comparacao : -comparacao;
        });

    if (!linhas.length) {
        let vazio = 'Nenhum curso importado ainda. Envie o CSV do catálogo no primeiro quadro acima.';
        if (cursosCache.length) {
            vazio = filtroEditados && filtroEditadosQuando ? 'Nenhum curso editado à mão nesse período.' : 'Nenhum curso encontrado.';
        }
        corpo.innerHTML = `<tr><td colspan="7" class="tabela-vazia">${vazio}</td></tr>`;
        return;
    }

    corpo.innerHTML = linhas.map((c) => {
        const pendencias = faltando(c);
        const unidades = unidadesPorCurso.get(normalizar(c.nome)) || 0;
        const interativas = (c.matrizesEtec || []).length;
        const matrizes = interativas ? 0 : (c.matrizes || []).length;
        const fatec = c.matrizFatec?.disciplinas?.length
            ? `matriz da Fatec${c.matrizFatec.mostrar === 'pdf' ? ' (página mostra só o PDF)' : ''}`
            : (interativas ? (interativas === 1 ? 'matriz interativa' : `${interativas} matrizes interativas`) : '');
        return `
        <tr>
            <td class="col-curso">
                ${c.nivel === 'superior' ? '<span class="badge-categoria">Superior</span>' : ''}
                <strong>${escapeHtml(c.nome)}</strong>
                ${pendencias.length ? `<div class="pendencia">falta ${escapeHtml(pendencias.join(', '))}</div>` : ''}
                ${c.provaAptidao ? '<div class="pendencia pendencia--info">tem prova de aptidão</div>' : ''}
                ${c.preRequisitos ? `<div class="pendencia pendencia--info" title="${escapeHtml(c.preRequisitos)}">exige formação anterior</div>` : ''}
                ${matrizes ? `<div class="pendencia pendencia--info">${matrizes === 1 ? 'matriz cadastrada' : `${matrizes} matrizes cadastradas`}</div>` : ''}
                ${fatec ? `<div class="pendencia pendencia--info">${escapeHtml(fatec)}</div>` : ''}
                ${seloDeEditado(c)}
            </td>
            <td class="col-eixo" data-rotulo="Eixo">${escapeHtml((c.eixos || []).join(', ') || '—')}</td>
            <td class="col-duracao" data-rotulo="Duração">${escapeHtml(c.duracao || '—')}</td>
            <td class="col-num" data-rotulo="Carga">${c.cargaHoraria ? `${c.cargaHoraria} h` : '—'}</td>
            <td class="col-num" data-rotulo="Demanda">${celulaDemanda(c)}</td>
            <td class="col-num" data-rotulo="Unidades">${unidades}</td>
            <td class="col-acoes">
                <button type="button" class="btn-icone" data-acao="editar" data-id="${escapeHtml(c.id)}" title="Editar">✏️</button>
                <a class="btn-icone" href="curso.html?c=${encodeURIComponent(c.id)}" target="_blank" title="Ver a página do curso">🔍</a>
            </td>
        </tr>`;
    }).join('');
}

// ========================================================
// Importação do catálogo oficial (CSV)
// ========================================================

const ROTULO_CAMPO = {
    duracao: 'duração',
    cargaHoraria: 'carga horária',
    eixos: 'eixos',
    modalidades: 'modalidades',
    preRequisitos: 'pré-requisito',
    descricao: 'o que você aprende',
    atuacao: 'o que o profissional faz',
    ondeTrabalhar: 'onde se trabalha',
    provaAptidao: 'prova de aptidão',
    planoCursoUrl: 'plano de curso',
    nivel: 'nível',
    nome: 'nome'
};

// "✏️ editado à mão por ana@... em 02/12/2026 15h30: duração, o que você aprende"
function seloDeEditado(curso) {
    const campos = curso.camposEditados || [];
    if (!campos.length) return '';
    const quem = curso.atualizadoPor ? ` por ${escapeHtml(curso.atualizadoPor)}` : '';
    const quando = editadoEm(curso) ? ` em ${escapeHtml(dataHora(editadoEm(curso)))}` : '';
    return `<div class="pendencia pendencia--manual">✏️ editado à mão${quem}${quando}: ${escapeHtml(campos.map((x) => ROTULO_CAMPO[x] || x).join(', '))}</div>`;
}

// "1 curso novo" / "3 cursos novos"
const contar = (quantos, um, varios) => `${quantos} ${quantos === 1 ? um : varios}`;

// O que o arquivo deixa em branco (a duração de várias especializações, por
// exemplo) nunca apaga o que já estava preenchido; o resto passa pela janela
// de revisão antes de qualquer gravação.
async function gravarCatalogo(catalogo, descricaoDoArquivo) {
    const existentes = new Map(cursosCache.map((c) => [c.id, c]));
    const itens = catalogo.map((curso) => {
        const dados = { ...curso };
        delete dados.slug;
        return { id: curso.slug, nome: curso.nome, dados };
    });
    const plano = planejarImportacao(itens, existentes);

    mostrarStatus('status-importacao', 'Arquivo lido. Revise na janela o que vai mudar...');
    const manter = await revisarImportacao(plano, {
        descricao: descricaoDoArquivo,
        rotulos: ROTULO_CAMPO,
        termos: { novos: 'curso(s) novo(s)', iguais: 'curso(s) igual(is)' }
    });
    if (manter === null) {
        mostrarStatus('status-importacao', 'Importação cancelada. Nada foi alterado.');
        return;
    }

    const escritas = [...escritasDoPlano(plano, manter, existentes).entries()]
        .filter(([, dados]) => Object.keys(dados).length);
    const agora = new Date().toISOString();

    const TAMANHO_LOTE = 400;
    for (let i = 0; i < escritas.length; i += TAMANHO_LOTE) {
        const batch = writeBatch(db);
        escritas.slice(i, i + TAMANHO_LOTE).forEach(([id, dados]) => {
            batch.set(doc(db, CURSOS_COLLECTION, id), { ...dados, atualizadoEm: agora }, { merge: true });
        });
        await batch.commit();
        mostrarStatus('status-importacao', `Gravando... ${Math.min(i + TAMANHO_LOTE, escritas.length)} de ${escritas.length}`);
    }

    await carregarCursos();

    const substituidas = plano.substituir.length - manter.size;
    if (escritas.length) {
        registrarNoHistorico({
            acao: 'importou',
            arquivo: String(descricaoDoArquivo || '').slice(0, 200),
            detalhe: [
                contar(plano.novos.length, 'curso novo', 'cursos novos'),
                contar(plano.preencher.length, 'campo preenchido', 'campos preenchidos'),
                contar(substituidas, 'informação substituída', 'informações substituídas')
            ].join(', '),
            cursos: escritas.map(([id, dados]) => existentes.get(id)?.nome || dados.nome || id).slice(0, 300)
        }).catch((erro) => console.warn('A importação foi gravada, mas não entrou no histórico:', erro));
    }
    mostrarStatus('status-importacao',
        `Importação concluída: ${plano.novos.length} curso(s) novo(s), `
        + `${plano.preencher.length} campo(s) preenchido(s), ${substituidas} informação(ões) substituída(s)`
        + (manter.size ? ` e ${manter.size} mantida(s) como estava(m).` : '.'),
        'ok');
}

// ---- CSV exportado do site do CPS -------------------------------------
// Em cps.sp.gov.br/cursos-etec o botão "Download CSV (Excel)" baixa a mesma
// tabela que gerou o arquivo embutido: campos entre aspas, separados por
// ponto e vírgula, e listas (tipo e eixo) separadas por "●".
const COLUNAS_CSV = {
    'curso': 'nome',
    'tipo': 'modalidades',
    'eixo tecnologico': 'eixos',
    'carga horaria': 'cargaHoraria',
    'duracao/semestre': 'duracao',
    'descricao': 'descricao',
    'area de atuacao': 'atuacao',
    'onde trabalhar': 'ondeTrabalhar',
    'pre-requisitos': 'preRequisitos'
};

function chaveDaColuna(titulo) {
    return (titulo || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

// nivel: 'tecnico' (Etec, o padrão) ou 'superior' (Fatec). Vários cursos têm
// o mesmo nome nos dois catálogos ("Logística", "Marketing", "Gastronomia"…)
// mas são grades bem diferentes — por isso os superiores ganham um prefixo
// no slug, para nunca cair em cima da página de um curso técnico já existente.
function lerCatalogoCsv(texto, nivel = 'tecnico') {
    const linhas = texto.split(/\r?\n/).filter((l) => l.trim());
    if (!linhas.length) throw new Error('arquivo vazio');

    const cabecalho = parseCsvLine(linhas[0]).map(chaveDaColuna);
    if (!cabecalho.includes('curso')) {
        throw new Error('este CSV não parece ser o da listagem de cursos do CPS (não achei a coluna "Curso")');
    }

    const cursos = [];
    for (const linha of linhas.slice(1)) {
        const campos = parseCsvLine(linha);
        const curso = {};

        cabecalho.forEach((titulo, i) => {
            const campo = COLUNAS_CSV[titulo];
            if (!campo) return;
            const valor = (campos[i] || '').replace(/\s+/g, ' ').trim();

            if (campo === 'modalidades' || campo === 'eixos') {
                curso[campo] = valor.split('●').map((p) => p.trim()).filter(Boolean);
            } else if (campo === 'cargaHoraria') {
                const numero = valor.match(/\d+/);
                curso[campo] = numero ? Number(numero[0]) : null;
            } else if (campo === 'duracao') {
                curso[campo] = valor.toLowerCase();
            } else {
                // A exportação do CPS apaga as quebras de linha sem pôr espaço,
                // e frases acabam coladas ("...documentos.O aluno vai...").
                curso[campo] = valor
                    .replace(/([.;:!?])(?=[A-ZÀ-Ú])/g, '$1 ')
                    // depois de ":" também cola número ("áreas de atuação:1.");
                    // o ponto fica de fora para não quebrar "1.200"
                    .replace(/([:;!?])(?=\d)/g, '$1 ')
                    .replace(/–/g, '-');
            }
        });

        if (!curso.nome) continue;
        const base = normalizar(curso.nome).replace(/\s+/g, '-');
        if (nivel === 'superior') {
            curso.nivel = 'superior';
            curso.slug = `superior-${base}`;
        } else {
            curso.slug = base;
        }
        cursos.push(curso);
    }

    if (!cursos.length) throw new Error('não encontrei nenhum curso no arquivo');
    return cursos;
}

async function importarCsvDoCatalogo(arquivo) {
    mostrarStatus('status-importacao', `Lendo ${arquivo.name}...`);

    try {
        const nivel = document.querySelector('input[name="nivel-csv"]:checked').value;
        const cursos = lerCatalogoCsv(await arquivo.text(), nivel);
        const catalogo = nivel === 'superior' ? 'cursos superiores (Fatec)' : 'cursos técnicos (Etec)';
        await gravarCatalogo(cursos, `${arquivo.name} · ${cursos.length} ${catalogo}`);
    } catch (err) {
        console.error('Erro ao importar o CSV de cursos:', err);
        mostrarStatus('status-importacao', 'Erro ao ler o CSV: ' + err.message, 'erro');
    }
}

// ========================================================
// Matriz curricular (dentro do formulário do curso)
// ========================================================

const cursoEmEdicao = () => cursosCache.find((c) => c.id === editandoId);

// Lista antiga das matrizes do SIGA. Nas Etecs elas já aparecem convertidas
// nos cartões de cima (e ao salvar viram "matrizesEtec"); aqui só sobra o caso
// do curso superior com uma matriz do SIGA salva por engano.
function renderizarMatrizesDoFormulario() {
    const lista = document.getElementById('lista-matrizes');
    const superior = cursoEmEdicao()?.nivel === 'superior';
    if (!superior || !matrizesEmEdicao.length) {
        lista.innerHTML = '';
        return;
    }

    lista.innerHTML = (superior ? `<p class="lista-vazia">Matriz do SIGA salva neste curso: ela é das Etecs e não
        aparece mais na página dos cursos superiores. Pode remover.</p>` : '') + matrizesEmEdicao.map((matriz, indice) => {
        const tecnicas = matriz.componentes.filter((c) => c.grupo === 'tecnica').length;
        return `
        <div class="matriz-item">
            <div class="matriz-item-topo">
                <div>
                    <strong>${escapeHtml(matriz.titulo)}</strong>
                    <span>${escapeHtml(duracaoDaMatriz(matriz))} · ${Number(matriz.cargaHoraria || 0).toLocaleString('pt-BR')} horas
                        · ${tecnicas} disciplina(s) técnica(s)</span>
                </div>
                <button type="button" class="btn-remover" data-remover-matriz="${indice}">Remover</button>
            </div>
            <label for="matriz-destaques-${indice}">Etiquetas na página do curso (separe por vírgula)</label>
            <input type="text" id="matriz-destaques-${indice}" data-destaques="${indice}"
                value="${escapeHtml((matriz.destaques || []).join(', '))}">
        </div>`;
    }).join('');
}

// As etiquetas são editáveis: o que está digitado vale mais que o cálculo.
function lerDestaquesDigitados() {
    document.querySelectorAll('#lista-matrizes [data-destaques]').forEach((campo) => {
        const matriz = matrizesEmEdicao[Number(campo.dataset.destaques)];
        if (matriz) matriz.destaques = campo.value.split(',').map((d) => d.trim()).filter(Boolean);
    });
}

// O PDF da matriz vai para os cartões (admin-matriz.js): plano de curso da
// Fatec nos cursos superiores; matriz do SIGA ou do SEI nas Etecs.
async function receberPdfDaMatriz(arquivo) {
    if (!cursoEmEdicao()) return;
    const resultado = await receberPdfNosCartoes(arquivo);
    // Etec não costuma ter um link oficial pra colar em "Plano de Curso" (a
    // Fatec tem); guardamos o próprio PDF enviado, pra página do curso
    // também poder mostrar o botão "Plano de curso (PDF)". Não sobrescreve
    // um link que o admin já tenha colado à mão.
    if (resultado?.sucesso && resultado.etec && !document.getElementById('f-plano-curso').value.trim()) {
        await guardarPdfDaMatriz(arquivo);
    }
}

async function guardarPdfDaMatriz(arquivo) {
    try {
        const { url } = await enviarMatriz({ id: editandoId, arquivo });
        document.getElementById('f-plano-curso').value = url;
        mostrarStatus('status-matriz',
            'Matriz lida e PDF guardado: o botão "Plano de curso (PDF)" já vai aparecer na página do curso. '
            + 'Clique em "Salvar curso" para gravar.', 'ok');
    } catch (err) {
        console.error('Erro ao guardar o PDF da matriz:', err);
        // a leitura da matriz já funcionou; só o PDF em si não subiu, sem bloquear o resto
    }
}

// ========================================================
// Capas dos eixos
// ========================================================

function eixosDoCatalogo() {
    const eixos = new Set();
    cursosCache.forEach((curso) => (curso.eixos || []).forEach((eixo) => eixo && eixos.add(eixo)));
    return [...eixos].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

function renderizarCapasDosEixos() {
    const lista = document.getElementById('lista-capas');
    const eixos = eixosDoCatalogo();
    if (!eixos.length) {
        lista.innerHTML = '<p class="lista-vazia">Os eixos aparecem aqui depois que o catálogo for importado.</p>';
        return;
    }

    lista.innerHTML = eixos.map((eixo) => {
        const capa = capaDoEixo(eixo, fotosDosEixos);
        const miniatura = capa.foto
            ? `<img src="${escapeHtml(capa.foto)}" alt="" loading="lazy">`
            : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"
                    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${capa.icone}</svg>`;
        return `
        <div class="capa-eixo" data-eixo="${escapeHtml(capa.slug)}">
            <div class="capa-eixo-miniatura${capa.foto ? '' : ' capa-eixo-miniatura--desenhada'}"
                style="--capa-escura:${capa.cores[0]};--capa-clara:${capa.cores[1]}">${miniatura}</div>
            <div class="capa-eixo-info">
                <strong>${escapeHtml(eixo)}</strong>
                <span>${capa.foto ? 'Imagem enviada' : 'Capa desenhada'}</span>
                <div class="capa-eixo-acoes">
                    <button type="button" class="btn-link" data-enviar-capa="${escapeHtml(capa.slug)}"
                        data-nome="${escapeHtml(eixo)}">${capa.foto ? 'Trocar imagem' : 'Enviar imagem'}</button>
                    ${capa.foto ? `<button type="button" class="btn-link btn-link--perigo"
                        data-remover-capa="${escapeHtml(capa.slug)}" data-nome="${escapeHtml(eixo)}">Remover</button>` : ''}
                </div>
            </div>
        </div>`;
    }).join('');
}

// eixo para o qual o seletor de arquivo foi aberto
let eixoEmEnvio = null;

async function receberCapaDoEixo(arquivo) {
    if (!eixoEmEnvio) return;
    const { slug, nome } = eixoEmEnvio;
    eixoEmEnvio = null;

    mostrarStatus('status-capas', `Enviando a capa de ${nome}...`);
    try {
        const { url, aviso } = await enviarCapa({ alvo: 'eixo', id: slug, arquivo });
        fotosDosEixos = { ...fotosDosEixos, [slug]: url };
        renderizarCapasDosEixos();
        registrarNoHistorico({ acao: 'enviou_capa', eixo: nome })
            .catch((erro) => console.warn('A capa foi enviada, mas não entrou no histórico:', erro));
        mostrarStatus('status-capas', `Capa de ${nome} publicada: já vale para os cursos do eixo.${aviso ? ` ${aviso}` : ''}`,
            aviso ? '' : 'ok');
    } catch (err) {
        console.error('Erro ao enviar a capa do eixo:', err);
        mostrarStatus('status-capas', `Não foi possível enviar a capa de ${nome}: ${semPontoFinal(err.message)}.`, 'erro');
    }
}

async function removerCapa(slug, nome) {
    if (!confirm(`Remover a imagem de "${nome}"? Os cursos do eixo voltam a usar a capa desenhada.`)) return;

    mostrarStatus('status-capas', `Removendo a capa de ${nome}...`);
    try {
        await removerCapaDoEixo(slug);
        const { [slug]: _removida, ...restantes } = fotosDosEixos;
        fotosDosEixos = restantes;
        renderizarCapasDosEixos();
        registrarNoHistorico({ acao: 'removeu_capa', eixo: nome })
            .catch((erro) => console.warn('A capa foi removida, mas não entrou no histórico:', erro));
        mostrarStatus('status-capas', `Imagem de ${nome} removida. O eixo voltou para a capa desenhada.`, 'ok');
    } catch (err) {
        console.error('Erro ao remover a capa do eixo:', err);
        mostrarStatus('status-capas', `Não foi possível remover a capa de ${nome}: ${semPontoFinal(err.message)}.`, 'erro');
    }
}

// Capa de um curso só: sobe a imagem e deixa o endereço no campo; quem grava
// no curso é o "Salvar curso".
async function receberCapaDoCurso(arquivo) {
    if (!editandoId) return;
    mostrarStatus('status-capa-curso', 'Enviando a imagem...');
    try {
        const { url, aviso } = await enviarCapa({ alvo: 'curso', id: editandoId, arquivo });
        document.getElementById('f-imagem').value = url;
        mostrarStatus('status-capa-curso',
            `Imagem enviada. Clique em "Salvar curso" para ela passar a valer.${aviso ? ` ${aviso}` : ''}`,
            aviso ? '' : 'ok');
    } catch (err) {
        console.error('Erro ao enviar a capa do curso:', err);
        mostrarStatus('status-capa-curso', `Não foi possível enviar a imagem: ${semPontoFinal(err.message)}.`, 'erro');
    }
}

// ========================================================
// Formulário
// ========================================================

function abrirFormulario(curso) {
    editandoId = curso.id;
    // cópia: remover uma matriz e cancelar não pode mexer na tabela
    matrizesEmEdicao = JSON.parse(JSON.stringify(curso.matrizes || []));

    document.getElementById('form-titulo').textContent = curso.nome;
    document.getElementById('f-duracao').value = curso.duracao || '';
    document.getElementById('f-carga').value = curso.cargaHoraria || '';
    document.getElementById('f-eixos').value = (curso.eixos || []).join(', ');
    document.getElementById('f-prerequisitos').value = curso.preRequisitos || '';
    document.getElementById('f-aptidao').checked = curso.provaAptidao === true;
    document.getElementById('f-imagem').value = curso.imagemUrl || '';
    document.getElementById('f-plano-curso').value = curso.planoCursoUrl || '';
    document.getElementById('f-descricao').value = curso.descricao || '';
    document.getElementById('f-atuacao').value = curso.atuacao || '';
    document.getElementById('f-onde-trabalhar').value = curso.ondeTrabalhar || '';
    mostrarStatus('status-matriz', '');
    mostrarStatus('status-capa-curso', '');
    renderizarMatrizesDoFormulario();

    // Fatec: matriz lida do plano de curso; Etec: uma por forma de oferta,
    // lidas da matriz do SIGA ou da homologada no SEI (até em imagem)
    const superior = curso.nivel === 'superior';
    document.getElementById('zona-matriz-texto').textContent = superior
        ? 'Arraste o plano de curso da Fatec (PDF) para cá ou'
        : 'Arraste a matriz da Etec (PDF do SIGA ou do SEI) para cá ou';
    document.getElementById('dica-matriz').textContent = superior
        ? 'Serve o projeto pedagógico ou a matriz curricular da Fatec. O leitor tira a grade e a descrição de cada '
            + 'disciplina; o PDF em si não é guardado. Vale ao salvar o curso.'
        : 'Serve a matriz do SIGA (M-Tec e técnico) e a homologada no SEI, mesmo com a tabela em imagem: o painel lê a '
            + 'imagem no próprio navegador. Cada forma de oferta vira uma aba na página do curso. Se o campo "Link do '
            + 'Plano de Curso" abaixo estiver vazio, o próprio PDF enviado é guardado, pra ter o botão de ver o PDF '
            + 'também. Vale ao salvar o curso.';
    prepararMatrizesDoCurso(curso, (texto, tipo) => mostrarStatus('status-matriz', texto, tipo));

    document.getElementById('modal-form').classList.add('aberto');
}

function fecharFormulario() {
    document.getElementById('modal-form').classList.remove('aberto');
    editandoId = null;
    matrizesEmEdicao = [];
    limparMatrizes();
}

// A matriz curricular mudou? Compara as três formas de guardar (a lista
// antiga do SIGA, a da Fatec e as das Etecs) antes e depois de salvar.
function mudouAMatriz(antes, campo, valor, listaDoSiga) {
    const forma = (curso) => JSON.stringify([curso.matrizes || [], curso.matrizFatec || null, curso.matrizesEtec || []]);
    const depois = { ...antes, matrizes: listaDoSiga, [campo]: valor || (campo === 'matrizFatec' ? null : []) };
    return forma(antes) !== forma(depois);
}

// O que vai para o histórico: os campos de controle e as matrizes (grandes
// demais; entram só como "matriz curricular mudou") ficam de fora
const FORA_DO_HISTORICO = ['atualizadoEm', 'atualizadoPor', 'camposEditados', 'editadoManualmente', 'editadoEm',
    'matrizes', 'matrizFatec', 'matrizesEtec'];
const LIMITE_NO_HISTORICO = 500;

function valorNoHistorico(valor) {
    if (typeof valor === 'boolean') return valor ? 'sim' : 'não';
    if (valorVazio(valor)) return '';
    if (Array.isArray(valor)) return valor.join(', ').slice(0, LIMITE_NO_HISTORICO);
    return String(valor).slice(0, LIMITE_NO_HISTORICO);
}

// O que mudou no "Salvar curso", campo a campo: [{ campo, antes, depois }]
function mudancasDoCurso(antes, dados, matrizMudou) {
    const mudancas = Object.entries(dados)
        .filter(([campo]) => !FORA_DO_HISTORICO.includes(campo))
        .filter(([campo, novo]) => !(valorVazio(novo) && valorVazio(antes[campo]))
            && JSON.stringify(novo) !== JSON.stringify(antes[campo]))
        .map(([campo, novo]) => ({ campo, antes: valorNoHistorico(antes[campo]), depois: valorNoHistorico(novo) }));
    if (matrizMudou) mudancas.push({ campo: 'matriz', antes: '', depois: '' });
    return mudancas;
}

async function salvarCurso(evento) {
    evento.preventDefault();
    if (!editandoId) return;

    lerDestaquesDigitados();
    const superior = cursoEmEdicao()?.nivel === 'superior';
    const problemaDaMatriz = problemaParaSalvar();
    if (problemaDaMatriz) {
        mostrarStatus('status-matriz', problemaDaMatriz, 'erro');
        document.getElementById('secao-matriz').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
    }
    const carga = document.getElementById('f-carga').value.trim();
    const dados = {
        duracao: document.getElementById('f-duracao').value.trim(),
        cargaHoraria: carga ? Number(carga) : null,
        eixos: document.getElementById('f-eixos').value.split(',').map((e) => e.trim()).filter(Boolean),
        preRequisitos: document.getElementById('f-prerequisitos').value.trim(),
        provaAptidao: document.getElementById('f-aptidao').checked,
        imagemUrl: document.getElementById('f-imagem').value.trim(),
        planoCursoUrl: document.getElementById('f-plano-curso').value.trim(),
        descricao: document.getElementById('f-descricao').value.trim(),
        atuacao: document.getElementById('f-atuacao').value.trim(),
        ondeTrabalhar: document.getElementById('f-onde-trabalhar').value.trim(),
        matrizes: matrizesEmEdicao,
        atualizadoEm: new Date().toISOString()
    };
    const antes = cursosCache.find((c) => c.id === editandoId) || {};

    // Matrizes interativas: "matrizFatec" ou "matrizesEtec"; sem nenhuma, o
    // campo sai do curso. Na Etec, a matriz antiga do SIGA já foi convertida
    // nos cartões, então a lista antiga ("matrizes") é esvaziada.
    const { campo, valor } = matrizesParaSalvar();
    const matrizMudou = mudouAMatriz(antes, campo, valor, superior ? dados.matrizes : []);
    dados[campo] = valor || deleteField();
    if (!superior) dados.matrizes = [];

    // Guarda QUAIS campos você mexeu, e não só que o curso foi editado: é
    // isso que permite revisar depois, na importação, só o que conflita.
    const mexidos = Object.keys(dados).filter((campo) => {
        if (CAMPOS_FORA_DO_CATALOGO.includes(campo)) return false;
        const novo = dados[campo];
        const velho = antes[campo];
        // Campo nunca preenchido (undefined no Firestore) e valor novo "vazio"
        // pro seu tipo (false, null, '', []) não é uma mudança de verdade —
        // sem isso, salvar sem mexer em nada já marcava prova de aptidão e
        // carga horária como editados à mão.
        if (valorVazio(novo) && valorVazio(velho)) return false;
        return JSON.stringify(novo) !== JSON.stringify(velho);
    });
    dados.camposEditados = [...new Set([...(antes.camposEditados || []), ...mexidos])];
    dados.editadoManualmente = dados.camposEditados.length > 0;
    dados.atualizadoPor = auth.currentUser?.email || '';
    // a data do "editado à mão" só anda quando um campo do catálogo mudou
    // (trocar só a matriz ou a capa não conta, como em camposEditados)
    if (mexidos.length) dados.editadoEm = dados.atualizadoEm;

    const id = editandoId;
    const mudancas = mudancasDoCurso(antes, dados, matrizMudou);
    try {
        await setDoc(doc(db, CURSOS_COLLECTION, id), dados, { merge: true });
        // o curso já está salvo: se o histórico falhar, fica só o aviso no console
        if (mudancas.length) {
            registrarNoHistorico({ acao: 'editou', cursoId: id, cursoNome: antes.nome || id, mudancas })
                .catch((erro) => console.warn('O curso foi salvo, mas não entrou no histórico:', erro));
        }
        fecharFormulario();
        await carregarCursos();
    } catch (err) {
        console.error('Erro ao salvar o curso:', err);
        alert('Erro ao salvar o curso: ' + err.message);
    }
}

// ========================================================
// Histórico (cursos_historico)
// ========================================================

// [texto, cor] de cada ação (as cores são as dos outros históricos)
const ACOES_CURSOS = {
    editou: ['editou o curso', 'neutra'],
    importou: ['importou o catálogo', 'positiva'],
    enviou_capa: ['enviou a capa do eixo', 'positiva'],
    removeu_capa: ['removeu a capa do eixo', 'negativa']
};

const ROTULO_NO_HISTORICO = { ...ROTULO_CAMPO, imagemUrl: 'capa do curso', matriz: 'matriz curricular' };
// campos que guardam um endereço: o histórico diz só se foi colocado,
// trocado ou tirado (com o final certo: "capa" é "a", "plano" é "o")
const CAMPOS_DE_ENDERECO = { imagemUrl: 'a', planoCursoUrl: 'o' };

function trechoDoHistorico(texto, limite = 180) {
    const limpo = String(texto ?? '').replace(/\s+/g, ' ').trim();
    return limpo.length <= limite ? limpo : `${limpo.slice(0, limite - 1).trimEnd()}…`;
}

function mudancaHtml({ campo, antes, depois }) {
    const rotulo = `<strong>${escapeHtml(ROTULO_NO_HISTORICO[campo] || campo)}</strong>`;
    if (campo === 'matriz') return `<li>${rotulo} mudou</li>`;
    if (CAMPOS_DE_ENDERECO[campo]) {
        const fim = CAMPOS_DE_ENDERECO[campo];
        let acao = `trocad${fim}`;
        if (!antes) acao = `colocad${fim}`;
        else if (!depois) acao = `tirad${fim}`;
        const abrir = /^https:\/\//i.test(depois || '')
            ? ` <a href="${escapeHtml(depois)}" target="_blank" rel="noopener">abrir</a>` : '';
        return `<li>${rotulo}: ${acao}${abrir}</li>`;
    }
    const valor = (texto, classe) => `<span class="${classe}">${texto ? `“${escapeHtml(trechoDoHistorico(texto))}”` : 'vazio'}</span>`;
    return `<li>${rotulo}: ${valor(antes, 'mudanca-antes')} → ${valor(depois, 'mudanca-depois')}</li>`;
}

function conteudoDoRegistro(registro) {
    switch (registro.acao) {
        case 'editou': {
            const curso = `<a class="historico-curso" href="curso.html?c=${encodeURIComponent(registro.cursoId || '')}" target="_blank"
                rel="noopener">${escapeHtml(registro.cursoNome || registro.cursoId || 'Curso')}</a>`;
            const mudancas = registro.mudancas || [];
            return curso + (mudancas.length ? `<ul class="historico-mudancas">${mudancas.map(mudancaHtml).join('')}</ul>` : '');
        }
        case 'importou': {
            const cursos = registro.cursos || [];
            const lista = cursos.length ? `
                <details class="historico-cursos-importados">
                    <summary>${cursos.length === 1 ? 'Ver o curso que mudou' : `Ver os ${cursos.length} cursos que mudaram`}</summary>
                    <p>${escapeHtml(cursos.join(', '))}</p>
                </details>` : '';
            return `<span class="historico-arquivo">${escapeHtml(registro.arquivo || 'Arquivo CSV')}</span>${lista}`;
        }
        case 'enviou_capa':
        case 'removeu_capa':
            return `Eixo <strong>${escapeHtml(registro.eixo || '')}</strong>`;
        default:
            return '';
    }
}

function linhaDoHistorico(registro) {
    const [texto, cor] = ACOES_CURSOS[registro.acao] || [registro.acao || 'fez algo', 'neutra'];
    let detalhe = '';
    if (registro.acao === 'editou') detalhe = contar((registro.mudancas || []).length, 'campo', 'campos');
    if (registro.acao === 'importou') detalhe = registro.detalhe || '';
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
            : 'Nada registrado ainda. O histórico começa na próxima edição, importação ou capa feita neste painel.');
    }
    document.getElementById('historico-corpo').innerHTML = html;
}

// onde a busca procura: curso, e-mail, eixo, arquivo e os textos que mudaram
function textoDeBusca(registro) {
    return [
        registro.cursoNome, registro.email, registro.eixo, registro.arquivo, registro.detalhe, ...(registro.cursos || []),
        ...(registro.mudancas || []).flatMap((m) => [ROTULO_NO_HISTORICO[m.campo] || m.campo, m.antes, m.depois])
    ].filter(Boolean).join(' ');
}

let historico = null;
function carregarHistorico() {
    historico ||= historicoComFiltros({
        barra: document.getElementById('historico-filtros'),
        botaoMais: document.getElementById('historico-mais'),
        buscarPagina: (cursor) => listarHistoricoCursos({ depois: cursor }),
        desenhar: desenharHistorico,
        busca: { dica: 'Curso, campo, texto ou e-mail…', texto: textoDeBusca },
        campos: [
            campoQuem(),
            campoAcao(ACOES_CURSOS),
            {
                // pelo nome: assim a importação que mexeu no curso também aparece
                chave: 'curso',
                rotulo: 'Curso',
                todos: 'Todos',
                opcoes: (registros) => [...new Set(registros.map((r) => r.cursoNome).filter(Boolean))]
                    .sort((a, b) => a.localeCompare(b, 'pt-BR')).map((nome) => [nome, nome]),
                testar: (registro, valor) => registro.cursoNome === valor || (registro.cursos || []).includes(valor)
            }
        ]
    });
    historico.recarregar();
}

function abrirAba(aba, { focar = false } = {}) {
    const abas = ['catalogo', 'historico'];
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
// Início
// ========================================================

function alternarFiltro(botao, ligado, textoLigado, textoDesligado) {
    botao.classList.toggle('btn-primario', ligado);
    botao.classList.toggle('btn-secundario', !ligado);
    botao.textContent = ligado ? textoLigado : textoDesligado;
}

document.addEventListener('DOMContentLoaded', () => {
    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            window.location.href = 'login.html';
            return;
        }

        try {
            const snap = await getDoc(doc(db, 'usuarios', user.uid));
            if (!snap.exists() || snap.data().admin !== true) {
                document.getElementById('admin-app').style.display = 'none';
                document.getElementById('acesso-negado').style.display = 'flex';
                return;
            }

            document.getElementById('admin-email').textContent = user.email || '';
            document.getElementById('admin-app').style.display = 'block';
            if (location.hash === '#historico') abrirAba('historico');
            await carregarCursos();
            carregarFotosDosEixos().then((fotos) => {
                fotosDosEixos = fotos;
                renderizarCapasDosEixos();
            });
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

    ligarZonaDeArquivo({
        zona: 'zona-csv', botao: 'btn-importar-csv', input: 'input-csv-cursos', aoReceber: importarCsvDoCatalogo
    });
    ligarZonaDeArquivo({
        zona: 'zona-matriz', botao: 'btn-enviar-matriz', input: 'input-matriz-pdf', aoReceber: receberPdfDaMatriz
    });
    ligarMatrizes({ escolherPdf: () => document.getElementById('input-matriz-pdf').click() });

    // capas: um seletor de arquivo só, aberto para o eixo do botão clicado
    const inputCapaEixo = document.getElementById('input-capa-eixo');
    document.getElementById('lista-capas').addEventListener('click', (e) => {
        const enviar = e.target.closest('[data-enviar-capa]');
        if (enviar) {
            eixoEmEnvio = { slug: enviar.dataset.enviarCapa, nome: enviar.dataset.nome };
            inputCapaEixo.click();
            return;
        }
        const remover = e.target.closest('[data-remover-capa]');
        if (remover) removerCapa(remover.dataset.removerCapa, remover.dataset.nome);
    });
    inputCapaEixo.addEventListener('change', (e) => {
        const arquivo = e.target.files[0];
        e.target.value = '';
        if (arquivo) receberCapaDoEixo(arquivo);
    });

    const inputCapaCurso = document.getElementById('input-capa-curso');
    document.getElementById('btn-enviar-capa-curso').addEventListener('click', () => inputCapaCurso.click());
    inputCapaCurso.addEventListener('change', (e) => {
        const arquivo = e.target.files[0];
        e.target.value = '';
        if (arquivo) receberCapaDoCurso(arquivo);
    });

    document.getElementById('busca-curso').addEventListener('input', renderizarTabela);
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
    document.getElementById('btn-filtrar-incompletos').addEventListener('click', () => {
        filtroIncompletos = !filtroIncompletos;
        renderizarTabela();
    });

    document.getElementById('btn-filtrar-editados').addEventListener('click', (e) => {
        filtroEditados = !filtroEditados;
        alternarFiltro(e.target, filtroEditados, '✏️ Mostrando os editados', '✏️ Editados à mão');
        document.getElementById('filtro-editados-quando-area').hidden = !filtroEditados;
        // com o filtro ligado, os editados mais recentes vêm primeiro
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
        const atual = document.getElementById('aba-catalogo').getAttribute('aria-selected') === 'true' ? 'catalogo' : 'historico';
        abrirAba(atual === 'catalogo' ? 'historico' : 'catalogo', { focar: true });
    });

    document.getElementById('btn-filtrar-sem-matriz').addEventListener('click', (e) => {
        filtroSemMatriz = !filtroSemMatriz;
        alternarFiltro(e.target, filtroSemMatriz, 'Mostrando os sem matriz', 'Mostrar cursos sem matriz');
        renderizarTabela();
        if (filtroSemMatriz) document.querySelector('.tabela-container').scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('tabela-cursos-corpo').addEventListener('click', (e) => {
        const botao = e.target.closest('button[data-acao="editar"]');
        if (!botao) return;
        const curso = cursosCache.find((c) => c.id === botao.dataset.id);
        if (curso) abrirFormulario(curso);
    });

    document.getElementById('lista-matrizes').addEventListener('click', (e) => {
        const botao = e.target.closest('[data-remover-matriz]');
        if (!botao) return;
        lerDestaquesDigitados();
        matrizesEmEdicao.splice(Number(botao.dataset.removerMatriz), 1);
        renderizarMatrizesDoFormulario();
        mostrarStatus('status-matriz', 'Matriz removida. Clique em "Salvar curso" para gravar.');
    });

    document.getElementById('btn-fechar-form').addEventListener('click', fecharFormulario);
    document.getElementById('btn-cancelar-form').addEventListener('click', fecharFormulario);
    document.getElementById('form-curso').addEventListener('submit', salvarCurso);
    document.getElementById('modal-form').addEventListener('click', (e) => {
        if (e.target.id === 'modal-form') fecharFormulario();
    });
});

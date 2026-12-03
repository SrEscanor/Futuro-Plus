// Monta o painel Admin · Cursos com login, Firestore e funções simulados.
// Uso, a partir de http://localhost:5173/404.html:
//
//     await import('/testes/painel-cursos.js');
//
// O catálogo simulado vem de /dados/catalogo-cursos.json, com diferenças
// plantadas de propósito para a prévia do CSV ter o que mostrar:
//   - 3 cursos ausentes (viram "cursos novos")
//   - Química sem duração e sem eixo (viram "campos vazios")
//   - Administração com duração e descrição editadas à mão
//   - Desenvolvimento de Sistemas com carga horária diferente
import {
    carregarComSimulacoes, enviarArquivo, fingirLogin, imagemDeTeste, iniciarTeste,
    montarPagina, pdfDaMatrizDeExemplo, pdfDaMatrizEtecEmImagem, pdfDaMatrizFatecDeExemplo, simularFuncoes
} from './base.js';

const teste = iniciarTeste();
await montarPagina('/admin-cursos.html', 'admin-cursos.js');

const catalogo = await (await fetch('/dados/catalogo-cursos.json')).json();
const cursos = new Map(catalogo.map((curso) => {
    const dados = { ...curso };
    delete dados.slug;
    return [curso.slug, dados];
}));
['zootecnia', 'vestuario', 'turismo-receptivo'].forEach((id) => cursos.delete(id));
const HORA = 60 * 60 * 1000;
const haTempo = (horas) => new Date(Date.now() - horas * HORA).toISOString();
Object.assign(cursos.get('administracao'), {
    duracao: '4 semestres', descricao: 'Texto que eu escrevi à mão no painel.',
    camposEditados: ['duracao', 'descricao'], atualizadoPor: 'admin@teste', editadoManualmente: true,
    editadoEm: haTempo(2)
});
// outro editado à mão, mas há 40 dias (filtro "Há mais de 30 dias")
const antigo = catalogo.find((c) => !['administracao', 'desenvolvimento-de-sistemas', 'quimica', 'zootecnia', 'vestuario',
    'turismo-receptivo'].includes(c.slug));
Object.assign(cursos.get(antigo.slug), {
    atuacao: 'Texto de atuação reescrito à mão.', camposEditados: ['atuacao'], atualizadoPor: 'ana@teste',
    editadoManualmente: true, editadoEm: haTempo(24 * 40)
});
cursos.get('desenvolvimento-de-sistemas').cargaHoraria = 1000;
Object.assign(cursos.get('quimica'), { duracao: '', eixos: [] });
// um curso superior (Fatec), para a matriz lida do plano de curso
cursos.set('superior-analise-e-desenvolvimento-de-sistemas', {
    nome: 'Análise e Desenvolvimento de Sistemas', nivel: 'superior', duracao: '6 semestres',
    eixos: ['Informação e Comunicação'], modalidades: ['Curso Superior de Tecnologia Presencial'],
    descricao: 'Texto de exemplo do curso superior.', planoCursoUrl: 'https://exemplo.cps.sp.gov.br/plano-ads.pdf'
});

teste.colecoes.cursos = cursos;
teste.colecoes.instituicoes = new Map([
    ['i1', { cursos: [{ nome: 'Administração' }, { nome: 'Química' }] }],
    ['i2', { cursos: [{ nome: 'Administração' }] }]
]);
teste.catalogo = catalogo;

// aba Histórico (cursos_historico): o que já tinha acontecido no painel
teste.historicoCursos = [
    {
        id: 'hc-a', acao: 'editou', cursoId: antigo.slug, cursoNome: antigo.nome, email: 'ana@teste', uid: 'u2', em: haTempo(24 * 40),
        mudancas: [
            { campo: 'atuacao', antes: antigo.atuacao || '', depois: 'Texto de atuação reescrito à mão.' },
            { campo: 'imagemUrl', antes: '', depois: 'https://exemplo.com/capa.webp' },
            { campo: 'matriz', antes: '', depois: '' }
        ]
    },
    {
        id: 'hc-b', acao: 'importou', email: 'ana@teste', uid: 'u2', em: haTempo(24 * 5),
        arquivo: 'cursos-etec.csv · 230 cursos técnicos (Etec)',
        detalhe: '2 cursos novos, 5 campos preenchidos, 1 informação substituída',
        cursos: ['Zootecnia', 'Vestuário', 'Química', 'Desenvolvimento de Sistemas']
    },
    { id: 'hc-c', acao: 'enviou_capa', eixo: 'Gestão e Negócios', email: 'ana@teste', uid: 'u2', em: haTempo(26) },
    {
        id: 'hc-d', acao: 'editou', cursoId: 'administracao', cursoNome: 'Administração', email: 'admin@teste', uid: 'u1', em: haTempo(2),
        mudancas: [
            { campo: 'duracao', antes: '3 semestres', depois: '4 semestres' },
            { campo: 'descricao', antes: 'O profissional formado em Administração planeja, organiza e controla as rotinas da empresa.',
                depois: 'Texto que eu escrevi à mão no painel.' }
        ]
    }
];

// ---- funções do servidor ----
const demandaColetada = {};
simularFuncoes({
    coletar_demanda: (corpo) => {
        if (corpo.acao === 'situacao') {
            return {
                disponiveis: {
                    etec: ['20262', '20261', '20251', '20242', '20241', '20231', '20221', '20211'],
                    fatec: ['20262', '20261', '20252', '20251', '20241', '20231', '20221']
                },
                coletados: demandaColetada
            };
        }
        // um semestre que falha, para ver a mensagem de erro parcial
        if (corpo.site === 'fatec' && corpo.semestre === '20231') {
            return { erro: 'O site não devolveu nenhuma unidade para esse semestre.', status: 502 };
        }

        const periodo = `${corpo.semestre.slice(0, 4)}-${corpo.semestre[4]}`;
        let atualizados = 0;
        if (corpo.site === 'etec') {
            cursos.forEach((curso, id) => {
                if (curso.nivel === 'superior' || id.length % 3 === 0) return;
                const vagas = 400 + id.length * 37;
                const historico = (curso.demanda?.historico || []).filter((h) => h.periodo !== periodo);
                historico.push({
                    periodo,
                    inscritos: Math.round(vagas * (0.8 + (id.length % 7) * 0.6 + Number(corpo.semestre.slice(2, 4)) * 0.02)),
                    vagas,
                    unidades: 3 + (id.length % 20)
                });
                historico.sort((a, b) => a.periodo.localeCompare(b.periodo));
                curso.demanda = { historico };
                atualizados += 1;
            });
        }
        (demandaColetada[corpo.site] ||= {})[corpo.semestre] = {
            coletadoEm: new Date().toISOString(), cursos: atualizados, unidades: 410, semPar: []
        };
        return {
            site: corpo.site, semestre: corpo.semestre, cursos: atualizados, unidades: 410, falhas: [],
            semPar: corpo.site === 'etec'
                ? [{ curso: 'ENSINO MÉDIO COM ITINERÁRIO FORMATIVO DE LINGUAGENS E SUAS TECNOLOGIAS', inscritos: 1487, vagas: 435, unidades: 11 }]
                : []
        };
    },
    enviar_capa: (corpo) => {
        // um eixo que sempre falha, para ver a mensagem de erro
        if (corpo.id === 'seguranca') return { erro: 'A imagem passa de 4 MB.', status: 413 };
        if (corpo.acao === 'remover') return { removida: true };
        return { url: `data:${corpo.tipo};base64,${corpo.imagem}` };
    }
});

await fingirLogin();
window.confirm = () => true;
await carregarComSimulacoes('/assets/js/admin-cursos.js', {
    trocas: { 'cursos-historico.js': '/testes/cursos-historico-simulado.js' }
});

// ---- ferramentas ----

// CSV montado a partir do catálogo, no formato que o site do CPS exporta.
teste.enviarCsv = async () => {
    const aspas = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const linhas = ['"Curso";"Tipo";"Eixo Tecnológico";"Carga Horária";"Duração/Semestre";"Descrição";"Área de Atuação";"Onde Trabalhar";"Pré-Requisitos"'];
    catalogo.forEach((c) => linhas.push([
        c.nome, (c.modalidades || []).join(' ● '), (c.eixos || []).join(' ● '),
        c.cargaHoraria ? `${c.cargaHoraria} horas` : '', c.duracao, c.descricao, c.atuacao, c.ondeTrabalhar, c.preRequisitos
    ].map(aspas).join(';')));
    await enviarArquivo('input-csv-cursos', new File([linhas.join('\r\n')], 'cursos-etec.csv', { type: 'text/csv' }));
};

// Abre o formulário de um curso e envia a matriz de exemplo.
teste.enviarMatriz = async (idDoCurso = 'desenvolvimento-de-sistemas') => {
    document.querySelector(`button[data-acao="editar"][data-id="${idDoCurso}"]`).click();
    await new Promise((r) => setTimeout(r, 300));
    await enviarArquivo('input-matriz-pdf', await pdfDaMatrizDeExemplo(), 5000);
};

// Abre um curso de Etec e envia a matriz do SEI que vem como imagem (lida por
// OCR, leva uns 10 segundos). A do SIGA, com texto: teste.enviarMatriz().
teste.enviarMatrizEtec = async (idDoCurso = 'desenvolvimento-de-sistemas') => {
    document.querySelector(`button[data-acao="editar"][data-id="${idDoCurso}"]`).click();
    await new Promise((r) => setTimeout(r, 300));
    await enviarArquivo('input-matriz-pdf', await pdfDaMatrizEtecEmImagem(), 15000);
};

// Abre o curso superior de exemplo e envia o plano de curso da Fatec (ou outro
// PDF: teste.enviarMatrizFatec(id, arquivo)). A leitura leva alguns segundos.
teste.enviarMatrizFatec = async (idDoCurso = 'superior-analise-e-desenvolvimento-de-sistemas', arquivo = null) => {
    document.querySelector(`button[data-acao="editar"][data-id="${idDoCurso}"]`).click();
    await new Promise((r) => setTimeout(r, 300));
    await enviarArquivo('input-matriz-pdf', arquivo || await pdfDaMatrizFatecDeExemplo(), 8000);
};

// Envia uma imagem de capa para um eixo (slug, ex.: "gestao-e-negocios").
teste.enviarCapaDoEixo = async (slug, largura = 1600, altura = 500) => {
    document.querySelector(`[data-enviar-capa="${slug}"]`).click();
    await enviarArquivo('input-capa-eixo', await imagemDeTeste(largura, altura), 1500);
};

teste.enviarArquivo = enviarArquivo;
teste.imagemDeTeste = imagemDeTeste;
teste.texto = (seletor) => document.querySelector(seletor)?.innerText.replace(/\s+/g, ' ') ?? null;

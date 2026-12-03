// Cópia de mentira de assets/js/comunidade-dados.js: as mesmas funções, mas
// os dados moram em window.teste e nada vai para o Firestore. O roteiro
// painel-comunidade.js troca o import do painel (e do contador do menu) por
// este arquivo.
//
//   teste.avisos      avisos_admin: avaliações, dúvidas, problemas e
//                     sugestões (tipo 'relato')
//   teste.historico   comunidade_historico
//   teste.vistosEm    avisosAdminVistosEm da conta (ISO ou '')
//   teste.gravacoes   o que o painel mandou gravar, na ordem
//   teste.falhar      'listar', 'relatos' ou 'gravar': as chamadas desse tipo
//                     dão erro ('relatos' só a lista do filtro dos relatos)
//   teste.demora      milissegundos de cada chamada (padrão 200)
//   teste.logado / teste.admin / teste.email
const estado = () => window.teste;
const copia = (valor) => structuredClone(valor);

async function chamada(tipo) {
    await new Promise((r) => setTimeout(r, estado().demora ?? 200));
    if (estado().falhar === tipo) throw new Error(`Falha simulada ao ${tipo}.`);
}

function pagina(lista, quantos, depois) {
    const todos = copia(lista).sort((a, b) => String(b.em).localeCompare(String(a.em)));
    const inicio = depois || 0;
    return { registros: todos.slice(inicio, inicio + quantos), cursor: inicio + quantos, haMais: todos.length > inicio + quantos };
}

export function observarAdmin(aoMudar) {
    setTimeout(() => {
        const usuario = estado().logado === false ? null : { email: estado().email || 'admin@teste', uid: 'u1' };
        aoMudar({ usuario, ehAdmin: Boolean(usuario) && estado().admin !== false, vistosEm: estado().vistosEm || '' });
    }, 60);
    return () => {};
}

export async function sairDaConta() {
    estado().gravacoes.push(['sair']);
}

export async function listarAvisos({ quantos = 30, depois = null } = {}) {
    await chamada('listar');
    return pagina(estado().avisos, quantos, depois);
}

export async function listarHistoricoPagina({ quantos = 100, depois = null } = {}) {
    await chamada('listar');
    estado().paginasLidas = (estado().paginasLidas || 0) + 1;
    return pagina(estado().historico, quantos, depois);
}

export async function listarRelatos({ quantos = 30, depois = null } = {}) {
    await chamada('listar');
    if (estado().falhar === 'relatos') throw new Error('Falha simulada ao ler os relatos.');
    return pagina(estado().avisos.filter((a) => a.tipo === 'relato'), quantos, depois);
}

// como a função resolver_relato: grava no aviso e devolve o que ficou
export async function resolverRelato(id, resolvido) {
    await chamada('gravar');
    const aviso = estado().avisos.find((a) => a.id === id && a.tipo === 'relato');
    if (!aviso) throw new Error('Esse relato não existe mais.');
    const email = estado().email || 'admin@teste';
    const agora = new Date().toISOString();
    if (resolvido) Object.assign(aviso, { resolvido: true, resolvidoPor: email, resolvidoEm: agora });
    else {
        aviso.resolvido = false;
        delete aviso.resolvidoPor;
        delete aviso.resolvidoEm;
    }
    estado().gravacoes.push(['resolver', id, resolvido]);
    return resolvido ? { resolvido: true, resolvidoPor: email, resolvidoEm: agora } : { resolvido: false };
}

// como a função apagar_relatos: tira os relatos dos avisos e põe no
// histórico quem apagou, com uma cópia de cada um
export async function apagarRelatos(ids) {
    await chamada('gravar');
    if (!Array.isArray(ids) || !ids.length || ids.length > 100) throw new Error('Escolha de 1 a 100 relatos por vez.');
    const saem = estado().avisos.filter((a) => a.tipo === 'relato' && ids.includes(a.id));
    estado().avisos = estado().avisos.filter((a) => !saem.includes(a));
    estado().gravacoes.push(['apagar', saem.map((a) => a.id)]);
    if (saem.length) {
        const email = estado().email || 'admin@teste';
        estado().historico.push({
            id: `relatos-${Date.now()}`, acao: 'apagou_relatos', tipo: 'relato', em: new Date().toISOString(),
            uid: 'u1', nome: 'Ana', email, admin: true, sistema: false, propria: false, quantos: saem.length,
            relatosApagados: saem.map((a) => ({
                id: a.id, subtipo: a.subtipo, nome: a.nome, texto: a.texto, pagina: a.pagina,
                paginaTitulo: a.paginaTitulo, resolvido: a.resolvido === true, escritoEm: a.em
            }))
        });
    }
    return { apagados: saem.length };
}

// como a função limpar_historico_comunidade: tira os registros ({ ids } ou
// { tudo: true }) e põe no lugar um registro de quem limpou
export async function limparHistorico({ ids = null, tudo = false } = {}) {
    await chamada('gravar');
    if (!tudo && (!Array.isArray(ids) || !ids.length || ids.length > 500)) throw new Error('Escolha de 1 a 500 registros por vez.');
    const saem = tudo ? [...estado().historico] : estado().historico.filter((r) => ids.includes(r.id));
    estado().historico = estado().historico.filter((r) => !saem.includes(r));
    estado().gravacoes.push(['limpar-historico', tudo ? 'tudo' : saem.map((r) => r.id)]);
    if (saem.length) {
        const datas = saem.map((r) => r.em).filter(Boolean).sort();
        estado().historico.push({
            id: `limpeza-${Date.now()}`, acao: 'limpou_historico', tipo: 'historico', em: new Date().toISOString(),
            uid: 'u1', nome: 'Ana', email: estado().email || 'admin@teste', admin: true, sistema: false, propria: false,
            quantos: saem.length, tudo, de: datas[0] || null, ate: datas.at(-1) || null
        });
    }
    return { apagados: saem.length };
}

export async function marcarAvisosVistos() {
    await chamada('gravar');
    const agora = new Date().toISOString();
    estado().vistosEm = agora;
    estado().gravacoes.push(['vistos', agora]);
    return agora;
}

export function observarNovidades(aoContar) {
    setTimeout(() => {
        if (estado().logado === false || estado().admin === false) return;
        const vistos = estado().vistosEm || '';
        aoContar(estado().avisos.filter((a) => !vistos || a.em > vistos).length);
    }, 60);
    return () => {};
}

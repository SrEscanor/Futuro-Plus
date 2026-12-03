// Uma página de um histórico do painel admin, do registro mais novo para o
// mais antigo. Usado pelos módulos de dados de cada painel
// (notificacoes-dados.js, noticias-dados.js, noticias-proprias-dados.js e
// comunidade-dados.js); a barra de filtros (historico-filtros.js) pede uma
// página por vez, passando o cursor que a anterior devolveu.
import { db } from './firebase-config.js';
import { collection, getDocs, limit, orderBy, query, startAfter, where } from 'firebase/firestore';

// datas do Firestore viram texto ISO, como o resto do painel espera
const iso = (valor) => (valor?.toDate ? valor.toDate().toISOString() : valor ?? null);

function comDatasEmTexto(registro) {
    const pronto = { ...registro, em: iso(registro.em) };
    if ('escritoEm' in pronto) pronto.escritoEm = iso(pronto.escritoEm);
    if ('resolvidoEm' in pronto) pronto.resolvidoEm = iso(pronto.resolvidoEm);
    // as cópias do que foi apagado junto (respostas de uma dúvida, relatos)
    for (const lista of ['respostasApagadas', 'relatosApagados']) {
        if (Array.isArray(pronto[lista])) pronto[lista] = pronto[lista].map((r) => ({ ...r, escritoEm: iso(r.escritoEm) }));
    }
    // qualquer outra data do registro (o "de" e "até" de uma limpeza, por exemplo)
    for (const [campo, valor] of Object.entries(pronto)) {
        if (valor?.toDate) pronto[campo] = iso(valor);
    }
    return pronto;
}

// Os módulos de dados chamam depois de gravar algo num histórico (ou de pedir
// ao servidor algo que grava): a aba Histórico, que guarda o que já leu para
// não gastar leitura, lê de novo na próxima vez que abrir (historico-filtros.js
// escuta este evento).
export function avisarQueOHistoricoMudou() {
    window.dispatchEvent(new Event('futuroplus-historico-mudou'));
}

// onde: filtros de igualdade, como [['tipo', 'relato']] (cada combinação
// precisa de um índice em firestore.indexes.json)
export async function paginaDoHistorico(nomeDaColecao, { quantos = 100, depois = null, onde = [] } = {}) {
    const partes = [...onde.map(([campo, valor]) => where(campo, '==', valor)), orderBy('em', 'desc')];
    if (depois) partes.push(startAfter(depois));
    // um a mais para saber se ainda tem depois desta página
    partes.push(limit(quantos + 1));
    const snap = await getDocs(query(collection(db, nomeDaColecao), ...partes));
    const docs = snap.docs.slice(0, quantos);
    return {
        registros: docs.map((d) => comDatasEmTexto({ id: d.id, ...d.data() })),
        cursor: docs.at(-1) || null,
        haMais: snap.docs.length > quantos
    };
}

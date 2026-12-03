// Tudo o que o painel Admin · Comunidade e o contador do menu do painel leem
// e gravam no Firestore passa por aqui. O roteiro de teste
// (webApp/testes/painel-comunidade.js) troca este arquivo por
// testes/comunidade-dados-simulado.js, com as mesmas funções.
//
//   avisos_admin            avaliação ou dúvida nova e os problemas e
//                           sugestões do botão "Relatar" de todas as páginas
//                           (aba Novidades)
//   comunidade_historico    tudo o que aconteceu nos comentários, notas e
//                           dúvidas, com cópia do que foi apagado (aba
//                           Histórico)
//   usuarios/{uid}.avisosAdminVistosEm
//                           até quando esta conta já viu as novidades (ISO).
//                           O sino do site usa o mesmo campo.
//
// As duas coleções só são gravadas pelas funções do servidor
// (functions/comunidade.py e functions/relatos.py); pelo site, o admin só
// lê. O "resolvido" dos relatos e o "Apagar selecionados" também passam
// pelo servidor (resolverRelato e apagarRelatos).
import { auth, db } from './firebase-config.js';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Timestamp, collection, doc, getCountFromServer, getDoc, query, setDoc, where } from 'firebase/firestore';
import { paginaDoHistorico } from './historico-paginas.js';

const AVISOS = 'avisos_admin';
const HISTORICO = 'comunidade_historico';

const enderecoDaFuncao = (nome) => ((location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? `http://127.0.0.1:5001/futuroplus-bce54/southamerica-east1/${nome}`
    : `https://southamerica-east1-futuroplus-bce54.cloudfunctions.net/${nome}`);

const RESOLVER_RELATO_URL = enderecoDaFuncao('resolver_relato');
const APAGAR_RELATOS_URL = enderecoDaFuncao('apagar_relatos');
const LIMPAR_HISTORICO_URL = enderecoDaFuncao('limpar_historico_comunidade');

// manda para uma função do servidor com o login do admin; dá erro com a
// mensagem do servidor (ou a padrão) quando não deu certo
async function chamarFuncao(endereco, corpo, erroPadrao) {
    const usuario = auth.currentUser;
    if (!usuario) throw new Error('Sua sessão terminou. Entre de novo com a conta de administrador.');
    const resposta = await fetch(endereco, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await usuario.getIdToken()}` },
        body: JSON.stringify(corpo)
    });
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(dados.erro || erroPadrao);
    return dados;
}

// Avisa quem está logado, se é administrador e até quando já viu as
// novidades: aoMudar({ usuario, ehAdmin, vistosEm }).
export function observarAdmin(aoMudar) {
    return onAuthStateChanged(auth, async (usuario) => {
        if (!usuario) {
            aoMudar({ usuario: null, ehAdmin: false, vistosEm: '' });
            return;
        }
        try {
            const perfil = await getDoc(doc(db, 'usuarios', usuario.uid));
            const dados = perfil.exists() ? perfil.data() : {};
            aoMudar({ usuario, ehAdmin: dados.admin === true, vistosEm: dados.avisosAdminVistosEm || '' });
        } catch (erro) {
            console.error('Erro ao verificar acesso de administrador:', erro);
            aoMudar({ usuario, ehAdmin: false, vistosEm: '' });
        }
    });
}

export async function sairDaConta() {
    await signOut(auth);
}

// Avaliações e dúvidas novas, da mais nova para a mais antiga: { registros,
// cursor, haMais } ("em" em ISO).
export function listarAvisos({ quantos = 30, depois = null } = {}) {
    return paginaDoHistorico(AVISOS, { quantos, depois });
}

export function listarHistoricoPagina({ quantos = 100, depois = null } = {}) {
    return paginaDoHistorico(HISTORICO, { quantos, depois });
}

// Só os problemas e sugestões (filtro "Problemas e sugestões"), do mais novo
// para o mais antigo, mesmo que tenham chegado muitas avaliações depois.
export function listarRelatos({ quantos = 30, depois = null } = {}) {
    return paginaDoHistorico(AVISOS, { quantos, depois, onde: [['tipo', 'relato']] });
}

// "Marcar como resolvido" (true) ou "Reabrir" (false): devolve
// { resolvido, resolvidoPor, resolvidoEm } como ficou gravado.
export function resolverRelato(id, resolvido) {
    return chamarFuncao(RESOLVER_RELATO_URL, { id, resolvido }, 'Não deu para salvar agora. Tente de novo.');
}

// "Apagar selecionados" (até 100 ids por vez): devolve { apagados }. O
// Histórico ganha um registro com quem apagou e uma cópia de cada um.
export function apagarRelatos(ids) {
    return chamarFuncao(APAGAR_RELATOS_URL, { ids }, 'Não deu para apagar agora. Tente de novo.');
}

// Aba Histórico: "Apagar selecionados" ({ ids }, até 500 por vez) ou "Limpar
// todo o histórico" ({ tudo: true }). Devolve { apagados }; no lugar fica um
// registro de quem limpou (functions/comunidade.py, limpar_historico).
export function limparHistorico(pedido) {
    return chamarFuncao(LIMPAR_HISTORICO_URL, pedido, 'Não deu para apagar agora. Tente de novo.');
}

// "Marcar tudo como visto": devolve a hora gravada (ISO)
export async function marcarAvisosVistos() {
    const usuario = auth.currentUser;
    if (!usuario) throw new Error('Sua sessão terminou. Entre de novo com a conta de administrador.');
    const agora = new Date().toISOString();
    await setDoc(doc(db, 'usuarios', usuario.uid), { avisosAdminVistosEm: agora }, { merge: true });
    return agora;
}

// Contador do item Comunidade no menu do painel: chama aoContar(quantos)
// para quem é admin (avisos depois do último "visto").
export function observarNovidades(aoContar) {
    return onAuthStateChanged(auth, async (usuario) => {
        if (!usuario) return;
        try {
            const perfil = await getDoc(doc(db, 'usuarios', usuario.uid));
            const dados = perfil.exists() ? perfil.data() : {};
            if (dados.admin !== true) return;
            const vistos = new Date(dados.avisosAdminVistosEm || '');
            const consulta = Number.isNaN(vistos.getTime())
                ? collection(db, AVISOS)
                : query(collection(db, AVISOS), where('em', '>', Timestamp.fromDate(vistos)));
            aoContar((await getCountFromServer(consulta)).data().count);
        } catch (erro) {
            console.error('Erro ao contar as novidades da comunidade:', erro);
        }
    });
}

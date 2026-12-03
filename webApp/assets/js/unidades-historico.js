// Histórico do painel Admin · Unidades (aba Histórico): cada unidade
// cadastrada, editada à mão (com o que estava antes e o que ficou em cada
// campo) ou excluída, cada importação do CSV e as ações em lote (tipo,
// logos, fotos e localização no mapa), com o e-mail de quem fez.
//
// Fica em instituicoes_historico. Mesma regra dos outros históricos
// (firestore.rules): só cresce, ninguém edita nem apaga, e cada registro
// precisa levar o uid e o e-mail de quem está logado e a hora do servidor.
//
// O roteiro de teste (webApp/testes/painel-unidades.js) troca este arquivo
// por testes/unidades-historico-simulado.js, com as mesmas funções.
import { auth, db } from './firebase-config.js';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { avisarQueOHistoricoMudou, paginaDoHistorico } from './historico-paginas.js';

const HISTORICO = 'instituicoes_historico';

// registro: { acao, ... } (ver o comentário de admin-instituicoes.js).
// Grava depois da mudança em si: se o histórico falhar, a unidade já está
// salva.
export async function registrarNoHistorico(registro) {
    const usuario = auth.currentUser;
    if (!usuario) throw new Error('Sua sessão terminou.');
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await setDoc(doc(db, HISTORICO, id), {
        ...registro,
        uid: usuario.uid,
        email: usuario.email || '',
        em: serverTimestamp()
    });
    avisarQueOHistoricoMudou();
}

// Uma página do histórico, do mais novo para o mais antigo: { registros,
// cursor, haMais } ("em" em ISO)
export function listarHistoricoUnidades({ quantos = 100, depois = null } = {}) {
    return paginaDoHistorico(HISTORICO, { quantos, depois });
}

// Histórico do painel Admin · Catálogo de cursos (aba Histórico): cada curso
// editado à mão, com o que estava antes e o que ficou em cada campo, cada
// importação do CSV do catálogo e cada capa de eixo enviada ou removida,
// com o e-mail de quem fez.
//
// Fica em cursos_historico. Mesma regra dos outros históricos
// (firestore.rules): só cresce, ninguém edita nem apaga, e cada registro
// precisa levar o uid e o e-mail de quem está logado e a hora do servidor.
//
// O roteiro de teste (webApp/testes/painel-cursos.js) troca este arquivo por
// testes/cursos-historico-simulado.js, com as mesmas funções.
import { auth, db } from './firebase-config.js';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { avisarQueOHistoricoMudou, paginaDoHistorico } from './historico-paginas.js';

const HISTORICO = 'cursos_historico';

// registro: { acao, ... } (ver o comentário de admin-cursos.js). Grava
// depois da mudança em si: se o histórico falhar, o curso já está salvo.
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
export function listarHistoricoCursos({ quantos = 100, depois = null } = {}) {
    return paginaDoHistorico(HISTORICO, { quantos, depois });
}

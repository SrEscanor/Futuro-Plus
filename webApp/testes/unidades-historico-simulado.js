// Cópia de mentira de assets/js/unidades-historico.js: as mesmas funções,
// mas o histórico mora em window.teste.historicoUnidades (do mais antigo
// para o mais novo) e nada vai para o Firestore. O roteiro
// painel-unidades.js troca o import do painel por este arquivo.
//
//   teste.historicoUnidades   os registros, com "em" em ISO
//   teste.falharHistorico     'gravar' ou 'listar': as chamadas desse tipo dão erro
const estado = () => window.teste;

export async function registrarNoHistorico(registro) {
    await new Promise((r) => setTimeout(r, 120));
    if (estado().falharHistorico === 'gravar') throw new Error('Falha simulada ao gravar o histórico.');
    estado().historicoUnidades.push({
        id: `hu${estado().historicoUnidades.length + 1}`,
        ...structuredClone(registro),
        uid: 'u1',
        email: 'admin@teste',
        em: new Date().toISOString()
    });
    // como o módulo de verdade: a aba Histórico lê de novo na próxima vez
    window.dispatchEvent(new Event('futuroplus-historico-mudou'));
}

export async function listarHistoricoUnidades({ quantos = 100, depois = null } = {}) {
    await new Promise((r) => setTimeout(r, 150));
    if (estado().falharHistorico === 'listar') throw new Error('Falha simulada ao ler o histórico.');
    const todos = structuredClone(estado().historicoUnidades).sort((a, b) => String(b.em).localeCompare(String(a.em)));
    const inicio = depois || 0;
    return { registros: todos.slice(inicio, inicio + quantos), cursor: inicio + quantos, haMais: todos.length > inicio + quantos };
}

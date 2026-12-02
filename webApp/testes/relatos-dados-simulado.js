// Cópia de mentira de assets/js/relatos-dados.js: as mesmas funções, mas
// nada vai para o servidor. O roteiro pagina-relato.js troca o import de
// relatar-problema.js por este arquivo.
//
//   teste.logado     false: visitante (o formulário vira o convite para entrar)
//   teste.enviados   o que o formulário mandou, na ordem
//   teste.falhar     texto: o envio dá esse erro, como a resposta do servidor
//   teste.demora     milissegundos do envio (padrão 400)
const estado = () => window.teste;

export async function temConta() {
    return estado().logado !== false;
}

export async function enviarRelato(relato) {
    await new Promise((r) => setTimeout(r, estado().demora ?? 400));
    if (estado().falhar) throw new Error(estado().falhar);
    estado().enviados.push(structuredClone(relato));
    return { id: `relato_teste${estado().enviados.length}` };
}

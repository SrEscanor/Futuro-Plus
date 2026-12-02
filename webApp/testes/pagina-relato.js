// Monta uma página pública com o botão "Relatar problema ou sugestão" (o
// item do menu e a faixa do fim da página) e o formulário funcionando, sem
// mandar nada para o servidor. Uso, a partir de
// http://localhost:5173/404.html:
//
//     await import('/testes/pagina-relato.js');
//
// Depois, window.teste.mostrar({ ... }) monta de novo com variações:
//
//     teste.mostrar({ pagina: '/noticias.html' })      // outra página (padrão: /cursos.html?eixo=gestao-e-negocios)
//     teste.mostrar({ logado: false })                 // visitante: convite para entrar
//     teste.mostrar({ falhar: 'Você já mandou...' })   // o servidor recusa com essa mensagem
//     teste.abrir('problema')                          // abre o formulário como o botão da faixa
//
// Os scripts da página não rodam (o dashboard.js falaria com o Firebase de
// verdade): o conteúdo fica como no HTML. O que o formulário mandou fica em
// teste.enviados.
async function conferirQueACopiaEstaCompleta() {
    const [real, simulado] = await Promise.all([
        import('/assets/js/relatos-dados.js'),
        import('/testes/relatos-dados-simulado.js')
    ]);
    const faltando = Object.keys(real).filter((nome) => !(nome in simulado));
    if (faltando.length) throw new Error(`relatos-dados-simulado.js não tem: ${faltando.join(', ')}`);
}

// a página sem nenhum script, no endereço dela (o relato leva o endereço)
async function montarSemScripts(endereco) {
    const caminho = endereco.split(/[?#]/)[0];
    const html = await (await fetch(caminho)).text();
    const semScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
    document.open();
    document.write(semScripts);
    document.close();
    history.replaceState(null, '', endereco);
    await new Promise((r) => setTimeout(r, 600));
}

async function carregarModulo() {
    let codigo = await (await fetch(`/assets/js/relatar-problema.js?t=${Date.now()}`)).text();
    const antes = codigo;
    codigo = codigo.replace(/from "\/assets\/js\/relatos-dados\.js[^"]*"/, 'from "/testes/relatos-dados-simulado.js"');
    if (codigo === antes) throw new Error('relatar-problema.js não importa ./relatos-dados.js');
    if (/firebase/i.test(codigo.replace(/\/\/.*$/gm, ''))) {
        throw new Error('relatar-problema.js importa o Firebase direto; o acesso deve passar por relatos-dados.js');
    }
    codigo = codigo.replace(/from "\//g, `from "${location.origin}/`);
    return import(URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' })));
}

async function mostrar(opcoes = {}) {
    window.teste = {
        ...(window.teste || {}),
        logado: opcoes.logado !== false,
        falhar: opcoes.falhar || null,
        demora: opcoes.demora ?? 400,
        enviados: [],
        mostrar
    };
    await conferirQueACopiaEstaCompleta();
    await montarSemScripts(opcoes.pagina || '/cursos.html?eixo=gestao-e-negocios');
    const modulo = await carregarModulo();
    modulo.iniciarRelatos();
    window.teste.modulo = modulo;
    window.teste.abrir = (tipo = null) => modulo.abrirRelato(tipo, document.querySelector('.relato-faixa-btn'));
    return `${location.pathname}: menu ${document.querySelector('.menu-item--relatar') ? 'com' : 'sem'} o item, `
        + `faixa ${document.querySelector('.relato-faixa') ? 'no fim' : 'ausente'}`;
}

window.teste = { ...(window.teste || {}), mostrar };
await mostrar();

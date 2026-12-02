// Tudo o que o botão "Relatar problema ou sugestão" usa do Firebase: saber
// se tem alguém na conta e mandar o relato para a função enviar_relato
// (functions/relatos.py), que grava para os admins e manda o push. Pelo site
// ninguém grava o relato direto no Firestore.
//
// O roteiro de teste (webApp/testes/pagina-relato.js) troca este arquivo por
// testes/relatos-dados-simulado.js, com as mesmas funções.
import { auth } from './firebase-config.js';
import { onAuthStateChanged } from 'firebase/auth';

const ENVIAR_RELATO_URL = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://127.0.0.1:5001/futuroplus-bce54/southamerica-east1/enviar_relato'
    : 'https://southamerica-east1-futuroplus-bce54.cloudfunctions.net/enviar_relato';

// true se tem alguém na conta (espera o Firebase conferir o login, se a
// página acabou de abrir)
export function temConta() {
    return new Promise((resolve) => {
        const parar = onAuthStateChanged(auth, (usuario) => {
            parar();
            resolve(Boolean(usuario));
        });
    });
}

// relato: { tipo, texto, pagina, paginaTitulo, aparelho }. Devolve { id } ou
// dá erro com a mensagem para mostrar no formulário.
export async function enviarRelato(relato) {
    const usuario = auth.currentUser;
    if (!usuario) throw new Error('Entre na sua conta para mandar o relato.');
    const resposta = await fetch(ENVIAR_RELATO_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await usuario.getIdToken()}` },
        body: JSON.stringify(relato)
    });
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(dados.erro || 'Não deu para mandar agora. Tente de novo em alguns minutos.');
    return dados;
}

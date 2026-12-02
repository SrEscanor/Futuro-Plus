import { auth, db } from './firebase-config.js';
import { signOut, onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc, deleteField } from "firebase/firestore";
import { verificarTermosAtualizados } from './gate-termos.js';
import { verificarEmailConfirmado } from './gate-email.js';
import {
    verificarNotificacaoModal, configurarSino,
    verificarNotificacaoModalVisitante, configurarSinoVisitante
} from './notificacoes.js';
import { iniciarAtencaoChat } from './chat-atencao.js';
import { ativarVLibras } from './vlibras.js';
import { iniciarRelatos } from './relatar-problema.js';

// o botão de Libras (VLibras) em todas as páginas com o menu lateral
ativarVLibras();

// "Relatar problema ou sugestão": no menu (seção Ajuda) e numa faixa no fim
// de cada página
iniciarRelatos();

document.addEventListener('DOMContentLoaded', () => {

    // Limpa Service Workers antigos para evitar cache travado
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
            for (let registration of registrations) {
                registration.unregister();
            }
        });
    }

    // Iniciais do avatar do topo: nome + sobrenome, ou só a primeira letra do
    // e-mail quando a pessoa ainda não tem nome salvo.
    function iniciaisDoNome(nome) {
        const partes = (nome || '?').trim().split(/\s+/).filter(Boolean);
        return partes.slice(0, 2).map((parte) => parte[0].toUpperCase()).join('') || '?';
    }

    // configurarSino()/configurarSinoVisitante() devolvem a função de marcar
    // como visto — guardada aqui pra o clique no sino (mais abaixo) poder
    // chamar, seja qual for a conta (ou visitante) da vez.
    let marcarNotificacoesVistas = async () => {};

    // Saudação do topo da Início (o <h1 id="saudacao"> só existe lá):
    // "Olá, nome 👋" para quem entrou e "Boas-vindas ao Futuro+!" para
    // visitante. O texto fica invisível até aqui pôr data-sessao no <body>
    // (inicio.css), para não piscar a saudação errada enquanto o login é
    // conferido. "Boas-vindas" em vez de "Bem-vindo" para não marcar gênero.
    function mostrarSaudacao(sessao, nome = '') {
        const titulo = document.getElementById("saudacao");
        if (!titulo) return;
        if (sessao === 'visitante') {
            titulo.innerHTML = 'Boas-vindas ao <span class="marca-futuro">Futuro<span class="marca-mais">+</span><span class="marca-exclamacao">!</span></span>';
        } else {
            titulo.textContent = nome ? `Olá, ${nome} 👋` : 'Olá! 👋';
        }
        document.body.dataset.sessao = sessao;
    }

    // Monitora a sessão e busca o nome no Firestore (Login Opcional)
    onAuthStateChanged(auth, async (user) => {
        const avatarMenu = document.getElementById("avatar-menu");
        const avatarIniciais = document.getElementById("avatar-iniciais");
        const navAuth = document.getElementById("nav-auth");
        const menuNavAuth = document.getElementById("menu-nav-auth");
        const notifMenu = document.getElementById("notif-menu");

        if (user) {
            console.log("Usuário logado UID:", user.uid);

            // Conta criada por e-mail/senha precisa confirmar o e-mail antes
            // de usar o site (contas do Google já chegam verificadas). O
            // modal trava a tela até confirmar ou sair.
            const podeUsar = await verificarEmailConfirmado(user);
            if (!podeUsar) return;

            let nomeCompleto = '';
            let primeiroNome = '';
            try {
                const docRef = doc(db, "usuarios", user.uid);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    const dados = docSnap.data();
                    console.log("Dados encontrados no Firestore:", dados);

                    // A pessoa tinha pedido para excluir a conta e voltou a
                    // entrar antes do prazo: cancela o pedido na hora.
                    if (dados.exclusao) {
                        await setDoc(docRef, { exclusao: deleteField() }, { merge: true });
                        alert("Você tinha pedido para excluir sua conta. Como você entrou de novo, esse pedido foi cancelado e sua conta continua normal.");
                    }

                    // Bloqueia o site com um aviso se os Termos/Política mudaram
                    // desde o último aceite (ou se a conta nunca aceitou nenhuma
                    // versão, caso de contas criadas antes desse controle existir).
                    verificarTermosAtualizados(dados).catch((erro) => console.error("Erro ao checar termos:", erro));

                    // Avisos do admin: modal (uma vez por conta) e lista do sino do topo.
                    verificarNotificacaoModal(dados).catch((erro) => console.error("Erro ao checar notificações:", erro));
                    configurarSino(user.uid, dados)
                        .then((fn) => { marcarNotificacoesVistas = fn; })
                        .catch((erro) => console.error("Erro ao carregar o sino de notificações:", erro));

                    nomeCompleto = [dados.nome, dados.sobrenome].filter(Boolean).join(' ').trim();
                    primeiroNome = String(dados.nome || '').trim();
                    if (!primeiroNome) {
                        console.warn("O campo 'nome' não existe no documento do Firestore.");
                    }

                    if (dados.admin === true) {
                        document.querySelectorAll(".menu-admin-area")
                            .forEach((item) => { item.hidden = false; });
                    }

                    atualizarBarraPermissaoLocalizacao(dados.permissoes?.localizacaoChatbot?.concedida === true);
                } else {
                    console.warn("Nenhum documento encontrado na coleção 'usuarios' para este UID.");
                }
            } catch (error) {
                console.error("Erro ao buscar dados no Firestore:", error);
            }

            mostrarSaudacao('logado', primeiroNome);
            if (avatarIniciais) avatarIniciais.textContent = iniciaisDoNome(nomeCompleto || user.email);
            if (avatarMenu) avatarMenu.hidden = false;
            if (notifMenu) notifMenu.hidden = false;
            if (navAuth) navAuth.hidden = true;
            if (menuNavAuth) menuNavAuth.hidden = true;
            desativarDestaqueTour();
        } else {
            console.log("Nenhum usuário logado. Modo visitante ativado.");
            mostrarSaudacao('visitante');

            // Avisos do admin voltados para visitante (sem conta): mesma ideia
            // do bloco acima, mas guardando o "já visto"/"limpo" no navegador.
            verificarNotificacaoModalVisitante().catch((erro) => console.error("Erro ao checar notificações:", erro));
            configurarSinoVisitante()
                .then((fn) => { marcarNotificacoesVistas = fn; })
                .catch((erro) => console.error("Erro ao carregar o sino de notificações:", erro));

            if (avatarMenu) avatarMenu.hidden = true;
            if (notifMenu) notifMenu.hidden = false;
            if (navAuth) navAuth.hidden = false;
            if (menuNavAuth) menuNavAuth.hidden = false;
            fecharAvatarDropdown();
            fecharNotifDropdown();
            ativarDestaqueTour();
        }
    });

    // Balão do avatar: abre no clique, fecha clicando fora, com Esc ou ao
    // escolher uma opção.
    const avatarBotao = document.getElementById("avatar-botao");
    const avatarDropdown = document.getElementById("avatar-dropdown");

    function fecharAvatarDropdown() {
        if (!avatarDropdown || avatarDropdown.hidden) return;
        avatarDropdown.hidden = true;
        avatarBotao?.setAttribute("aria-expanded", "false");
    }

    if (avatarBotao && avatarDropdown) {
        avatarBotao.addEventListener("click", (e) => {
            e.stopPropagation();
            fecharNotifDropdown();
            document.getElementById('tour-dica-balao')?.remove();
            const vaiAbrir = avatarDropdown.hidden;
            avatarDropdown.hidden = !vaiAbrir;
            avatarBotao.setAttribute("aria-expanded", String(vaiAbrir));
        });

        document.addEventListener("click", (e) => {
            if (!avatarDropdown.hidden && !e.target.closest("#avatar-menu")) fecharAvatarDropdown();
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") fecharAvatarDropdown();
        });
    }

    // Balão do sino: mesmo comportamento do balão do avatar (abre no clique,
    // fecha clicando fora, com Esc ou trocando pra o outro balão).
    const notifBotao = document.getElementById("notif-botao");
    const notifDropdown = document.getElementById("notif-dropdown");

    function fecharNotifDropdown() {
        if (!notifDropdown || notifDropdown.hidden) return;
        notifDropdown.hidden = true;
        notifBotao?.setAttribute("aria-expanded", "false");
    }

    if (notifBotao && notifDropdown) {
        notifBotao.addEventListener("click", (e) => {
            e.stopPropagation();
            fecharAvatarDropdown();
            document.getElementById('tour-dica-balao')?.remove();
            const vaiAbrir = notifDropdown.hidden;
            notifDropdown.hidden = !vaiAbrir;
            notifBotao.setAttribute("aria-expanded", String(vaiAbrir));

            // Abrir o balão já conta como "visto": grava a data (fica assim
            // mesmo depois de recarregar a página) e some a bolha/cor azul.
            // A lista continua ali (só some de vez com "Limpar").
            if (vaiAbrir) marcarNotificacoesVistas();
        });

        document.addEventListener("click", (e) => {
            if (!notifDropdown.hidden && !e.target.closest("#notif-menu")) fecharNotifDropdown();
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") fecharNotifDropdown();
        });
    }

    // Pausa enquanto o tour de boas-vindas da home estiver na tela, pra não
    // empilhar dois avisos ao mesmo tempo (window.__tourAtivo vem de
    // tour-boas-vindas.js, carregado só no index.html).
    iniciarAtencaoChat({ pausar: () => window.__tourAtivo === true });

    // Botão do topo pra repetir o tour guiado. Ele só existe de fato na
    // home (onde tem o que destacar) — em outra página, manda pra lá com um
    // sinal na URL que inicio-tour.js lê pra começar sozinho.
    async function abrirTourGuiado() {
        if (document.getElementById('card-vocacional')) {
            const { iniciarTourBoasVindas } = await import('./tour-boas-vindas.js');
            iniciarTourBoasVindas({ forcar: true });
            return;
        }
        // As páginas do menu, a matéria, o curso, a instituição e os testes
        // têm seu próprio mini-tour (tour-paginas.js). Só página sem tour
        // nenhum manda pra home, com o sinal na URL que inicio-tour.js lê pra
        // começar sozinho: numa página com tour que ainda está carregando
        // (ou no meio de um teste), sair dali faria a pessoa perder o lugar.
        const { iniciarTourDaPagina, temTourNaPagina } = await import('./tour-paginas.js');
        const iniciou = await iniciarTourDaPagina({ forcar: true });
        if (!iniciou && !temTourNaPagina()) window.location.href = 'index.html?tour=1';
    }
    document.getElementById('btn-repetir-tour')?.addEventListener('click', abrirTourGuiado);

    // Mesmo atalho, só que no topo do menu hamburguer (mais visível no
    // celular do que o ícone sozinho na barra de topo). Fecha o menu antes
    // de abrir o tour, senão a barra lateral aberta ficaria por cima.
    document.getElementById('btn-tour-menu')?.addEventListener('click', () => {
        if (menuPanel?.classList.contains('aberto')) toggleMenu();
        abrirTourGuiado();
    });

    // Pulso + balão de dica no botão de repetir tour: só valem pra quem
    // ainda não está logado (é quem mais precisa ser guiado pelo site).
    // Aparece de novo em cada página nova que a pessoa visitar (não é uma
    // marca "vi uma vez, nunca mais em lugar nenhum" como o tour completo)
    // — só para de vez se a pessoa fechar no X.
    const CHAVE_TOUR_DICA_FECHADA = 'futuroplus_tour_dica_fechada';
    const botoesTour = [document.getElementById('btn-repetir-tour'), document.getElementById('btn-tour-menu')]
        .filter(Boolean);
    let destaqueTourJaIniciado = false;

    function dicaTourFechadaPermanente() {
        try {
            return localStorage.getItem(CHAVE_TOUR_DICA_FECHADA) === '1';
        } catch {
            return false;
        }
    }

    function desativarDestaqueTour() {
        botoesTour.forEach((botao) => botao.classList.remove('tour-cta-destaque'));
    }

    function ativarDestaqueTour() {
        if (dicaTourFechadaPermanente()) return;
        botoesTour.forEach((botao) => botao.classList.add('tour-cta-destaque'));
        if (destaqueTourJaIniciado) return;
        destaqueTourJaIniciado = true;

        const botaoTour = document.getElementById('btn-repetir-tour');
        if (!botaoTour) return;

        // window.__tourAtivo vem de tour-boas-vindas.js: se o tour de
        // boas-vindas já estiver na tela, não empilha os dois avisos.
        if (window.__tourAtivo || document.getElementById('tour-dica-balao')) return;

        const dica = document.createElement('div');
        dica.id = 'tour-dica-balao';
        dica.className = 'tour-dica-balao';
        dica.innerHTML = 'Clique em mim 😎 <span class="tour-dica-fechar" role="button" tabindex="0" aria-label="Fechar">×</span>';
        botaoTour.appendChild(dica);

        // Fechar no X conta como "não quero ver isso de novo": some daqui
        // pra frente em qualquer tela, igual o balão do chat.
        const fechar = (e) => {
            e.stopPropagation();
            dica.remove();
            try { localStorage.setItem(CHAVE_TOUR_DICA_FECHADA, '1'); } catch {}
            desativarDestaqueTour();
        };
        const botaoFechar = dica.querySelector('.tour-dica-fechar');
        botaoFechar.addEventListener('click', fechar);
        botaoFechar.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') fechar(e);
        });
        botaoTour.addEventListener('click', () => dica.remove(), { once: true });
        setTimeout(() => dica.remove(), 8000);
    }

    const hamburger = document.querySelector('.hamburger');
    const menuPanel = document.querySelector('.menu-panel');

    const overlay = document.createElement('div');
    overlay.classList.add('menu-overlay');
    document.body.appendChild(overlay);

    function toggleMenu() {
        if (menuPanel) menuPanel.classList.toggle('aberto');
        if (overlay) overlay.classList.toggle('ativo');
    }

    if (hamburger && overlay) {
        hamburger.addEventListener('click', toggleMenu);
        overlay.addEventListener('click', toggleMenu);
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && menuPanel?.classList.contains('aberto')) toggleMenu();
        });
    }

    // No desktop o menu já fica aberto por CSS; se a tela crescer com ele
    // "aberto" pelo celular, o overlay escuro ficaria sobrando.
    const telaGrande = window.matchMedia('(min-width: 1024px)');
    const ajustarMenu = () => {
        if (!telaGrande.matches) return;
        menuPanel?.classList.remove('aberto');
        overlay?.classList.remove('ativo');
    };
    telaGrande.addEventListener('change', ajustarMenu);
    ajustarMenu();

    // Barra de busca do topo: por enquanto o que dá pra buscar de verdade no
    // site são as unidades que oferecem cada curso, então ela manda pra lá
    // com o mesmo parâmetro (?curso=) que os links de recomendação já usam —
    // se a pessoa já estiver em instituicoes.html, só filtra na hora, sem
    // recarregar a página.
    const buscaTopo = document.getElementById('busca-topo');
    if (buscaTopo) {
        function buscarNoTopo() {
            const termo = buscaTopo.value.trim();
            if (!termo) return;

            const campoCursos = document.getElementById('busca-cursos');
            if (campoCursos) {
                campoCursos.value = termo;
                campoCursos.dispatchEvent(new Event('input'));
                campoCursos.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else {
                window.location.href = `instituicoes.html?curso=${encodeURIComponent(termo)}`;
            }
        }

        buscaTopo.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') buscarNoTopo();
        });
        buscaTopo.parentElement.querySelector('svg')?.addEventListener('click', buscarNoTopo);
    }

    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            try {
                limparHistoricoChat();
                await signOut(auth);
                window.location.href = "login.html";
            } catch (error) {
                console.error("Erro ao fazer logout:", error);
                alert("Não foi possível encerrar a sessão. Tente novamente.");
            }
        });
    }

    // --- LÓGICA DO CHATBOT COM TRAVAS DE SEGURANÇA ---
    const chatToggleBtn = document.getElementById('chatbot-toggle');
    const chatWindow = document.getElementById('chatbot-window');
    const closeChatBtn = document.getElementById('close-chat');
    const chatInput = document.getElementById('chat-input');
    const sendChatBtn = document.getElementById('send-chat');
    const chatMessages = document.getElementById('chat-messages');

    // A conversa com o assistente já é guardada de verdade no backend
    // (Firestore, por conta), então o modelo já "lembra" do histórico não
    // importa de qual página a pergunta venha — só a JANELA do chat, aqui no
    // navegador, começava vazia de novo a cada troca de página. Guardamos as
    // mensagens no sessionStorage (mesma aba) só pra reconstruir essa janela;
    // não manda nada a mais pro backend, então não gasta token extra.
    const CHAVE_CHAT_HISTORICO = 'futuroplus_chat_historico';
    const LIMITE_HISTORICO_CHAT = 60;

    function lerHistoricoChat() {
        try {
            return JSON.parse(sessionStorage.getItem(CHAVE_CHAT_HISTORICO)) || [];
        } catch {
            return [];
        }
    }

    function salvarHistoricoChat(historico) {
        try {
            sessionStorage.setItem(CHAVE_CHAT_HISTORICO, JSON.stringify(historico.slice(-LIMITE_HISTORICO_CHAT)));
        } catch {
            // sem sessionStorage (modo privado etc.): a conversa só não sobrevive à troca de página, sem problema
        }
    }

    function limparHistoricoChat() {
        try {
            sessionStorage.removeItem(CHAVE_CHAT_HISTORICO);
        } catch {
            // idem
        }
    }

    const toggleChat = () => {
        if (chatWindow) chatWindow.classList.toggle('oculta');
    };

    // URL da função do chatbot: usa o emulador local só quando o site está
    // rodando em localhost/127.0.0.1; em produção (Firebase Hosting) usa a
    // Cloud Function publicada na nuvem.
    const isLocalhost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const CHATBOT_URL = isLocalhost
        ? "http://127.0.0.1:5001/futuroplus-bce54/us-central1/chat_bot"
        : "https://us-central1-futuroplus-bce54.cloudfunctions.net/chat_bot";

    // Só adiciona o evento de clique se os botões existirem
    if (chatToggleBtn) chatToggleBtn.addEventListener('click', toggleChat);
    if (closeChatBtn) closeChatBtn.addEventListener('click', toggleChat);

      function limparMarkdown(texto) {
        return texto
            // [texto](https://link) -> https://link (o chat mostra texto puro)
            .replace(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g, '$2')
            .replace(/^#{1,6}\s+/gm, '')
            .replace(/\*\*(.*?)\*\*/g, '$1')
            .replace(/\*(.*?)\*/g, '$1')
            .replace(/`([^`]+)`/g, '$1');
    }

    // Monta o texto com nós de texto e <a> criados pelo DOM (nunca innerHTML),
    // então nada que venha na resposta consegue virar HTML na página.
    function preencherComLinks(elemento, texto) {
        const partes = texto.split(/(https?:\/\/[^\s<>"')\]]+)/g);
        partes.forEach((parte, indice) => {
            if (indice % 2 === 0) {
                if (parte) elemento.appendChild(document.createTextNode(parte));
                return;
            }
            // pontuação colada no fim ("...site.com.") fica fora do link
            const [, url, pontuacao] = parte.match(/^(.*?)([.,;:!?]*)$/);
            const link = document.createElement('a');
            link.href = url;
            link.textContent = url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            elemento.appendChild(link);
            if (pontuacao) elemento.appendChild(document.createTextNode(pontuacao));
        });
    }

    function addMessage(text, sender, { salvarNoHistorico = true } = {}) {
        if (!text.trim() || !chatMessages) return;
        const msgDiv = document.createElement('div');
        msgDiv.classList.add('msg', sender);
        if (sender === 'bot') {
            preencherComLinks(msgDiv, limparMarkdown(text));
        } else {
            msgDiv.textContent = text;
        }
        chatMessages.appendChild(msgDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;

        if (salvarNoHistorico) {
            const historico = lerHistoricoChat();
            historico.push({ texto: text, remetente: sender });
            salvarHistoricoChat(historico);
        }
    }

    // Reconstrói a janela do chat com o que já foi conversado nesta aba —
    // troca a saudação padrão (fixa no HTML) pelas mensagens de verdade
    // quando existe algo guardado.
    (function restaurarHistoricoChat() {
        const historico = lerHistoricoChat();
        if (!historico.length || !chatMessages) return;
        chatMessages.innerHTML = '';
        historico.forEach(({ texto, remetente }) => addMessage(texto, remetente, { salvarNoHistorico: false }));
    })();

    // Botões para páginas do próprio site, enviados pelo backend. Só aceita
    // caminhos internos como "instituicoes.html?curso=...".
    // Páginas do próprio site (relativas, ex.: "instituicoes.html?...") sempre
    // valem. Links pra fora só valem pros sites oficiais de inscrição —
    // uma lista fechada, não qualquer "https://" — já que o backend só
    // deveria mandar esses dois (ver `mostrar_link_de_inscricao` em
    // functions/tools.py), mas conferimos de novo aqui por segurança.
    const ORIGENS_INSCRICAO_PERMITIDAS = [
        'https://www.vestibulinhoetec.com.br',
        'https://www.vestibularfatec.com.br'
    ];

    function origemPermitida(url) {
        try {
            const alvo = new URL(url);
            return ORIGENS_INSCRICAO_PERMITIDAS.some((permitida) => alvo.origin === new URL(permitida).origin);
        } catch {
            return false;
        }
    }

    function mostrarLinksDoSite(links) {
        if (!chatMessages || !Array.isArray(links) || !links.length) return;
        const grupo = document.createElement('div');
        grupo.className = 'chat-links-site';
        links.forEach(({ texto, url }) => {
            if (typeof url !== 'string') return;
            const interno = /^[a-z0-9-]+\.html(\?[^\s<>"']*)?$/i.test(url);
            const externoOficial = !interno && origemPermitida(url);
            if (!interno && !externoOficial) return;

            const botao = document.createElement('a');
            botao.className = 'chat-link-site';
            botao.href = url;
            if (externoOficial) {
                botao.target = '_blank';
                botao.rel = 'noopener noreferrer';
            }
            botao.textContent = `${texto} →`;
            grupo.appendChild(botao);
        });
        if (!grupo.children.length) return;
        chatMessages.appendChild(grupo);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function mostrarDigitando() {
        if (!chatMessages) return;
        const typingDiv = document.createElement('div');
        typingDiv.classList.add('msg', 'bot');
        typingDiv.textContent = "Digitando...";
        typingDiv.id = "typing-indicator";
        chatMessages.appendChild(typingDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function removerDigitando() {
        document.getElementById('typing-indicator')?.remove();
    }

    const CHAT_BOT_URL = (location.hostname === "localhost" || location.hostname === "127.0.0.1")
        ? "http://127.0.0.1:5001/futuroplus-bce54/southamerica-east1/chat_bot"
        : "https://southamerica-east1-futuroplus-bce54.cloudfunctions.net/chat_bot";

    async function enviarParaAssistente(texto) {
        addMessage(texto, 'user');

        const user = auth.currentUser;
        if (!user) {
            addMessage("Opa, essa parte eu só consigo fazer com você logado 😊 Entra na sua conta rapidinho que te ajudo na hora!", "bot");
            mostrarLinksDoSite([{ texto: "Entrar na conta", url: "login.html" }]);
            return;
        }

        mostrarDigitando();

        try {
            const token = await user.getIdToken();

            const resp = await fetch(CHAT_BOT_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": "Bearer " + token
                },
                body: JSON.stringify({ mensagem: texto })
            });
            const dados = await resp.json();
            removerDigitando();
            addMessage(dados.resposta || dados.erro || "Erro ao obter resposta.", "bot");
            mostrarLinksDoSite(dados.links);

            if (Array.isArray(dados.acoes) && dados.acoes.includes("pedir_permissao_localizacao")) {
                mostrarPedidoPermissaoLocalizacao();
            }
        } catch (err) {
            console.error("Erro ao chamar o chatbot:", err);
            removerDigitando();
            addMessage("Não consegui me conectar agora. Tente novamente.", "bot");
        }
    }

    const handleSend = () => {
        const text = chatInput.value.trim();
        if (!text) return;
        chatInput.value = '';
        enviarParaAssistente(text);
    };

    // --- PERMISSÃO DE LOCALIZAÇÃO PARA O ASSISTENTE ---
    // A permissão só é gravada pelo clique da própria pessoa nos botões: o
    // assistente nunca "decide" sozinho que recebeu autorização pelo texto.
    async function gravarPermissaoLocalizacao(concedida) {
        const user = auth.currentUser;
        if (!user) return false;
        try {
            await setDoc(doc(db, "usuarios", user.uid), {
                permissoes: {
                    localizacaoChatbot: { concedida, atualizadoEm: new Date().toISOString() }
                }
            }, { merge: true });
            atualizarBarraPermissaoLocalizacao(concedida);
            return true;
        } catch (erro) {
            console.error("Erro ao salvar a permissão de localização:", erro);
            addMessage("Não consegui salvar sua escolha agora. Tente novamente.", "bot");
            return false;
        }
    }

    function mostrarPedidoPermissaoLocalizacao() {
        if (!chatMessages || document.getElementById("cartao-permissao-localizacao")) return;

        const cartao = document.createElement("div");
        cartao.id = "cartao-permissao-localizacao";
        cartao.className = "msg bot cartao-permissao";
        cartao.innerHTML = `
            <p><strong>📍 Usar a localização do seu perfil?</strong></p>
            <p>O assistente usa só a distância até as unidades. Seu endereço não aparece na conversa, e você pode desativar quando quiser.</p>
            <div class="cartao-permissao-botoes">
                <button type="button" class="btn-permitir">Permitir</button>
                <button type="button" class="btn-agora-nao">Agora não</button>
            </div>
        `;

        cartao.querySelector(".btn-permitir").addEventListener("click", async () => {
            cartao.querySelectorAll("button").forEach((b) => { b.disabled = true; });
            if (await gravarPermissaoLocalizacao(true)) {
                cartao.remove();
                enviarParaAssistente("Pode usar a localização do meu perfil.");
            } else {
                cartao.querySelectorAll("button").forEach((b) => { b.disabled = false; });
            }
        });

        cartao.querySelector(".btn-agora-nao").addEventListener("click", () => {
            cartao.remove();
            addMessage("Tudo bem! Se preferir, me diga a sua cidade que eu procuro as unidades de lá.", "bot");
        });

        chatMessages.appendChild(cartao);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function atualizarBarraPermissaoLocalizacao(concedida) {
        const barra = document.getElementById("chat-permissao-localizacao");
        if (barra) barra.hidden = !concedida;
    }

    const botaoDesativarLocalizacao = document.getElementById("desativar-localizacao-chat");
    if (botaoDesativarLocalizacao) {
        botaoDesativarLocalizacao.addEventListener("click", async () => {
            if (await gravarPermissaoLocalizacao(false)) {
                addMessage("Pronto, não vou mais usar a localização do seu perfil. Se quiser, é só me dizer uma cidade.", "bot");
            }
        });
    }

    // Só adiciona os eventos de enviar se os elementos existirem
    if (sendChatBtn) sendChatBtn.addEventListener('click', handleSend);
    if (chatInput) {
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleSend();
        });
    }
});
// Peças comuns dos históricos de edição dos painéis Catálogo de cursos e
// Unidades (aba Histórico): o que mudou em cada campo, com o antes e o
// depois, e como isso aparece na tabela. Nada aqui toca no Firebase.

// cada valor guardado no histórico vai até este tamanho
const LIMITE = 500;

function escapeHtml(texto) {
    return String(texto ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

// "1 curso novo" / "3 cursos novos"
export const contar = (quantos, um, varios) => `${quantos} ${quantos === 1 ? um : varios}`;

// sem valor para o tipo do campo (false, null, '', [] ou objeto todo vazio):
// a mesma regra que decide o que é "editado à mão"
export function vazio(valor) {
    if (valor == null || valor === '' || valor === false) return true;
    if (Array.isArray(valor)) return valor.length === 0;
    if (typeof valor === 'object') return Object.values(valor).every(vazio);
    return false;
}

// dois objetos com os mesmos campos em outra ordem são o mesmo valor
function canonico(valor) {
    if (Array.isArray(valor)) return valor.map(canonico);
    if (valor && typeof valor === 'object') {
        return Object.fromEntries(Object.keys(valor).sort().map((chave) => [chave, canonico(valor[chave])]));
    }
    return valor;
}

// um item de lista (curso, rede social, documento, pessoa da direção)
function textoDoItem(item) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return textoDoValor(item);
    if (item.nome && item.email) return `${item.nome} (${item.email})`;
    return String(item.nome || item.titulo || item.rede || item.email || item.url || textoDoValor(item));
}

// Qualquer valor de campo virando texto para guardar no histórico:
// "sim"/"não", listas separadas por vírgula, a direção como
// "geral: Ana Souza (ana@...); administrativa: ..."
export function textoDoValor(valor) {
    if (typeof valor === 'boolean') return valor ? 'sim' : 'não';
    if (vazio(valor)) return '';
    if (Array.isArray(valor)) return valor.map(textoDoItem).filter(Boolean).join(', ').slice(0, LIMITE);
    if (typeof valor === 'object') {
        return Object.entries(valor)
            .map(([chave, item]) => (vazio(item) ? '' : `${chave}: ${textoDoItem(item)}`))
            .filter(Boolean).join('; ').slice(0, LIMITE);
    }
    return String(valor).slice(0, LIMITE);
}

// O que mudou entre o que estava salvo e o que vai ser gravado, campo a
// campo: [{ campo, antes, depois }], com os valores já em texto. fora:
// campos que não entram (os de controle e os grandes demais).
export function mudancasEntre(antes = {}, depois = {}, { fora = [] } = {}) {
    return Object.entries(depois)
        .filter(([campo]) => !fora.includes(campo))
        .filter(([campo, novo]) => !(vazio(novo) && vazio(antes[campo]))
            && JSON.stringify(canonico(novo)) !== JSON.stringify(canonico(antes[campo])))
        .map(([campo, novo]) => ({ campo, antes: textoDoValor(antes[campo]), depois: textoDoValor(novo) }))
        .filter((mudanca) => mudanca.antes !== mudanca.depois);
}

export function trechoDoHistorico(texto, limite = 180) {
    const limpo = String(texto ?? '').replace(/\s+/g, ' ').trim();
    return limpo.length <= limite ? limpo : `${limpo.slice(0, limite - 1).trimEnd()}…`;
}

// Uma linha da lista de mudanças: "duração: “3 semestres” → “4 semestres”".
// rotulos: nome de cada campo na tela. enderecos: campos que guardam um
// endereço, com o final da palavra ({ imagemUrl: 'a' }): o histórico diz só
// se foi colocada, trocada ou tirada. Mudança sem antes nem depois (a
// matriz, grande demais para guardar) aparece só como "mudou".
export function mudancaHtml({ campo, antes, depois }, { rotulos = {}, enderecos = {} } = {}) {
    const rotulo = `<strong>${escapeHtml(rotulos[campo] || campo)}</strong>`;
    if (!antes && !depois) return `<li>${rotulo} mudou</li>`;
    if (enderecos[campo]) {
        const fim = enderecos[campo];
        let acao = `trocad${fim}`;
        if (!antes) acao = `colocad${fim}`;
        else if (!depois) acao = `tirad${fim}`;
        const abrir = /^https:\/\//i.test(depois || '')
            ? ` <a href="${escapeHtml(depois)}" target="_blank" rel="noopener">abrir</a>` : '';
        return `<li>${rotulo}: ${acao}${abrir}</li>`;
    }
    const valor = (texto, classe) => `<span class="${classe}">${texto ? `“${escapeHtml(trechoDoHistorico(texto))}”` : 'vazio'}</span>`;
    return `<li>${rotulo}: ${valor(antes, 'mudanca-antes')} → ${valor(depois, 'mudanca-depois')}</li>`;
}

export function listaDeMudancas(mudancas, opcoes) {
    return mudancas?.length ? `<ul class="historico-mudancas">${mudancas.map((m) => mudancaHtml(m, opcoes)).join('')}</ul>` : '';
}

// "Ver os 4 cursos que mudaram": a lista recolhida de nomes
export function listaRecolhida(nomes, { um, varios }) {
    if (!nomes?.length) return '';
    return `
        <details class="historico-cursos-importados">
            <summary>${nomes.length === 1 ? um : varios(nomes.length)}</summary>
            <p>${escapeHtml(nomes.join(', '))}</p>
        </details>`;
}

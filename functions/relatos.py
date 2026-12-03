"""Problemas e sugestões enviados pelo botão "Relatar problema ou sugestão"
de todas as páginas do site (webApp/assets/js/relatar-problema.js: o item
no menu e a faixa no fim de cada página).

Quem chama são as funções enviar_relato, resolver_relato e apagar_relatos
(main.py). O que fica no Firestore (pelo site ninguém grava, e só admin lê;
ver firestore.rules):

  avisos_admin/relato_{id}
      o relato, com quem mandou, a página exata em que o formulário foi
      aberto (endereço e título) e o aparelho. Aparece no painel Admin ·
      Comunidade (filtro "Problemas e sugestões"), no sino do site de quem é
      admin e no push dos admins. O admin marca como resolvido ou reabre
      (resolvido, resolvidoPor, resolvidoEm) e pode apagar os que escolher:
      aí sai daqui e fica em comunidade_historico um registro
      "apagou_relatos" com quem apagou e uma cópia de cada um.
  relatos_limite/{uid}
      quantos relatos a conta mandou hoje, para ninguém encher o painel
      (no máximo LIMITE_POR_DIA). Sai junto quando a conta é excluída.
"""
import re
import uuid
from datetime import datetime, timedelta, timezone

from firebase_admin import firestore

import comunidade

AVISOS = comunidade.AVISOS
HISTORICO = comunidade.HISTORICO
LIMITES = "relatos_limite"
TIPOS = ("problema", "sugestao")
TEXTO_MINIMO = 10
TEXTO_MAXIMO = 1000
LIMITE_POR_DIA = 10
# quantos relatos o "Apagar selecionados" apaga de uma vez
LIMITE_POR_VEZ = 100
# o push e o sino levam o admin direto para o filtro dos relatos
LINK_DO_PAINEL = "admin-comunidade.html#relatos"
# o limite do dia vira à meia-noite de São Paulo
FUSO = timezone(timedelta(hours=-3))
APARELHOS = ("Celular", "Tablet", "Computador")


def _curto(valor, limite):
    return " ".join(str(valor or "").split())[:limite]


def _tamanho(valor):
    numero = valor if isinstance(valor, int) and not isinstance(valor, bool) else None
    return numero if numero is not None and 1 <= numero <= 20000 else None


def pagina_segura(pagina):
    """O endereço da página onde o formulário foi aberto, sem o domínio:
    "cursos.html?eixo=...", "instituicao.html?u=12#duvidas". A página e a
    busca seguem a regra do link do push (main._link_seguro_da_notificacao);
    a parte depois do # só fica se for de letras, números e hífen. Qualquer
    outra coisa vira vazio."""
    texto = str(pagina or "").strip()
    if len(texto) > 500:
        return ""
    endereco, _, ancora = texto.partition("#")
    if not re.fullmatch(r"[a-z0-9-]+\.html(\?[^\s#]*)?", endereco, flags=re.IGNORECASE):
        return ""
    if ancora and re.fullmatch(r"[a-z0-9-]+", ancora, flags=re.IGNORECASE):
        return f"{endereco}#{ancora}"
    return endereco


def aparelho_seguro(aparelho):
    """Celular, tablet ou computador, o sistema, o navegador e o tamanho da
    janela, para a equipe abrir a página do mesmo jeito que a pessoa viu."""
    dados = aparelho if isinstance(aparelho, dict) else {}
    tipo = dados.get("tipo") if dados.get("tipo") in APARELHOS else ""
    return {chave: valor for chave, valor in {
        "tipo": tipo,
        "sistema": _curto(dados.get("sistema"), 30),
        "navegador": _curto(dados.get("navegador"), 30),
        "largura": _tamanho(dados.get("largura")),
        "altura": _tamanho(dados.get("altura")),
    }.items() if valor not in (None, "")}


def limpar_relato(corpo):
    """(relato, None) com os campos conferidos, ou (None, a mensagem que o
    formulário mostra)."""
    corpo = corpo if isinstance(corpo, dict) else {}
    tipo = corpo.get("tipo")
    if tipo not in TIPOS:
        return None, "Escolha se é um problema ou uma sugestão."
    texto = str(corpo.get("texto") or "").replace("\r\n", "\n").strip()
    texto = re.sub(r"\n{3,}", "\n\n", texto)
    if len(texto) < TEXTO_MINIMO:
        return None, f"Escreva um pouco mais (pelo menos {TEXTO_MINIMO} caracteres)."
    if len(texto) > TEXTO_MAXIMO:
        return None, f"O texto pode ter até {TEXTO_MAXIMO} caracteres."
    pagina = pagina_segura(corpo.get("pagina"))
    if not pagina:
        return None, "Não deu para saber de qual página o relato veio. Recarregue a página e tente de novo."
    return {
        "subtipo": tipo,
        "texto": texto,
        "pagina": pagina,
        "paginaTitulo": _curto(corpo.get("paginaTitulo"), 120) or pagina.split(".html")[0],
        "aparelho": aparelho_seguro(corpo.get("aparelho")),
    }, None


def dentro_do_limite(db, uid, agora=None):
    """True se a conta ainda pode mandar relato hoje; já conta este. Dois
    envios no mesmo instante podem passar um a mais do limite, sem
    problema: o limite só existe para ninguém encher o painel."""
    hoje = (agora or datetime.now(timezone.utc)).astimezone(FUSO).strftime("%Y-%m-%d")
    referencia = db.collection(LIMITES).document(uid)
    atual = referencia.get()
    dados = (atual.to_dict() or {}) if atual.exists else {}
    contagem = dados.get("contagem", 0) if dados.get("data") == hoje else 0
    if contagem >= LIMITE_POR_DIA:
        return False
    referencia.set({"data": hoje, "contagem": contagem + 1})
    return True


def nome_da_conta(db, uid):
    """Nome e sobrenome do perfil. O e-mail não vai: de quem não é admin o
    painel mostra só o nome, como nos outros avisos da comunidade."""
    perfil = db.collection("usuarios").document(uid).get()
    dados = (perfil.to_dict() or {}) if perfil.exists else {}
    partes = (_curto(dados.get("nome"), 60), _curto(dados.get("sobrenome"), 60))
    return " ".join(parte for parte in partes if parte)


def aviso_do_relato(uid, nome, relato):
    return {
        "tipo": "relato",
        **relato,
        "em": firestore.SERVER_TIMESTAMP,
        "autorUid": uid,
        "nome": nome or "Conta sem nome",
        "resolvido": False,
        "link": LINK_DO_PAINEL,
    }


def push_do_relato(aviso):
    """(título, mensagem) do push que vai para os aparelhos dos admins."""
    pagina = aviso.get("paginaTitulo") or aviso.get("pagina") or "do site"
    titulo = "Novo problema" if aviso.get("subtipo") == "problema" else "Nova sugestão"
    return (f"{titulo} na página {pagina}",
            f"{aviso.get('nome') or 'Alguém'}: “{comunidade._trecho(aviso.get('texto'), 160)}”")


def enviar(db, uid, corpo, enviar_push):
    """O botão Enviar do formulário: (status, resposta)."""
    relato, erro = limpar_relato(corpo)
    if erro:
        return 400, {"erro": erro}
    if not dentro_do_limite(db, uid):
        return 429, {"erro": f"Você já mandou {LIMITE_POR_DIA} relatos hoje. Obrigado! Amanhã dá para mandar mais."}

    aviso = aviso_do_relato(uid, nome_da_conta(db, uid), relato)
    id_aviso = f"relato_{uuid.uuid4().hex[:20]}"
    db.collection(AVISOS).document(id_aviso).set(aviso)

    # o relato já está gravado: um erro no push não pode virar erro para
    # quem mandou
    try:
        tokens = comunidade.tokens_dos_admins(db, menos_uid=uid)
        if tokens:
            titulo, mensagem = push_do_relato(aviso)
            enviar_push(db, tokens, titulo, mensagem, LINK_DO_PAINEL)
    except Exception as erro_push:
        print(f"Erro ao avisar os admins do relato {id_aviso}: {erro_push}")
    return 200, {"id": id_aviso}


def resolver(db, email, corpo, agora=None):
    """Botões "Marcar como resolvido" e "Reabrir" do painel: (status,
    resposta). Quem resolveu fica gravado com o e-mail do admin."""
    corpo = corpo if isinstance(corpo, dict) else {}
    id_aviso = str(corpo.get("id") or "")
    if not re.fullmatch(r"relato_[A-Za-z0-9]{1,40}", id_aviso) or not isinstance(corpo.get("resolvido"), bool):
        return 400, {"erro": "Pedido inválido."}
    referencia = db.collection(AVISOS).document(id_aviso)
    atual = referencia.get()
    if not atual.exists or (atual.to_dict() or {}).get("tipo") != "relato":
        return 404, {"erro": "Esse relato não existe mais."}

    if corpo["resolvido"]:
        quando = agora or datetime.now(timezone.utc)
        referencia.set({"resolvido": True, "resolvidoPor": email, "resolvidoEm": quando}, merge=True)
        return 200, {"resolvido": True, "resolvidoPor": email, "resolvidoEm": quando.isoformat()}
    referencia.set({"resolvido": False, "resolvidoPor": firestore.DELETE_FIELD,
                    "resolvidoEm": firestore.DELETE_FIELD}, merge=True)
    return 200, {"resolvido": False}


def _copia_do_relato(id_aviso, dados):
    """O que fica no Histórico de cada relato apagado (o texto vai cortado)."""
    copia = {
        "id": id_aviso,
        "subtipo": dados.get("subtipo") or "",
        "nome": dados.get("nome") or "",
        "texto": comunidade._trecho(dados.get("texto"), 300),
        "pagina": dados.get("pagina") or "",
        "paginaTitulo": dados.get("paginaTitulo") or "",
        "resolvido": dados.get("resolvido") is True,
    }
    if isinstance(dados.get("em"), datetime):
        copia["escritoEm"] = dados["em"]
    return {chave: valor for chave, valor in copia.items() if valor != ""}


def apagar(db, uid, corpo):
    """Botão "Apagar selecionados" do filtro Problemas e sugestões: (status,
    resposta). Só apaga o que é relato. No mesmo lote (ou vai tudo, ou nada)
    grava no histórico da Comunidade quem apagou e uma cópia de cada um, que
    aparece na aba Histórico do painel."""
    corpo = corpo if isinstance(corpo, dict) else {}
    ids = corpo.get("ids")
    if not isinstance(ids, list) or not 1 <= len(ids) <= LIMITE_POR_VEZ:
        return 400, {"erro": f"Escolha de 1 a {LIMITE_POR_VEZ} relatos por vez."}
    if not all(isinstance(id_aviso, str) and re.fullmatch(r"relato_[A-Za-z0-9]{1,40}", id_aviso) for id_aviso in ids):
        return 400, {"erro": "Pedido inválido."}
    ids = list(dict.fromkeys(ids))

    retratos = db.get_all([db.collection(AVISOS).document(id_aviso) for id_aviso in ids])
    relatos = [r for r in retratos if r.exists and (r.to_dict() or {}).get("tipo") == "relato"]
    if not relatos:
        return 200, {"apagados": 0}

    quem = comunidade.Contas(db).quem(uid)
    registro = {chave: valor for chave, valor in {
        "acao": "apagou_relatos",
        "tipo": "relato",
        "em": firestore.SERVER_TIMESTAMP,
        "uid": quem["uid"],
        "nome": quem["nome"],
        "email": quem["email"],
        "admin": quem["admin"],
        "sistema": quem["sistema"],
        "propria": False,
        "quantos": len(relatos),
        "relatosApagados": [_copia_do_relato(r.id, r.to_dict() or {}) for r in relatos],
    }.items() if valor not in (None, "")}

    # até 100 apagados e 1 registro: cabe num lote só (o Firestore aceita 500)
    lote = db.batch()
    for retrato in relatos:
        lote.delete(retrato.reference)
    lote.set(db.collection(HISTORICO).document(f"relatos-{uuid.uuid4().hex[:20]}"), registro)
    lote.commit()
    return 200, {"apagados": len(relatos)}

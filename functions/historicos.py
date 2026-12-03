"""Prazo dos históricos do painel admin (aba Histórico de cada painel).

Os históricos servem para saber quem fez o quê, então pelo site ninguém
apaga nem muda registro, nem admin (firestore.rules). Em vez de limpeza à
mão, cada registro sai sozinho depois de DIAS_GUARDADO dias: o banco não
cresce para sempre e não guarda dado pessoal (nomes, textos apagados) além
do necessário. Quem chama é a função excluir_contas_agendadas (main.py),
que já roda uma vez por dia.

O histórico dos Termos de Uso e da Política de Privacidade (termos_historico)
fica de fora de propósito: ele mostra qual versão cada pessoa aceitou e
precisa durar.
"""
from datetime import datetime, timedelta, timezone

DIAS_GUARDADO = 365
COLECOES = (
    "comunidade_historico",
    "noticias_historico",
    "noticias_proprias_historico",
    "notificacoes_historico",
    "cursos_historico",
    "instituicoes_historico",
)


def apagar_antigos(db, agora=None):
    """Apaga dos históricos os registros com mais de DIAS_GUARDADO dias.
    Devolve {coleção: quantos} só das que tinham algum."""
    limite = (agora or datetime.now(timezone.utc)) - timedelta(days=DIAS_GUARDADO)
    apagados = {}
    for colecao in COLECOES:
        antigos = list(db.collection(colecao).where("em", "<=", limite).stream())
        # o Firestore aceita até 500 escritas por lote
        for inicio in range(0, len(antigos), 400):
            lote = db.batch()
            for registro in antigos[inicio:inicio + 400]:
                lote.delete(registro.reference)
            lote.commit()
        if antigos:
            apagados[colecao] = len(antigos)
    return apagados

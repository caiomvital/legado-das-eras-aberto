"""Amostra dos componentes que a padaria não usa, para ver que funcionam (não é asset)."""
from components.fundacoes import fundacao
from props.barris import barril
from props.caixas import caixote
from props.cercas import cerca
from props.decoracao import vaso
from props.sacos import saco

FICHA = {"id": "mostruario", "nome": "Mostruário de componentes", "lote": [3, 2], "porta": "sul",
         "semente": 7, "largura": 2.7, "fundo": 1.7, "amostra": True}


def construir(m):
    fundacao(m, 2.7, 1.7)
    barril(m, -0.9, 0.0)
    caixote(m, -0.25, -0.2)
    saco(m, 0.35, 0.15)
    vaso(m, 0.9, 0.1)
    cerca(m, -1.3, 1.3, 0.75)
    return {}

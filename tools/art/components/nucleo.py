"""Montador de malhas. Coordenadas do JOGO: x leste, y para cima, z sul.

Cada "grupo" vira um objeto do .blend; o contorno é traçado entre grupos diferentes.
Cada grupo pertence a uma "camada" (coleção), que é por onde os estados futuros
(obra, noite, mercadorias, fumaça...) poderão ligar e desligar peças.
"""
import math
import random


def add(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def mul(a, k):
    return (a[0] * k, a[1] * k, a[2] * k)


class Montador:
    def __init__(self, semente):
        self.semente = semente
        self.rng = random.Random(semente)
        self.grupos = {}

    def grupo(self, nome, camada="estrutura", contorno=True):
        g = self.grupos.get(nome)
        if g is None:
            g = self.grupos[nome] = {"camada": camada, "contorno": contorno, "faces": []}
        return g

    def poli(self, grupo, material, pontos, fora=None):
        """Polígono plano. `fora` é a direção para onde a face deve olhar."""
        pontos = [tuple(p) for p in pontos]
        if fora is not None:
            n = [0.0, 0.0, 0.0]
            for i, p in enumerate(pontos):  # método de Newell
                q = pontos[(i + 1) % len(pontos)]
                n[0] += (p[1] - q[1]) * (p[2] + q[2])
                n[1] += (p[2] - q[2]) * (p[0] + q[0])
                n[2] += (p[0] - q[0]) * (p[1] + q[1])
            if n[0] * fora[0] + n[1] * fora[1] + n[2] * fora[2] < 0:
                pontos.reverse()
        self.grupo(grupo)["faces"].append((material, pontos))

    def hexaedro(self, grupo, material, base, topo):
        """Oito cantos: `base` e `topo` com quatro pontos cada, na mesma ordem."""
        todos = base + topo
        meio = mul((sum(p[0] for p in todos), sum(p[1] for p in todos), sum(p[2] for p in todos)), 1 / 8)
        faces = [base, topo] + [[base[i], base[(i + 1) % 4], topo[(i + 1) % 4], topo[i]] for i in range(4)]
        for f in faces:
            c = mul((sum(p[0] for p in f), sum(p[1] for p in f), sum(p[2] for p in f)), 1 / len(f))
            self.poli(grupo, material, f, fora=(c[0] - meio[0], c[1] - meio[1], c[2] - meio[2]))

    def caixa(self, grupo, material, x0, x1, y0, y1, z0, z1):
        self.hexaedro(grupo, material,
                      [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)],
                      [(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)])

    def cilindro(self, grupo, material, centro, raio0, raio1, altura, lados=10, tampa=None):
        cx, cy, cz = centro
        ang = [2 * math.pi * (i + 0.5) / lados for i in range(lados)]
        a = [(cx + raio0 * math.cos(t), cy, cz + raio0 * math.sin(t)) for t in ang]
        b = [(cx + raio1 * math.cos(t), cy + altura, cz + raio1 * math.sin(t)) for t in ang]
        for i in range(lados):
            j = (i + 1) % lados
            t = 2 * math.pi * (i + 1) / lados
            self.poli(grupo, material, [a[i], a[j], b[j], b[i]], fora=(math.cos(t), 0, math.sin(t)))
        self.poli(grupo, tampa or material, b, fora=(0, 1, 0))


def encaixar(m, construir, giros=0, desloc=(0, 0, 0)):
    """Monta peças num sistema próprio e traz para o modelo girando `giros` quartos de volta
    em torno do eixo vertical (x,y,z -> z,y,-x, rotação de verdade, sem espelhar) e deslocando."""
    sub = Montador(m.semente)
    sub.rng = m.rng
    construir(sub)

    def girar(p):
        for _ in range(giros % 4):
            p = (p[2], p[1], -p[0])
        return tuple(p)

    for nome, g in sub.grupos.items():
        alvo = m.grupo(nome, g["camada"], g["contorno"])
        alvo["faces"] += [(mat, [add(girar(p), desloc) for p in pts]) for mat, pts in g["faces"]]
        for chave in ("rasante_de", "plano_de"):
            if chave in g:
                alvo[chave] = girar(g[chave])
        if "hachura" in g:
            base, sulco, eixo = g["hachura"]
            if giros % 2:
                eixo = "z" if eixo == "x" else "x"
            alvo["hachura"] = (base, sulco, eixo)


class Face:
    """Plano de uma parede: u corre para a direita de quem olha, v sobe, d sai da parede."""

    def __init__(self, origem, u, n):
        self.origem, self.u, self.n = origem, u, n

    def p(self, u, v, d=0.0):
        return add(add(add(self.origem, mul(self.u, u)), (0, v, 0)), mul(self.n, d))

    def poli(self, m, grupo, material, uv, d):
        m.poli(grupo, material, [self.p(u, v, d) for u, v in uv], fora=self.n)

    def placa(self, m, grupo, material, u0, u1, v0, v1, d):
        """Retângulo pintado a `d` da parede, sem espessura."""
        self.poli(m, grupo, material, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], d)

    def bloco(self, m, grupo, material, u0, u1, v0, v1, d0, d1):
        m.hexaedro(grupo, material,
                   [self.p(u0, v0, d0), self.p(u1, v0, d0), self.p(u1, v0, d1), self.p(u0, v0, d1)],
                   [self.p(u0, v1, d0), self.p(u1, v1, d0), self.p(u1, v1, d1), self.p(u0, v1, d1)])


def faces_da_casa(w, d):
    """As quatro paredes de uma casa w x d centrada na origem (u da esquerda p/ direita)."""
    return {
        "sul": Face((-w / 2, 0, d / 2), (1, 0, 0), (0, 0, 1)),
        "leste": Face((w / 2, 0, d / 2), (0, 0, -1), (1, 0, 0)),
        "norte": Face((w / 2, 0, -d / 2), (-1, 0, 0), (0, 0, -1)),
        "oeste": Face((-w / 2, 0, -d / 2), (0, 0, 1), (-1, 0, 0)),
    }

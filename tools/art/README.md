# Pipeline de arte (Blender → sprites em pixel)

Ferramenta offline; o jogo não depende dela. Padrões em `docs/art/ART_BIBLE.md`.

Requisitos já presentes na máquina: Blender 5.3 (outro caminho: variável `BLENDER`), Python com Pillow e NumPy; para capturar o jogo, Node com `playwright-core` e Chrome.

## Comandos (na raiz do projeto)

```
python tools/art/gerar.py padaria                  # tudo: .blend, PNGs, folha, JSON, GIFs, validação, HTML
node tools/art/validation/capturar_jogo.mjs        # recaptura terreno, construção atual e personagem (antes do gerar)
python tools/art/validation/experimentos.py        # compara técnicas de redução e contorno
node tools/art/validation/conferir_html.mjs        # abre o comparativo sem rede e fotografa
python tools/art/gerar.py padaria --so-pixel       # só o pós-processamento
python tools/art/gerar.py padaria --ppu 20         # variante de densidade
python tools/art/gerar.py mostruario --giro 0      # componentes que a padaria não usa
python tools/art/gerar.py estalagem                # idem: ferraria, serraria, casa
python tools/art/validation/conjunto.py            # as cinco, quatro vistas, com um morador
python tools/art/validation/disco_serra.py         # quanto da lâmina do jogo aparece em cada vista
```

O mesmo comando exporta para o jogo em `output/<id>/integracao/` (atlas, relevo e JSON; formato na bíblia, seção 14).

Abrir o comparativo: `tools/art/output/padaria/comparativo.html` (direto do disco).

## Pastas

`config/` câmera, escala, luz, contorno, paleta · `materials/` três tons por normal · `components/` paredes, fundação, vigas, telhado, telhas, portas, janelas, chaminé, toldo, placa, alvenaria · `props/` cestos, barris, caixas, cercas, sacos, decoração, comércio (símbolos de placa, floreira, lanterna, toras) · `buildings/` um arquivo por construção · `rendering/render.py` (dentro do Blender) e `pixelar.py` · `validation/` · `output/`.

## Construção nova

1. `buildings/<id>.py` com `FICHA` (lote, porta, semente, medidas) e `construir(m)` chamando componentes em coordenadas do jogo (x leste, y alto, z sul; origem no centro do lote).
2. Devolver os pontos úteis (porta, boca da chaminé...).
3. Gerar, abrir os PNGs, comparar, corrigir. Rodar sem erro não é estar pronto.

O `comparativo.html` e a captura do jogo ainda são específicos da padaria.

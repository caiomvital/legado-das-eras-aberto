# Fontes externas

Acesso a todas: 29/12/2026. A folha do jogo sai de `node arte/externos/gerador/gerar.mjs`.

## Ícones: Superpowers Asset Packs

- Autor: Pixel-boy, para a Sparklin Labs.
- Origem: https://github.com/sparklinlabs/superpowers-asset-packs (repositório dos próprios autores, commit e8674a03ab44)
- Licença: CC0 1.0, declarada no README e em LICENSE.txt. Cópia em `superpowers/LICENSE.txt`. Crédito não é exigido.
- Alterações em todos: contorno reduzido a um pixel e na cor do contorno das criaturas, margem cortada, centrado em 32x32. As demais estão na tabela.

Pastas de origem: P = `prehistoric-platformer/items`, R = `rpg-battle-system/item`, W = `western-fps-2d/item`.

| Item | Arquivo em `superpowers/` | Original | Alteração além do comum |
|---|---|---|---|
| presa | prehistoric-16.png | P/16.png | tintas trocadas |
| chifre | prehistoric-20.png | P/20.png | tintas trocadas |
| osso | prehistoric-21.png | P/21.png | tintas trocadas |
| erva | prehistoric-53.png | P/53.png | tintas trocadas |
| cajado_freixo | prehistoric-19.png | P/19.png | tintas trocadas |
| cristal | rpg-57.png | R/57.png | de verde para azul, vãos internos pintados |
| infusao | rpg-47.png | R/47.png | de vermelho para verde |
| louca | rpg-63.png | R/63.png | de laranja para azul |
| conta_ambar | rpg-39.png | R/39.png | pedra em âmbar, colar em palha |
| veu_fumaca | rpg-27.png | R/27.png | de marrom para cinza, uma linha a menos |
| saquinho_cheiro | western-purse.png | W/purse.png | rosa, com detalhe verde |
| agua_flor | western-beverage.png | W/beverage.png | líquido rosa |
| ferro_velho | western-horseshoe.png | W/horseshoe.png | ferrugem e cinza |
| ferro_batido | western-gold-lingo.png | W/gold-lingo.png | de ouro para ferro |
| ambar | western-rubis.png | W/rubis.png | de vermelho para âmbar |

## Ícones desenhados para o jogo

Todos os outros itens e as cinco reservas por tipo (`_material`, `_cura`, `_arma`, `_armadura`, `_amuleto`) foram desenhados por código em `gerador/desenhos.mjs`, com as tintas das criaturas. Não derivam de arte de terceiros.

## Fonte: Jersey 10

- Autor: The Soft Type Project Authors (Sarah Cadigan-Fried).
- Origem: https://github.com/scfried/soft-type-jersey. Arquivo baixado de https://github.com/google/fonts/tree/main/ofl/jersey10
- Licença: SIL Open Font License 1.1, sem nome reservado. Cópia em `fonte/OFL.txt` e, junto do arquivo do jogo, em `src/assets/icones/jersey10-OFL.txt`.
- Alterações: reduzida aos caracteres latinos (português completo, aspas, travessões, reticências, euro) e convertida para WOFF2.

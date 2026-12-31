/** O que cada ficha mostra antes de "Ver mais": o resto continua lá, só não disputa atenção. */
export const BRIEF: Record<string, string[]> = {
  self: ["Fim de uma vida", "Ferido", "Fome", "Ofícios", "Personalidade", "Calendário"],
  person: ["Fazendo", "Humor", "Sonho", "Relação", "Com fome", "Em memória", "Foi embora", "Longe daqui"],
  place: ["Guardado", "Cabana", "Horta", "Riacho", "À venda", "Fechado", "Você", "Produção", "Situação", "Plantação", "Crescimento", "Galinhas", "Fregueses", "Hóspedes", "Estoque", "Reparo pendente", "Compra", "Vende"],
  traveler: ["Fazendo", "Procura", "Levou", "Opinião"],
  site: ["Mora aqui", "Material entregue", "Construção", "Situação"],
  quarter: ["Situação", "Casas", "Moradores", "Oficina", "Destino", "Árvores", "Salários", "Lenha a recolher", "Falta"],
  rule: ["Cofre da vila", "Aprovação", "Próxima avaliação", "Para julgar", "Disputa"],
  bag: ["Vida", "Combate", "Arma", "Armadura", "Perigo", "Falta"],
};
/** Quantos botões cabem antes de "Ver mais". Listas de loja, com ícone, aparecem inteiras. */
export const FEW_ACTIONS = 4;

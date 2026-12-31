/** Ficha do terreno e da casa do herói no bairro. */
import type { Economy, EconomyContext } from "../../sim/economy";
import { HERO_ACCOUNT } from "../../sim/economy";
import { timeOfDay } from "../../sim/clock";
import { askingPrice, buyerFor, homeError, homePrice, livesIn, lotHouse, salePrice } from "../../sim/homes";
import { nameIn } from "../../sim/names";
import { siteReport } from "../../sim/report";
import { spouseOf } from "../../sim/social";
import type { World } from "../../sim/world";

export function homeCard(ctx: EconomyContext, state: Economy, world: World, at: { near: boolean; beside: boolean; here: boolean; inside: boolean }) {
  const rules = ctx.data.homeLot!, house = lotHouse(state), name = (id: string) => nameIn(ctx, state, id);
  const go = at.here && !at.beside && !at.inside ? [{ id: "home:ir", label: "Ir até lá" }] : [];
  const card = (title: string, subtitle: string, rows: [string, string][], actions: { id: string; label: string }[]) => ({ id: "morada", title, subtitle, follow: false, cancel: false, rows, actions });
  if (!house) {
    const price = homePrice(ctx), error = homeError(ctx, state);
    return card("Terreno à venda", "No bairro, a oeste da praça", [
      ["Preço", `${price} moedas: ${rules.land} pelo terreno e ${price - rules.land} pela obra`],
      ["Para que serve", "Dormir na própria cama, alugar, vender ou deixar de herança"],
      ...(error ? [["Falta", error] as [string, string]] : []),
    ], [...(error || !at.here ? [] : [{ id: "home:obra", label: `Comprar e construir (${price})` }]), ...go]);
  }
  if (house.state !== "pronta") {
    const report = siteReport(ctx.data, state, world, house.id);
    return { ...card("Sua casa", "Em obra", report.rows, go), id: house.id, cancel: true };
  }
  const { deed } = house;
  if (deed.owner !== HERO_ACCOUNT) {
    const price = askingPrice(ctx, state), vila = deed.owner === ctx.data.money.treasury;
    return card(vila ? "Casa à venda" : `Casa de ${name(deed.owner)}`, "No bairro, a oeste da praça", [
      ["Dono", vila ? "a Vila do Cedro" : name(deed.owner)], ["Preço", `${price} moedas`],
    ], [...(at.here ? [{ id: "home:comprar", label: `Comprar (${price})` }] : []), ...go]);
  }
  const spouse = spouseOf(state), buyer = buyerFor(ctx, state, world), days = deed.tenant ? Math.max(0, rules.every - (timeOfDay(world.tick).day - deed.paid!)) : 0;
  return card("Sua casa", deed.tenant ? `Alugada a ${name(deed.tenant)}` : deed.rent ? "À espera de inquilino" : "Só sua", [
    ["Quem mora", deed.tenant ? name(deed.tenant) : ["você", ...(spouse && spouse in deed.moved ? [name(spouse)] : [])].join(" e ")],
    ...(deed.tenant ? [["Aluguel", `${rules.rent} moedas a cada ${rules.every} dias · próximo em ${days} dia(s)`] as [string, string]] : []),
    ...(deed.tenant && deed.missed ? [["Atraso", "O último aluguel não foi pago"] as [string, string]] : []),
    ["Se vender", buyer ? `${salePrice(ctx)} moedas, ${buyer === ctx.data.money.treasury ? "do cofre da vila" : `de ${name(buyer)}`}` : "Ninguém tem como comprar agora"],
    ["Herança", "Fica com o cônjuge ou a família; sem ninguém, com a vila"],
  ], [
    ...(livesIn(state) && at.near ? [{ id: "home:dormir", label: "Dormir até amanhã" }, ...(at.inside ? [] : [{ id: "home:entrar", label: "Entrar" }])] : []),
    ...(at.here && !at.inside ? [
      deed.rent ? { id: "home:fechar", label: deed.tenant ? "Pedir a casa de volta" : "Não alugar mais" } : { id: "home:alugar", label: `Pôr para alugar (${rules.rent} por semana)` },
      ...(buyer ? [{ id: "home:vender", label: `Vender (${salePrice(ctx)})` }] : []),
    ] : []),
    ...go,
  ]);
}

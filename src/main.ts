import "./ui/style.css";
import { mapCard, placeCard, travelAction } from "./ui/cards/map";
import { createPlace, FOLK } from "./content/lugares";
import { createVisit, stepVisit, type Visit } from "./sim/visit";
import { atDoor, enterInterior, stepInterior, type Inside } from "./sim/interior";
import { HOME, INTERIORS } from "./content/interiores";
import type { InteriorArt } from "./view/assets";
import { lifeCard, teamsCard } from "./ui/cards/life";
import { recruit as hire, send } from "./sim/teams";
import { appointSteward, dismissSteward } from "./sim/steward";
import { ruleCard } from "./ui/cards/rule";
import { crownCard, ordersCard } from "./ui/cards/orders";
import { foundOrder, joinOrder, orderAct, orderOf } from "./sim/orders";
import { changeForm, decide, proclaim } from "./sim/crown";
import type { Form, OrderKind } from "./content/ordens";
import { drawFace } from "./view/pintura/gente";
import { cycleSound, MODE_NAMES, playMood, sfx, soundState, startSound } from "./ui/sound";
import { createSaveFlow } from "./ui/save-flow";
import { createOpening } from "./ui/opening";
import { wearLook, writeLook } from "./view/hero-look";
import { createRealmFlow } from "./ui/realm-flow";
import { isFieldScene } from "./view/pixel/campo";
import { creaturePortrait } from "./view/pixel/criaturas";
import { ADVENTURE, ADVENTURE_SCENARIOS } from "./content/aventura";
import { BLUEPRINTS, createEconomyData, ITEMS, SCENARIOS, SHOPS } from "./content/economia";
import { createSettlerRoutines, createVeteranRoutines, FAMILIES, VETERANS, YOUTHS, SETTLER_COINS, SETTLER_PLACE_COINS, SETTLERS } from "./content/colonos";
import { createRoutines, PEOPLE } from "./content/moradores";
import { CABIN, RANCH } from "./content/rancho";
import { countOf, isClosed, isYoung, type GameKind } from "./sim/hunt";
import { atRanch as besideRanch, cabinOf, choreProgress, gardenSpot, hasCabin, homeOffer, startChore } from "./sim/homestead";
import { canInvite, FOUNDING, inviteSettlers, isFounded } from "./sim/colony";
import { grovesOf, houseCost, houseError, landGround, orderHouse, orderShop, quarterState, shopCost, shopError, markQuarter, openError, quarterAt, quarterCost, quarterOf, quarterRows, useError } from "./sim/quarters";
import { settle, spawning, type Settlement } from "./sim/homestead";
import { startAgain, becomeSomeone, calendar, heirs, takeKept } from "./sim/life";
import { childOf, yearsOf } from "./sim/family";
import { describe } from "./sim/nature";
import { nameIn } from "./sim/names";
import { BIOME_NAMES } from "./content/criaturas";
import { dressFamily } from "./view/family-look";
import { buyPlace, debtsOf, goalText, moodName, moodOf, placePrice, tiesOf, unheard } from "./sim/society";
import { askOut, bondName, canAskOut, canPropose, chat, give, isNear, propose, separate, spouseOf } from "./sim/social";
import { answer, byHand, hewShelter, housemate, lifeText, openDoor, shelterError, solitude, visitor, type Answer } from "./sim/neighbor";
import { ageOf, attribute, chooseChildhood, chooseOrigin, spendPoint, startWork, stopWork, workOffer } from "./sim/person";
import { createMayorRoutines, MAYORS } from "./content/prefeitos";
import { quotaCard } from "./ui/cards/quotas";
import { turnQuota } from "./sim/quotas";
import { appoint, delegate, deposit, orderRoad } from "./sim/mayor";
import { listener, talkTo, townRows, when as gameTime, note } from "./sim/knowledge";
import { sideOf } from "./sim/grid";
import { ticksUntilMorning } from "./sim/sleep";
import { heroHouse, livesIn, lotHouse, orderHome, buyHome, sellHome, setRent, sleepWell } from "./sim/homes";
import { homeCard } from "./ui/cards/home";
import { ARCHIVE_DOOR, createArchive } from "./content/arquivo";
import { arrive, atlasOf, away, foodRoom, hearRumor, landsOf, signPact } from "./sim/expedition";
import { isleOf } from "./sim/sea";
import { WORLD } from "./content/mundo";
import { waiting } from "./sim/road";
import { active, teach, teachable, techniqueOf, writeBook } from "./sim/techniques";
import { BOOK_PRICE, TECHNIQUES } from "./content/tecnicas";
import { placeName } from "./sim/expedition";
import { RULE } from "./content/governo";
import { campaign, feast, judge, orderWork, run, supportOf, toggleLaw, toggleService } from "./sim/rule";
import { eatProvision, injuredDays, provisionPrice,  takeProvision } from "./sim/survival";
import { guardiansNow, hearTale, dismiss, followers, knowsEcho, newDungeon, readTablet, recruit, recruitError, relicBonus, tabletAt } from "./sim/dungeon";
import { createValley, EXIT_REACH, GATE_ACCESS, otherRegion, regionOf, REGIONS, RESERVED, worldGrid } from "./content/regioes";
import { HERD } from "./content/animais";
import { createHerd, stepHerd } from "./sim/animals";
import { createVillage, doorCell, RESERVED_TOWN } from "./content/vila";
import { acceptQuest, foeOf, interactionAt, pickUpItem } from "./sim/adventure";
import { SPEEDS, TICK, isPaused, setPause, timeOfDay, type Speed } from "./sim/clock";
import { choppingNow, sellersNear, blueprintOf, cancelSite, destinationName, HERO_ACCOUNT, siteAccess, isDormant } from "./sim/economy";
import { balanceOf } from "./sim/money";
import { advanceGame, createGame, deliverQuest, finishCombat, HERO_ID, personStates, stepWorld, worldSeconds, type PersonState } from "./sim/game";
import type { Point } from "./sim/grid";
import { commandMoveTo, isRiding } from "./sim/hero";
import { buyWare, waresAt } from "./sim/ware";
import { orderBuilding, placementError } from "./sim/placement";
import { travel, TRAVEL_HOURS } from "./sim/travel";
import { amounts, personReport, placeReport, shopSign, siteReport } from "./sim/report";
import { taskText } from "./sim/world";
import { createAdventureHud, type AdventureView } from "./ui/adventure";
import { isStall, isTrading, travelerRole, travelerText } from "./sim/travelers";
import { plotAt } from "./sim/crops";
import { BRIEF } from "./ui/brief";
import { createHud, type HudState } from "./ui/hud";
import { createMinimap, type MiniMap } from "./ui/minimap";
import { createSavesHud } from "./ui/saves";
import { createInput } from "./ui/input";
import { screenToWorld } from "./view/camera-math";
import { pixelAssets } from "./view/pixel";
import { paintedAssets } from "./view/pintura";
import { provisionalAssets } from "./view/provisorio";
import { VillageScene, type FrameView } from "./view/scene";

const SEED = 1;
/**
 * Zoom inicial em tela de toque. Deitada é baixa e pede figuras maiores;
 * em pé é estreita e precisa mostrar mais dos lados.
 */
const touchZoom = () => (window.innerHeight > window.innerWidth ? 1 : 1.6);

type Selection = { kind: "home" | "quarter" | "person" | "place" | "site" | "diary" | "self" | "map" | "rule" | "quotas" | "life" | "teams" | "orders" | "crown" | "spot" | "bag"; id: string } | null;

function start(): void {
  const canvas = document.querySelector<HTMLCanvasElement>("#cena")!;
  const village = createVillage();
  const routines = [...createRoutines(village), ...createSettlerRoutines(), ...createMayorRoutines(), ...createVeteranRoutines()];
  const people = [...PEOPLE, ...SETTLERS, ...FAMILIES, ...MAYORS, ...VETERANS, ...YOUTHS];
  const data = createEconomyData(village, routines);
  const valley = createValley();
  valley.groves = Object.values(data.land!.groves).flat().map((g, n) => ({ x: Math.floor(g.tree.x) - REGIONS.vau.x0, z: Math.floor(g.tree.z), variant: n }));
  /** O abrigo não pode ficar no caminho das ruas planejadas. */
  const LOTS = [...RESERVED, ...data.land!.quarters.map((q) => ({ x: q.x - 1, z: q.z - 1, w: q.w + 2, d: q.d + 2 }))];
  // Uma grade só para as duas regiões.
  const archive = createArchive();
  const grid = worldGrid(village.grid, valley.grid, archive.grid);
  const context = { grid, data };
  const scenario = new URLSearchParams(location.search).get("cenario");
  const initial = scenario ? SCENARIOS[scenario] : undefined;
  const trial = scenario ? ADVENTURE_SCENARIOS[scenario] : undefined;
  const game = createGame(village.spawn, routines, SEED, { context, initial }, ADVENTURE);
  const adventure = game.adventure!.state;
  if (trial?.hp !== undefined) adventure.hp = trial.hp;
  const { quest, creature } = ADVENTURE;
  const givers = PEOPLE.filter((p) => p.professions.includes(quest.giver)).map((p) => p.id);
  const { hero, world, clock } = game;
  const economy = game.economy!.state;
  // O cenário de teste abre pausado para o pedido ser feito antes de tudo andar.
  if (initial) setPause(clock, "manual", true);
  // Para trocar os gráficos, substitua apenas este conjunto.
  const look = provisionalAssets();
  const assets = paintedAssets(pixelAssets(look));
  const rivalLeader = ADVENTURE.dungeon!.rival!.leader;
  const guardians = [...ADVENTURE.dungeon!.guardians, rivalLeader];
  const scene = new VillageScene(canvas, village, valley, archive, [HERO_ID, ...people.map((p) => p.id), creature.id, ...guardians.map((g) => g.id), ...FOLK], assets);
  const plan = (id: string) => BLUEPRINTS.find((b) => b.id === id)!;
  /** Cada região tem o seu terreno, a sua obra e quem paga. */
  const site = () =>
    regionOf(hero).id === "vau" && !hasCabin(data, economy)
      ? { blueprint: plan(CABIN), ground: valley.ground, plot: { x0: REGIONS.vau.x0, spawn: REGIONS.vau.exit, reserved: LOTS } }
      : regionOf(hero).id === "vau"
      ? { blueprint: plan(FOUNDING), ground: valley.ground, plot: { x0: REGIONS.vau.x0, spawn: REGIONS.vau.exit, ...(housemate(economy) ? {} : { payer: HERO_ACCOUNT }), reserved: LOTS } }
      : { blueprint: plan("banca"), ground: village.ground, plot: { x0: 0, spawn: village.spawn, reserved: RESERVED_TOWN } };
  /** Fundado o povoado, construir no Vau é abrir quarteirões. */
  const land = data.land!;
  const planning = () => regionOf(hero).id === "vau" && isFounded(economy);
  const quarterHere = (at: { x: number; z: number }) => quarterAt(land, { x: at.x + 0.5, z: at.z + 0.5 });
  const touch = matchMedia("(pointer: coarse)").matches;
  document.body.classList.toggle("toque", touch);
  if (touch) scene.setZoom(touchZoom());
  let selected: Selection = null;
  let contemplating = false;
  let lot: { x: number; z: number } | null = null;
  let building = false;

  /** Conversa aberta: quem fala e o que diz. */
  let dialog: AdventureView["dialog"] = null;
  /** Último golpe, só para o avanço visual de quem agiu. */
  const fighting = () => adventure.encounter !== null;
  /** Descanso em andamento: o mundo corre em fatias, sem travar a tela. */
  let resting: { days: number; left: number; unread: number; long: boolean; couples: number; children: number } | null = null;
  /** Algo aberto que segura os comandos, onde quer que o herói esteja. */
  const held = () => fighting() || dialog !== null || flow.menu !== null || resting !== null || realm.busy || opening.isOpen;
  const busy = () => held() || away(economy);
  /** O lugar distante em que o herói está andando. */
  let visit: Visit | null = null;
  let visitKey = "";
  /** Desenho do lugar e o que já foi colhido nele. */
  let stage: ReturnType<typeof assets.place> | null = null;
  let stageFinds = "";
  /** A sala em que o herói entrou. O corpo dele na vila espera à porta. */
  let inside: Inside | null = null;
  let hall: InteriorArt | null = null;
  let zoomOutside = 1;
  const enter = (id: string) => {
    const plan = INTERIORS[id];
    if (!plan || !assets.interior || visit) return;
    select(null);
    hero.path = [];
    inside = enterInterior(plan, context, economy, world, routines);
    visit = { map: plan.map, hero: inside.hero, folk: [], rng: { state: 1 }, spare: 0 };
    visitKey = `dentro/${id}`;
    hall = assets.interior(plan);
    scene.setStage(hall, "dentro");
    zoomOutside = scene.zoom;
    scene.setZoom(window.innerHeight > window.innerWidth ? 1.7 : 2);
    document.body.classList.add("fora");
    scene.recenter();
  };
  const leaveRoom = () => {
    if (!inside) return;
    inside = hall = visit = null;
    visitKey = "";
    scene.setStage(null);
    scene.setZoom(zoomOutside);
    document.body.classList.remove("fora");
    select(null);
    scene.recenter();
  };
  /** Quem está à mão dentro da sala: vem antes dos móveis. */
  const beside = () => inside?.guests.filter((g) => g.settled && g.kind !== "cama" && Math.hypot(g.body.x - inside!.hero.x, g.body.z - inside!.hero.z) <= 1.4)
    .sort((a, b) => Math.hypot(a.body.x - inside!.hero.x, a.body.z - inside!.hero.z) - Math.hypot(b.body.x - inside!.hero.x, b.body.z - inside!.hero.z))[0];
  const speakTo = (id: string) => {
    inside!.hero.path = [];
    if (passing(id)) return select({ kind: "person", id });
    if (givers.includes(id) && adventure.quest !== "concluida") return ask(adventure.quest === "disponivel" ? "pedido" : adventure.quest === "aceita" ? "lembrete" : "entrega", id);
    talk(personName(id), talkTo(context, economy, world, id), [["fechar", "Até mais"]]);
    autosave();
  };
  const useRoom = (spot: string) => {
    if (spot === "sair") return leaveRoom();
    if (spot === "camas") return rest();
    if (spot.startsWith("quarto")) {
      const n = Number(spot.slice(6)), busy = inside!.guests.some((g) => g.settled && g.slot?.room === n);
      return hud.hint(busy ? "Trancada. Alguém descansa lá dentro." : inside!.plan.rooms[n]!.whose === "despensa" ? "Trancada. É a despensa." : "Trancada. O quarto está vago.");
    }
    select({ kind: "place", id: inside!.plan.id });
  };
  const roomTouch = () => {
    const near = beside();
    if (near) return speakTo(near.id);
    const spot = within()?.spot;
    if (spot) useRoom(spot.id);
  };
  const syncVisit = () => {
    if (inside) {
      if (visitKey === `dentro/${inside.plan.id}` && !economy.person?.dead) return;
      const again = visitKey === "?";
      leaveRoom();
      if (again) visitKey = "?";
    }
    const inRealm = realm.at();
    if (inRealm) {
      const key = `reino/${inRealm}`;
      if (key === visitKey) return;
      visitKey = key;
      visit = realm.open();
      stage = assets.place(visit.map);
      scene.setStage(stage, visit.map.around);
      stageFinds = "";
      document.body.classList.add("fora");
      select(null);
      scene.recenter();
      return;
    }
    const atlas = economy.atlas;
    const here = atlas && atlas.at !== null && !atlas.trip ? atlas.at : null;
    const isle = here ? isleOf(atlas!, here) : null;
    const land = here && !isle ? landsOf(atlas!).find((l) => l.id === here)! : null;
    const key = here ? `${atlas!.seed}/${here}/${land?.kind ?? "ilha"}` : "";
    if (key === visitKey) return;
    visitKey = key;
    visit = null;
    if (here) {
      const city = atlas!.civ?.cities[here];
      const lands = landsOf(atlas!);
      visit = createVisit(createPlace({
        id: here, seed: atlas!.seed, name: placeName(atlas!, here),
        kind: land?.kind ?? "ilha", isle: !!isle, history: land?.history ?? "",
        sells: land?.sells && WORLD.goods[land.sells], wants: land?.wants && WORLD.goods[land.wants],
        ...(city && !city.fallen
          ? { pop: city.pop, food: city.food, faith: city.faith, ruler: city.ruler.name, war: lands.find((l) => l.id === city.war)?.name }
          : {}),
      }));
    }
    scene.setStage(visit ? assets.place(visit.map) : null);
    document.body.classList.toggle("fora", visit !== null);
    select(null);
    scene.recenter();
  };
  const far = (p: Point): Point => ({ x: p.x + REGIONS.fora.x0, z: p.z });
  /** O ponto de serviço ou a pessoa ao alcance, no lugar visitado. */
  const within = () => {
    if (!visit) return null;
    if (realm.at()) return realm.aim();
    const near = (p: Point) => Math.hypot(visit!.hero.x - p.x, visit!.hero.z - p.z) <= 1.5;
    const folk = visit.folk.find((w) => near(w.body));
    if (folk) return { folk: visit.map.folk.find((p) => p.id === folk.id)! };
    const spot = visit.map.spots.filter((s) => near(s.access)).sort((a, b) => Math.hypot(a.access.x - visit!.hero.x, a.access.z - visit!.hero.z) - Math.hypot(b.access.x - visit!.hero.x, b.access.z - visit!.hero.z))[0];
    return spot ? { spot } : null;
  };
  const greet = (id: string) => {
    if (realm.at()) return realm.greet(id);
    const person = visit!.map.folk.find((p) => p.id === id)!;
    visit!.hero.path = [];
    talk(person.name, person.line, [["fechar", "Até mais"]]);
  };
  const clickVisit = (x: number, y: number) => {
    const person = scene.pickActor(x, y);
    if (inside) {
      const guest = inside.guests.find((g) => g.id === person);
      if (guest) return Math.hypot(guest.body.x - inside.hero.x, guest.body.z - inside.hero.z) <= 2.5 ? speakTo(guest.id) : select({ kind: "person", id: guest.id });
      const hit = scene.pick(x, y), spot = hit && inside.plan.map.spots.find((s) => s.id === hit.buildingId);
      if (!hit) return;
      select(spot?.id === "balcao" ? { kind: "place", id: inside.plan.id } : null);
      return commandMoveTo(inside.plan.map.grid, inside.hero, spot?.access ?? { x: hit.point.x - REGIONS.fora.x0, z: hit.point.z });
    }
    if (person && visit!.map.folk.some((p) => p.id === person)) return greet(person);
    const hit = scene.pick(x, y);
    if (realm.at()) {
      const boss = person?.startsWith("bicho:") ? realm.boss()?.at : undefined;
      if (!hit && !boss) return;
      select(null);
      const spot = !boss && visit!.map.spots.find((s) => s.id === hit!.buildingId);
      return realm.walkTo(spot || null, boss ?? { x: hit!.point.x - REGIONS.fora.x0, z: hit!.point.z });
    }
    if (!hit) return;
    const spot = visit!.map.spots.find((s) => s.id === hit.buildingId);
    select(spot ? { kind: "spot", id: spot.id } : null);
    commandMoveTo(visit!.map.grid, visit!.hero, spot?.access ?? { x: hit.point.x - REGIONS.fora.x0, z: hit.point.z });
  };

  const realm = createRealmFlow({
    root: document.body,
    game,
    portrait: (c, canvas) => creaturePortrait(c.body, c.palette, c.size, canvas),
    visit: () => visit,
    reload: () => (visitKey = "?"),
    region: () => regionOf(hero).id,
    duelEnd: () => resume(),
    home: (node) => {
      const at = REGIONS[node].exit;
      Object.assign(hero, { x: at.x, z: at.z, path: [], moving: false });
      game.heroPrev = { ...at };
      scene.recenter();
    },
    rescue: () => {
      const at = ADVENTURE.rescueAt;
      Object.assign(hero, { x: at.x, z: at.z, path: [], moving: false });
      game.heroPrev = { ...at };
      scene.recenter();
    },
    party: () => dungeon().party,
    echo: () => knowsEcho(ADVENTURE.dungeon!, adventure.dungeon),
    step: () => stepWorld(grid, game, routines),
    depart: (id) => {
      const said = travelAction(trip, "go", id)?.said;
      if (said) hud.hint(said);
      autosave();
    },
    open: (kind, id) => select(kind ? { kind, id: id! } : null),
    talk: (name, text, choices) => talk(name, text, choices),
    hint: (text) => hud.hint(text),
    autosave: () => autosave(),
  });
  const flow = createSaveFlow({
    game,
    store: scenario ? `legado-das-eras-${scenario}` : "legado-das-eras",
    paused: !!initial,
    hint: (text) => hud.hint(text),
    fighting: () => fighting() || realm.battling,
    resetScreen: () => {
      select(null);
      building = false;
      contemplating = false;
      dialog = null;
      visitKey = "?";
      realm.reset();
      scene.recenter();
    },
    restored: () => {
      wearLook(economy.realm?.flags);
      dressFamily(economy);
    },
    placeOf: (state) => {
      const id = state.economy?.realm?.at;
      return id ? realm.placeName(id) : "Vila do Cedro";
    },
  });

  /** Cenários de teste e o endereço com "?direto" pulam a tela inicial. */
  const direct = scenario !== null || new URLSearchParams(location.search).has("direto");
  let resumeSlot = "";
  const opening = createOpening(document.body, {
    saved: async () => {
      const last = await flow.latest().catch(() => null);
      resumeSlot = last?.id ?? "";
      return last;
    },
    onContinue: async () => {
      if (!(await flow.load(resumeSlot))) return void flow.showMenu(false, "Não foi possível retomar. Escolha outro salvamento.");
      if (opening.options().invincible) realm.realm().invincible = true;
    },
    onLoad: () => void flow.showMenu(false),
    onStart: (choice) => {
      flow.newGame();
      economy.person!.name = choice.name;
      chooseOrigin(data.person!, economy, world, choice.origin);
      chooseChildhood(data.person!, economy.person!, choice.childhood);
      if (choice.mortal) economy.mortal = true;
      const state = realm.realm();
      state.rng.state = Date.now() >>> 0;
      state.invincible = choice.invincible;
      writeLook(state.flags, choice.look);
      wearLook(state.flags);
      if (choice.start === "capital") {
        realm.enter("capital", null);
        hud.hint("Você chegou a Torredouro! Fale com as pessoas e siga pelo portão sul para ver o mundo.");
      } else state.visited.push("cedro");
      autosave();
    },
  });
  scene.setRelief(true);
  /** Volta à tela inicial, guardando antes a partida em andamento. */
  const toTitle = async () => {
    if (flow.ready) await flow.save("auto");
    flow.closeMenu();
    setPause(clock, "menu", true);
    opening.show();
  };
  const closeSaves = () => {
    flow.closeMenu();
    if (!flow.ready) void toTitle();
  };
  const { autosave } = flow;
  const nearby = () => interactionAt(ADVENTURE, adventure, hero, world.villagers.filter((v) => givers.includes(v.id)));
  const personName = (id: string) => people.find((p) => p.id === id)!.name;
  const talk = (speaker: string, text: string, choices: [string, string][]) => {
    hero.path = [];
    dialog = { speaker, text, choices };
    setPause(clock, "dialogo", true);
  };
  /** A estrada ao alcance do herói, levando à outra região. */
  const road = () => {
    const here = regionOf(hero);
    if (here.id === "arquivo") return null;
    return Math.hypot(hero.x - here.exit.x, hero.z - here.exit.z) <= EXIT_REACH ? otherRegion(here.id) : null;
  };
  const journey = () => {
    const to = road();
    if (!to) return;
    select(null);
    travel(grid, game, routines, to.exit);
    hud.hint(to.id === "vau" && !cabinOf(data, economy) && !isFounded(economy) ? "Mata fechada, um riacho e ninguém por perto. Aqui dá para viver do próprio trabalho." : `Depois de ${TRAVEL_HOURS} horas de estrada: ${to.name}.`);
    autosave();
  };
  /** À porta da estalagem, onde se pode dormir. */
  const atInn = () => {
    const inn = data.places.find((p) => p.id === "estalagem")!;
    return Math.hypot(hero.x - inn.access.x, hero.z - inn.access.z) <= 2;
  };
  /** A porta de um prédio em que se entra, ao alcance do herói. */
  const entrance = () => data.places.find((p) => INTERIORS[p.id] && Math.hypot(hero.x - p.access.x, hero.z - p.access.z) <= 1.3);
  /** Bem na porta se entra; um passo atrás, um pedido vem antes. */
  /** O lote do herói no bairro: a porta da casa, ou onde ela ficará. */
  const homeDoor = data.homeLot!.door;
  const atLot = () => Math.hypot(hero.x - homeDoor.x, hero.z - homeDoor.z) <= 1.6;
  const atHome = () => atLot() && livesIn(economy);
  const doorway = () => {
    if (atHome()) return { id: HOME, access: homeDoor };
    const door = entrance(), what = door && nearby();
    return door && (!what || what.kind === "lembrete" || (what.kind !== "item" && Math.hypot(hero.x - door.access.x, hero.z - door.access.z) <= 0.6)) ? door : undefined;
  };
  /** No rancho, ou à porta da cabana, também se dorme. */
  const atRanch = () => besideRanch(data, economy, hero);
  /** O serviço ao alcance das mãos, e o convite para ele. */
  const chore = () => homeOffer(context, economy, hero);
  /** Junto à obra do abrigo, ajudar vem antes de conversar. */
  const helping = () => {
    const offer = chore();
    return !!byHand(economy) && !!offer && typeof offer !== "string" && offer.chore === "erguer";
  };
  const chorePrompt = () => {
    const offer = chore(), going = economy.home?.work;
    if (going) return `${{ derrubar: "Derrubando a árvore", pescar: "Pescando", horta: "Cuidando da horta", erguer: hasCabin(data, economy) ? "Erguendo o abrigo" : "Erguendo a cabana", cacar: "Mirando", defumar: "Defumando a carne", costurar: "Costurando o manto" }[going.chore]}: ${Math.floor(100 * choreProgress(data, economy))}%`;
    if (atRanch() && (!offer || typeof offer === "string")) return `${touch ? "" : "E · "}Dormir até amanhã`;
    return !offer ? null : typeof offer === "string" ? offer : `${touch ? "" : "E · "}${offer.label}`;
  };
  /** O que se percebe da mata, sem contar bicho por bicho. */
  const huntNote = () => {
    const rules = data.home!.hunt, { hunt } = economy.home!, { season } = calendar(data.life!, timeOfDay(world.tick).day);
    const much = (kind: GameKind) => { const n = countOf(hunt, kind), { cap } = rules.kinds[kind]; return n < 2 ? "quase nenhum" : n < cap * 0.3 ? "raro" : n < cap * 0.6 ? "alguns" : "muitos"; };
    const all = (Object.keys(rules.kinds) as GameKind[]).map((kind) => `${rules.kinds[kind].name}: ${much(kind)}${isClosed(rules, kind, season) ? " (defeso)" : ""}`);
    return `${all.join(" · ")}. ${rules.kinds.coelho && spawning(data, economy) ? "É tempo de desova no riacho. " : ""}Chegue andando: correr espanta`;
  };
  let shotAt = economy.home?.hunt.news?.tick ?? -1;
  const NEIGHBOR = data.home!.neighbor!.who;
  let guestPhase = economy.home?.neighbor?.phase;
  /** Avisa quem está acordado de que alguém chegou ou partiu. */
  const guestNews = () => {
    const phase = economy.home?.neighbor?.phase;
    if (phase === guestPhase) return;
    guestPhase = phase;
    if (resting || regionOf(hero).id !== "vau") return;
    if (phase === "vem") hud.hint("Alguém vem pela trilha, na direção da sua cabana.");
    else if (phase === "vai" && economy.alert) hud.hint(economy.alert);
  };
  /** Na Vila do Cedro, a notícia do defeso chega antes: quem governa julga a si mesmo. */
  const council = () => {
    const charge = economy.home?.hunt.charge, { fine } = data.home!.hunt;
    if (!charge || busy() || building || contemplating || dialog || visit || away(economy) || regionOf(hero).id !== "cedro") return;
    select(null);
    talk("Conselho da vila", `Soubemos que, no dia ${charge.day}, você foi ${charge.what}. A mata e o rio são de todos. ${economy.rule ? "O julgamento cabe a quem governa: você." : "O que diz?"}`, [
      ["multa:moedas", `Pagar ${fine.coins} moedas`], ["multa:lenha", `Dar ${fine.wood} toras do rancho`],
      economy.rule ? ["multa:perdoar", "Perdoar a si mesmo"] : ["multa:negar", "Recusar"],
    ]);
  };
  const huntNews = () => {
    const news = economy.home?.hunt.news;
    if (!news || news.tick === shotAt) return;
    shotAt = news.tick;
    if (world.tick - news.tick < 50) hud.hint(news.text);
  };
  const workByHand = () => {
    const offer = chore();
    if (economy.home?.work || (!offer && !atRanch())) return false;
    if (atRanch() && (!offer || typeof offer === "string")) rest();
    else {
      hero.path = [];
      hud.hint(startChore(context, economy, hero) ?? "Mãos à obra. Andar interrompe.");
    }
    return true;
  };
  const rest = (days = 1) => {
    if (busy() || (!atInn() && !atRanch() && !atHome())) return;
    select(null);
    hero.path = [];
    // Um salto longo começa com uma cópia do que havia.
    if (days >= 28) autosave();
    delete economy.alert;
    resting = { days, left: ticksUntilMorning(world.tick), unread: economy.unread ?? 0, long: days > 1, couples: economy.couples?.length ?? 0, children: economy.children?.length ?? 0 };
    hud.hint("Descansando...");
  };
  const restStep = () => {
    if (!resting) return;
    const started = Date.now();
    let letter = false;
    for (let i = 0; i < 600 && resting.left > 0 && !letter && Date.now() - started < 60; i++, resting.left--) {
      stepWorld(grid, game, routines);
      letter = (economy.unread ?? 0) > resting.unread || !!economy.alert || !!economy.person?.dead;
    }
    // Uma carta, ou o fim de uma vida, interrompe o descanso.
    const stop = letter || !!economy.person?.dead;
    if (!stop && resting.left > 0) return;
    if (!stop && --resting.days > 0) {
      if (resting.long) hud.hint(`Descansando... faltam ${resting.days} dias.`);
      resting.left = ticksUntilMorning(world.tick);
      return;
    }
    const { long, couples, children } = resting;
    resting = null;
    const { day } = timeOfDay(world.tick);
    // O que se sabe ao acordar é o que a vila comenta.
    if (long) note(economy, world.tick, "Enquanto você descansava", `Na vila, ${(economy.couples?.length ?? 0) - couples} casal(is) novo(s) e ${(economy.children?.length ?? 0) - children} criança(s) nascida(s).`);
    // A própria cama descansa melhor.
    if (atHome() && !economy.person?.dead) sleepWell(adventure, day);
    const { alert } = economy;
    delete economy.alert;
    dressFamily(economy);
    hud.hint(economy.person?.dead ? "Uma vida chega ao fim." : alert ? alert : letter ? "Acordaram você: chegou uma carta (✉)." : `Bom dia. Dia ${day}.`);
    autosave();
  };
  const dungeon = () => (adventure.dungeon ??= newDungeon());
  /** Entrar, sair ou ler, quando o herói está no lugar certo. */
  const delve = () => {
    const data = ADVENTURE.dungeon!;
    const near = (p: Point) => Math.hypot(hero.x - p.x, hero.z - p.z) <= 1.6;
    if (near(GATE_ACCESS)) return { label: "Entrar nos Salões de Pedra", to: ARCHIVE_DOOR };
    if (regionOf(hero).id !== "arquivo") return null;
    if (near(ARCHIVE_DOOR)) return { label: "Sair dos Salões de Pedra", to: GATE_ACCESS };
    const tablet = tabletAt(data, dungeon(), hero);
    return tablet ? { label: "Ler as pedras", tablet } : null;
  };
  const enterOrRead = () => {
    const what = delve();
    if (!what) return false;
    select(null);
    hero.path = [];
    if ("tablet" in what && what.tablet) {
      const first = !dungeon().read.includes(what.tablet.id);
      readTablet(dungeon(), economy, world.tick, what.tablet);
      const relic = ADVENTURE.dungeon!.relic;
      talk(what.tablet.title, what.tablet.text + (what.tablet.id === relic.after ? ` Sob a pedra há uma arma: ${relic.name}.` : ""), [["fechar", "Entendi"]]);
      if (first && what.tablet.id === ADVENTURE.dungeon!.echoAfter) hud.hint("Você aprendeu o Eco (tecla 5 em combate).");
    } else {
      Object.assign(hero, { x: what.to!.x, z: what.to!.z, path: [], moving: false });
      game.heroPrev = { x: hero.x, z: hero.z };
      scene.recenter();
    }
    autosave();
    return true;
  };
  /** A conversa de quem tem um pedido, na rua ou dentro de casa. */
  const ask = (kind: "pedido" | "lembrete" | "entrega", id: string) => {
    const name = personName(id);
    if (kind === "pedido") talk(name, quest.text.offer, [["aceitar", "Aceitar"], ["fechar", "Agora não"]]);
    else if (kind === "lembrete") talk(name, quest.text.reminder, [["fechar", "Está bem"]]);
    else talk(name, "Você achou a minha sacola?", [["entregar", "Entregar a sacola"], ["fechar", "Depois"]]);
  };
  const interact = () => {
    if (inside) return held() ? undefined : roomTouch();
    if (visit) {
      if (!held() && realm.at() && realm.touch()) return;
      const here = held() ? null : within();
      if (here?.folk) greet(here.folk.id);
      else if (here?.spot && realm.at()) realm.use(here.spot);
      else if (here?.spot) select({ kind: "spot", id: here.spot.id });
      return;
    }
    if (busy() || building || contemplating) return;
    if (enterOrRead()) return;
    const door = doorway();
    if (door) return enter(door.id);
    const what = nearby();
    if (!what) {
      if (atLot()) return select({ kind: "home", id: HOME });
      if (road()) return journey();
      const who = helping() ? null : listener(context, economy, world, hero);
      if (!who) return void workByHand();
      if (visitor(economy)?.id === who) return select({ kind: "person", id: who });
      select(null);
      talk(personName(who), talkTo(context, economy, world, who), [["fechar", "Entendi"]]);
      return autosave();
    }
    select(null);
    if (what.kind === "item") {
      pickUpItem(adventure);
      return autosave();
    }
    ask(what.kind, what.person);
  };
  const choose = (choice: string) => {
    if (!dialog) return;
    if (realm.at()) {
      const thanks = realm.choose(choice);
      if (thanks) return talk(dialog.speaker, thanks, [["fechar", "Até mais"]]);
      dialog = null;
      return setPause(clock, "dialogo", false);
    }
    if (choice.startsWith("multa:")) {
      const how = choice.slice(6) as Settlement, error = settle(context, economy, world, how);
      if (error) return hud.hint(error);
      autosave();
      const said = { moedas: "As moedas ficam no cofre. Assunto encerrado.", lenha: "A lenha vai aquecer quem precisa. Assunto encerrado.", negar: "Ninguém vai obrigar. Mas ninguém vai esquecer.", perdoar: "Ninguém respondeu. O povo reparou." }[how];
      return talk("Conselho da vila", said, [["fechar", "Seguir"]]);
    }
    if (choice === "aceitar") {
      acceptQuest(adventure);
      autosave();
    }
    if (choice === "entregar" && deliverQuest(game)) {
      autosave();
      return talk(dialog.speaker, quest.text.thanks, [["fechar", `Receber ${quest.reward} moedas`]]);
    }
    dialog = null;
    setPause(clock, "dialogo", false);
  };
  const resume = () => {
    const outcome = finishCombat(grid, game);
    if (!outcome) return;
    const hurt = injuredDays(adventure, timeOfDay(world.tick).day);
    if (outcome === "derrota") {
      scene.recenter();
      hud.hint(`Moradores resgataram você. Ferido por ${hurt} dias.`);
    } else if (hurt) hud.hint(`Você saiu ferido: ${hurt} dia(s) para se recuperar.`);
    autosave();
  };

  /** Está na mesma região do herói: dá para ver agora. */
  const passing = (id: string) => economy.travelers?.here.find((t) => t.id === id);
  const visible = (id: string) => {
    const guest = passing(id);
    if (guest) return !guest.inside && !away(economy) && regionOf(guest).id === regionOf(hero).id;
    const v = world.villagers.find((p) => p.id === id);
    // Quem saiu com o grupo não está mais no próprio lugar.
    // De longe não se vê a vila.
    return !!v && !away(economy) && !v.away && regionOf(v).id === regionOf(hero).id;
  };
  // A câmera só acompanha quem o herói pode ver.
  const followed = () => (!inside && selected?.kind === "person" && visible(selected.id) ? selected.id : HERO_ID);
  const diary = () => {
    if (visit ? held() : busy()) return;
    if (building) setBuilding(false);
    economy.unread = 0;
    select(selected?.kind === "diary" ? null : { kind: "diary", id: "diario" });
  };
  const self = () => {
    if (visit ? held() : busy()) return;
    if (building) setBuilding(false);
    select(selected?.kind === "self" ? null : { kind: "self", id: "eu" });
  };
  const nameOf = (id: string) => economy.names?.[id] ?? data.workers.find((w) => w.id === id)!.name;
  /** Quem trocou de ofício ou chegou depois mostra o que faz hoje. */
  const roleOf = (id: string, role: string) => {
    const trades = economy.trades?.[id];
    return trades ? trades.map((t) => t[0]!.toUpperCase() + t.slice(1)).join(" e ") : role;
  };
  /** O que dá para fazer com alguém, e o que ele pensa de você. */
  const bonds = (id: string) => {
    const rules = data.social!;
    const rows: [string, string][] = [];
    const actions: { id: string; label: string }[] = [];
    const relation = economy.person!.relations?.[id];
    const { day } = timeOfDay(world.tick);
    const couple = economy.couples?.find((c) => c.a === id || c.b === id);
    rows.push(["Idade", `${yearsOf(context, economy, id, day)} anos`]);
    const parents = childOf(economy, id)?.parents;
    if (parents) rows.push(["Família", `de ${parents.map((p) => (p === HERO_ACCOUNT ? "você" : nameIn(context, economy, p))).join(" e ")}`]);
    if (economy.kin?.[id]?.kept && isNear(rules, world, hero, id)) actions.push({ id: `kept:${id}`, label: "Pedir a sacola antiga" });
    if (couple) rows.push(["Vida pessoal", `tem um par: ${nameOf(couple.a === id ? couple.b : couple.a)}`]);
    if (economy.society && !data.settlers?.includes(id)) {
      const names = (list: string[]) => list.map(nameOf).join(", ");
      const goal = economy.society.goals[id];
      // Os planos só se contam a quem já é conhecido.
      const close = (relation?.trust ?? 0) >= 8;
      rows.push(["Humor", moodName(moodOf(economy, id, day))]);
      if (goal) rows.push(["Sonho", close ? goalText(context, goal) : "ainda não contou a você"]);
      for (const [label, tie] of [["Amigos", "amizade"], ["Rixas", "rixa"]] as const) {
        const list = tiesOf(economy, id, tie);
        if (list.length) rows.push([label, names(list)]);
      }
      const debts = debtsOf(context, economy, id);
      if (close && debts.length) rows.push(["Deve", debts.join(" · ")]);
    }
    if (!rules.tastes[id]) return { rows, actions };
    rows.push(["Relação", relation ? `${bondName(rules, relation)} · confiança ${relation.trust}` : "Estranho"]);
    if (relation?.memory.length) rows.push(["Lembranças", relation.memory.join(" · ")]);
    if (!isNear(rules, world, hero, id)) return { rows, actions };
    actions.push({ id: `talk:${id}`, label: "Conversar" });
    for (const t of teachable(context, economy, world, id)) actions.push({ id: `teach:${id}/${t.id}`, label: `Ensinar ${t.name}` });
    if (!recruitError(context, ADVENTURE.dungeon!, dungeon(), economy, world, id)) {
      const paid = (economy.person!.relations?.[id]?.trust ?? 0) < rules.friend;
      actions.push({ id: `join:${id}`, label: paid ? `Contratar para explorar (${ADVENTURE.dungeon!.hireCoins})` : "Chamar para explorar" });
    }
    for (const item of rules.gifts) if (data.items[item] && sellersNear(context, economy, item, hero)[0]) actions.push({ id: `gift:${id}/${item}`, label: `Dar ${data.items[item]!.name}` });
    if (canAskOut(rules, economy, id, day)) actions.push({ id: `askout:${id}`, label: "Pedir em namoro" });
    if (canPropose(rules, economy, id, day)) actions.push({ id: `propose:${id}`, label: "Pedir em casamento" });
    if (relation?.married || relation?.dating) actions.push({ id: `part:${id}`, label: relation.married ? "Separar-se" : "Terminar o namoro" });
    if (((relation?.trust ?? 0) >= rules.friend || relation?.married) && heirs(context, economy, world).includes(id)) {
      actions.push({ id: `become:${id}`, label: `Passar a viver como ${nameOf(id)}` });
    }
    return { rows, actions };
  };
  /** A crônica da vila, só com o que o herói viu ou ouviu. */
  const chronicleRows = (): [string, string][] => {
    const { society } = economy;
    if (!society) return [];
    const waiting = unheard(economy);
    return [
      ...(waiting ? [["Novidades na vila", `${waiting === 1 ? "há uma que você ainda não ouviu" : `há ${waiting} que você ainda não ouviu`}: converse com os moradores`] as [string, string]] : []),
      ...society.chronicle.filter((h) => h.known).slice(0, 24).map((h): [string, string] => [`Vila · dia ${h.day}${h.from ? ` · contou ${h.from}` : ""}`, h.text]),
    ];
  };
  /** A ficha do próprio herói. */
  const selfCard = () => {
    const rules = data.person!;
    const person = economy.person!;
    const { day } = timeOfDay(world.tick);
    const origin = rules.origins.find((o) => o.id === person.origin);
    const skills = Object.entries(rules.skills).flatMap(([k, name]) => (person.skills[k] ? [`${name} ${Math.floor(person.skills[k]!)}`] : []));
    const rows: [string, string][] = [
      ["Origem", origin ? `${origin.name} · da família: ${origin.heirloom}` : "ainda não escolhida"],
      ["Idade", `${ageOf(rules, person.born, day)} anos`],
      ["Personalidade", describe(person)],
      ...(person.fears?.length ? [["Medos", person.fears.map((b) => BIOME_NAMES[b as keyof typeof BIOME_NAMES] ?? b).join(" · ")] as [string, string]] : []),
      ...(economy.mortal ? [["Vida única", "Cair já ferido, ou a velhice, encerra esta vida"] as [string, string]] : []),
      ["Atributos", Object.entries(rules.attributes).map(([k, name]) => `${name} ${attribute(person, k)}`).join(" · ")],
      ["Ofícios", skills.join(" · ") || "nenhum ainda: trabalhe num estabelecimento para aprender"],
      [person.hunger ? "Fome" : "Alimentação", person.hunger ? `${person.hunger} dia(s) sem comer` : "alimentado"],
      ["Moedas", String(balanceOf(economy.money, HERO_ACCOUNT))],
      ["Calendário", `${calendar(data.life!, day).season}, dia ${calendar(data.life!, day).dayOfSeason} do ano ${calendar(data.life!, day).year}`],
    ];
    const party = dungeon().party;
    if (party.length) rows.push(["Grupo", party.map((a) => a.name).join(" · ")]);
    const hurt = injuredDays(adventure, day);
    if (hurt) rows.push(["Ferido", `${hurt} dia(s): menos vida e menos força. O tempo e o descanso curam.`]);
    rows.push(["Mochila", `${adventure.provisions ?? 0} de ${foodRoom(economy.atlas)} provisões`]);
    if (relicBonus(ADVENTURE.dungeon!, adventure.dungeon)) rows.push(["Arma", ADVENTURE.dungeon!.relic.name]);
    if (knowsEcho(ADVENTURE.dungeon!, adventure.dungeon)) rows.push(["Magia", "Eco (uma vez por combate)"]);
    for (const t of TECHNIQUES.filter((x) => economy.notes?.includes(x.id))) {
      const learned = economy.techniques?.[t.id];
      const how = !learned ? `anotado; falta um ${t.holder} aprender` : learned.written ? `em livro · ${t.effect}` : active(economy, world, t.id) ? `${nameOf(learned.holder)} sabe · ${t.effect}` : "perdido de novo";
      rows.push([`Saber: ${t.name}`, how]);
    }
    const spouse = spouseOf(economy);
    if (spouse) rows.push(["Casamento", `com ${nameOf(spouse)}`]);
    const children = (economy.children ?? []).filter((c) => c.parents.includes(HERO_ACCOUNT));
    if (children.length) rows.push(["Filhos", children.map((c) => `${c.name} (${c.left ? "partiu" : ageOf(rules, c.born, day)})`).join(" · ")]);
    const own = heroHouse(economy);
    if (own && person.dead) rows.push(["Casa no bairro", "Fica com o cônjuge ou a família"]);
    if (person.dead) {
      rows.unshift(["Fim de uma vida", "Sua história terminou. Escolha quem a continua."]);
      return { id: "eu", title: person.name, subtitle: "Em memória", follow: false, cancel: false, rows, actions: heirs(context, economy, world).map((h) => ({ id: `become:${h}`, label: `Viver como ${nameOf(h)}${childOf(economy, h)?.parents.includes(HERO_ACCOUNT) ? " (família)" : economy.person!.relations?.[h]?.married ? " (cônjuge)" : ""}` })).concat(hasCabin(data, economy) ? [{ id: "again:cabana", label: "Alguém de fora encontra a cabana" }] : []) };
    }
    const actions = [
      { id: "rbag:x", label: "Sacola e equipamento" },
      { id: "life:x", label: "Como viver" },
      { id: "home:ver", label: "Sua casa" },
      ...(economy.rule ? [{ id: "govern:x", label: "Governo da vila" }] : []),
      ...(adventure.provisions ? [{ id: "eat", label: "Comer provisão" }] : []),
      ...party.map((a) => ({ id: `leave:${a.id}`, label: `Dispensar ${a.name}` })),
      ...(person.origin ? [] : rules.origins.map((o) => ({ id: `origin:${o.id}`, label: o.name }))),
      ...(person.points >= rules.step ? Object.entries(rules.attributes).map(([k, name]) => ({ id: `point:${k}`, label: `+ ${name}` })) : []),
      { id: "rename", label: "Mudar nome" },
    ];
    const left = person.points >= rules.step ? ` · ${person.points} pontos` : "";
    return { id: "eu", face: HERO_ID, bars: [["Vida", Math.round((100 * adventure.hp) / (adventure.maxHp ?? ADVENTURE.hero.hp))]] as [string, number][], title: person.name, subtitle: `Você${left}`, follow: false, cancel: false, rows, actions };
  };
  const select = (next: Selection) => {
    const changed = followed() !== (next?.kind === "person" && visible(next.id) ? next.id : HERO_ID);
    selected = next;
    if (selected?.kind !== "person") contemplating = false;
    if (changed) scene.recenter();
  };
  const contemplate = () => {
    if (selected?.kind !== "person" || !visible(selected.id) || building) return;
    contemplating = true;
    hero.path = [];
    scene.recenter();
    hud.hint(touch ? "Toque em Voltar para sair · arraste e use dois dedos" : "Esc volta · P pausa · 1, 2, 4, 8, 6 velocidade · arraste, roda e Q/R movem a câmera");
  };
  const togglePause = () => {
    setPause(clock, "manual", !clock.pauses.includes("manual"));
    if (contemplating) hud.hint(isPaused(clock) ? "Pausado · P continua" : `Tempo em ${clock.speed}x`);
  };
  const setSpeed = (speed: Speed) => {
    clock.speed = speed;
    if (contemplating) hud.hint(`Velocidade ${speed}x${isPaused(clock) ? " (pausado)" : ""}`);
  };
  const setBuilding = (on: boolean) => {
    if (on && contemplating) return;
    building = on;
    lot = null;
    if (on) select(null);
    setPause(clock, "construcao", on);
  };
  const toggleBuild = () => {
    if (busy()) return;
    const { id } = site().blueprint;
    if (!building && id === CABIN && cabinOf(data, economy)) return hud.hint("A cabana já está marcada. Junte lenha e chegue perto para erguê-la.");
    if (!building && !planning() && id === FOUNDING && economy.sites.some((s) => s.blueprint === id && s.state !== "cancelada")) {
      return hud.hint("O abrigo ainda está em obra. Depois dele você abre quarteirões.");
    }
    setBuilding(!building);
  };
  const lotAt = (x: number, y: number) => {
    const hit = scene.pick(x, y);
    if (planning()) {
      const q = hit && quarterAt(land, hit.point);
      return q ? { x: land.x0 + q.x, z: q.z } : null;
    }
    const { w, d } = site().blueprint;
    return hit ? { x: Math.floor(hit.point.x - w / 2 + 0.5), z: Math.floor(hit.point.z - d / 2 + 0.5) } : null;
  };
  const lotError = (at: { x: number; z: number }) => {
    if (planning()) return openError(context, economy, quarterHere(at)!.id);
    const { blueprint, ground, plot } = site();
    return placementError(context, economy, ground, [hero, ...world.villagers.filter((v) => !v.away)], blueprint, at.x, at.z, plot);
  };
  const walkTo = (point: Point) => commandMoveTo(grid, hero, point);
  const cancel = () => {
    const id = selected?.kind === "home" ? lotHouse(economy)?.id : selected?.kind === "site" ? selected.id : null;
    if (!id) return;
    cancelSite(context, economy, world, id);
    autosave();
  };
  /** Uma fatia da viagem: o mundo segue enquanto o herói está fora. */
  const tripStep = () => {
    const trip = atlasOf(economy).trip!;
    const started = Date.now();
    if (waiting(economy.atlas)) return;
    for (let i = 0; i < 600 && trip.left > 0 && !waiting(economy.atlas) && Date.now() - started < 60; i++, trip.left--) stepWorld(grid, game, routines);
    if (waiting(economy.atlas)) return autosave();
    if (trip.left > 0) return;
    const news = arrive(economy, world);
    hud.hint(away(economy) ? `${news} Toque nos prédios e fale com as pessoas.` : news);
    if (!away(economy)) select(null);
    autosave();
  };
  const trip = { economy, world, adventure };
  const act = (id: string) => {
    if (fighting() || dialog !== null || flow.menu !== null || resting !== null) return;
    if (realm.busy || realm.act(id)) return;
    const [what, who] = id.split(":");
    const travelled = travelAction(trip, what!, who!);
    if (travelled) {
      if (travelled.said) hud.hint(travelled.said);
      return autosave();
    }
    if (busy()) return;
    if (what === "rumor") {
      hud.hint(hearRumor(economy, world));
      autosave();
      return;
    }
    if (what === "plan") return toggleBuild();
    if (what === "quarter") {
      const [id, use] = who!.split("/") as [string, string];
      hud.hint(markQuarter(context, economy, world, id, use) ?? "Quarteirão marcado. A mata começa a cair no próximo expediente.");
      return autosave();
    }
    if (what === "house") {
      hud.hint(orderHouse(context, economy, [hero, ...world.villagers.filter((v) => !v.away)], who!) ?? "Casa encomendada. Quando ficar pronta, alguém vem morar nela.");
      hero.path = [];
      return autosave();
    }
    if (what === "shop") {
      const [id, kind] = who!.split("/") as [string, string];
      hud.hint(orderShop(context, economy, [hero, ...world.villagers.filter((v) => !v.away)], id, kind) ?? "Oficina encomendada. Ela será sua.");
      hero.path = [];
      return autosave();
    }
    if (what === "ware") {
      const [place, item] = who!.split("/") as [string, string];
      const problem = buyWare(context, economy, world, hero, place, item);
      hud.hint(problem ?? (item === "cavalo" ? "O cavalo é seu. Corra um pouco e você segue montado." : `${ITEMS[item]!.name[0]!.toUpperCase() + ITEMS[item]!.name.slice(1)} na sacola. O melhor já fica em uso.`));
      return autosave();
    }
    if (what === "quotas") return select({ kind: "quotas", id: who! });
    if (what === "quota") {
      const [side, item, place] = who!.split("/") as [string, string, string];
      // Só quem governa a vila divide o material dela.
      if (side === "0" && !economy.rule) return;
      turnQuota(economy, place, item);
      return autosave();
    }
    if (what === "home") {
      if (who === "ver") return select({ kind: "home", id: HOME });
      if (who === "dormir") return rest();
      if (who === "entrar") return atHome() ? enter(HOME) : walkTo(homeDoor);
      if (who === "ir") return walkTo(homeDoor);
      if (regionOf(hero).id !== "cedro") return hud.hint("Isso se resolve na Vila do Cedro.");
      const problem = who === "obra" ? orderHome(context, economy, world, [hero, ...world.villagers.filter((v) => !v.away)])
        : who === "vender" ? sellHome(context, economy, world) : who === "comprar" ? buyHome(context, economy, world)
        : setRent(context, economy, world, who === "alugar");
      hud.hint(problem ?? { obra: "Terreno seu. O pedreiro começa quando as tábuas chegarem.", vender: "Casa vendida. As moedas são suas.", comprar: "A casa é sua.", alugar: heroHouse(economy)?.deed.tenant ? "Alugada. A renda chega toda semana." : "Casa posta para alugar.", fechar: "A casa é só sua de novo." }[who!] ?? "");
      return autosave();
    }
    if (what === "life") return select({ kind: "life", id: "viver" });
    if (what === "teams") return select({ kind: "teams", id: "equipes" });
    if (what === "orders") return select({ kind: "orders", id: who! });
    if (what === "crown" && who === "x") return select({ kind: "crown", id: "reino" });
    if (what === "foundorder" || what === "joinorder" || what === "order") {
      const before = orderOf(economy, HERO_ID)?.id;
      hud.hint((what === "foundorder" ? foundOrder(context, economy, world, who as OrderKind) : what === "joinorder" ? joinOrder(economy, who!) : orderAct(context, economy, world, who!))
        ?? (what === "foundorder" ? "Fundada! A primeira reunião é em uma semana." : what === "joinorder" ? "Você foi aceito." : who === "sair" ? "Você saiu." : "Está decidido."));
      select({ kind: "orders", id: orderOf(economy, HERO_ID)?.id ?? before ?? "x" });
      return autosave();
    }
    if (what === "proclaim" || what === "form" || what === "crown") {
      const [order, land] = who!.split("/") as [string, string?];
      hud.hint((what === "proclaim" ? proclaim(context, economy, world, order as Form) : what === "form" ? changeForm(economy, world, order as Form) : decide(context, economy, world, order, land))
        ?? (what === "proclaim" ? "Nasceu o Reino do Cedro." : "Está decidido."));
      return autosave();
    }
    if (what === "recruit" || what === "send") {
      hud.hint((what === "recruit" ? hire(context, economy, world) : send(context, economy, world, who!)) ?? (what === "recruit" ? "Contrato assinado." : "A equipe partiu. O Diário conta quando ela voltar."));
      return autosave();
    }
    if (what === "steward" || what === "resume") {
      if (what === "resume") dismissSteward(economy);
      hud.hint(what === "resume" ? "O governo é seu de novo." : appointSteward(context, economy, world, who!) ?? "A vila está em outras mãos. Você está livre.");
      return autosave();
    }
    if (what === "map") return select({ kind: "map", id: "mapa" });
    if (what === "govern") return select({ kind: "rule", id: "governo" });
    if (what === "tax" || what === "stipend" || what === "service" || what === "feast" || what === "run" || what === "judge" || what === "campaign" || what === "law" || what === "build" || what === "pact") {
      if (what === "run") {
        const problem = run(context, economy, world, adventure.quest === "concluida");
        hud.hint(problem ?? "Eleito! Agora a vila é sua responsabilidade.");
        if (!problem) select({ kind: "rule", id: "governo" });
      } else if (what === "tax" && economy.rule) economy.rule.tax = Number(who);
      else if (what === "stipend" && economy.rule) economy.rule.stipend = Number(who);
      else if (what === "service") toggleService(economy, who!);
      else if (what === "law") toggleLaw(economy, who!);
      else if (what === "build") hud.hint(orderWork(economy, who!) ?? "Obra encomendada. O cofre compra o material aos poucos.");
      else if (what === "judge") hud.hint(judge(context, economy, world, who!) ?? "Está julgado.");
      else if (what === "campaign") hud.hint(campaign(context, economy, world) ?? "Você pagou uma rodada e ouviu o povo.");
      else if (what === "pact") hud.hint(signPact(economy, world, context.data.money.treasury, who!) ?? "Acordo assinado.");
      else if (what === "feast") hud.hint(feast(context, economy, world) ?? "Há música na estalagem até tarde.");
      return autosave();
    }
    if (what === "year") return rest(28);
    if (what === "book") {
      hud.hint(writeBook(economy, world, who!, "estalagem") ?? "O livro fica guardado na estalagem.");
      return autosave();
    }
    if (what === "teach") {
      const [person, technique] = who!.split("/");
      if (teach(context, economy, world, person!, technique!)) hud.hint(`${nameOf(person!)} aprendeu ${techniqueOf(technique!).name}.`);
      return autosave();
    }
    if (what === "neighbor") {
      const line = answer(context, economy, world, who as Answer);
      if (line) hud.hint(`${nameOf(NEIGHBOR)}: “${line}”`);
      if (who !== "fica") select(null);
      return autosave();
    }
    if (what === "opendoor") {
      openDoor(economy, world);
      hud.hint("Sua porta está aberta para quem passar.");
      return autosave();
    }
    if (what === "again") {
      const at = startAgain(context, economy, world);
      if (at) {
        Object.assign(hero, { x: at.x, z: at.z, path: [], moving: false });
        game.heroPrev = { ...at };
        scene.recenter();
        select(null);
        dressFamily(economy);
        hud.hint(`${economy.person!.name} encontra uma cabana vazia na mata e resolve ficar.`);
      }
      return autosave();
    }
    const coming = SETTLERS.filter((p) => !visible(p.id) && world.villagers.some((v) => v.id === p.id && v.away));
    if (what === "invite" && inviteSettlers(context, economy, world, SETTLER_COINS, SETTLER_PLACE_COINS)) {
      hud.hint(`${coming.map((p) => p.name).join(" e ")} ${coming.length > 1 ? "chegaram" : "chegou"} ao Vau.`);
    } else if (what === "appoint" && appoint(context, economy, world, who!)) {
      hud.hint(`${personName(who!)} agora governa o Vau.`);
    } else if (what === "road" && orderRoad(economy)) {
      hud.hint("Ordem dada: calçar a estrada.");
    } else if (what === "delegate" && delegate(economy)) {
      hud.hint(economy.mayor!.plan ? `${personName(economy.mayor!.id)} decide as obras a partir de amanhã, com o que houver no tesouro.` : "O crescimento do Vau volta para as suas mãos.");
    } else if (what === "deposit" && deposit(context, economy, world, HERO_ACCOUNT, Number(who))) {
      hud.hint("Moedas depositadas no tesouro do Vau.");
    } else if (what === "sleep") return rest();
    else if (what === "work") {
      const problem = startWork(context, economy, world, hero, who!);
      hud.hint(problem ?? "Mãos à obra. Andar interrompe.");
      hero.path = [];
      return;
    } else if (what === "stop") return stopWork(economy);
    else if (what === "talk") {
      const line = chat(context, economy, world, who!);
      // Só quem é amigo conta o que ouviu dos velhos.
      const tale = (economy.person!.relations?.[who!]?.trust ?? 0) >= data.social!.friend
        ? hearTale(ADVENTURE.dungeon!, dungeon(), economy, world.tick, nameOf(who!))
        : null;
      hud.hint(`${nameOf(who!)}: “${tale ?? line}”`);
    } else if (what === "buyplace") {
      hud.hint(buyPlace(context, economy, world, who!, HERO_ACCOUNT) ?? "O negócio agora é seu. O lucro cai na sua conta à noite.");
    } else if (what === "take") {
      hud.hint(takeProvision(context, economy, adventure, world, who!) ?? "Um pão na mochila. Coma pela ficha do herói (K).");
    } else if (what === "eat") {
      hud.hint(eatProvision(economy, adventure, world, adventure.maxHp ?? ADVENTURE.hero.hp) ?? "Você come e recupera o fôlego.");
    }
    else if (what === "gift") {
      const [person, item] = who!.split("/");
      hud.hint(`${nameOf(person!)}: “${give(context, economy, world, hero, person!, item!)}”`);
    } else if (what === "askout") hud.hint(`${nameOf(who!)}: “${askOut(context, economy, world, who!)}”`);
    else if (what === "propose") hud.hint(`${nameOf(who!)}: “${propose(context, economy, world, who!)}”`);
    else if (what === "part") hud.hint(`${nameOf(who!)}: “${separate(economy, world, who!)}”`);
    else if (what === "kept") hud.hint(takeKept(economy, who!) ? `${nameOf(who!)} devolve o que guardou.` : "Não há nada guardado.");
    else if (what === "week") return rest(7);
    else if (what === "years") return rest(140);
    else if (what === "join") {
      const problem = recruit(context, ADVENTURE.dungeon!, dungeon(), economy, world, who!);
      hud.hint(problem ?? `${nameOf(who!)} vai com você.`);
      if (!problem) select(null);
    } else if (what === "leave") {
      dismiss(dungeon(), world, who!, regionOf(hero).id === "arquivo" ? GATE_ACCESS : { x: hero.x, z: hero.z });
      hud.hint(`${nameOf(who!)} voltou para casa.`);
    }
    else if (what === "become") {
      const at = becomeSomeone(context, economy, world, hero, who!);
      if (at) {
        Object.assign(hero, { x: at.x, z: at.z, path: [], moving: false });
        game.heroPrev = { ...at };
        scene.recenter();
        select(null);
        dressFamily(economy);
        hud.hint(`Agora você vive como ${economy.person!.name}.`);
        autosave();
      }
    }
    else if (what === "rename") {
      const { names } = data.person!;
      economy.person!.name = names[(names.indexOf(economy.person!.name) + 1) % names.length]!;
    } else if (what === "origin" && chooseOrigin(data.person!, economy, world, who!)) {
      hud.hint("Essa é a sua história.");
    } else if (what === "point" && spendPoint(data.person!, economy.person!, who!)) {
      // Só muda a ficha.
    }
    else return;
    autosave();
  };
  /** O que dá para fazer na ficha do abrigo. */
  const townActions = () => {
    const gov = data.government!;
    const list: { id: string; label: string }[] = [];
    if (canInvite(context, economy, world)) list.push({ id: "invite", label: "Chamar colonos" });
    if (regionOf(hero).id === "vau") list.push({ id: "plan", label: "Abrir quarteirão" });
    for (const c of gov.candidates) {
      if (economy.mayor?.id !== c.id) list.push({ id: `appoint:${c.id}`, label: `${economy.mayor ? "Trocar por" : "Nomear"} ${c.name}` });
    }
    if (economy.mayor && !economy.mayor.order) list.push({ id: "road", label: "Mandar calçar a estrada" });
    if (economy.mayor) list.push({ id: "delegate", label: economy.mayor.plan ? "Voltar a decidir as obras" : "Deixar o prefeito decidir as obras" });
    const mine = balanceOf(economy.money, HERO_ACCOUNT);
    if (mine > 0) list.push({ id: `deposit:${Math.min(gov.deposit, mine)}`, label: `Depositar ${Math.min(gov.deposit, mine)} moedas` });
    if (mine >= 50) list.push({ id: "deposit:50", label: "Depositar 50 moedas" });
    list.push({ id: "quotas:1/", label: "Dividir os materiais" });
    return list;
  };
  /** O que se vê no abrigo; sem prefeito, também a reputação dos candidatos. */
  const cardRows = (): [string, string][] => [
    ...townRows(context, economy),
    ["Quarteirões", `${economy.quarters?.length ?? 0} de ${land.quarters.length}`],
    ...(economy.mayor ? [] : data.government!.candidates.map((c): [string, string] => [c.name, c.reputation])),
  ];
  const zoomTo = (zoom: number) => scene.setZoom(zoom);
  /** Sai do modo atual; depois fecha a ficha. */
  const exitMode = () => {
    if (building) setBuilding(false);
    else if (contemplating) contemplating = false;
    else if (hud.closeMenu()) return;
    else if (selected) select(null);
    else hud.openMenu();
  };
  const openSaves = () => {
    if (fighting() || dialog) return;
    if (building) setBuilding(false);
    void flow.showMenu(false);
  };
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) return await document.exitFullscreen();
      await document.documentElement.requestFullscreen();
      // Só alguns navegadores permitem travar a orientação.
      await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("portrait");
    } catch {
      // Sem suporte: o jogo segue na janela normal.
    }
  };

  const regionMaps = Object.fromEntries((["cedro", "vau"] as const).map((id) => {
    const { ground, trees, buildings } = id === "cedro" ? village : valley;
    return [id, { id, ground, trees, buildings }];
  })) as Partial<Record<string, MiniMap>>;
  const hud = createHud(document.querySelector<HTMLElement>("#hud")!, people.map((p) => ({ ...p, color: assets.color(p.id) })), {
    portrait: (id, canvas) => drawFace(id, canvas),
    zoomIn: () => zoomTo(scene.zoom * 1.25),
    zoomOut: () => zoomTo(scene.zoom / 1.25),
    zoomReset: () => zoomTo(1),
    recenter: () => scene.recenter(),
    minimap: () => minimap.toggle(),
    togglePause,
    nextSpeed: () => setSpeed(SPEEDS[(SPEEDS.indexOf(clock.speed) + 1) % SPEEDS.length]!),
    open: openSaves,
    select: (id) => {
      // Longe da vila não há moradores a escolher, só a ficha a fechar.
      if (id === null && visit) return select(null);
      if (busy()) return;
      if (building) setBuilding(false);
      select(id ? { kind: "person", id } : null);
    },
    contemplate,
    build: toggleBuild,
    cancelSite: cancel,
    act,
    diary,
    self,
    worldMap: () => {
      if (!held() && !building) realm.openMap();
    },
    exitMode,
    fullscreen: () => void fullscreen(),
    sound: () => hud.hint(`Som: ${MODE_NAMES[cycleSound()].toLowerCase()}.`),
  });
  const input = createInput(canvas, {
    click(x, y, finger) {
      if (visit) {
        if (!held()) clickVisit(x, y);
        return;
      }
      if (contemplating || busy()) return;
      if (building) {
        const at = lotAt(x, y);
        // Com o dedo, o primeiro toque mostra o lote; o segundo no mesmo lugar confirma.
        if (finger && at && (lot?.x !== at.x || lot.z !== at.z)) {
          lot = at;
          return;
        }
        if (planning()) {
          const q = at && quarterHere(at);
          if (!q) return;
          setBuilding(false);
          return select({ kind: "quarter", id: q.id });
        }
        const { blueprint, ground, plot } = site();
        const shared = blueprint.id === FOUNDING && !!housemate(economy);
        const error = at && ((shared ? shelterError(data, economy) : null) ?? orderBuilding(context, economy, ground, world, hero, blueprint, at.x, at.z, plot));
        if (error) hud.hint(error);
        if (at && !error) {
          const ordered = economy.sites[economy.sites.length - 1]!;
          if (shared) hewShelter(data, economy, world, ordered);
          setBuilding(false);
          select({ kind: "site", id: ordered.id });
          autosave();
        }
        return;
      }
      const person = scene.pickActor(x, y);
      if (person === creature.id) return walkTo(creature.at);
      // Sentinelas não são moradores: tocar nelas é ir até elas.
      const guardian = guardiansNow(ADVENTURE.dungeon!, adventure.dungeon).find((g) => g.id === person);
      if (guardian) return walkTo(guardian.at);
      if (person && dungeon().party.some((a) => a.id === person)) return select({ kind: "self", id: "eu" });
      if (person && person !== HERO_ID) return select({ kind: "person", id: person });
      const hit = scene.pick(x, y);
      if (!hit) return;
      const built = economy.sites.find((s) => s.id === hit.buildingId);
      // Oficina pronta é estabelecimento, não obra.
      const shop = built?.state === "pronta" ? data.places.find((p) => p.type === built.blueprint && p.x === built.x && p.z === built.z) : undefined;
      const target = shop ? undefined : built;
      const place = shop ?? data.places.find((p) => p.id === hit.buildingId);
      const house = village.buildings.find((b) => b.id === hit.buildingId);
      const own = data.homeLot!.lot, onLot = hit.point.x >= own.x && hit.point.x < own.x + 3 && hit.point.z >= own.z && hit.point.z < own.z + 3;
      if (target?.deed || onLot) {
        select({ kind: "home", id: HOME });
        return walkTo(homeDoor);
      }
      if (target) select(target.quarter ? { kind: "quarter", id: target.quarter } : { kind: "site", id: target.id });
      else if (place) select({ kind: "place", id: place.id });
      else if (regionOf(hit.point).id === "vau" && quarterState(economy, quarterAt(land, hit.point)?.id ?? "")) select({ kind: "quarter", id: quarterAt(land, hit.point)!.id });
      else select(null); // andar no chão devolve a câmera ao herói
      if (house && !place && !target) hud.hint(house.name);
      walkTo(target ? siteAccess(data, target) : place ? place.access : house ? doorCell(house) : hit.point);
    },
    pinch(factor) {
      if (!fighting()) zoomTo(scene.zoom * factor);
    },
    hover(x, y) {
      if (building) lot = lotAt(x, y);
    },
    drag: (dx, dy) => {
      if (!fighting()) scene.pan(dx, dy);
    },
    wheel: (deltaY) => {
      if (!fighting()) zoomTo(scene.zoom * Math.exp(-deltaY * 0.0015));
    },
    recenter: () => {
      if (!fighting()) scene.recenter();
    },
    key(code) {
      if (flow.menu) {
        if (code === "Escape" && !flow.menu.atStart) closeSaves();
        else if (code === "KeyG" && !flow.menu.atStart) void flow.save("manual");
        return;
      }
      if (code === "KeyG") return void flow.save("manual");
      if (code === "KeyK") return self();
      if (code === "KeyN") return minimap.toggle();
      // Na conversa, só os comandos dela valem; a luta tem as suas próprias teclas.
      if (fighting()) return;
      if (dialog) {
        if (code === "Escape") choose("fechar");
        else if (code === "KeyE" || code === "Enter") choose(dialog.choices[0]![0]);
        return;
      }
      if (code === "KeyE") return interact();
      if (code === "KeyM") return held() || building ? undefined : realm.openMap();
      if (code === "KeyP") togglePause();
      else if (code === "KeyC") contemplate();
      else if (code === "KeyJ") diary();
      else if (code === "KeyB") toggleBuild();
      else if (code === "Digit1" || code === "Numpad1") setSpeed(1);
      else if (code === "Digit2" || code === "Numpad2") setSpeed(2);
      else if (code === "Digit4" || code === "Numpad4") setSpeed(4);
      else if (code === "Digit8" || code === "Numpad8") setSpeed(8);
      else if (code === "Digit6" || code === "Numpad6") setSpeed(16);
      else if (code === "Escape") exitMode();
    },
  });
  const savesHud = createSavesHud(document.querySelector<HTMLElement>("#hud")!, {
    close: closeSaves,
    save: () => void flow.save("manual"),
    load: (slot) => void flow.load(slot),
    newGame: direct ? flow.newGame : () => void toTitle(),
    exportSlot: (slot) => void flow.exportSlot(slot),
    importFile: (file) => void flow.importFile(file),
  });
  if (direct) flow.start();
  else void toTitle();
  window.addEventListener("resize", () => scene.resize());
  // Virar o celular reajusta o enquadramento.
  window.matchMedia("(orientation: portrait)").addEventListener("change", () => {
    if (touch && !fighting()) scene.setZoom(touchZoom());
  });

  const minimap = createMinimap(document.querySelector<HTMLElement>("#hud")!, (p) => {
    if (!held()) scene.lookAt({ x: p.x + regionOf(hero).x0, z: p.z });
  });
  const adventureHud = createAdventureHud(document.querySelector<HTMLElement>("#hud")!, { interact, choose });

  const missionText = (): string | null => {
    if (adventure.quest === "disponivel" || adventure.quest === "concluida") return null;
    if (adventure.quest === "com_item") return `${quest.name}: leve a sacola de volta`;
    return `${quest.name}: ${adventure.creatureAlive ? "busque a sacola além da ponte" : "pegue a sacola na trilha"}`;
  };
  const adventureView = (): AdventureView => {
    const what = building || contemplating || busy() ? null : nearby();
    return {
      hp: adventure.hp, maxHp: adventure.maxHp ?? ADVENTURE.hero.hp, bandages: adventure.bandages, coins: balanceOf(economy.money, HERO_ACCOUNT),
      mission: missionText(),
      prompt: inside
        ? held() || selected ? null : beside() ? `${touch ? "" : "E · "}Falar com ${personName(beside()!.id)}` : within()?.spot ? `${touch ? "" : "E · "}${within()!.spot!.name}` : null
        : visit
        ? !held() && realm.at() && realm.near() ? `${touch ? "" : "E · "}${realm.near()!.boss ? `Enfrentar ${realm.near()!.boss!.creature.name}` : realm.near()!.find!.kind === "bau" ? "Abrir o baú" : "Colher"}`
        : held() || !within() || (selected?.kind === "spot" && within()!.spot?.id === selected.id) ? null : `${touch ? "" : "E · "}${within()!.folk ? `Falar com ${within()!.folk!.name}` : within()!.spot!.name}`
        : !building && !contemplating && !busy() && delve()
        ? `${touch ? "" : "E · "}${delve()!.label}`
        : !building && !contemplating && !busy() && doorway()
        ? `${touch ? "" : "E · "}${INTERIORS[doorway()!.id]!.invite}`
        : what
        ? `${touch ? "" : "E · "}${what.kind === "item" ? "Pegar a sacola" : `Falar com ${personName(what.person)}`}`
        : !building && !contemplating && !busy() && road()
          ? `${touch ? "" : "E · "}Viajar para ${road()!.name} (${TRAVEL_HOURS} h)`
          : !building && !contemplating && !busy() && atLot()
          ? selected?.kind === "home" ? null : `${touch ? "" : "E · "}${lotHouse(economy) ? "Ver a casa" : "Ver o terreno à venda"}`
          : !building && !contemplating && !busy() && helping()
          ? chorePrompt()
          : !building && !contemplating && !busy() && listener(context, economy, world, hero)
            ? `${touch ? "" : "E · "}Conversar com ${personName(listener(context, economy, world, hero)!)}`
            : !building && !contemplating && !busy()
              ? chorePrompt() : null,
      dialog,
    };
  };

  /** Pessoas e criatura a desenhar; em combate, em posições automáticas lado a lado. */
  const cast = (): PersonState[] => {
    const people = personStates(game);
    const me = people.find((p) => p.id === HERO_ID)!;
    const still = { moving: false, travelled: 0, working: false, resting: false, carrying: null };
    if (inside) {
      const body = (id: string, b: Visit["hero"], working = false): PersonState => ({ ...still, id, position: far(b), dirX: b.dirX, dirZ: b.dirZ, moving: b.moving, travelled: b.travelled, working });
      // Quem dorme está no quarto, de porta trancada.
      return [body(HERO_ID, inside.hero), ...inside.guests.filter((g) => !(g.settled && g.kind === "cama")).map((g) => body(g.id, g.body, g.settled && g.kind === "cozinha"))];
    }
    if (visit) {
      const state = (id: string, b: Visit["hero"]): PersonState => ({ ...still, id, position: far(b), dirX: b.dirX, dirZ: b.dirZ, moving: b.moving, travelled: b.travelled });
      const lead = state(HERO_ID, visit.hero);
      const allies = followers(visit.map.grid, dungeon(), visit.hero).map((ally) => ({ ...lead, id: ally.id, position: far(ally.position) }));
      const boss = realm.boss();
      const beast: PersonState[] = boss ? [{ ...still, id: `bicho:${boss.creature.id}`, position: far(boss.at), dirX: visit.hero.x - boss.at.x, dirZ: visit.hero.z - boss.at.z }] : [];
      return [lead, ...allies, ...beast, ...visit.folk.map((w) => state(w.id, w.body))];
    }
    for (const ally of followers(grid, dungeon(), { ...me.position, dirX: me.dirX, dirZ: me.dirZ })) {
      people.push({ ...still, id: ally.id, position: ally.position, dirX: me.dirX, dirZ: me.dirZ, moving: me.moving, travelled: me.travelled });
    }
    const enemy = foeOf(ADVENTURE, adventure.encounter);
    for (const g of guardiansNow(ADVENTURE.dungeon!, adventure.dungeon)) {
      if (!dungeon().defeated.includes(g.id) && enemy.id !== g.id) people.push({ ...still, id: g.id, position: { ...g.at }, dirX: 0, dirZ: 1 });
    }
    if (!fighting() && !adventure.creatureAlive) return people;
    const toHero = { x: me.position.x - enemy.at.x, z: me.position.z - enemy.at.z };
    const foe: PersonState = {
      id: enemy.id, position: { ...enemy.at }, dirX: toHero.x, dirZ: toHero.z,
      moving: false, travelled: 0, working: false, resting: false, carrying: null,
    };
    return fighting() || enemy.id === creature.id ? [...people, foe] : people;
  };

  /** De 0 a 1: o tronco no chão no dia da queda, o toco à espera de muda, e a muda até virar árvore. */
  const regrown = (tree: { day?: number; planted?: number }) => {
    const { day } = timeOfDay(world.tick);
    if (tree.planted === undefined) return tree.day === day ? 0 : 0.01;
    return Math.min(1, 0.21 + (0.79 * Math.max(0, day - tree.planted)) / data.wood.regrowDays);
  };

  let previous = performance.now();
  // Sem compensar o tempo em que a aba ficou oculta.
  document.addEventListener("visibilitychange", () => {
    setPause(clock, "oculta", document.hidden);
    previous = performance.now();
    if (document.hidden) autosave();
  });

  const card = (): HudState["card"] => {
    if (visit && !inside) {
      const spot = selected?.kind === "spot" ? visit.map.spots.find((s) => s.id === selected!.id) : undefined;
      if (spot) return realm.at() ? realm.spotCard(spot) : placeCard(trip, spot);
      if (selected?.kind === "bag") return realm.bagCard();
      // Longe, a ficha do herói é só para ler: o que ela faz pede a vila.
      if (selected?.kind === "self") return { ...selfCard()!, actions: [{ id: "rbag:x", label: "Sacola e equipamento" }] };
      if (selected?.kind !== "diary") return null;
    } else if (away(economy) || selected?.kind === "map") return mapCard(trip);
    if (selected?.kind === "bag") return realm.bagCard();
    if (selected?.kind === "rule") return ruleCard(data, economy, world) ?? (selected = null);
    if (selected?.kind === "home") return homeCard(context, economy, world, { near: atHome(), beside: atLot(), here: regionOf(hero).id === "cedro", inside: !!inside });
    if (selected?.kind === "life") return lifeCard(context, economy, world);
    if (selected?.kind === "teams") return teamsCard(context, economy, world);
    if (selected?.kind === "orders") return ordersCard(context, economy, world, selected.id);
    if (selected?.kind === "crown") return crownCard(context, economy, world);
    if (selected?.kind === "quotas") return quotaCard(context, economy, selected.id);
    if (selected?.kind === "self") return selfCard();
    if (!selected) return null;
    const { kind, id } = selected;
    if (kind === "place" && id === RANCH) {
      const { home } = economy, stock = economy.stock[RANCH]!, room = data.places.find((p) => p.id === RANCH)!.capacity;
      const ripe = home!.garden.filter((p) => p.stage === "maduro").length, cabin = cabinOf(data, economy);
      return {
        id, title: "Seu rancho", subtitle: "Vive-se do que se faz", follow: false, cancel: false,
        rows: [
          ["Guardado", Object.keys(room).map((item) => `${data.items[item]!.plural} ${stock[item] ?? 0}/${room[item]}`).join(" · ")],
          ["Cabana", !cabin ? `marque o lugar com ${touch ? "Construir, no Menu" : "B"}` : cabin.state === "pronta" ? "de pé" : `em obra, ${Math.floor((100 * cabin.progress) / (plan(CABIN).seconds * 10))}%`],
          ["Horta", !hasCabin(data, economy) ? "depois da cabana" : ripe ? `${ripe} canteiro(s) no ponto` : home!.garden.some((p) => p.stage === "semeado") ? "crescendo" : "por plantar"],
          ["Riacho", home!.fish <= data.home!.lake.rest ? "quase sem peixe: deixe descansar" : home!.fish * 2 < data.home!.lake.full ? "pouco peixe" : "com bastante peixe"],
          ["Caça", !hasCabin(data, economy) ? "depois da cabana" : huntNote()],
          ["Manto", home!.cloak ? "de peles: poupa uma tora por noite de inverno" : `${stock[data.home!.hide] ?? 0} de ${data.home!.cloak} peles para costurar`],
          ["Vizinhança", solitude(context, economy)],
          ["Noites aqui", String(home!.nights)],
          ...home!.past.map((p): [string, string] => [`Aqui viveu ${p.name}`, lifeText(p)]),
          ["No inverno", `${hasCabin(data, economy) ? data.home!.warm : data.home!.exposed} tora(s) por noite para não passar frio`],
        ],
        actions: [
          ...(atRanch() ? [{ id: "sleep", label: "Dormir até amanhã" }, { id: "week", label: "Descansar uma semana" }] : []),
          ...(home!.alone && !isFounded(economy) ? [{ id: "opendoor", label: "Aceitar visitas" }] : []),
        ],
      };
    }
    if (kind === "place") {
      const actions = id === "estalagem" && atInn() ? [{ id: "sleep", label: "Dormir até amanhã" }, { id: "rumor", label: "Ouvir viajantes" }, { id: "map", label: "Mapa e viagens" }, { id: "week", label: "Descansar uma semana" }, { id: "year", label: "Descansar um ano" }, { id: "years", label: "Descansar cinco anos" }] : [];
      if (id === "estalagem" && atInn()) {
        for (const t of TECHNIQUES) {
          if (active(economy, world, t.id) && !economy.techniques![t.id]!.written) actions.push({ id: `book:${t.id}`, label: `Escrever num livro ${t.name} (${BOOK_PRICE})` });
        }
      }
      if (id === "estalagem") {
        if (economy.rule) actions.push({ id: "govern:x", label: "Governo da vila" });
        else if (atInn()) actions.push({ id: "run:x", label: `Candidatar-se a prefeito (apoios ${supportOf(context, economy, world, adventure.quest === "concluida")}/${RULE.support})` });
      }
      const report = placeReport(data, economy, world, id);
      for (const w of waresAt(context, economy, id)) actions.push({ id: `ware:${id}/${w.item}`, label: `Comprar ${ITEMS[w.item]!.name} (${w.price})` });
      const { society } = economy;
      if (society && economy.owners[id] !== HERO_ACCOUNT && (society.sale[id] !== undefined || society.closed[id] !== undefined)) {
        const price = placePrice(context, economy, id, timeOfDay(world.tick).day);
        report.rows.unshift(["À venda", `${price} moedas, com o caixa e o estoque`]);
        const at = data.places.find((p) => p.id === id)!.access;
        if (Math.hypot(hero.x - at.x, hero.z - at.z) <= 3) actions.push({ id: `buyplace:${id}`, label: `Comprar o negócio (${price})` });
      }
      if (society?.closed[id] !== undefined) report.rows.unshift(["Fechado", `desde o dia ${society.closed[id]}`]);
      const doing = economy.person?.work;
      if (doing?.place === id) {
        const recipe = data.recipes.find((r) => r.id === doing.recipe)!;
        report.rows.unshift(["Você", `${recipe.name}: ${Math.floor((100 * doing.progress) / (recipe.seconds * 10))}%`]);
        actions.push({ id: "stop", label: "Parar" });
      } else if (typeof workOffer(context, economy, world, hero, id) !== "string") actions.push({ id: `work:${id}`, label: "Trabalhar aqui" });
      const at = data.places.find((p) => p.id === id)!.access;
      if (Math.hypot(hero.x - at.x, hero.z - at.z) <= 2 && (economy.stock[id]?.[data.money.meal!] ?? 0) > 0) {
        actions.push({ id: `take:${id}`, label: `Levar provisão (${provisionPrice(context, id)} moedas)` });
      }
      return { id, ...report, follow: false, cancel: false, actions };
    }
    if (kind === "quarter") {
      const free = !openError(context, economy, id) && regionOf(hero).id === "vau";
      const uses = free ? land.uses.map((u) => ({ ...u, error: useError(context, economy, id, u.id) })) : [];
      const refused = uses.filter((u) => u.error);
      const lots = quarterState(economy, id)?.use === "moradia" && quarterState(economy, id)!.phase === "pronto";
      const kinds = quarterState(economy, id)?.use === "oficios" ? land.shops.map((k) => ({ id: k, name: plan(k).name, error: shopError(context, economy, id, k) })) : [];
      const noShop = kinds.find((k) => k.error?.startsWith("Faltam"));
      const noHouse = lots ? houseError(context, economy, id) : null;
      return {
        id, title: quarterOf(context, id).name, subtitle: "Quarteirão do Vau", follow: false, cancel: false,
        rows: [...quarterRows(context, economy, id), ...refused.map((u): [string, string] => [u.name, u.error!]), ...(noHouse ? [["Nova casa", noHouse] as [string, string]] : []), ...(noShop ? [[noShop.name, noShop.error!] as [string, string]] : [])],
        actions: uses.filter((u) => !u.error).map((u) => ({ id: `quarter:${id}/${u.id}`, label: `${u.name} (${quarterCost(context, id, u.id)})` })).concat(lots && !noHouse ? [{ id: `house:${id}`, label: `Erguer uma casa (${houseCost(context)})` }] : [], kinds.filter((k) => !k.error).map((k) => ({ id: `shop:${id}/${k.id}`, label: `Abrir ${k.name.toLowerCase()} (${shopCost(context, k.id)})` }))),
      };
    }
    if (kind === "site") {
      const found = economy.sites.find((s) => s.id === id);
      if (!found) return (selected = null);
      const report = siteReport(data, economy, world, id);
      const town = found.blueprint === FOUNDING && found.state === "pronta";
      // O que o prefeito encomenda não é do jogador cancelar.
      const mine = !found.byHand && (found.payer === undefined || found.payer === HERO_ACCOUNT);
      return {
        id, ...report, follow: false, cancel: mine && found.state === "obra",
        ...(town ? { rows: cardRows(), actions: townActions() } : {}),
        ...(found.blueprint === CABIN && found.state === "pronta" && economy.home!.past.length
          ? { rows: [...report.rows, ...economy.home!.past.map((p): [string, string] => [`Aqui viveu ${p.name}`, lifeText(p)])] } : {}),
      };
    }
    if (kind === "diary") {
      const town = sideOf(grid, hero) === 0 && economy.town;
      return {
        id, title: "O que você sabe", subtitle: "", follow: false, cancel: false,
        rows: [
          ...(town ? [[`Vau, como você viu no ${gameTime(town.tick)}`, town.rows.map(([k, v]) => `${k}: ${v}`).join(" · ")] as [string, string]] : []),
          ...chronicleRows(),
          ...(economy.journal ?? []).map((n): [string, string] => [`${n.source} · ${gameTime(n.tick)}`, n.text]),
          ...(economy.journal?.length || town || chronicleRows().length ? [] : [["Ainda nada", "Cartas e conversas aparecem aqui."] as [string, string]]),
        ],
      };
    }
    const guest = passing(id);
    if (guest) {
      const near = Math.hypot(hero.x - guest.x, hero.z - guest.z) <= 2.5 && !guest.inside;
      const names = (list: string[]) => amounts(data, list.reduce<Record<string, number>>((sum, item) => ({ ...sum, [item]: (sum[item] ?? 0) + 1 }), {}));
      return {
        id, title: guest.name, subtitle: `${travelerRole(data.travel!, guest)} de passagem`, follow: !guest.inside, cancel: false,
        rows: [
          ["Fazendo", guest.inside ? "Dormindo na estalagem" : travelerText(guest)],
          ["Procura", guest.list.length ? names(guest.list) : "nada nas lojas"],
          ["Levou", guest.bought.length ? names(guest.bought) : "nada ainda"],
          ["Opinião", guest.content > 0 ? "Está gostando da vila" : guest.content < 0 ? "Mal atendido" : "Ainda não sabe"],
          ["Chegou", `dia ${guest.since}`],
        ],
        actions: near ? [{ id: "rumor", label: "Pedir notícias" }] : [],
      };
    }
    const person = people.find((p) => p.id === id);
    if (!person) return null;
    if (visitor(economy)?.id === id && visible(id)) {
      const v = world.villagers.find((o) => o.id === id)!, near = Math.hypot(hero.x - v.x, hero.z - v.z) <= 2.5;
      return {
        id, title: nameOf(id), subtitle: "De passagem", follow: true, cancel: false,
        rows: [
          ["Fazendo", taskText(routines.find((r) => r.id === id)!, v)],
          ["O que quer", near ? "“Vi a fumaça da cabana. Dizem que aqui não falta comida. Posso ficar?”" : "Chegue perto para conversar"],
          ["Se ficar", "come do rancho, pesca, e pode erguer um abrigo com você"],
        ],
        actions: near ? [{ id: "neighbor:fica", label: "Pode ficar" }, { id: "neighbor:hojenao", label: "Hoje não" }, { id: "neighbor:so", label: "Prefiro viver só" }] : [],
      };
    }
    if (!visible(id)) {
      const memory = economy.seen?.[id];
      return {
        id, title: nameOf(id), subtitle: roleOf(id, person.role), follow: false, cancel: false,
        rows: [
          [economy.society?.moved.includes(id) ? "Foi embora" : economy.gone?.includes(id) ? "Em memória" : "Longe daqui", memory ? `Visto pela última vez no ${gameTime(memory.tick)}` : "Você ainda não viu"],
          ...(memory?.rows ?? []),
        ],
      };
    }
    const villager = world.villagers.find((v) => v.id === id)!;
    const job = economy.jobs.find((j) => j.worker === id);
    const bond = bonds(id);
    const moving = villager.activity === "andando" || villager.activity === "esperando";
    return {
      id,
      title: nameOf(id),
      subtitle: roleOf(id, person.role),
      follow: true,
      cancel: false,
      face: id,
      bars: [["Humor", moodOf(economy, id, timeOfDay(world.tick).day)], ["Amizade", Math.round(economy.person?.relations?.[id]?.trust ?? 0)]],
      rows: [
        ["Fazendo", taskText(routines.find((r) => r.id === id)!, villager)],
        ["Indo para", !moving ? "—" : job ? destinationName(data, economy, job) : "rotina do dia"],
        ["Carregando", amounts(data, economy.cargo[id] ?? {})],
        ...personReport(data, economy, id),
        ...bond.rows,
      ],
      actions: bond.actions,
    };
  };

  /** Marca o que a ficha mostra antes de "Ver mais". */
  const withBrief = (found: HudState["card"]): HudState["card"] => {
    const brief = found && selected && !(away(economy) && !visit) ? BRIEF[passing(selected.id) ? "traveler" : selected.kind] : undefined;
    return found && brief && found.rows.some(([label]) => brief.includes(label)) ? { ...found, brief } : found;
  };

  const plotLooks = (): FrameView["plots"] =>
    [
      // Antes do povoado não há roça de ninguém no Vau.
      ...Object.entries(economy.fields ?? {}).filter(([id]) => id !== "roca_vau" || isFounded(economy)).flatMap(([id, plots]) => plots.map((p, n) => ({ ...p, ...plotAt(data, id, n) }))),
      ...(hasCabin(data, economy) ? economy.home!.garden.map((p, n) => ({ ...p, ...gardenSpot(data.home!, n), bed: true })) : []),
    ].map((p) => ({
      x: p.x, z: p.z,
      look: p.stage === "restolho" ? "restolho" : p.stage === "lavrado" ? "lavrada" : p.stage === "maduro" ? ("bed" in p ? "horta" : "madura") : p.grown * 3 < data.crop!.days ? "broto" : "verde",
    }));

  const herd = createHerd(HERD, 7);
  let herdTick = world.tick;
  /** Os bichos acompanham o relógio da vila; num salto grande, só os últimos passos contam. */
  /** O cavalo do herói, debaixo dele enquanto monta. */
  const beastLooks = (): FrameView["beasts"] => {
    const looks = wildLooks();
    if (visit || !isRiding(hero)) return looks;
    const me = personStates(game).find((p) => p.id === HERO_ID)!;
    return [...looks, { id: "montaria", kind: "cavalo", x: me.position.x, z: me.position.z, dirX: me.dirX, dirZ: me.dirZ, travelled: hero.travelled, mood: "anda" }];
  };
  const wildLooks = (): FrameView["beasts"] => {
    if (regionOf(hero).id === "vau") {
      // A caça vive na simulação do rancho; aqui só se desenha entre um passo e outro.
      const part = Math.min(1, clock.pending / TICK), { day } = timeOfDay(world.tick);
      return (economy.home?.hunt.wild ?? []).map((b) => ({ ...b, x: b.prevX + (b.x - b.prevX) * part, z: b.prevZ + (b.z - b.prevZ) * part, young: isYoung(data.home!.hunt, b, day) }));
    }
    if (herdTick > world.tick) herdTick = world.tick;
    const people = [...world.villagers.filter((v) => !v.away && !v.travel), ...(economy.travelers?.here ?? []).filter((t) => !t.inside), ...(visit || away(economy) ? [] : [hero])];
    for (herdTick = Math.max(herdTick, world.tick - 160); herdTick < world.tick; herdTick++) stepHerd(grid, HERD, herd, people, herdTick);
    const part = Math.min(1, clock.pending / TICK);
    return herd.beasts.map((b) => ({ ...b, x: b.prevX + (b.x - b.prevX) * part, z: b.prevZ + (b.z - b.prevZ) * part }));
  };

  const works = (): Pick<FrameView, "sites" | "stocks" | "preview" | "shops"> => ({
    shops: SHOPS.map((id) => shopSign(data, economy, world, id)),
    // Reparos acontecem no próprio prédio: não há lote a desenhar.
    sites: economy.sites.filter((s) => !s.repair).map((s) => {
      const plan = blueprintOf(data, s);
      const sum = (a: Record<string, number>) => Object.values(a).reduce((n, v) => n + v, 0);
      return {
        id: s.id, blueprint: s.blueprint, x: s.x, z: s.z, w: plan.w, d: plan.d,
        delivered: sum(s.delivered), required: sum(plan.cost),
        progress: s.progress / (plan.seconds * 10), done: s.state === "pronta",
      };
    }),
    stocks: data.places.filter((p) => p.own || !isDormant(economy, p)).flatMap((p) =>
      Object.entries(p.piles).map(([item, position]) => ({
        key: `${p.id}:${item}`, item, position,
        count: item === "lona" ? (hasCabin(data, economy) || isFounded(economy) ? 0 : 1) : item === "carroca" ? ((isStall(data.travel, p.id) ? isTrading(data.travel, economy, p.id) : economy.caravan?.open) ? 1 : 0) : (economy.stock[p.id]![item] ?? 0),
      })),
    ),
    preview: building && lot ? { ...lot, ...(planning() ? { w: quarterHere(lot)!.w, d: quarterHere(lot)!.d } : { w: site().blueprint.w, d: site().blueprint.d }), valid: !lotError(lot) } : null,
  });

  /** Chão, estacas e minimapa do Vau só são refeitos quando o plano muda. */
  let landKey = "";
  const syncLand = () => {
    const mine = economy.quarters ?? [], show = building && planning();
    const settled = isFounded(economy);
    const key = JSON.stringify([settled, mine.map((q) => [q.id, q.use, q.phase]), show, economy.cleared?.length ?? 0]);
    if (key === landKey) return;
    landKey = key;
    // Antes dos colonos, a clareira ainda não tem terra arada.
    const ground = landGround(land, economy, settled ? valley.ground : valley.ground.map((kind) => (kind === "field" ? "clearing" : kind)));
    if (ground.join() !== paved) {
      paved = ground.join();
      scene.setValleyGround(ground);
    }
    scene.setQuarters(land.quarters.flatMap((q) => {
      const open = mine.find((o) => o.id === q.id);
      return open || show ? [{ ...q, use: open?.use ?? null }] : [];
    }));
    const cleared = new Set(economy.cleared);
    regionMaps["vau"] = {
      id: `vau/${key}`, ground, buildings: valley.buildings,
      trees: valley.trees.filter((t) => !cleared.has(`${t.x + land.x0},${t.z}`)),
    };
  };
  let paved = valley.ground.join();
  /** Células sem árvore nem toco: mata tirada de vez e mudas ainda por plantar. */
  const vanished = (): Point[] => {
    const planted = new Set(grovesOf(context, economy));
    return [
      ...(economy.cleared ?? []).map((key) => {
        const [x, z] = key.split(",").map(Number) as [number, number];
        return { x, z };
      }),
      ...Object.values(land.groves).flat().filter((g) => !planted.has(g)).map((g) => ({ x: Math.floor(g.tree.x), z: Math.floor(g.tree.z) })),
    ];
  };

  // O que se ouve sai do que já se vê: nada aqui muda a partida.
  let steps = 0, purse = balanceOf(economy.money, HERO_ID), chops = 0;
  const nearWater = (at: { x: number; z: number }) => {
    const map = regionOf(at).id === "cedro" ? village : regionOf(at).id === "vau" ? valley : null;
    if (!map) return 0;
    const cx = Math.floor(at.x - REGIONS[regionOf(at).id].x0), cz = Math.floor(at.z), wide = map.grid.width;
    let best = 0;
    for (let j = -6; j <= 6; j += 2) for (let i = -6; i <= 6; i += 2) if (map.ground[(cz + j) * wide + cx + i] === "water") best = Math.max(best, 1 - Math.hypot(i, j) / 9);
    return best;
  };
  let water = 0, checked = 0;
  const soundscape = () => {
    const walker = visit?.hero ?? hero, { hour } = timeOfDay(world.tick), night = hour < 6 || hour >= 19;
    if (walker.travelled - steps > 0.75 || walker.travelled < steps) {
      steps = walker.travelled;
      sfx("passo");
    }
    const coins = balanceOf(economy.money, HERO_ID);
    if (coins > purse) sfx("moeda");
    purse = coins;
    if (!isPaused(clock) && economy.home?.work?.chore === "derrubar" && worldSeconds(game) - chops > 0.8) {
      chops = worldSeconds(game);
      sfx("machado");
    }
    if (performance.now() - checked > 500) {
      checked = performance.now();
      water = visit ? 0 : nearWater(hero);
    }
    playMood({ theme: fighting() || realm.battling ? "combate" : visit || regionOf(hero).id === "arquivo" ? "longe" : night ? "noite" : "vila", night, water, outdoors: !visit && regionOf(hero).id !== "arquivo" && !opening.isOpen });
  };
  let lotsSeen: ReturnType<typeof works> | null = null, lotsAt = 0;
  /** Tempo de processador por segundo de jogo, medido, e quanto dele cabe em um quadro. */
  let worldCost = 1;
  const WORLD_MS = 12;
  const frame = (now: number) => {
    // Agendado primeiro: um erro em um quadro não pode congelar o jogo.
    requestAnimationFrame(frame);
    // Em telas de 120 Hz, um quadro sim, um não: o dobro só esquentaria o aparelho.
    if (now - previous >= 0 && now - previous < 10) return;
    const dt = Math.min(0.1, Math.max(0, (now - previous) / 1000));
    previous = now;
    syncVisit();
    const keys = contemplating || building || economy.person?.dead || (visit ? held() : busy()) ? null : input.direction();
    if (keys && selected) select(null);
    const manual = keys ? screenToWorld(keys.right, keys.up, scene.cameraYaw) : null;
    // Parado num lugar distante, o tempo espera a decisão.
    setPause(clock, "viagem", !!economy.atlas && (economy.atlas.at !== null || waiting(economy.atlas) !== null));
    canvas.classList.toggle("longe", !!economy.atlas?.trip || realm.travelling);
    adventure.invincible = !!economy.realm?.invincible;
    // Terminada a vida, o mundo espera a escolha de quem continua.
    const over = !!economy.person?.dead && !resting && !visit && !fighting();
    setPause(clock, "legado", over);
    if (over && flow.menu === null && !opening.isOpen && selected?.kind !== "self") select({ kind: "self", id: "eu" });
    realm.before(manual !== null);
    if (resting) restStep();
    else if (economy.atlas?.trip) tripStep();
    else {
      // Acelerado num aparelho lento, o mundo anda menos por quadro, em vez de prender a tela; nunca menos que em 1x.
      const step = Math.min(dt, Math.max(dt / Math.max(1, clock.speed), WORLD_MS / (worldCost * clock.speed)));
      const began = performance.now();
      advanceGame(grid, game, routines, step, visit ? null : manual);
      if (step && !isPaused(clock)) worldCost += ((performance.now() - began) / (step * clock.speed) - worldCost) * 0.1;
    }
    // O tempo da vila espera, mas quem está na rua continua andando.
    if (inside && hall) {
      const stopped = held() || isPaused(clock);
      stepInterior(inside, context, economy, world, routines, stopped ? null : manual, stopped ? 0 : dt, Math.min(6, clock.speed));
      const { hour } = timeOfDay(world.tick);
      hall.sync(inside.guests.flatMap((g) => (g.settled && g.slot?.room !== undefined ? [g.slot.room] : [])), inside.guests.filter((g) => g.settled && g.kind === "mesa" && g.slot?.kind === "mesa").map((g) => ({ x: g.slot!.at.x, z: g.slot!.at.z + 0.6 })), inside.guests.some((g) => g.settled && g.kind === "cozinha"), hour < 6 || hour >= 19);
      if (atDoor(inside) && !resting) leaveRoom();
    } else if (visit && !held()) {
      stepVisit(visit, manual, dt);
      realm.after();
    }
    const used = realm.used();
    if (used && isFieldScene(stage) && [...used].join() !== stageFinds) {
      stageFinds = [...used].join();
      stage.sync(used);
    }
    if (!resting && !isPaused(clock)) flow.elapsed(dt);
    if (fighting()) {
      if (selected) select(null);
    }

    soundscape();
    syncLand();
    // As lojas e os estoques mudam no ritmo da simulação, não no da tela.
    if (building || !lotsSeen || now - lotsAt > 90) (lotsSeen = works()), (lotsAt = now);
    const lots = lotsSeen, settled = isFounded(economy);
    scene.extraBoxes = visit ? visit.map.spots.map((s) => ({
      id: s.id, min: { ...far(s.area), y: 0 }, max: { x: far(s.area).x + s.area.w, y: s.height, z: s.area.z + s.area.d },
    })) : [
      ...data.places
        .filter((p) => (settled || p.own || regionOf(p).id !== "vau") && (!p.quarter || !!economy.fields?.[p.id]) && !village.buildings.some((b) => b.id === p.id) && (!isStall(data.travel, p.id) || isTrading(data.travel, economy, p.id)))
        .map((p) => ({ id: p.id, min: { x: p.x, y: 0, z: p.z }, max: { x: p.x + p.w, y: p.height, z: p.z + p.d } })),
      ...lots.sites.map((s) => ({
        id: s.id, min: { x: s.x, y: 0, z: s.z },
        max: { x: s.x + s.w, y: BLUEPRINTS.find((b) => b.id === s.blueprint)!.height, z: s.z + s.d },
      })),
    ];
    scene.render(
      {
        actors: cast(),
        gone: economy.atlas?.trip ? HERO_ID : null,
        reveal: fighting() ? foeOf(ADVENTURE, adventure.encounter).id : null,
        item: adventure.quest === "disponivel" || adventure.quest === "aceita" ? { id: quest.item, position: quest.itemAt } : null,
        sign: adventure.quest === "disponivel" || adventure.quest === "com_item"
          ? { id: givers[0]!, kind: adventure.quest === "com_item" ? "entrega" : "pedido" }
          : null,
        focus: followed(),
        riding: !visit && isRiding(hero) && followed() === HERO_ID,
        felled: Object.entries(economy.felled ?? {}).flatMap(([key, tree]) => {
          const [x, z] = key.split(",").map(Number) as [number, number];
          return tree.day === undefined ? [] : [{ x, z, grown: regrown(tree) }];
        }),
        vanished: vanished(),
        chopping: [
          ...choppingNow(game.economy!.context, economy, world).map((w) => ({ x: Math.floor(w.tree.x), z: Math.floor(w.tree.z) })),
          ...(economy.home?.work?.chore === "derrubar" ? [economy.home.work.at.split(",").map(Number)].map(([x, z]) => ({ x: x!, z: z! })) : []),
        ],
        beasts: (huntNews(), guestNews(), council(), beastLooks()),
        plots: plotLooks(),
        destination: visit ? visit.hero.path.length ? far(visit.hero.path[visit.hero.path.length - 1]!) : undefined : hero.path[hero.path.length - 1],
        worldSeconds: worldSeconds(game),
        opened: selected?.kind === "place" && !visit ? selected.id : null,
        contemplating: contemplating || fighting(),
        ...lots,
      },
      dt,
    );

    hud.update({
      ...timeOfDay(world.tick),
      place: inside ? inside.plan.name : realm.at() ? realm.placeName()
        : away(economy)
        ? economy.atlas!.at === null ? (economy.atlas!.trip?.sea ? "No mar" : "Na estrada") : placeName(economy.atlas!, economy.atlas!.at)
        : regionOf(personStates(game).find((p) => p.id === followed())!.position).name,
      paused: isPaused(clock),
      speed: clock.speed,
      zoom: scene.zoom,
      absent: world.villagers.filter((v) => v.away).map((v) => v.id),
      names: economy.names ?? {},
      unread: economy.unread ?? 0,
      contemplating,
      card: withBrief(card()),
      building: building
        ? planning() ? { text: `Escolha um quarteirão${touch ? "" : " · Esc cancela"}`, error: lot ? lotError(lot) : "Aponte um dos lotes marcados" } : { text: `Construir ${site().blueprint.name.toLowerCase()} (${amounts(data, site().blueprint.cost)}) ${touch ? "" : " · Esc cancela"}`, error: lot ? lotError(lot) : "Aponte um lote" }
        : null,
    });
    adventureHud.update(adventureView(), contemplating || building || flow.menu !== null);
    savesHud.update({ panel: flow.menu }, contemplating);
    const here = regionOf(hero);
    minimap.update(contemplating || fighting() || visit || away(economy) || opening.isOpen ? null : regionMaps[here.id] ?? null, () => {
      const local = (p: Point): Point => ({ x: p.x - here.x0, z: p.z });
      return {
        people: [...world.villagers.filter((v) => !v.away && !v.travel), ...(economy.travelers?.here ?? []).filter((t) => !t.inside)].filter((v) => regionOf(v).id === here.id).map(local),
        hero: local(hero), center: local(scene.center), yaw: scene.cameraYaw, half: scene.half,
      };
    }, now);
  };
  requestAnimationFrame(frame);
  startSound();
  // Depois da primeira visita, o jogo abre sem internet.
  if ("serviceWorker" in navigator && import.meta.env.PROD) void navigator.serviceWorker.register("./sw.js").catch(() => {});

  // Apoio aos testes no navegador (só leitura pelo testador); não existe no build final.
  if (import.meta.env.DEV || import.meta.env.MODE === "teste") Object.assign(window, { legado: { get sound() { return soundState(); }, hero, village, scene, world, clock, game, adventure, get resting() { return resting !== null; }, get visit() { return visit; }, get inside() { return inside; }, get reading() { return !opening.isOpen && flow.reading; }, realm } });
}

try {
  start();
} catch (error) {
  console.error(error);
  const message = document.createElement("div");
  message.className = "placa erro";
  message.textContent = "Não foi possível abrir a cena. Use um navegador com WebGL 2 e aceleração gráfica ativada.";
  document.body.append(message);
}

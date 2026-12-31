import type { Grid, Point } from "../sim/grid";
import { isWalkable } from "../sim/grid";
import { reachableCells } from "../sim/path";
import type { Routine, Task } from "../sim/world";
import { FISHING, QUARRY, town, type Village } from "./vila";

export interface Person {
  id: string;
  name: string;
  role: string;
  /** Trabalhos que aceita na economia; o primeiro é a profissão principal. */
  professions: string[];
  /** Bicos compatíveis, quando não há serviço na profissão. */
  aux: string[];
}

export const PEOPLE: Person[] = [
  { id: "bento", name: "Bento", role: "Lenhador", professions: ["lenhador"], aux: ["carregador"] },
  { id: "dora", name: "Dora", role: "Carregadora", professions: ["carregador"], aux: ["lenhador", "lavrador"] },
  { id: "rosa", name: "Rosa", role: "Padeira", professions: ["padeiro"], aux: ["carregador"] },
  { id: "tome", name: "Tomé", role: "Ferreiro e construtor", professions: ["ferreiro", "construtor"], aux: ["carregador", "lenhador"] },
  { id: "lia", name: "Lia", role: "Estalajadeira e lavradora", professions: ["estalajadeiro", "lavrador"], aux: ["carregador"] },
  { id: "nilo", name: "Nilo", role: "Feirante e serrador", professions: ["feirante", "serrador"], aux: ["carregador", "lavrador"] },
  { id: "zeca", name: "Zeca", role: "Pescador", professions: ["pescador"], aux: ["carregador"] },
  { id: "olivia", name: "Olívia", role: "Cozinheira", professions: ["cozinheiro"], aux: ["carregador", "padeiro"] },
  { id: "marta", name: "Marta", role: "Marceneira", professions: ["marceneiro"], aux: ["serrador", "construtor", "carregador"] },
  { id: "ivo", name: "Ivo", role: "Criador de porcos", professions: ["criador"], aux: ["carregador", "lavrador"] },
  { id: "gilda", name: "Gilda", role: "Açougueira", professions: ["acougueiro"], aux: ["carregador"] },
  { id: "selma", name: "Selma", role: "Curtidora e costureira", professions: ["curtidor"], aux: ["carregador", "criador"] },
  { id: "lauro", name: "Lauro", role: "Mineiro", professions: ["mineiro"], aux: ["carregador"] },
  { id: "otilia", name: "Otília", role: "Fundidora", professions: ["fundidor"], aux: ["carregador"] },
  { id: "braulio", name: "Bráulio", role: "Vinhateiro", professions: ["vinhateiro"], aux: ["carregador", "lavrador"] },
  { id: "dirce", name: "Dirce", role: "Cavalariça", professions: ["cavalarico"], aux: ["carregador"] },
];

/** Célula livre e alcançável encostada na árvore mais próxima do ponto pedido. */
function besideTree(village: Village, near: Point): { spot: Point; tree: Point } {
  const reachable = reachableCells(village.grid as Grid, village.spawn);
  let best: { spot: Point; tree: Point } | null = null;
  let bestDistance = Infinity;
  for (const t of village.trees) {
    for (const [di, dj] of [[1, 0], [0, -1], [0, 1], [-1, 0]] as const) {
      const i = t.x + di;
      const j = t.z + dj;
      if (!isWalkable(village.grid, i, j) || !reachable.has(j * village.grid.width + i)) continue;
      const d = Math.hypot(i + 0.5 - near.x, j + 0.5 - near.z);
      if (d < bestDistance) {
        bestDistance = d;
        best = { spot: { x: i + 0.5, z: j + 0.5 }, tree: { x: t.x + 0.5, z: t.z + 0.5 } };
      }
    }
  }
  if (!best) throw new Error("Nenhuma árvore alcançável para o lenhador.");
  return best;
}

const at = town;
const task = (spot: Point, seconds: number, going: string, doing: string, extra: Partial<Task> = {}): Task => ({
  spot, seconds, going, doing, ...extra,
});
const lunch = (spot: Point) => task(spot, 0, "Indo almoçar na praça", "Almoçando na praça");
const home = (spot: Point, place: string) => task(spot, 0, `Indo para ${place}`, `Descansando em frente ${place === "casa" ? "de casa" : "à " + place.replace("a ", "")}`);

export function createRoutines(village: Village): Routine[] {
  const first = besideTree(village, at(3, 18));
  const second = besideTree(village, at(3, 29));
  return [
    {
      id: "bento",
      work: [
        task(first.spot, 18, "Indo olhar a mata", "Escolhendo a próxima árvore", { look: first.tree }),
        task(at(2.5, 22.5), 6, "Indo ao pátio de lenha", "Afiando o machado", { look: at(1.5, 22.5) }),
        task(second.spot, 18, "Indo a outra árvore", "Limpando os galhos secos", { look: second.tree }),
        task(at(2.5, 23.5), 6, "Indo ao pátio de lenha", "Conferindo as toras", { look: at(1.5, 23.5) }),
      ],
      lunch: lunch(at(12.5, 18.5)),
      home: home(at(14.5, 25.5), "casa"),
    },
    {
      id: "dora",
      work: [
        task(at(3.5, 23.5), 5, "Indo ao pátio de lenha", "Arrumando as cordas", { look: at(1.5, 23.5) }),
        task(at(8.5, 13.5), 5, "Indo ver pedidos na ferraria", "Conversando na ferraria", { look: at(6.5, 12.5) }),
        task(at(3.5, 22.5), 5, "Voltando ao pátio de lenha", "Aguardando serviço", { look: at(1.5, 22.5) }),
        task(at(20.5, 11.5), 5, "Indo ver pedidos na padaria", "Conversando na padaria", { look: at(19.5, 9.5) }),
      ],
      lunch: lunch(at(13.5, 19.5)),
      home: home(at(14.5, 26.5), "casa"),
    },
    {
      id: "rosa",
      work: [
        task(at(17.5, 11.5), 25, "Voltando ao forno", "Assando pães", { look: at(17.5, 9.5) }),
        task(at(13.5, 14.5), 6, "Indo buscar água no poço", "Tirando água do poço", { look: at(14, 13) }),
      ],
      lunch: lunch(at(16.5, 14.5)),
      home: home(at(18.5, 11.5), "a padaria"),
    },
    {
      id: "tome",
      work: [
        task(at(5.5, 14.5), 22, "Indo para a forja", "Forjando ferramentas", { look: at(5.5, 13.5) }),
        task(at(7.5, 11.5), 10, "Indo arrumar as ferramentas", "Arrumando as ferramentas", { look: at(6.5, 11.5) }),
      ],
      lunch: lunch(at(12.5, 14.5)),
      home: home(at(7.5, 13.5), "a ferraria"),
    },
    {
      id: "lia",
      work: [
        task(at(9.5, 9.5), 14, "Indo varrer a entrada", "Varrendo a entrada", { look: at(9.5, 8.5) }),
        task(at(12.5, 13.5), 6, "Indo buscar água no poço", "Tirando água do poço", { look: at(14, 13) }),
        task(at(7.5, 9.5), 12, "Indo cuidar da fachada", "Cuidando das floreiras", { look: at(7.5, 8.5) }),
      ],
      lunch: lunch(at(15.5, 19.5)),
      home: home(at(10.5, 10.5), "a estalagem"),
    },
    {
      id: "nilo",
      work: [
        task(at(11.5, 18.5), 30, "Voltando à banca", "Vendendo frutas", { look: at(14.5, 18.5) }),
        task(at(9.5, 19.5), 8, "Indo arrumar o estoque", "Separando as frutas", { look: at(9.5, 18.5) }),
      ],
      lunch: lunch(at(16.5, 17.5)),
      home: home(at(11.5, 10.5), "a estalagem"),
    },
    {
      id: "zeca",
      work: [
        task(at(17.5, 47.5), 14, "Indo cuidar das redes", "Remendando a rede", { look: at(18.5, 46.5) }),
        task(FISHING[1]!.spot, 10, "Indo olhar o lago", "Olhando a água", { look: FISHING[1]!.tree }),
      ],
      lunch: task(at(16.5, 48.5), 0, "Indo almoçar à beira do lago", "Almoçando à beira do lago"),
      home: task(at(19.5, 47.5), 0, "Indo para a cabana", "Descansando em frente à cabana"),
    },
    {
      id: "olivia",
      work: [
        task(at(17.5, 5.5), 14, "Indo arrumar as mesas", "Arrumando as mesas", { look: at(17.5, 4.5) }),
        task(at(15.5, 11.5), 8, "Indo escolher temperos", "Escolhendo temperos", { look: at(15.5, 12.5) }),
      ],
      lunch: lunch(at(14.5, 15.5)),
      home: task(at(19.5, 5.5), 0, "Indo para o restaurante", "Descansando em frente ao restaurante"),
    },
    {
      id: "marta",
      work: [
        task(at(18.5, 31.5), 16, "Indo à bancada", "Lixando uma mesa", { look: at(18.5, 30.5) }),
        task(at(22.5, 26.5), 8, "Indo escolher madeira", "Escolhendo tábuas", { look: at(21.5, 25.5) }),
      ],
      lunch: lunch(at(15.5, 17.5)),
      home: task(at(20.5, 31.5), 0, "Indo para a marcenaria", "Descansando em frente à marcenaria"),
    },
    {
      id: "ivo",
      work: [
        task(at(14.5, 36.5), 16, "Indo ver os porcos", "Contando os porcos", { look: at(11.5, 36) }),
        task(at(13.5, 33.5), 10, "Indo buscar água", "Enchendo o cocho", { look: at(12.5, 34.5) }),
      ],
      lunch: lunch(at(12.5, 17.5)),
      home: task(at(14.5, 38.5), 0, "Indo para o chiqueiro", "Descansando junto ao chiqueiro"),
    },
    {
      id: "gilda",
      work: [
        task(at(18.5, 36.5), 16, "Indo ao balcão", "Afiando as facas", { look: at(18.5, 35.5) }),
        task(at(14.5, 34.5), 8, "Indo escolher um porco", "Escolhendo um porco", { look: at(12.5, 35.5) }),
      ],
      lunch: lunch(at(13.5, 16.5)),
      home: task(at(20.5, 36.5), 0, "Indo para o açougue", "Descansando em frente ao açougue"),
    },
    {
      id: "selma",
      work: [
        task(at(18.5, 40.5), 16, "Indo aos tanques", "Raspando as peles", { look: at(18.5, 39.5) }),
        task(at(22.5, 39.5), 10, "Indo à beira do rio", "Lavando as peles", { look: at(24, 39.5) }),
      ],
      lunch: lunch(at(16.5, 16.5)),
      home: task(at(20.5, 40.5), 0, "Indo para o curtume", "Descansando em frente ao curtume"),
    },
    {
      id: "lauro",
      work: [
        task({ x: QUARRY.x + 3.5, z: QUARRY.z + 3.5 }, 18, "Indo à mina", "Examinando a pedra", { look: { x: QUARRY.x + 3.5, z: QUARRY.z + 2 } }),
        task({ x: QUARRY.x + 1.5, z: QUARRY.z + 4.5 }, 8, "Indo ver o morro", "Afiando a picareta", { look: { x: QUARRY.x - 1, z: QUARRY.z + 4 } }),
      ],
      lunch: task({ x: QUARRY.x + 4.5, z: QUARRY.z + 4.5 }, 0, "Indo almoçar ao pé do morro", "Almoçando ao pé do morro"),
      home: task(at(32.5, 8.5), 0, "Indo para a fundição", "Descansando perto da fundição"),
    },
    {
      id: "otilia",
      work: [
        task(at(30.5, 8.5), 16, "Indo ao forno", "Alimentando o forno", { look: at(30.5, 7.5) }),
        task(at(28.5, 9.5), 8, "Indo conferir as barras", "Conferindo as barras", { look: at(29.5, 8.5) }),
      ],
      lunch: lunch(at(17.5, 16.5)),
      home: task(at(31.5, 8.5), 0, "Indo para a fundição", "Descansando em frente à fundição"),
    },
    {
      id: "braulio",
      work: [
        task(at(29.5, 23.5), 16, "Indo ao vinhedo", "Podando as parreiras", { look: at(29.5, 22.5) }),
        task(at(30.5, 20.5), 8, "Indo à adega", "Provando o vinho", { look: at(30.5, 19.5) }),
      ],
      lunch: lunch(at(16.5, 15.5)),
      home: task(at(31.5, 20.5), 0, "Indo para a adega", "Descansando em frente à adega"),
    },
    {
      id: "dirce",
      work: [
        task(at(30.5, 14.5), 16, "Indo ao estábulo", "Escovando um cavalo", { look: at(30.5, 13.5) }),
        task(at(33.5, 13.5), 10, "Indo ao pasto", "Olhando os cavalos", { look: at(35, 13) }),
      ],
      lunch: lunch(at(17.5, 14.5)),
      home: task(at(31.5, 14.5), 0, "Indo para o estábulo", "Descansando em frente ao estábulo"),
    },
  ];
}

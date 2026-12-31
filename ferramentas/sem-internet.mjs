/** Na compilação, escreve o `sw.js` com a lista de arquivos: depois da primeira visita o jogo abre sem internet. */
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";

const worker = (version, files) => `// Gerado por ferramentas/sem-internet.mjs
const CACHE = "legado-${version}", FILES = ${JSON.stringify(files)};
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith("legado-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  // A página vem da rede quando há rede, para a versão nova aparecer ao recarregar; o resto tem o conteúdo no nome.
  if (request.mode === "navigate") {
    const net = fetch(request, { signal: AbortSignal.timeout(4000) });
    e.respondWith(net.catch(() => caches.match("./")));
  } else e.respondWith(caches.match(request).then((hit) => hit ?? fetch(request)));
});
`;

export function offline() {
  return {
    name: "sem-internet",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const files = ["./", ...Object.keys(bundle).filter((f) => f !== "index.html" && !f.endsWith(".map")), ...readdirSync("public")];
      const page = bundle["index.html"];
      const version = createHash("sha256").update(files.join()).update(page?.type === "asset" ? String(page.source) : "").digest("hex").slice(0, 12);
      this.emitFile({ type: "asset", fileName: "sw.js", source: worker(version, files) });
    },
  };
}

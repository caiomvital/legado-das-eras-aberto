/** SlotStore sobre IndexedDB. Vale para o mesmo navegador, perfil e endereço. */
import type { SlotRecord, SlotStore } from "./saves";

const TABLE = "espacos";

const result = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export function idbStore(name: string): SlotStore {
  let opening: Promise<IDBDatabase> | null = null;
  const open = () => {
    if (!opening) {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(TABLE);
      opening = result(request);
      opening.catch(() => (opening = null));
    }
    return opening;
  };
  return {
    exclusive(task) {
      return navigator.locks ? (navigator.locks.request(name, task) as ReturnType<typeof task>) : task();
    },
    async read(key) {
      const table = (await open()).transaction(TABLE, "readonly").objectStore(TABLE);
      return (await result(table.get(key))) as SlotRecord | undefined;
    },
    async write(key, record) {
      const transaction = (await open()).transaction(TABLE, "readwrite");
      // Só confirma quando a transação termina, não quando o pedido é aceito.
      const done = new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onabort = transaction.onerror = () => reject(transaction.error);
      });
      transaction.objectStore(TABLE).put(record, key);
      await done;
    },
  };
}

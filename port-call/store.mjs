import { initial, transition } from './planner.mjs?v=3';

const open = new Promise((resolve, reject) => {
  const request = indexedDB.open('port-call.planner.v1', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('voyages');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error('Close other Cargo Planner tabs and reload.'));
});

export async function transact(expected, action) {
  const db = await open;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('voyages', 'readwrite');
    const store = tx.objectStore('voyages');
    const request = store.get('demo');
    let result;
    request.onsuccess = () => {
      try {
        result = request.result ?? initial(crypto.randomUUID());
        if (action) result = transition(result, expected, action, crypto.randomUUID());
        if (action || !request.result) store.put(result, 'demo');
      } catch (error) {
        tx.abort();
        reject(error);
      }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error ?? new Error('Storage unavailable.'));
  });
}

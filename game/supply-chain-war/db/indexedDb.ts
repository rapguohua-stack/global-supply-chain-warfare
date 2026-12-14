import type { FullGameBundle, GameSaveRecord } from '../types';

const DB_NAME = 'gscw_warfare_db_v1';
const DB_VERSION = 1;

export const STORE_NAMES = [
  'companies',
  'employees',
  'suppliers',
  'products',
  'purchase_orders',
  'production_orders',
  'inventory',
  'shipments',
  'warehouses',
  'customer_orders',
  'financial_transactions',
  'competitors',
  'market_conditions',
  'world_events',
  'game_saves',
  'decision_logs',
] as const;

export type StoreName = typeof STORE_NAMES[number];

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB not available'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of STORE_NAMES) {
        if (!db.objectStoreNames.contains(name)) {
          const store = db.createObjectStore(name, { keyPath: 'id' });
          if (name !== 'game_saves') {
            store.createIndex('saveId', 'saveId', { unique: false });
          } else {
            store.createIndex('ownerId', 'ownerId', { unique: false });
          }
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txGetBySave<T>(store: IDBObjectStore, saveId: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const idx = store.index('saveId');
    const req = idx.getAll(IDBKeyRange.only(saveId));
    req.onsuccess = () => resolve((req.result ?? []) as T[]);
    req.onerror = () => reject(req.error);
  });
}

function txClearBySave(store: IDBObjectStore, saveId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const idx = store.index('saveId');
    const req = idx.openKeyCursor(IDBKeyRange.only(saveId));
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        store.delete(cursor.primaryKey);
        cursor.continue();
      } else {
        resolve();
      }
    };
    req.onerror = () => reject(req.error);
  });
}

export async function listGameSaves(ownerId: string): Promise<GameSaveRecord[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('game_saves', 'readonly');
      const store = tx.objectStore('game_saves');
      const idx = store.index('ownerId');
      const req = idx.getAll(IDBKeyRange.only(ownerId));
      req.onsuccess = () => resolve((req.result ?? []) as GameSaveRecord[]);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveBundleAtomic(bundle: FullGameBundle): Promise<void> {
  const db = await openDb();
  const saveId = bundle.save.id;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([...STORE_NAMES], 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);

    const writeCollection = async (name: Exclude<StoreName, 'game_saves'>, items: { id: string }[]) => {
      const store = tx.objectStore(name);
      await txClearBySave(store, saveId);
      for (const item of items) {
        store.put(item);
      }
    };

    tx.objectStore('game_saves').put({ ...bundle.save, updatedAt: new Date().toISOString() });
    void writeCollection('companies', [bundle.company]);
    void writeCollection('employees', bundle.employees);
    void writeCollection('suppliers', bundle.suppliers);
    void writeCollection('products', bundle.products);
    void writeCollection('purchase_orders', bundle.purchaseOrders);
    void writeCollection('production_orders', bundle.productionOrders);
    void writeCollection('inventory', bundle.inventory);
    void writeCollection('shipments', bundle.shipments);
    void writeCollection('warehouses', bundle.warehouses);
    void writeCollection('customer_orders', bundle.customerOrders);
    void writeCollection('financial_transactions', bundle.transactions.slice(-800));
    void writeCollection('competitors', bundle.competitors);
    void writeCollection('market_conditions', [bundle.market]);
    void writeCollection('world_events', bundle.worldEvents.slice(-120));
    void writeCollection('decision_logs', bundle.decisionLogs.slice(-400));
  });
}

export async function loadBundle(saveId: string): Promise<FullGameBundle | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction([...STORE_NAMES], 'readonly');
      tx.onerror = () => reject(tx.error);
      const saveReq = tx.objectStore('game_saves').get(saveId);
      saveReq.onsuccess = async () => {
        const save = saveReq.result as GameSaveRecord | undefined;
        if (!save) {
          resolve(null);
          return;
        }
        const [
          companies,
          employees,
          suppliers,
          products,
          purchaseOrders,
          productionOrders,
          inventory,
          shipments,
          warehouses,
          customerOrders,
          transactions,
          competitors,
          markets,
          worldEvents,
          decisionLogs,
        ] = await Promise.all([
          txGetBySave<FullGameBundle['company']>(tx.objectStore('companies'), saveId),
          txGetBySave<FullGameBundle['employees'][number]>(tx.objectStore('employees'), saveId),
          txGetBySave<FullGameBundle['suppliers'][number]>(tx.objectStore('suppliers'), saveId),
          txGetBySave<FullGameBundle['products'][number]>(tx.objectStore('products'), saveId),
          txGetBySave<FullGameBundle['purchaseOrders'][number]>(tx.objectStore('purchase_orders'), saveId),
          txGetBySave<FullGameBundle['productionOrders'][number]>(tx.objectStore('production_orders'), saveId),
          txGetBySave<FullGameBundle['inventory'][number]>(tx.objectStore('inventory'), saveId),
          txGetBySave<FullGameBundle['shipments'][number]>(tx.objectStore('shipments'), saveId),
          txGetBySave<FullGameBundle['warehouses'][number]>(tx.objectStore('warehouses'), saveId),
          txGetBySave<FullGameBundle['customerOrders'][number]>(tx.objectStore('customer_orders'), saveId),
          txGetBySave<FullGameBundle['transactions'][number]>(tx.objectStore('financial_transactions'), saveId),
          txGetBySave<FullGameBundle['competitors'][number]>(tx.objectStore('competitors'), saveId),
          txGetBySave<FullGameBundle['market']>(tx.objectStore('market_conditions'), saveId),
          txGetBySave<FullGameBundle['worldEvents'][number]>(tx.objectStore('world_events'), saveId),
          txGetBySave<FullGameBundle['decisionLogs'][number]>(tx.objectStore('decision_logs'), saveId),
        ]);
        if (!companies[0] || !markets[0]) {
          resolve(null);
          return;
        }
        resolve({
          save,
          company: companies[0],
          employees,
          suppliers,
          products,
          purchaseOrders,
          productionOrders,
          inventory,
          shipments,
          warehouses,
          customerOrders,
          transactions,
          competitors,
          market: markets[0],
          worldEvents,
          decisionLogs,
        });
      };
    });
  } catch {
    return null;
  }
}

export function exportBundleJson(bundle: FullGameBundle): string {
  return JSON.stringify(bundle, null, 2);
}

export function parseBundleJson(raw: string, ownerId: string): FullGameBundle | null {
  try {
    const parsed = JSON.parse(raw) as FullGameBundle;
    if (!parsed?.save?.id || !parsed?.company || !Array.isArray(parsed.inventory)) return null;
    return {
      ...parsed,
      save: { ...parsed.save, ownerId },
      company: { ...parsed.company, ownerId },
    };
  } catch {
    return null;
  }
}

/** Level 5 云端存档与排行榜演进预留接口 */
export const syncAdapter = {
  async uploadSaveToCloud(_bundle: FullGameBundle): Promise<{ ok: boolean }> {
    return { ok: true };
  },
  async fetchLeaderboard(_campaignId: string): Promise<{ companyName: string; netWorth: number }[]> {
    return [];
  },
};

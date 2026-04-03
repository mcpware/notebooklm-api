import { getClient } from "../client.js";

export async function createStore(displayName?: string): Promise<string> {
  const ai = getClient();
  const store = await ai.fileSearchStores.create({
    config: { displayName: displayName ?? "Untitled Store" },
  });
  return JSON.stringify(
    {
      store_name: store.name,
      display_name: displayName ?? "Untitled Store",
    },
    null,
    2
  );
}

export async function listStores(): Promise<string> {
  const ai = getClient();
  const stores: any[] = [];

  const pager = await ai.fileSearchStores.list();
  for await (const store of pager) {
    stores.push({
      name: store.name,
      display_name: store.displayName,
    });
  }

  return JSON.stringify({ stores, count: stores.length }, null, 2);
}

export async function deleteStore(
  storeName: string,
  force: boolean = false
): Promise<string> {
  const ai = getClient();
  await ai.fileSearchStores.delete({
    name: storeName,
    config: { force },
  });
  return JSON.stringify({ deleted: true, store_name: storeName }, null, 2);
}

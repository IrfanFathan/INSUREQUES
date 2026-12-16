export interface QueuedAnswerItem {
  id: string;
  endpoint: "/api/answer" | "/api/attempt/mistake" | "/api/reports";
  payload: Record<string, unknown>;
  createdAt: string;
}

const QUEUE_KEY = "insureques_offline_queue_v1";

export function readOfflineQueue(): QueuedAnswerItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineAction(
  endpoint: QueuedAnswerItem["endpoint"],
  payload: Record<string, unknown>
): void {
  if (typeof window === "undefined") return;
  const current = readOfflineQueue();
  const next: QueuedAnswerItem[] = [
    ...current,
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      endpoint,
      payload,
      createdAt: new Date().toISOString(),
    },
  ];
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
}

export async function flushOfflineQueue(): Promise<number> {
  if (typeof window === "undefined" || !navigator.onLine) return 0;
  const items = readOfflineQueue();
  if (items.length === 0) return 0;

  const remaining: QueuedAnswerItem[] = [];
  let synced = 0;

  for (const item of items) {
    try {
      const res = await fetch(item.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item.payload),
      });
      if (res.ok || res.status < 500) {
        synced += 1;
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return synced;
}


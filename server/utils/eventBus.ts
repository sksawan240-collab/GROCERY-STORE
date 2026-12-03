import type { Response } from 'express';

export type LiveEventType =
  | 'product_created'
  | 'product_updated'
  | 'product_deleted'
  | 'category_changed'
  | 'order_changed'
  | 'settings_changed'
  | 'inventory_changed';

interface SseClient {
  id: number;
  res: Response;
}

class LiveEventBus {
  private clients = new Map<number, SseClient>();
  private nextId = 1;

  subscribe(res: Response): number {
    const id = this.nextId++;
    this.clients.set(id, { id, res });
    res.write(`event: connected\ndata: ${JSON.stringify({ clientId: id, timestamp: Date.now() })}\n\n`);
    return id;
  }

  unsubscribe(id: number): void {
    this.clients.delete(id);
  }

  broadcast(type: LiveEventType, payload: Record<string, unknown> = {}): void {
    const data = JSON.stringify({ type, payload, timestamp: Date.now() });
    for (const [id, client] of this.clients.entries()) {
      try {
        client.res.write(`event: ${type}\ndata: ${data}\n\n`);
      } catch {
        this.clients.delete(id);
      }
    }
  }
}

export const eventBus = new LiveEventBus();

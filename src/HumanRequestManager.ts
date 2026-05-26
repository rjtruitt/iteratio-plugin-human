import { EventEmitter } from 'events';

/** Options for creating a new human-in-the-loop request. */
export interface HumanRequestOptions {
  question: string;
  channel: string;
  timeout?: number;
  fallbackChannels?: string[];
  /** Lower values are dispatched first. */
  priority?: number;
}

/** Persistent record of a human request and its lifecycle state. */
export interface HumanRequestRecord {
  id: string;
  question: string;
  channel: string;
  status: 'pending' | 'responded' | 'timeout' | 'cancelled';
  timeout?: number;
  fallbackChannels?: string[];
  priority: number;
  response?: any;
}

/** Outcome of waiting for a human response. */
export interface WaitResult {
  answer?: string;
  respondedBy?: string;
  timedOut?: boolean;
  cancelled?: boolean;
}

/**
 * Orchestrates human-in-the-loop request lifecycle: creation, dispatching
 * across channels with fallback, response waiting with timeout, and cancellation.
 */
export class HumanRequestManager extends EventEmitter {
  private requests: Map<string, HumanRequestRecord> = new Map();
  private waitResolvers: Map<string, (result: WaitResult) => void> = new Map();
  private maxQueueSize: number;
  private defaultTimeout: number;
  private idCounter = 0;

  constructor(options: { maxQueueSize?: number; defaultTimeout?: number } = {}) {
    super();
    this.maxQueueSize = options.maxQueueSize ?? 100;
    this.defaultTimeout = options.defaultTimeout ?? 30000;
  }

  /** Create a new request and add it to the priority queue. Throws if queue is full. */
  createRequest(opts: HumanRequestOptions): HumanRequestRecord {
    const pending = this.getPendingRequests();
    if (pending.length >= this.maxQueueSize) {
      throw new Error('Request queue is full');
    }

    this.idCounter++;
    const id = `request-${this.idCounter}`;

    const record: HumanRequestRecord = {
      id,
      question: opts.question,
      channel: opts.channel,
      status: 'pending',
      timeout: opts.timeout,
      fallbackChannels: opts.fallbackChannels,
      priority: opts.priority ?? 10,
    };

    this.requests.set(id, record);
    return record;
  }

  /** Return all pending requests sorted by priority (lowest first). */
  getPendingRequests(): HumanRequestRecord[] {
    const pending = Array.from(this.requests.values()).filter(r => r.status === 'pending');
    pending.sort((a, b) => a.priority - b.priority);
    return pending;
  }

  /** Dispatch a request through its primary channel, falling back to alternates on failure. */
  async dispatch(request: HumanRequestRecord, channels: Map<string, any>): Promise<void> {
    const channelsToTry = [request.channel, ...(request.fallbackChannels || [])];

    for (const channelName of channelsToTry) {
      const channel = channels.get(channelName);
      if (!channel) {
        throw new Error(`Unknown channel: ${channelName} not found`);
      }
      try {
        await channel.send({ question: request.question });
        return;
      } catch (e) {
        // If this is the last channel, throw
        if (channelName === channelsToTry[channelsToTry.length - 1]) {
          throw e;
        }
        // Otherwise continue to fallback
      }
    }
  }

  /** Block until a response arrives, the request times out, or is cancelled. */
  waitForResponse(requestId: string): Promise<WaitResult> {
    const request = this.requests.get(requestId);
    if (!request) {
      throw new Error(`Request not found: ${requestId}`);
    }

    if (request.status === 'responded') {
      return Promise.resolve(request.response);
    }

    if (request.status === 'cancelled') {
      return Promise.resolve({ cancelled: true });
    }

    const timeout = request.timeout ?? this.defaultTimeout;

    return new Promise<WaitResult>((resolve) => {
      this.waitResolvers.set(requestId, resolve);

      if (timeout > 0) {
        setTimeout(() => {
          if (this.waitResolvers.has(requestId)) {
            this.waitResolvers.delete(requestId);
            const rec = this.requests.get(requestId);
            if (rec && rec.status === 'pending') {
              rec.status = 'timeout';
            }
            resolve({ timedOut: true });
          }
        }, timeout);
      }
    });
  }

  /** Deliver an external response, resolving any waiting promise. */
  receiveResponse(requestId: string, response: { answer: string; respondedBy?: string }): void {
    const request = this.requests.get(requestId);
    if (!request) {
      throw new Error(`No pending request found for id: ${requestId}`);
    }

    request.status = 'responded';
    request.response = response;

    const resolver = this.waitResolvers.get(requestId);
    if (resolver) {
      this.waitResolvers.delete(requestId);
      resolver(response);
    }
  }

  /** Mark a request as cancelled and resolve any waiting promise. */
  cancelRequest(requestId: string): void {
    const request = this.requests.get(requestId);
    if (!request) {
      throw new Error(`Request not found: ${requestId}`);
    }

    request.status = 'cancelled';

    const resolver = this.waitResolvers.get(requestId);
    if (resolver) {
      this.waitResolvers.delete(requestId);
      resolver({ cancelled: true });
    }
  }
}

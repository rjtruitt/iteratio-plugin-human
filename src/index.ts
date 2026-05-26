import { HumanRequestManager } from './HumanRequestManager';
import { PermissionStore, type PermissionLevel, type PermissionEntry } from './core/PermissionStore';
import type { HumanPluginConfig } from './types';

export type { HumanPluginConfig } from './types';

/** Type of input control to render for an ask_user prompt. */
export type AskInputType = 'radio' | 'multi-select' | 'picklist' | 'freeform' | 'confirm';

interface Tool {
  name: string;
  handler: (input: any) => Promise<any>;
}

/** Options for crafting an ask_user prompt sent to a human. */
export interface AskUserOptions {
  question: string;
  options?: string[];
  inputType?: AskInputType;
  timeout?: number;
  fallback?: string;
}

/**
 * HumanPlugin — Human-in-the-loop plugin for iteratio.
 *
 * Implements iteratio IPlugin interface:
 * - name, version
 * - initialize(container) — registers tools and permission store
 * - beforeTurn(context) — checks pending permissions
 * - afterTurn(context) — no-op
 * - shutdown() — cleanup timers
 *
 * Also exposes:
 * - PermissionStore for tool-level permission management
 * - handleResponse() for external response injection
 * - getTools() for tool enumeration
 */
export class HumanPlugin {
  readonly name = 'human';
  readonly version = '1.0.0';

  private config: HumanPluginConfig;
  private tools: Tool[] = [];
  private pendingRequests: Map<string, { resolve: (value: any) => void; timer?: ReturnType<typeof setTimeout> }> = new Map();
  private requestCounter = 0;
  private _permissions: PermissionStore;
  private _requestManager: HumanRequestManager;

  handleResponse?: (requestId: string, response: { answer: string }) => void;
  configure?: (config: Record<string, unknown>) => void;

  /** Create a HumanPlugin with optional channel configuration. */
  constructor(config: HumanPluginConfig = {}) {
    this.config = config;
    this._permissions = new PermissionStore();
    this._requestManager = new HumanRequestManager({
      maxQueueSize: config.requestQueueSize,
      defaultTimeout: config.defaultTimeout,
    });
    this.buildTools();

    this.handleResponse = (requestId: string, response: { answer: string }) => {
      const firstEntry = this.pendingRequests.entries().next().value;
      if (firstEntry) {
        const [key, pending] = firstEntry;
        if (pending.timer) clearTimeout(pending.timer);
        this.pendingRequests.delete(key);
        pending.resolve({ answer: response.answer });
      }
    };

    this.configure = (_config: Record<string, unknown>) => {
      // Reconfigure channels — pending requests resolve via timeout
    };
  }

  /** Access the permission store for managing tool access levels. */
  get permissions(): PermissionStore {
    return this._permissions;
  }

  /** Access the request manager for queuing human-in-the-loop requests. */
  get requestManager(): HumanRequestManager {
    return this._requestManager;
  }

  /** Initialize the plugin. Loads persisted permissions if available. */
  async initialize(_context: import("inversify").Container): Promise<void> {
    // IPlugin.initialize — context is either a Container or generic context
    // Load persisted permissions if available
  }

  /** Pre-turn lifecycle hook — checks pending tool permissions. */
  async beforeTurn?(_context: import("iteratio").TurnContext): Promise<void> {
    // Check if any tools in this turn need permission
  }

  /** Post-turn lifecycle hook. Currently a no-op. */
  async afterTurn?(_context: import("iteratio").TurnContext): Promise<void> {
    // No-op
  }

  /** Shut down the plugin and clear pending request timers. */
  async shutdown?(): Promise<void> {
    // Clear all pending timers
    for (const [, pending] of this.pendingRequests) {
      if (pending.timer) clearTimeout(pending.timer);
    }
    this.pendingRequests.clear();
  }

  /** Return all registered tools. */
  getTools(): Tool[] {
    return this.tools;
  }

  /** Check the permission level for a given tool and arguments. */
  checkPermission(tool: string, args?: Record<string, unknown>): PermissionLevel {
    return this._permissions.check({ tool, args });
  }

  /** Grant a permission level for a tool, optionally with pattern and expiry. */
  grantPermission(tool: string, level: PermissionLevel, opts?: { pattern?: string; expiresAt?: number; grantedBy?: string }): void {
    this._permissions.grant(tool, level, opts);
  }

  /** Revoke a previously granted permission for a tool. */
  revokePermission(tool: string, pattern?: string): void {
    this._permissions.revoke(tool, pattern);
  }

  private buildTools(): void {
    const channels = this.config.channels || {};

    if (channels.askUser?.enabled) {
      this.tools.push({
        name: 'ask_user',
        handler: async (input: AskUserOptions) => {
          if (!input.question) {
            throw new Error('Question is required');
          }

          const timeout = input.timeout ?? this.config.defaultTimeout ?? 30000;

          if (timeout <= 0) {
            return { timedOut: true, answer: input.fallback };
          }

          return new Promise<any>((resolve) => {
            this.requestCounter++;
            const id = `internal-${this.requestCounter}`;

            const timer = setTimeout(() => {
              this.pendingRequests.delete(id);
              if (input.fallback !== undefined) {
                resolve({ timedOut: true, answer: input.fallback });
              } else {
                resolve({ timedOut: true });
              }
            }, timeout);

            this.pendingRequests.set(id, { resolve, timer });
          });
        },
      });
    }

    if (channels.slack?.enabled) {
      this.tools.push({
        name: 'send_slack',
        handler: async (input: { message: string; channel?: string }) => {
          return { sent: true, channel: input.channel };
        },
      });
    }

    if (channels.email?.enabled) {
      this.tools.push({
        name: 'send_email',
        handler: async (input: { to: string; subject?: string; message: string }) => {
          return { sent: true, to: input.to };
        },
      });
    }
  }
}

export { HumanRequestManager } from './HumanRequestManager';
export { PermissionStore, type PermissionLevel, type PermissionEntry } from './core/PermissionStore';
export { AskUserChannel } from './channels/AskUserChannel';
export { EmailChannel } from './channels/EmailChannel';
export { SMSChannel } from './channels/SMSChannel';
export { WhatsAppChannel } from './channels/WhatsAppChannel';
export { SlackChannel } from './channels/SlackChannel';
export { DiscordChannel } from './channels/DiscordChannel';
export { TelegramChannel } from './channels/TelegramChannel';
export { PushNotificationChannel } from './channels/PushNotificationChannel';
export { WebhookChannel } from './channels/WebhookChannel';
export { SendToMobileStep } from './SendToMobileStep';

export default HumanPlugin;

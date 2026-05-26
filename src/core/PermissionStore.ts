/** Access level for a tool invocation. */
export type PermissionLevel = 'allow' | 'deny' | 'ask' | 'ask_once';

/** A persisted permission grant with optional expiration and audit trail. */
export interface PermissionEntry {
  tool: string;
  pattern?: string;
  level: PermissionLevel;
  expiresAt?: number;
  grantedBy?: string;
  grantedAt: number;
}

/** Input for checking a tool's current permission level. */
export interface PermissionQuery {
  tool: string;
  args?: Record<string, unknown>;
}

/**
 * Manages per-tool permission grants with glob pattern matching, expiration,
 * session-scoped overrides, and serializable persistence.
 */
export class PermissionStore {
  private _permissions: Map<string, PermissionEntry> = new Map();
  private _sessionOverrides: Map<string, PermissionLevel> = new Map();

  /** Grant a permission level to a tool, optionally scoped by pattern and expiration. */
  grant(tool: string, level: PermissionLevel, opts?: { pattern?: string; expiresAt?: number; grantedBy?: string }): void {
    const key = this._key(tool, opts?.pattern);
    this._permissions.set(key, {
      tool,
      pattern: opts?.pattern,
      level,
      expiresAt: opts?.expiresAt,
      grantedBy: opts?.grantedBy,
      grantedAt: Date.now(),
    });
  }

  /** Remove a previously granted permission. */
  revoke(tool: string, pattern?: string): void {
    const key = this._key(tool, pattern);
    this._permissions.delete(key);
    this._sessionOverrides.delete(key);
  }

  /** Resolve the effective permission level for a tool, considering overrides and expiration. */
  check(query: PermissionQuery): PermissionLevel {
    // Session overrides take priority
    const sessionKey = this._key(query.tool);
    const sessionOverride = this._sessionOverrides.get(sessionKey);
    if (sessionOverride) return sessionOverride;

    // Check exact tool match
    const exact = this._permissions.get(this._key(query.tool));
    if (exact) {
      if (exact.expiresAt && Date.now() > exact.expiresAt) {
        this._permissions.delete(this._key(query.tool));
        return 'ask';
      }
      return exact.level;
    }

    // Check pattern matches (glob-style: "bash:*" matches "bash:ls", etc.)
    for (const [, entry] of this._permissions) {
      if (entry.pattern && this._matchPattern(entry.pattern, query.tool)) {
        if (entry.expiresAt && Date.now() > entry.expiresAt) continue;
        return entry.level;
      }
    }

    return 'ask';
  }

  setSessionOverride(tool: string, level: PermissionLevel): void {
    this._sessionOverrides.set(this._key(tool), level);
  }

  clearSessionOverrides(): void {
    this._sessionOverrides.clear();
  }

  getAll(): PermissionEntry[] {
    return [...this._permissions.values()];
  }

  toJSON(): Record<string, PermissionEntry> {
    const obj: Record<string, PermissionEntry> = {};
    for (const [key, entry] of this._permissions) {
      obj[key] = entry;
    }
    return obj;
  }

  loadFrom(data: Record<string, PermissionEntry>): void {
    this._permissions.clear();
    for (const [key, entry] of Object.entries(data)) {
      this._permissions.set(key, entry);
    }
  }

  private _key(tool: string, pattern?: string): string {
    return pattern ? `${tool}:${pattern}` : tool;
  }

  private _matchPattern(pattern: string, tool: string): boolean {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
    return regex.test(tool);
  }
}

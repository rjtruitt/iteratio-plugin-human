import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PermissionStore, PermissionLevel, PermissionEntry } from '../core/PermissionStore';

describe('PermissionStore', () => {
  let store: PermissionStore;

  beforeEach(() => {
    store = new PermissionStore();
    vi.restoreAllMocks();
  });

  describe('default state', () => {
    it('returns "ask" for unknown tools', () => {
      expect(store.check({ tool: 'unknown_tool' })).toBe('ask');
    });

    it('returns "ask" for any arbitrary tool name', () => {
      expect(store.check({ tool: 'bash' })).toBe('ask');
      expect(store.check({ tool: 'read_file' })).toBe('ask');
      expect(store.check({ tool: 'write_file' })).toBe('ask');
    });

    it('getAll() returns empty array initially', () => {
      expect(store.getAll()).toEqual([]);
    });

    it('toJSON() returns empty object initially', () => {
      expect(store.toJSON()).toEqual({});
    });
  });

  describe('grant and check', () => {
    it('grant "allow" then check returns "allow"', () => {
      store.grant('bash', 'allow');
      expect(store.check({ tool: 'bash' })).toBe('allow');
    });

    it('grant "deny" then check returns "deny"', () => {
      store.grant('write_file', 'deny');
      expect(store.check({ tool: 'write_file' })).toBe('deny');
    });

    it('grant "ask" then check returns "ask"', () => {
      store.grant('read_file', 'ask');
      expect(store.check({ tool: 'read_file' })).toBe('ask');
    });

    it('grant "ask_once" then check returns "ask_once"', () => {
      store.grant('dangerous_tool', 'ask_once');
      expect(store.check({ tool: 'dangerous_tool' })).toBe('ask_once');
    });

    it('overwriting a grant updates the level', () => {
      store.grant('bash', 'allow');
      expect(store.check({ tool: 'bash' })).toBe('allow');
      store.grant('bash', 'deny');
      expect(store.check({ tool: 'bash' })).toBe('deny');
    });
  });

  describe('revoke', () => {
    it('grant then revoke returns "ask"', () => {
      store.grant('bash', 'allow');
      store.revoke('bash');
      expect(store.check({ tool: 'bash' })).toBe('ask');
    });

    it('revoking a non-existent permission does not throw', () => {
      expect(() => store.revoke('nonexistent')).not.toThrow();
    });

    it('revoke removes from getAll()', () => {
      store.grant('bash', 'allow');
      store.grant('read_file', 'deny');
      store.revoke('bash');
      const all = store.getAll();
      expect(all).toHaveLength(1);
      expect(all[0].tool).toBe('read_file');
    });

    it('revoke also clears session override for that tool', () => {
      store.grant('bash', 'allow');
      store.setSessionOverride('bash', 'deny');
      store.revoke('bash');
      // After revoke, both stored permission and session override are gone
      expect(store.check({ tool: 'bash' })).toBe('ask');
    });
  });

  describe('session overrides', () => {
    it('session override takes priority over stored permission', () => {
      store.grant('bash', 'allow');
      store.setSessionOverride('bash', 'deny');
      expect(store.check({ tool: 'bash' })).toBe('deny');
    });

    it('session override works even without stored permission', () => {
      store.setSessionOverride('bash', 'allow');
      expect(store.check({ tool: 'bash' })).toBe('allow');
    });

    it('setting a new session override replaces the old one', () => {
      store.setSessionOverride('bash', 'allow');
      store.setSessionOverride('bash', 'deny');
      expect(store.check({ tool: 'bash' })).toBe('deny');
    });
  });

  describe('clearSessionOverrides', () => {
    it('clears all session overrides and falls back to stored', () => {
      store.grant('bash', 'allow');
      store.grant('read_file', 'deny');
      store.setSessionOverride('bash', 'deny');
      store.setSessionOverride('read_file', 'allow');

      store.clearSessionOverrides();

      expect(store.check({ tool: 'bash' })).toBe('allow');
      expect(store.check({ tool: 'read_file' })).toBe('deny');
    });

    it('after clearing overrides, unknown tools return "ask"', () => {
      store.setSessionOverride('bash', 'allow');
      store.clearSessionOverrides();
      expect(store.check({ tool: 'bash' })).toBe('ask');
    });

    it('clearSessionOverrides does not affect stored permissions', () => {
      store.grant('bash', 'allow');
      store.setSessionOverride('bash', 'deny');
      store.clearSessionOverrides();
      expect(store.getAll()).toHaveLength(1);
      expect(store.getAll()[0].level).toBe('allow');
    });
  });

  describe('expiration', () => {
    it('permission with expiresAt in the past returns "ask"', () => {
      const pastTime = Date.now() - 10000;
      store.grant('bash', 'allow', { expiresAt: pastTime });
      expect(store.check({ tool: 'bash' })).toBe('ask');
    });

    it('permission with expiresAt in the future returns the granted level', () => {
      const futureTime = Date.now() + 60000;
      store.grant('bash', 'allow', { expiresAt: futureTime });
      expect(store.check({ tool: 'bash' })).toBe('allow');
    });

    it('expired permission is removed from the store on check', () => {
      const pastTime = Date.now() - 10000;
      store.grant('bash', 'allow', { expiresAt: pastTime });
      store.check({ tool: 'bash' });
      // After checking, the expired entry should be removed
      expect(store.getAll()).toHaveLength(0);
    });

    it('permission expires between checks', () => {
      vi.useFakeTimers();
      const now = Date.now();
      store.grant('bash', 'allow', { expiresAt: now + 5000 });

      expect(store.check({ tool: 'bash' })).toBe('allow');

      vi.advanceTimersByTime(6000);
      expect(store.check({ tool: 'bash' })).toBe('ask');

      vi.useRealTimers();
    });
  });

  describe('pattern matching', () => {
    it('grant with pattern "bash:*" matches "bash:ls"', () => {
      store.grant('bash', 'allow', { pattern: 'bash:*' });
      expect(store.check({ tool: 'bash:ls' })).toBe('allow');
    });

    it('grant with pattern "bash:*" matches "bash:grep"', () => {
      store.grant('bash', 'allow', { pattern: 'bash:*' });
      expect(store.check({ tool: 'bash:grep' })).toBe('allow');
    });

    it('grant with pattern "bash:*" does not match "read_file"', () => {
      store.grant('bash', 'allow', { pattern: 'bash:*' });
      expect(store.check({ tool: 'read_file' })).toBe('ask');
    });

    it('grant with pattern "file:read_*" matches "file:read_json"', () => {
      store.grant('file', 'allow', { pattern: 'file:read_*' });
      expect(store.check({ tool: 'file:read_json' })).toBe('allow');
    });

    it('grant with pattern "file:read_*" does not match "file:write_json"', () => {
      store.grant('file', 'allow', { pattern: 'file:read_*' });
      expect(store.check({ tool: 'file:write_json' })).toBe('ask');
    });

    it('wildcard ? matches single character', () => {
      store.grant('bash', 'allow', { pattern: 'bash:l?' });
      expect(store.check({ tool: 'bash:ls' })).toBe('allow');
      expect(store.check({ tool: 'bash:ll' })).toBe('allow');
      expect(store.check({ tool: 'bash:list' })).toBe('ask');
    });

    it('expired pattern-based permission is skipped', () => {
      const pastTime = Date.now() - 10000;
      store.grant('bash', 'allow', { pattern: 'bash:*', expiresAt: pastTime });
      expect(store.check({ tool: 'bash:ls' })).toBe('ask');
    });

    it('exact match takes priority over pattern match', () => {
      store.grant('bash', 'deny', { pattern: 'bash:*' });
      store.grant('bash:ls', 'allow');
      expect(store.check({ tool: 'bash:ls' })).toBe('allow');
    });
  });

  describe('multiple permissions', () => {
    it('different tools have different levels', () => {
      store.grant('bash', 'allow');
      store.grant('write_file', 'deny');
      store.grant('read_file', 'ask_once');

      expect(store.check({ tool: 'bash' })).toBe('allow');
      expect(store.check({ tool: 'write_file' })).toBe('deny');
      expect(store.check({ tool: 'read_file' })).toBe('ask_once');
    });

    it('getAll() returns all stored permissions', () => {
      store.grant('bash', 'allow');
      store.grant('write_file', 'deny');
      store.grant('read_file', 'ask_once');

      const all = store.getAll();
      expect(all).toHaveLength(3);
      const tools = all.map((e) => e.tool);
      expect(tools).toContain('bash');
      expect(tools).toContain('write_file');
      expect(tools).toContain('read_file');
    });
  });

  describe('serialization', () => {
    it('toJSON() then loadFrom() round-trip preserves data', () => {
      store.grant('bash', 'allow', { grantedBy: 'user' });
      store.grant('write_file', 'deny', { pattern: 'write:*', expiresAt: Date.now() + 60000 });
      store.grant('read_file', 'ask_once');

      const json = store.toJSON();
      const newStore = new PermissionStore();
      newStore.loadFrom(json);

      expect(newStore.check({ tool: 'bash' })).toBe('allow');
      expect(newStore.check({ tool: 'write:config' })).toBe('deny');
      expect(newStore.check({ tool: 'read_file' })).toBe('ask_once');

      const allOriginal = store.getAll();
      const allLoaded = newStore.getAll();
      expect(allLoaded).toHaveLength(allOriginal.length);
    });

    it('loadFrom() clears existing permissions', () => {
      store.grant('bash', 'allow');
      store.grant('read_file', 'deny');

      const otherStore = new PermissionStore();
      otherStore.grant('write_file', 'ask_once');
      const json = otherStore.toJSON();

      store.loadFrom(json);
      expect(store.getAll()).toHaveLength(1);
      expect(store.check({ tool: 'bash' })).toBe('ask');
      expect(store.check({ tool: 'write_file' })).toBe('ask_once');
    });

    it('toJSON() includes all entry fields', () => {
      const futureTime = Date.now() + 60000;
      store.grant('bash', 'allow', { pattern: 'bash:*', expiresAt: futureTime, grantedBy: 'admin' });

      const json = store.toJSON();
      const key = Object.keys(json)[0];
      const entry = json[key];

      expect(entry.tool).toBe('bash');
      expect(entry.pattern).toBe('bash:*');
      expect(entry.level).toBe('allow');
      expect(entry.expiresAt).toBe(futureTime);
      expect(entry.grantedBy).toBe('admin');
      expect(entry.grantedAt).toBeTypeOf('number');
    });

    it('loadFrom() does not affect session overrides', () => {
      store.setSessionOverride('bash', 'deny');
      store.loadFrom({});
      // Session override should still be in effect
      expect(store.check({ tool: 'bash' })).toBe('deny');
    });
  });

  describe('grantedBy and grantedAt', () => {
    it('grantedAt is set to current time on grant', () => {
      vi.useFakeTimers();
      const now = Date.now();
      store.grant('bash', 'allow');

      const entry = store.getAll()[0];
      expect(entry.grantedAt).toBe(now);
      vi.useRealTimers();
    });

    it('grantedBy is set when provided', () => {
      store.grant('bash', 'allow', { grantedBy: 'user_action' });
      const entry = store.getAll()[0];
      expect(entry.grantedBy).toBe('user_action');
    });

    it('grantedBy is undefined when not provided', () => {
      store.grant('bash', 'allow');
      const entry = store.getAll()[0];
      expect(entry.grantedBy).toBeUndefined();
    });

    it('regrant updates grantedAt', () => {
      vi.useFakeTimers();
      store.grant('bash', 'allow');
      const firstEntry = store.getAll()[0];

      vi.advanceTimersByTime(5000);
      store.grant('bash', 'deny');
      const secondEntry = store.getAll()[0];

      expect(secondEntry.grantedAt).toBe(firstEntry.grantedAt + 5000);
      vi.useRealTimers();
    });
  });

  describe('revoking pattern-based permissions', () => {
    it('revoke with pattern removes the pattern-based permission', () => {
      store.grant('bash', 'allow', { pattern: 'bash:*' });
      expect(store.check({ tool: 'bash:ls' })).toBe('allow');

      store.revoke('bash', 'bash:*');
      expect(store.check({ tool: 'bash:ls' })).toBe('ask');
    });

    it('revoking pattern does not affect exact tool permission', () => {
      store.grant('bash', 'allow');
      store.grant('bash', 'deny', { pattern: 'bash:*' });

      store.revoke('bash', 'bash:*');

      // Exact tool permission should still exist
      expect(store.check({ tool: 'bash' })).toBe('allow');
    });

    it('revoking exact does not affect pattern permission', () => {
      store.grant('bash', 'allow');
      store.grant('bash', 'deny', { pattern: 'bash:*' });

      store.revoke('bash');

      // Pattern permission should still work
      expect(store.check({ tool: 'bash:ls' })).toBe('deny');
      // Exact match is gone
      expect(store.check({ tool: 'bash' })).toBe('ask');
    });
  });

  describe('ask_once level', () => {
    it('ask_once is returned as a valid level', () => {
      store.grant('dangerous_tool', 'ask_once');
      expect(store.check({ tool: 'dangerous_tool' })).toBe('ask_once');
    });

    it('ask_once is preserved in serialization', () => {
      store.grant('dangerous_tool', 'ask_once');
      const json = store.toJSON();
      const newStore = new PermissionStore();
      newStore.loadFrom(json);
      expect(newStore.check({ tool: 'dangerous_tool' })).toBe('ask_once');
    });

    it('session override can override ask_once', () => {
      store.grant('dangerous_tool', 'ask_once');
      store.setSessionOverride('dangerous_tool', 'allow');
      expect(store.check({ tool: 'dangerous_tool' })).toBe('allow');
    });
  });

  describe('edge cases', () => {
    it('empty string tool name works', () => {
      store.grant('', 'allow');
      expect(store.check({ tool: '' })).toBe('allow');
    });

    it('tool name with special characters', () => {
      store.grant('mcp__github__create_pr', 'allow');
      expect(store.check({ tool: 'mcp__github__create_pr' })).toBe('allow');
    });

    it('check with args does not affect basic behavior', () => {
      store.grant('bash', 'allow');
      expect(store.check({ tool: 'bash', args: { command: 'ls' } })).toBe('allow');
    });

    it('multiple pattern-based permissions for same tool', () => {
      store.grant('file', 'allow', { pattern: 'file:read_*' });
      store.grant('file', 'deny', { pattern: 'file:write_*' });

      expect(store.check({ tool: 'file:read_json' })).toBe('allow');
      expect(store.check({ tool: 'file:write_json' })).toBe('deny');
    });
  });
});

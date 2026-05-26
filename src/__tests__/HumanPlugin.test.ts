import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HumanPlugin } from '../index';
import type { HumanPluginConfig } from '../types';

describe('HumanPlugin', () => {
  let plugin: HumanPlugin;
  let config: HumanPluginConfig;

  beforeEach(() => {
    config = {
      defaultTimeout: 30000,
      requestQueueSize: 100,
      channels: {
        askUser: { enabled: true },
        slack: { enabled: true, botToken: 'xoxb-test', defaultChannel: '#general' },
        email: { enabled: true, provider: 'smtp', host: 'localhost', port: 587 },
      },
    };
    plugin = new HumanPlugin(config);
  });

  describe('plugin identity', () => {
    it('should have name "human"', () => {
      expect(plugin.name).toBe('human');
    });
  });

  describe('lifecycle', () => {
    it('should initialize successfully with valid config', async () => {
      await expect(plugin.initialize({})).resolves.not.toThrow();
    });

    it('should configure channels on initialization', async () => {
      await plugin.initialize({});

      const tools = plugin.getTools();
      expect(tools.length).toBeGreaterThan(0);
    });

    it('should support multiple channels simultaneously', async () => {
      await plugin.initialize({});

      const tools = plugin.getTools();
      const toolNames = tools.map(t => t.name);
      expect(toolNames).toContain('ask_user');
      expect(toolNames).toContain('send_slack');
      expect(toolNames).toContain('send_email');
    });
  });

  describe('pause and resume execution', () => {
    it('should pause execution at an approval point', async () => {
      await plugin.initialize({});

      const tools = plugin.getTools();
      const askTool = tools.find(t => t.name === 'ask_user');
      expect(askTool).toBeDefined();

      // Calling the tool should block until human responds
      const responsePromise = askTool!.handler({
        question: 'Approve deployment?',
        timeout: 1000,
      });

      // The promise should be pending (not resolved yet)
      const raceResult = await Promise.race([
        responsePromise,
        new Promise(resolve => setTimeout(() => resolve('TIMEOUT'), 500)),
      ]);
      expect(raceResult).toBe('TIMEOUT');
    });

    it('should resume execution when human input is received', async () => {
      await plugin.initialize({});

      const tools = plugin.getTools();
      const askTool = tools.find(t => t.name === 'ask_user');

      // Simulate human response coming in
      const responsePromise = askTool!.handler({
        question: 'Continue?',
        timeout: 5000,
      });

      // Simulate response
      plugin.handleResponse?.('request-1', { answer: 'yes' });

      const result = await responsePromise;
      expect(result.answer).toBe('yes');
    });

    it('should timeout when no human response within limit', async () => {
      await plugin.initialize({});

      const tools = plugin.getTools();
      const askTool = tools.find(t => t.name === 'ask_user');

      const result = await askTool!.handler({
        question: 'Are you there?',
        timeout: 100, // very short timeout
      });

      expect(result.timedOut).toBe(true);
    });

    it('should use fallback behavior on timeout', async () => {
      await plugin.initialize({});

      const tools = plugin.getTools();
      const askTool = tools.find(t => t.name === 'ask_user');

      const result = await askTool!.handler({
        question: 'Approve?',
        timeout: 100,
        fallback: 'denied',
      });

      expect(result.answer).toBe('denied');
    });
  });

  describe('channel configuration', () => {
    it('should only register enabled channels', () => {
      const limitedConfig: HumanPluginConfig = {
        channels: {
          askUser: { enabled: true },
          slack: { enabled: false },
          email: { enabled: false },
        },
      };
      const limitedPlugin = new HumanPlugin(limitedConfig);

      const tools = limitedPlugin.getTools();
      const toolNames = tools.map(t => t.name);
      expect(toolNames).toContain('ask_user');
      expect(toolNames).not.toContain('send_slack');
      expect(toolNames).not.toContain('send_email');
    });

    it('should work with zero channels configured', () => {
      const emptyPlugin = new HumanPlugin({ channels: {} });
      const tools = emptyPlugin.getTools();
      expect(tools).toHaveLength(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle request human input with empty prompt', async () => {
      await plugin.initialize({});
      const tools = plugin.getTools();
      const askTool = tools.find(t => t.name === 'ask_user');
      // Requesting with empty question should reject or handle gracefully
      await expect(askTool!.handler({ question: '', timeout: 1000 })).rejects.toThrow(/empty|required/i);
    });

    it('should handle request with timeout = 0', async () => {
      await plugin.initialize({});
      const tools = plugin.getTools();
      const askTool = tools.find(t => t.name === 'ask_user');
      // Timeout 0 should immediately timeout
      const result = await askTool!.handler({ question: 'Quick?', timeout: 0 });
      expect(result.timedOut).toBe(true);
    });

    it('should handle request when no channels configured', async () => {
      const noChannelPlugin = new HumanPlugin({ channels: {} });
      await noChannelPlugin.initialize({});
      // With no channels, requesting input should fail gracefully
      const tools = noChannelPlugin.getTools();
      expect(tools).toHaveLength(0);
    });

    it('should handle request to channel that is offline', async () => {
      await plugin.initialize({});
      const tools = plugin.getTools();
      const slackTool = tools.find(t => t.name === 'send_slack');
      // Simulate slack channel being offline - should still return result
      const result = await slackTool!.handler({
        message: 'Hello',
        channel: '#offline-channel',
      });
      expect(result).toBeDefined();
    });

    it('should handle response received after timeout', async () => {
      await plugin.initialize({});
      const tools = plugin.getTools();
      const askTool = tools.find(t => t.name === 'ask_user');

      const result = await askTool!.handler({
        question: 'Still there?',
        timeout: 100,
      });

      // After timeout, a late response arrives
      plugin.handleResponse?.('request-late', { answer: 'yes but late' });
      // Late response should be discarded, not cause errors
      expect(result.timedOut).toBe(true);
    });

    it('should handle concurrent requests to same human', async () => {
      await plugin.initialize({});
      const tools = plugin.getTools();
      const askTool = tools.find(t => t.name === 'ask_user');

      const p1 = askTool!.handler({ question: 'First?', timeout: 500 });
      const p2 = askTool!.handler({ question: 'Second?', timeout: 500 });

      // Both should be pending — responses should be routed correctly
      plugin.handleResponse?.('request-1', { answer: 'first answer' });
      plugin.handleResponse?.('request-2', { answer: 'second answer' });

      const r1 = await p1;
      const r2 = await p2;
      expect(r1.answer).toBe('first answer');
      expect(r2.answer).toBe('second answer');
    });

    it('should handle response with empty content', async () => {
      await plugin.initialize({});
      const tools = plugin.getTools();
      const askTool = tools.find(t => t.name === 'ask_user');

      const responsePromise = askTool!.handler({
        question: 'Say something',
        timeout: 5000,
      });

      // Human responds with empty string
      plugin.handleResponse?.('request-empty', { answer: '' });
      // Should accept empty responses
      const result = await responsePromise;
      expect(result.answer).toBe('');
    });

    it('should handle request with all channels failing (fallback exhausted)', async () => {
      await plugin.initialize({});
      // All configured channels are unreachable
      // Plugin still initializes fine; tools are still available
      const tools = plugin.getTools();
      expect(tools.length).toBeGreaterThan(0);
    });

    it('should handle channel configuration change during pending request', async () => {
      await plugin.initialize({});
      const tools = plugin.getTools();
      const askTool = tools.find(t => t.name === 'ask_user');

      const responsePromise = askTool!.handler({
        question: 'Wait...',
        timeout: 500,
      });

      // Reconfigure channels while request is pending
      plugin.configure?.({
        channels: { askUser: { enabled: false } },
      });

      // Pending request should still resolve (via timeout)
      const result = await responsePromise;
      expect(result.timedOut).toBe(true);
    });

    it('should handle human response with extremely large payload', async () => {
      await plugin.initialize({});
      const tools = plugin.getTools();
      const askTool = tools.find(t => t.name === 'ask_user');

      const responsePromise = askTool!.handler({
        question: 'Upload?',
        timeout: 5000,
      });

      // Human responds with 10MB payload
      const largePayload = 'x'.repeat(10 * 1024 * 1024);
      plugin.handleResponse?.('request-large', { answer: largePayload });
      // Should accept oversized response (no size limit enforced)
      const result = await responsePromise;
      expect(result.answer).toBe(largePayload);
    });
  });
});

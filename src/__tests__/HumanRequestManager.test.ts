import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HumanRequestManager } from '../HumanRequestManager';

describe('HumanRequestManager', () => {
  let manager: HumanRequestManager;
  let mockChannels: Map<string, any>;

  beforeEach(() => {
    mockChannels = new Map([
      ['slack', {
        send: vi.fn().mockResolvedValue({ id: 'msg-1' }),
        name: 'slack',
        priority: 1,
      }],
      ['email', {
        send: vi.fn().mockResolvedValue({ id: 'email-1' }),
        name: 'email',
        priority: 2,
      }],
      ['sms', {
        send: vi.fn().mockResolvedValue({ id: 'sms-1' }),
        name: 'sms',
        priority: 3,
      }],
    ]);

    manager = new HumanRequestManager({
      maxQueueSize: 100,
      defaultTimeout: 30000,
    });
  });

  describe('request human input', () => {
    it('should create a pending request with unique ID', () => {
      const request = manager.createRequest({
        question: 'Approve this?',
        channel: 'slack',
      });

      expect(request.id).toBeDefined();
      expect(typeof request.id).toBe('string');
      expect(request.status).toBe('pending');
    });

    it('should store the request in the queue', () => {
      manager.createRequest({ question: 'Test?', channel: 'slack' });
      manager.createRequest({ question: 'Test 2?', channel: 'email' });

      expect(manager.getPendingRequests()).toHaveLength(2);
    });

    it('should reject when queue is full', () => {
      const smallManager = new HumanRequestManager({
        maxQueueSize: 2,
        defaultTimeout: 30000,
      });

      smallManager.createRequest({ question: 'Q1', channel: 'slack' });
      smallManager.createRequest({ question: 'Q2', channel: 'slack' });

      expect(() =>
        smallManager.createRequest({ question: 'Q3', channel: 'slack' })
      ).toThrow(/queue.*full|capacity/i);
    });
  });

  describe('route request to correct channel', () => {
    it('should route to the specified channel', async () => {
      const request = manager.createRequest({ question: 'Approve?', channel: 'slack' });
      await manager.dispatch(request, mockChannels);

      expect(mockChannels.get('slack')!.send).toHaveBeenCalledWith(
        expect.objectContaining({ question: 'Approve?' })
      );
      expect(mockChannels.get('email')!.send).not.toHaveBeenCalled();
    });

    it('should throw when routing to an unknown channel', async () => {
      const request = manager.createRequest({ question: 'Test?', channel: 'pigeon' });

      await expect(manager.dispatch(request, mockChannels)).rejects.toThrow(/unknown.*channel|not found/i);
    });
  });

  describe('timeout handling', () => {
    it('should timeout after the configured duration', async () => {
      vi.useFakeTimers();

      const request = manager.createRequest({
        question: 'Hello?',
        channel: 'slack',
        timeout: 1000,
      });

      const resultPromise = manager.waitForResponse(request.id);

      vi.advanceTimersByTime(1100);

      const result = await resultPromise;
      expect(result.timedOut).toBe(true);

      vi.useRealTimers();
    });

    it('should use defaultTimeout when no timeout specified', async () => {
      vi.useFakeTimers();

      const request = manager.createRequest({
        question: 'Hello?',
        channel: 'slack',
        // no timeout specified — should use defaultTimeout (30000)
      });

      const resultPromise = manager.waitForResponse(request.id);

      vi.advanceTimersByTime(30100);

      const result = await resultPromise;
      expect(result.timedOut).toBe(true);

      vi.useRealTimers();
    });
  });

  describe('multi-channel dispatch', () => {
    it('should try Slack first, fallback to Email on failure', async () => {
      mockChannels.get('slack')!.send.mockRejectedValue(new Error('Slack down'));

      const request = manager.createRequest({
        question: 'Urgent approval needed',
        channel: 'slack',
        fallbackChannels: ['email'],
      });

      await manager.dispatch(request, mockChannels);

      expect(mockChannels.get('slack')!.send).toHaveBeenCalled();
      expect(mockChannels.get('email')!.send).toHaveBeenCalled();
    });

    it('should stop at first successful channel', async () => {
      const request = manager.createRequest({
        question: 'Test',
        channel: 'slack',
        fallbackChannels: ['email', 'sms'],
      });

      await manager.dispatch(request, mockChannels);

      expect(mockChannels.get('slack')!.send).toHaveBeenCalled();
      expect(mockChannels.get('email')!.send).not.toHaveBeenCalled();
    });
  });

  describe('response routing', () => {
    it('should route response back to waiting agent', async () => {
      const request = manager.createRequest({ question: 'Yes or no?', channel: 'slack' });
      const responsePromise = manager.waitForResponse(request.id);

      manager.receiveResponse(request.id, { answer: 'yes', respondedBy: 'user@test.com' });

      const result = await responsePromise;
      expect(result.answer).toBe('yes');
      expect(result.respondedBy).toBe('user@test.com');
    });

    it('should ignore response for unknown request ID', () => {
      expect(() =>
        manager.receiveResponse('nonexistent-id', { answer: 'hello' })
      ).toThrow(/unknown|not found|no pending/i);
    });
  });

  describe('cancel pending request', () => {
    it('should cancel a pending request', () => {
      const request = manager.createRequest({ question: 'Cancel me', channel: 'slack' });

      manager.cancelRequest(request.id);

      expect(manager.getPendingRequests()).toHaveLength(0);
    });

    it('should resolve waitForResponse with cancelled status', async () => {
      const request = manager.createRequest({ question: 'Cancel me', channel: 'slack' });
      const responsePromise = manager.waitForResponse(request.id);

      manager.cancelRequest(request.id);

      const result = await responsePromise;
      expect(result.cancelled).toBe(true);
    });
  });

  describe('priority-based routing', () => {
    it('should process high-priority requests before low-priority', () => {
      manager.createRequest({ question: 'Low', channel: 'slack', priority: 3 });
      manager.createRequest({ question: 'High', channel: 'slack', priority: 1 });
      manager.createRequest({ question: 'Medium', channel: 'slack', priority: 2 });

      const pending = manager.getPendingRequests();
      expect(pending[0].question).toBe('High');
      expect(pending[1].question).toBe('Medium');
      expect(pending[2].question).toBe('Low');
    });
  });
});

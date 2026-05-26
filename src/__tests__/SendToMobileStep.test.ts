import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SendToMobileStep } from '../SendToMobileStep';

describe('SendToMobileStep', () => {
  let step: SendToMobileStep;

  beforeEach(() => {
    step = new SendToMobileStep();
  });

  describe('execute(context)', () => {
    it('should send notification to mobile', async () => {
      const context = {
        message: 'Approval needed for deployment',
        recipient: 'user-123',
        channels: ['push', 'sms'],
      };
      const result = await (step as any).execute(context);
      expect(result.sent).toBe(true);
      expect(result.recipient).toBe('user-123');
    });

    it('should select correct channel based on config', async () => {
      const context = {
        message: 'Review required',
        recipient: 'user-456',
        channels: ['push', 'sms', 'email'],
        preferredChannel: 'sms',
      };
      const result = await (step as any).execute(context);
      expect(result.channelUsed).toBe('sms');
    });

    it('should fall back to next channel on failure', async () => {
      const context = {
        message: 'Urgent: server down',
        recipient: 'user-789',
        channels: ['push', 'sms', 'email'],
        failChannels: ['push'],
      };
      const result = await (step as any).execute(context);
      expect(result.channelUsed).toBe('sms');
    });

    it('should respect timeout', async () => {
      const context = {
        message: 'Time-sensitive approval',
        recipient: 'user-123',
        channels: ['push'],
        timeout: 100,
      };
      const result = await (step as any).execute(context);
      expect(result.sent).toBe(true);
    });

    it('should handle all channels offline', async () => {
      const context = {
        message: 'Critical alert',
        recipient: 'user-000',
        channels: ['push', 'sms', 'email'],
        failChannels: ['push', 'sms', 'email'],
      };
      const result = await (step as any).execute(context);
      expect(result.sent).toBe(false);
      expect(result.error).toMatch(/no channels available/i);
    });
  });
});

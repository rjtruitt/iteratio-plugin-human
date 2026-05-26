import { describe, it, expect, vi, beforeEach } from 'vitest';

// Inline mock implementations matching the shapes from iteratio/src/__test__/MockChannels
class MockSlackClient {
  sentMessages: Array<{ to: string; content: string; metadata?: any; timestamp: number }> = [];
  private shouldThrow = false;

  async postMessage(channel: string, text: string, opts?: any) {
    if (this.shouldThrow) throw new Error('MockSlack: API error');
    this.sentMessages.push({ to: channel, content: text, metadata: opts, timestamp: Date.now() });
    return { ok: true, ts: `${Date.now()}.000` };
  }

  setThrow(v: boolean) { this.shouldThrow = v; }
  reset() { this.sentMessages = []; this.shouldThrow = false; }
}

class MockDiscordClient {
  sentMessages: Array<{ to: string; content: string; timestamp: number }> = [];
  private shouldThrow = false;

  async sendMessage(channelId: string, content: string) {
    if (this.shouldThrow) throw new Error('MockDiscord: API error');
    this.sentMessages.push({ to: channelId, content, timestamp: Date.now() });
    return { id: `msg-${this.sentMessages.length}` };
  }

  setThrow(v: boolean) { this.shouldThrow = v; }
  reset() { this.sentMessages = []; this.shouldThrow = false; }
}

class MockEmailClient {
  sentEmails: Array<{ to: string; subject: string; body: string; timestamp: number }> = [];
  private shouldThrow = false;

  async send(to: string, subject: string, body: string) {
    if (this.shouldThrow) throw new Error('MockEmail: SMTP error');
    this.sentEmails.push({ to, subject, body, timestamp: Date.now() });
    return { messageId: `email-${this.sentEmails.length}` };
  }

  setThrow(v: boolean) { this.shouldThrow = v; }
  reset() { this.sentEmails = []; this.shouldThrow = false; }
}

class MockSMSClient {
  sentSMS: Array<{ to: string; content: string; timestamp: number }> = [];
  private shouldThrow = false;

  async send(to: string, body: string) {
    if (this.shouldThrow) throw new Error('MockSMS: Twilio error');
    this.sentSMS.push({ to, content: body, timestamp: Date.now() });
    return { sid: `sms-${this.sentSMS.length}` };
  }

  setThrow(v: boolean) { this.shouldThrow = v; }
  reset() { this.sentSMS = []; this.shouldThrow = false; }
}

class MockTelegramClient {
  sentMessages: Array<{ to: string; content: string; timestamp: number }> = [];
  private shouldThrow = false;

  async sendMessage(chatId: string, text: string) {
    if (this.shouldThrow) throw new Error('MockTelegram: Bot API error');
    this.sentMessages.push({ to: chatId, content: text, timestamp: Date.now() });
    return { message_id: this.sentMessages.length };
  }

  setThrow(v: boolean) { this.shouldThrow = v; }
  reset() { this.sentMessages = []; this.shouldThrow = false; }
}

class MockWhatsAppClient {
  sentMessages: Array<{ to: string; content: string; timestamp: number }> = [];
  private shouldThrow = false;

  async sendMessage(to: string, text: string) {
    if (this.shouldThrow) throw new Error('MockWhatsApp: API error');
    this.sentMessages.push({ to, content: text, timestamp: Date.now() });
    return { id: `wa-${this.sentMessages.length}` };
  }

  setThrow(v: boolean) { this.shouldThrow = v; }
  reset() { this.sentMessages = []; this.shouldThrow = false; }
}

class MockWebhookClient {
  sentPayloads: Array<{ url: string; payload: any; timestamp: number }> = [];
  private shouldThrow = false;

  async post(url: string, payload: any) {
    if (this.shouldThrow) throw new Error('MockWebhook: connection refused');
    this.sentPayloads.push({ url, payload, timestamp: Date.now() });
    return { status: 200 };
  }

  setThrow(v: boolean) { this.shouldThrow = v; }
  reset() { this.sentPayloads = []; this.shouldThrow = false; }
}

class MockPushNotificationClient {
  sentNotifications: Array<{ token: string; title: string; body: string; timestamp: number }> = [];
  private shouldThrow = false;

  async send(token: string, title: string, body: string) {
    if (this.shouldThrow) throw new Error('MockPush: FCM error');
    this.sentNotifications.push({ token, title, body, timestamp: Date.now() });
    return { success: true };
  }

  setThrow(v: boolean) { this.shouldThrow = v; }
  reset() { this.sentNotifications = []; this.shouldThrow = false; }
}

// Channel wrappers — these are what the plugin provides
import { SlackChannel } from '../channels/SlackChannel';
import { DiscordChannel } from '../channels/DiscordChannel';
import { EmailChannel } from '../channels/EmailChannel';
import { SMSChannel } from '../channels/SMSChannel';
import { TelegramChannel } from '../channels/TelegramChannel';
import { WhatsAppChannel } from '../channels/WhatsAppChannel';
import { WebhookChannel } from '../channels/WebhookChannel';
import { PushNotificationChannel } from '../channels/PushNotificationChannel';
import { AskUserChannel } from '../channels/AskUserChannel';

describe('Channels', () => {
  describe('SlackChannel', () => {
    let client: MockSlackClient;
    let channel: SlackChannel;

    beforeEach(() => {
      client = new MockSlackClient();
      channel = new SlackChannel({ enabled: true, client, defaultChannel: '#general' });
    });

    it('should send message via MockSlackClient', async () => {
      await channel.send({ to: '#ops', message: 'Deploy approved' });

      expect(client.sentMessages).toHaveLength(1);
      expect(client.sentMessages[0].to).toBe('#ops');
      expect(client.sentMessages[0].content).toBe('Deploy approved');
    });

    it('should handle send failure gracefully', async () => {
      client.setThrow(true);

      await expect(
        channel.send({ to: '#ops', message: 'Will fail' })
      ).rejects.toThrow(/API error/);
    });

    it('should format message with blocks when provided', async () => {
      await channel.send({
        to: '#ops',
        message: 'Approval needed',
        blocks: [{ type: 'section', text: { type: 'mrkdwn', text: 'Approve?' } }],
      });

      expect(client.sentMessages[0].metadata).toBeDefined();
    });
  });

  describe('DiscordChannel', () => {
    let client: MockDiscordClient;
    let channel: DiscordChannel;

    beforeEach(() => {
      client = new MockDiscordClient();
      channel = new DiscordChannel({ enabled: true, client });
    });

    it('should send message via MockDiscordClient', async () => {
      await channel.send({ to: 'channel-123', message: 'Hello Discord' });

      expect(client.sentMessages).toHaveLength(1);
      expect(client.sentMessages[0].content).toBe('Hello Discord');
    });

    it('should handle send failure gracefully', async () => {
      client.setThrow(true);

      await expect(
        channel.send({ to: 'ch', message: 'fail' })
      ).rejects.toThrow(/API error/);
    });
  });

  describe('EmailChannel', () => {
    let client: MockEmailClient;
    let channel: EmailChannel;

    beforeEach(() => {
      client = new MockEmailClient();
      channel = new EmailChannel({ enabled: true, client });
    });

    it('should send email via MockEmailClient', async () => {
      await channel.send({ to: 'user@test.com', subject: 'Approval', message: 'Please approve' });

      expect(client.sentEmails).toHaveLength(1);
      expect(client.sentEmails[0].to).toBe('user@test.com');
      expect(client.sentEmails[0].subject).toBe('Approval');
      expect(client.sentEmails[0].body).toBe('Please approve');
    });

    it('should handle send failure gracefully', async () => {
      client.setThrow(true);

      await expect(
        channel.send({ to: 'user@test.com', subject: 'Test', message: 'fail' })
      ).rejects.toThrow(/SMTP error/);
    });

    it('should format message as HTML when specified', async () => {
      await channel.send({
        to: 'user@test.com',
        subject: 'HTML',
        message: '<h1>Hello</h1>',
        format: 'html',
      });

      expect(client.sentEmails[0].body).toContain('<h1>');
    });
  });

  describe('SMSChannel', () => {
    let client: MockSMSClient;
    let channel: SMSChannel;

    beforeEach(() => {
      client = new MockSMSClient();
      channel = new SMSChannel({ enabled: true, client });
    });

    it('should send SMS via MockSMSClient', async () => {
      await channel.send({ to: '+1234567890', message: 'Confirm: Y/N' });

      expect(client.sentSMS).toHaveLength(1);
      expect(client.sentSMS[0].to).toBe('+1234567890');
      expect(client.sentSMS[0].content).toBe('Confirm: Y/N');
    });

    it('should handle send failure gracefully', async () => {
      client.setThrow(true);

      await expect(
        channel.send({ to: '+1', message: 'fail' })
      ).rejects.toThrow(/Twilio error/);
    });
  });

  describe('TelegramChannel', () => {
    let client: MockTelegramClient;
    let channel: TelegramChannel;

    beforeEach(() => {
      client = new MockTelegramClient();
      channel = new TelegramChannel({ enabled: true, client });
    });

    it('should send message via MockTelegramClient', async () => {
      await channel.send({ to: '12345', message: 'Telegram message' });

      expect(client.sentMessages).toHaveLength(1);
      expect(client.sentMessages[0].to).toBe('12345');
    });

    it('should handle send failure gracefully', async () => {
      client.setThrow(true);

      await expect(
        channel.send({ to: '12345', message: 'fail' })
      ).rejects.toThrow(/Bot API error/);
    });
  });

  describe('WhatsAppChannel', () => {
    let client: MockWhatsAppClient;
    let channel: WhatsAppChannel;

    beforeEach(() => {
      client = new MockWhatsAppClient();
      channel = new WhatsAppChannel({ enabled: true, client });
    });

    it('should send message via MockWhatsAppClient', async () => {
      await channel.send({ to: '+1234567890', message: 'WhatsApp ping' });

      expect(client.sentMessages).toHaveLength(1);
      expect(client.sentMessages[0].content).toBe('WhatsApp ping');
    });

    it('should handle send failure gracefully', async () => {
      client.setThrow(true);

      await expect(
        channel.send({ to: '+1', message: 'fail' })
      ).rejects.toThrow(/API error/);
    });
  });

  describe('WebhookChannel', () => {
    let client: MockWebhookClient;
    let channel: WebhookChannel;

    beforeEach(() => {
      client = new MockWebhookClient();
      channel = new WebhookChannel({ enabled: true, client, url: 'https://hook.example.com/callback' });
    });

    it('should send payload via MockWebhookClient', async () => {
      await channel.send({ message: 'webhook data', metadata: { action: 'approve' } });

      expect(client.sentPayloads).toHaveLength(1);
      expect(client.sentPayloads[0].url).toBe('https://hook.example.com/callback');
      expect(client.sentPayloads[0].payload).toEqual(expect.objectContaining({ message: 'webhook data' }));
    });

    it('should handle send failure gracefully', async () => {
      client.setThrow(true);

      await expect(
        channel.send({ message: 'fail' })
      ).rejects.toThrow(/connection refused/);
    });
  });

  describe('PushNotificationChannel', () => {
    let client: MockPushNotificationClient;
    let channel: PushNotificationChannel;

    beforeEach(() => {
      client = new MockPushNotificationClient();
      channel = new PushNotificationChannel({ enabled: true, client });
    });

    it('should send notification via MockPushNotificationClient', async () => {
      await channel.send({ to: 'device-token-abc', title: 'Action Required', message: 'Please approve' });

      expect(client.sentNotifications).toHaveLength(1);
      expect(client.sentNotifications[0].token).toBe('device-token-abc');
      expect(client.sentNotifications[0].title).toBe('Action Required');
      expect(client.sentNotifications[0].body).toBe('Please approve');
    });

    it('should handle send failure gracefully', async () => {
      client.setThrow(true);

      await expect(
        channel.send({ to: 'token', title: 'Test', message: 'fail' })
      ).rejects.toThrow(/FCM error/);
    });
  });

  describe('AskUserChannel', () => {
    let channel: AskUserChannel;

    beforeEach(() => {
      channel = new AskUserChannel({ enabled: true });
    });

    it('should return mock input in non-interactive mode', async () => {
      const result = await channel.ask({
        question: 'What is your name?',
        mockResponse: 'Claude',
      });

      expect(result.answer).toBe('Claude');
    });

    it('should handle timeout in interactive mode', async () => {
      const result = await channel.ask({
        question: 'Will you answer?',
        timeout: 100,
      });

      expect(result.timedOut).toBe(true);
    });
  });
});

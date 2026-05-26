/** Delivers messages to a Telegram chat via a pre-configured bot client. */
export class TelegramChannel {
  private config: any;
  private client: any;

  constructor(config: any) {
    this.config = config;
    this.client = config.client;
  }

  /** Send a message to a Telegram chat or user. */
  async send(opts: { to: string; message: string }): Promise<any> {
    return this.client.sendMessage(opts.to, opts.message);
  }
}

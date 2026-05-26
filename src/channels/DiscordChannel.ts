/** Delivers messages to a Discord channel or user via a pre-configured client. */
export class DiscordChannel {
  private config: any;
  private client: any;

  constructor(config: any) {
    this.config = config;
    this.client = config.client;
  }

  /** Send a message to a Discord recipient (channel ID or user ID). */
  async send(opts: { to: string; message: string }): Promise<any> {
    return this.client.sendMessage(opts.to, opts.message);
  }
}

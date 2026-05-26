/** Delivers messages via WhatsApp through a pre-configured client. */
export class WhatsAppChannel {
  private config: any;
  private client: any;

  constructor(config: any) {
    this.config = config;
    this.client = config.client;
  }

  /** Send a WhatsApp message to the specified phone number or contact. */
  async send(opts: { to: string; message: string }): Promise<any> {
    return this.client.sendMessage(opts.to, opts.message);
  }
}

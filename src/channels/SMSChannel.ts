/** Delivers messages via SMS through a pre-configured telephony client. */
export class SMSChannel {
  private config: any;
  private client: any;

  constructor(config: any) {
    this.config = config;
    this.client = config.client;
  }

  /** Send an SMS message to the specified phone number. */
  async send(opts: { to: string; message: string }): Promise<any> {
    return this.client.send(opts.to, opts.message);
  }
}

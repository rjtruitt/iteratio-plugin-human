/** Delivers messages by POSTing JSON to a configured webhook URL. */
export class WebhookChannel {
  private config: any;
  private client: any;
  private url: string;

  constructor(config: any) {
    this.config = config;
    this.client = config.client;
    this.url = config.url;
  }

  /** POST the message payload (with optional metadata) to the webhook endpoint. */
  async send(opts: { message: string; metadata?: any }): Promise<any> {
    return this.client.post(this.url, opts);
  }
}

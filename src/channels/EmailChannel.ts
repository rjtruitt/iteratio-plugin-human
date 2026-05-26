/** Delivers messages via email through a pre-configured SMTP/API client. */
export class EmailChannel {
  private config: any;
  private client: any;

  constructor(config: any) {
    this.config = config;
    this.client = config.client;
  }

  /** Send an email with subject and body to the specified address. */
  async send(opts: { to: string; subject: string; message: string; format?: string }): Promise<any> {
    return this.client.send(opts.to, opts.subject, opts.message);
  }
}

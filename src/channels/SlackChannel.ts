/** Delivers messages to a Slack channel or DM via a pre-configured client. */
export class SlackChannel {
  private config: any;
  private client: any;

  constructor(config: any) {
    this.config = config;
    this.client = config.client;
  }

  /** Post a message (optionally with Block Kit blocks) to a Slack destination. */
  async send(opts: { to: string; message: string; blocks?: any[] }): Promise<any> {
    return this.client.postMessage(opts.to, opts.message, opts.blocks);
  }
}

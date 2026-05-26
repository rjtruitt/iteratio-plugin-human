/** Delivers push notifications to mobile devices via a pre-configured service. */
export class PushNotificationChannel {
  private config: any;
  private client: any;

  constructor(config: any) {
    this.config = config;
    this.client = config.client;
  }

  /** Send a push notification with title and body to the target device/user. */
  async send(opts: { to: string; title: string; message: string }): Promise<any> {
    return this.client.send(opts.to, opts.title, opts.message);
  }
}

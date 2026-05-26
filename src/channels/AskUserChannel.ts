/** Interactive channel that prompts the user directly (e.g., via CLI or UI). */
export class AskUserChannel {
  private config: any;

  constructor(config: any) {
    this.config = config;
  }

  /** Pose a question to the user, optionally returning a mock response for testing. */
  async ask(opts: { question: string; mockResponse?: string; timeout?: number }): Promise<any> {
    if (opts.mockResponse !== undefined) {
      return { answer: opts.mockResponse };
    }

    const timeout = opts.timeout ?? 30000;
    return new Promise<any>((resolve) => {
      setTimeout(() => {
        resolve({ timedOut: true });
      }, timeout);
    });
  }
}

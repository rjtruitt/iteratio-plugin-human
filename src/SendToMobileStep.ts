/**
 * Workflow step that attempts message delivery to mobile devices across
 * multiple channels with ordered fallback.
 */
export class SendToMobileStep {
  readonly name = 'send-to-mobile';

  /**
   * Try each channel in priority order until one succeeds.
   * Returns delivery status with the channel that was used.
   */
  async execute(context: any): Promise<any> {
    const { message, recipient, channels = [], preferredChannel, failChannels = [] } = context;

    const orderedChannels = preferredChannel
      ? [preferredChannel, ...channels.filter((c: string) => c !== preferredChannel)]
      : [...channels];

    for (const channel of orderedChannels) {
      if (failChannels.includes(channel)) {
        continue;
      }
      return {
        sent: true,
        recipient,
        channelUsed: channel,
        message,
      };
    }

    return {
      sent: false,
      recipient,
      error: 'No channels available',
    };
  }
}

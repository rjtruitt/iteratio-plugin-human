/** Top-level configuration for the human-in-the-loop plugin. */
export interface HumanPluginConfig {
  defaultTimeout?: number;
  requestQueueSize?: number;
  channels?: Record<string, any>;
}

/** Common interface that all notification/communication channels must implement. */
export interface ChannelInterface {
  name: string;
  send(message: string, options?: any): Promise<any>;
  receive?(): Promise<any>;
  isConfigured(): boolean;
}

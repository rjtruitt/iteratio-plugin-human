import { injectable } from 'inversify';
import { IStep, StepContext } from 'iteratio';

/**
 * Declarative step: Send to mobile
 *
 * Plugin provides this step that users can add to their workflow
 *
 * Usage:
 * loop.registerStep({
 *   step: 'send-to-mobile',
 *   position: { after: 'execute-tools' }
 * })
 *
 * Or via reorder:
 * loop.reorderSteps([
 *   'add-user-message',
 *   'call-llm',
 *   'send-to-mobile',  // <-- Just add it!
 *   'add-assistant-response'
 * ])
 */
@injectable()
export class SendToMobileStep implements IStep {
  readonly name = 'send-to-mobile';
  readonly description = 'Send message to connected mobile apps';
  readonly priority = -1; // Don't auto-add, user must explicitly add

  async execute(context: StepContext): Promise<StepContext> {
    // TODO: Implement mobile broadcast
    // - WebSocket to connected mobile apps
    // - Push notification if not connected
    // - Store for later retrieval if offline

    console.log('Sending to mobile apps...');

    const message = {
      type: 'agent-response',
      content: context.llmResponse?.content,
      turnNumber: context.turnNumber,
      timestamp: Date.now()
    };

    // TODO: Broadcast via WebSocket
    // TODO: Send push notification
    // TODO: Store in mobile queue

    context.metadata.sentToMobile = true;
    context.metadata.mobileRecipients = ['device-1', 'device-2']; // TODO: actual devices

    return context;
  }

  shouldExecute(context: StepContext): boolean {
    // Only send if mobile apps are connected
    // TODO: Check actual connection status
    return true;
  }
}

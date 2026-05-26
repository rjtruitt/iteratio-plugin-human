/**
 * Example configuration for iteratio-plugin-human
 *
 * Copy this file and customize for your use case
 */

import { HumanPluginConfig } from './src/types';

/**
 * Example 1: Basic ask_user only
 */
export const basicConfig: HumanPluginConfig = {
  channels: {
    askUser: {
      enabled: true,
      interactionMode: 'cli',
    },
  },
  defaultTimeout: 300000, // 5 minutes
};

/**
 * Example 2: Email notifications with SMTP
 */
export const emailConfig: HumanPluginConfig = {
  channels: {
    email: {
      enabled: true,
      provider: 'smtp',
      from: 'bot@example.com',
      smtp: {
        host: 'smtp.gmail.com',
        port: 587,
        secure: false,
        auth: {
          user: process.env.SMTP_USER || '',
          pass: process.env.SMTP_PASS || '',
        },
      },
      templates: {
        approval: 'Hi {{name}},\n\nPlease approve: {{message}}\n\nThanks!',
        notification: 'Alert: {{message}}',
      },
    },
  },
};

/**
 * Example 3: Slack integration
 */
export const slackConfig: HumanPluginConfig = {
  channels: {
    slack: {
      enabled: true,
      botToken: process.env.SLACK_BOT_TOKEN || '',
      defaultChannel: '#general',
    },
  },
};

/**
 * Example 4: SMS alerts with Twilio
 */
export const smsConfig: HumanPluginConfig = {
  channels: {
    sms: {
      enabled: true,
      provider: 'twilio',
      twilio: {
        accountSid: process.env.TWILIO_ACCOUNT_SID || '',
        authToken: process.env.TWILIO_AUTH_TOKEN || '',
        fromNumber: process.env.TWILIO_FROM_NUMBER || '',
      },
    },
  },
};

/**
 * Example 5: Multi-channel production setup
 */
export const productionConfig: HumanPluginConfig = {
  channels: {
    // Interactive prompts for admin actions
    askUser: {
      enabled: true,
      interactionMode: 'cli',
    },

    // Email for non-urgent notifications
    email: {
      enabled: true,
      provider: 'sendgrid',
      from: 'notifications@company.com',
      sendgrid: {
        apiKey: process.env.SENDGRID_API_KEY || '',
      },
      templates: {
        deployment: 'Deployment {{status}}: {{details}}',
        alert: 'Alert {{severity}}: {{message}}',
      },
    },

    // SMS for critical alerts
    sms: {
      enabled: true,
      provider: 'twilio',
      twilio: {
        accountSid: process.env.TWILIO_ACCOUNT_SID || '',
        authToken: process.env.TWILIO_AUTH_TOKEN || '',
        fromNumber: process.env.TWILIO_FROM_NUMBER || '',
      },
    },

    // Slack for team communication
    slack: {
      enabled: true,
      botToken: process.env.SLACK_BOT_TOKEN || '',
      defaultChannel: '#deployments',
    },

    // Discord for community updates
    discord: {
      enabled: true,
      botToken: process.env.DISCORD_BOT_TOKEN || '',
      defaultChannel: process.env.DISCORD_CHANNEL_ID || '',
    },

    // Push notifications for mobile alerts
    push: {
      enabled: true,
      provider: 'onesignal',
      onesignal: {
        appId: process.env.ONESIGNAL_APP_ID || '',
        apiKey: process.env.ONESIGNAL_API_KEY || '',
      },
    },

    // Webhooks for external integrations
    webhook: {
      enabled: true,
      defaultUrl: process.env.WEBHOOK_URL || '',
      headers: {
        'X-API-Key': process.env.WEBHOOK_API_KEY || '',
      },
      timeout: 30000,
      retries: 3,
    },
  },

  // Global settings
  defaultTimeout: 300000, // 5 minutes
  requestQueueSize: 100,
};

/**
 * Example 6: Development/testing setup
 */
export const devConfig: HumanPluginConfig = {
  channels: {
    askUser: {
      enabled: true,
      interactionMode: 'cli',
    },
    webhook: {
      enabled: true,
      defaultUrl: 'http://localhost:3000/webhook',
      timeout: 10000,
      retries: 1,
    },
  },
  defaultTimeout: 60000, // 1 minute
  requestQueueSize: 10,
};

/**
 * Example 7: WhatsApp Business integration
 */
export const whatsappConfig: HumanPluginConfig = {
  channels: {
    whatsapp: {
      enabled: true,
      provider: 'whatsapp-business',
      whatsappBusiness: {
        phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
        accessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
      },
    },
  },
};

/**
 * Example 8: Telegram bot integration
 */
export const telegramConfig: HumanPluginConfig = {
  channels: {
    telegram: {
      enabled: true,
      botToken: process.env.TELEGRAM_BOT_TOKEN || '',
      defaultChatId: process.env.TELEGRAM_CHAT_ID || '',
    },
  },
};

/**
 * Example 9: Complete monitoring and alerting setup
 */
export const monitoringConfig: HumanPluginConfig = {
  channels: {
    // Critical alerts
    sms: {
      enabled: true,
      provider: 'twilio',
      twilio: {
        accountSid: process.env.TWILIO_ACCOUNT_SID || '',
        authToken: process.env.TWILIO_AUTH_TOKEN || '',
        fromNumber: process.env.TWILIO_FROM_NUMBER || '',
      },
    },

    // Team notifications
    slack: {
      enabled: true,
      botToken: process.env.SLACK_BOT_TOKEN || '',
      defaultChannel: '#incidents',
    },

    // Mobile alerts
    push: {
      enabled: true,
      provider: 'fcm',
      fcm: {
        projectId: process.env.FCM_PROJECT_ID || '',
        privateKey: process.env.FCM_PRIVATE_KEY || '',
        clientEmail: process.env.FCM_CLIENT_EMAIL || '',
      },
    },

    // External system integration
    webhook: {
      enabled: true,
      defaultUrl: process.env.PAGERDUTY_WEBHOOK_URL || '',
      headers: {
        'Authorization': `Token token=${process.env.PAGERDUTY_TOKEN}`,
      },
      timeout: 30000,
      retries: 3,
    },
  },
  defaultTimeout: 180000, // 3 minutes for critical alerts
};

/**
 * Usage example:
 *
 * import { HumanPlugin } from 'iteratio-plugin-human';
 * import { productionConfig } from './example.config';
 *
 * const human = new HumanPlugin(productionConfig);
 */

# iteratio-plugin-human

Human-in-the-loop plugin for iteratio.

## Install

```
npm install iteratio-plugin-human
```

## What It Does

Pauses agent execution to ask a human for input or approval. Supports multiple communication channels: CLI prompts, email, SMS, Slack, Discord, Telegram, push notifications, and webhooks. You configure which channels you need and the plugin handles routing, timeouts, and response collection.

## Usage

```typescript
import { Iteratio } from 'iteratio';
import { HumanPlugin } from 'iteratio-plugin-human';

const human = new HumanPlugin({
  channels: {
    askUser: { enabled: true, interactionMode: 'cli' }
  },
  defaultTimeout: 300000
});

const iteratio = new Iteratio({ plugins: [human] });

// In a tool or agent step:
const response = await ask_user({
  question: 'Deploy to production?',
  type: 'boolean'
});
```

## License

MIT

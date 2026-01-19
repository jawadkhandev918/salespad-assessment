# SalesPad Prototype

Micro-monolithic backend prototype for AI-powered outbound sales automation.

## Architecture

```
src/
├── app.ts                 # Entry point
├── gateway/               # API Gateway - routes to modules
│   └── index.ts
├── modules/               # Self-contained modules (extractable to microservices)
│   ├── lead/              # Lead management
│   │   ├── lead.types.ts
│   │   ├── lead.repository.ts
│   │   ├── lead.service.ts
│   │   ├── lead.controller.ts
│   │   ├── lead.routes.ts
│   │   └── index.ts
│   ├── message/           # Message handling
│   ├── queue/             # Job queue with retry
│   └── ai/                # AI response generation
└── shared/                # Cross-cutting concerns
    ├── logger/            # Logging (swap for CloudWatch)
    ├── events/            # Event bus for module communication
    ├── listeners/         # Cross-module event wiring
    └── utils/             # Shared utilities
```

## Quick Start

```bash
npm install
npm run dev
```

Server runs on `http://localhost:3000`

## API Endpoints

| Module | Method | Endpoint | Description |
|--------|--------|----------|-------------|
| Lead | POST | `/api/lead` | Create a lead |
| Lead | GET | `/api/lead/:id` | Get lead |
| Lead | GET | `/api/lead/:id/full` | Get lead with full history |
| Lead | GET | `/api/leads` | List all leads |
| Message | POST | `/api/message/send` | Queue outbound message |
| Message | POST | `/api/message/reply` | Simulate prospect reply |
| AI | POST | `/api/ai/reply` | Generate AI response |
| Queue | GET | `/api/queue/lead/:id` | Get jobs for lead |
| Health | GET | `/api/health` | Health check |

## Example Flow

```bash
# 1. Create a lead
curl -X POST http://localhost:3000/api/lead \
  -H "Content-Type: application/json" \
  -d '{"name": "John Doe", "email": "john@example.com"}'

# 2. Send outbound message
curl -X POST http://localhost:3000/api/message/send \
  -H "Content-Type: application/json" \
  -d '{"leadId": "<ID>", "content": "Hi John, wanted to reach out..."}'

# 3. Simulate prospect reply
curl -X POST http://localhost:3000/api/message/reply \
  -H "Content-Type: application/json" \
  -d '{"leadId": "<ID>", "content": "Interested! Tell me about pricing."}'

# 4. Generate AI reply
curl -X POST http://localhost:3000/api/ai/reply \
  -H "Content-Type: application/json" \
  -d '{"leadId": "<ID>"}'

# 5. View full history
curl http://localhost:3000/api/lead/<ID>/full
```

## Key Features

- **Micro-monolithic**: Each module is self-contained and can be extracted to a microservice
- **Event-driven**: Modules communicate via event bus (swap for Redis Pub/Sub in production)
- **Queue with retry**: Exponential backoff, 3 max attempts, dead letter handling
- **Event sourcing**: Every action logged for audit trail
- **Pluggable logger**: Easy to swap for CloudWatch/DataDog

## Module Extraction

To extract a module (e.g., `lead`) to a microservice:

1. Copy the module folder to a new service
2. Replace event bus with HTTP/gRPC calls or message queue
3. Update the gateway to proxy to the new service URL
4. Deploy independently

---

*SalesPad Tech Lead Screening Task*

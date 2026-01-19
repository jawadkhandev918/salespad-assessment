# SalesPad Backend Architecture

---

## 1. Core Backend Architecture

I'm going with an **event-driven modular monolith** here. Why not microservices from day one? Because we'd spend more time on infrastructure than shipping features. The module boundaries are clean enough that we can split them later when the team or traffic demands it.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              API Gateway                                     │
│                    (REST endpoints + WebSocket)                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        ▼                           ▼                           ▼
┌───────────────┐          ┌───────────────┐          ┌───────────────┐
│  Lead Service │          │Message Service│          │  AI Service   │
└───────────────┘          └───────────────┘          └───────────────┘
        │                           │                           │
        └───────────────────────────┼───────────────────────────┘
                                    ▼
                    ┌───────────────────────────────┐
                    │         Queue Service          │
                    │    (Job Processing Engine)     │
                    └───────────────────────────────┘
                                    │
        ┌───────────────┬───────────┼───────────┬───────────────┐
        ▼               ▼           ▼           ▼               ▼
   ┌─────────┐    ┌─────────┐ ┌─────────┐ ┌─────────┐    ┌─────────┐
   │  Email  │    │WhatsApp │ │LinkedIn │ │  Voice  │    │   Ads   │
   │ Adapter │    │ Adapter │ │ Adapter │ │ Adapter │    │ Adapter │
   └─────────┘    └─────────┘ └─────────┘ └─────────┘    └─────────┘
                                    │
                    ┌───────────────────────────────┐
                    │        Event Logger           │
                    │   (Audit Trail & Analytics)   │
                    └───────────────────────────────┘
```

### Tech Stack

| Layer | Technology | Why |
|-------|------------|-----|
| Runtime | Node.js + TypeScript | Fast async I/O, types catch bugs early |
| Framework | Express (or Fastify) | Simple, everyone knows it |
| Database | PostgreSQL | Rock solid, JSONB for flexible fields |
| Queue | BullMQ on Redis | Handles retries out of the box |
| Cache | Redis | Already running it for queues anyway |

---

## 2. Database Schema

Four tables cover everything we need. Keeping it minimal.

```sql
-- Leads: Core prospect data
leads (
  id            UUID PRIMARY KEY,
  name          VARCHAR(255) NOT NULL,
  email         VARCHAR(255),
  phone         VARCHAR(50),
  status        ENUM('new', 'contacted', 'engaged', 'converted', 'unresponsive'),
  source        VARCHAR(100),
  metadata      JSONB,
  created_at    TIMESTAMP,
  updated_at    TIMESTAMP
)

-- Messages: All inbound/outbound communications
messages (
  id            UUID PRIMARY KEY,
  lead_id       UUID REFERENCES leads(id),
  channel       ENUM('email', 'whatsapp', 'linkedin', 'voice', 'ads'),
  direction     ENUM('inbound', 'outbound'),
  content       TEXT,
  ai_generated  BOOLEAN DEFAULT false,
  status        ENUM('pending', 'sent', 'delivered', 'failed'),
  sent_at       TIMESTAMP,
  created_at    TIMESTAMP
)

-- Jobs: Queue job tracking with retry state
jobs (
  id            UUID PRIMARY KEY,
  lead_id       UUID REFERENCES leads(id),
  type          VARCHAR(50),           -- 'send_email', 'ai_reply', etc.
  payload       JSONB,
  status        ENUM('pending', 'processing', 'completed', 'failed', 'retry'),
  attempts      INTEGER DEFAULT 0,
  max_attempts  INTEGER DEFAULT 3,
  next_retry_at TIMESTAMP,
  error         TEXT,
  created_at    TIMESTAMP,
  completed_at  TIMESTAMP
)

-- Events: Immutable audit log
events (
  id            UUID PRIMARY KEY,
  lead_id       UUID REFERENCES leads(id),
  type          VARCHAR(100),          -- 'lead.created', 'message.sent', etc.
  payload       JSONB,
  created_at    TIMESTAMP
)
```

### Status Transitions

```
Lead Status Flow:
  new → contacted → engaged → converted
                  ↘        ↗
                   unresponsive

Job Status Flow:
  pending → processing → completed
              ↓     ↗
            failed → retry (up to max_attempts)
              ↓
          dead_letter
```

---

## 3. Queue & Retry Logic

The queue is the backbone here. Every outbound action goes through it so we can retry failures and not lose messages when third-party APIs hiccup.

```
┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│  Create  │───▶│  Queue   │───▶│ Process  │───▶│ Complete │
│   Job    │    │ (Redis)  │    │  Worker  │    │  / Log   │
└──────────┘    └──────────┘    └──────────┘    └──────────┘
                                     │
                                     ▼ (on failure)
                              ┌──────────────┐
                              │ Retry Logic  │
                              │ (exp backoff)│
                              └──────────────┘
                                     │
                         ┌───────────┴───────────┐
                         ▼                       ▼
                   ┌──────────┐           ┌──────────────┐
                   │  Retry   │           │ Dead Letter  │
                   │  Queue   │           │    Queue     │
                   └──────────┘           └──────────────┘
```

### Retry Config

```typescript
const retryConfig = {
  maxAttempts: 3,
  backoff: {
    type: 'exponential',
    delay: 1000,        // starts at 1s
    maxDelay: 60000,    // caps at 1min
  },
  retryableErrors: ['NETWORK_ERROR', 'RATE_LIMITED', 'TIMEOUT'],
  deadLetterQueue: 'failed_jobs',
};
```

The key things: idempotency keys on jobs so we don't send duplicates, logging every state change, and a dead letter queue so failed jobs don't just vanish.

---

## 4. Module/Service Breakdown

```
src/
├── modules/
│   ├── lead/
│   │   ├── lead.controller.ts    # HTTP endpoints
│   │   ├── lead.service.ts       # Business logic
│   │   ├── lead.repository.ts    # Data access
│   │   └── lead.types.ts         # TypeScript interfaces
│   │
│   ├── message/
│   │   ├── message.controller.ts
│   │   ├── message.service.ts
│   │   └── message.repository.ts
│   │
│   ├── queue/
│   │   ├── queue.service.ts      # Job management
│   │   ├── queue.worker.ts       # Job processor
│   │   └── queue.config.ts       # Retry settings
│   │
│   ├── ai/
│   │   ├── ai.controller.ts
│   │   ├── ai.service.ts         # LLM integration
│   │   └── ai.prompts.ts         # Prompt templates
│   │
│   └── channels/                 # Channel adapters
│       ├── channel.interface.ts  # Common interface
│       ├── email.adapter.ts
│       ├── whatsapp.adapter.ts
│       ├── linkedin.adapter.ts
│       ├── voice.adapter.ts
│       └── ads.adapter.ts
│
├── shared/
│   ├── database/                 # DB connection & migrations
│   ├── events/                   # Event logging
│   └── utils/                    # Common utilities
│
└── app.ts                        # Application entry point
```

Each module owns its own data access and business logic. They talk to each other through service calls, not direct DB queries. This makes it straightforward to extract any of them into a separate service later.

---

## 5. Backend-Frontend Interaction

### API Endpoints

| Method | Endpoint | What it does |
|--------|----------|--------------|
| POST | `/api/leads` | Create a lead |
| GET | `/api/leads/:id` | Fetch lead with messages & events |
| GET | `/api/leads` | List leads (paginated) |
| POST | `/api/messages/send` | Queue an outbound message |
| POST | `/api/messages/reply` | Handle incoming reply |
| POST | `/api/ai/generate-reply` | Generate AI response |
| GET | `/api/jobs/:leadId` | Get job history |

### Real-time Updates

```
Frontend ◄──────── WebSocket ─────────► Backend
              (lead.updated, message.sent,
               job.completed, etc.)
```

WebSocket for live updates. Falls back to long-polling if needed.

### Response Format

```json
{
  "success": true,
  "data": { },
  "meta": {
    "timestamp": "2026-01-19T10:00:00Z",
    "requestId": "uuid"
  }
}
```

---

## 6. Multi-Channel Architecture

Every channel (Email, WhatsApp, LinkedIn, Voice, Ads) implements the same interface. Makes it easy to add new channels without touching the core logic.

```typescript
interface ChannelAdapter {
  channel: ChannelType;
  send(lead: Lead, message: Message): Promise<SendResult>;
  parseInbound(payload: unknown): ParsedMessage;
  checkStatus(messageId: string): Promise<DeliveryStatus>;
  getRateLimits(): RateLimitConfig;
}
```

### Channel Quirks

| Channel | Integration | Gotchas |
|---------|-------------|---------|
| Email | SendGrid/SES | Handle bounces, unsubscribes |
| WhatsApp | Meta Business API | 24h reply window, template messages |
| LinkedIn | Sales Navigator | Strict daily limits, need connection first |
| Voice | Twilio/Vonage | Concurrent call limits, voicemail detection |
| Ads | Meta/Google Ads API | Budget caps, audience sync |

### Outreach Sequencing

```
Lead Created
     │
     ▼
┌─────────────────────────────┐
│  Sequence Engine            │
│  (Determines channel order  │
│   and timing)               │
└─────────────────────────────┘
     │
     ├──► Day 1: Email
     ├──► Day 3: LinkedIn (if no reply)
     ├──► Day 5: WhatsApp (if no reply)
     └──► Day 7: Voice (if high priority)
```

---

## 7. Future Architecture: Microservices at Scale

When we outgrow the monolith, here's what production looks like. Only the API Gateway sits behind the public ALB. Everything else talks over internal DNS inside the VPC.

```
                                    ┌─────────────────────────────────────┐
                                    │           INTERNET                  │
                                    └─────────────────┬───────────────────┘
                                                      │
                                                      ▼
                              ┌────────────────────────────────────────────┐
                              │        Application Load Balancer (ALB)     │
                              │         (Public-facing, HTTPS only)        │
                              │          salespad-api.example.com          │
                              └────────────────────────┬───────────────────┘
                                                       │
                                                       │ :443
                                                       ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│                                    PRIVATE SUBNET (VPC)                                   │
│  ┌────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                              SERVICE MESH / INTERNAL DNS                            │  │
│  │                        (AWS Cloud Map / K8s DNS / Consul)                          │  │
│  └────────────────────────────────────────────────────────────────────────────────────┘  │
│                                            │                                              │
│            ┌───────────────────────────────┼───────────────────────────────┐             │
│            │                               │                               │             │
│            ▼                               ▼                               ▼             │
│  ┌───────────────────┐          ┌───────────────────┐          ┌───────────────────┐    │
│  │   API GATEWAY     │          │   API GATEWAY     │          │   API GATEWAY     │    │
│  │   (Instance 1)    │          │   (Instance 2)    │          │   (Instance N)    │    │
│  │                   │          │                   │          │                   │    │
│  │ api-gateway.local │          │ api-gateway.local │          │ api-gateway.local │    │
│  └─────────┬─────────┘          └─────────┬─────────┘          └─────────┬─────────┘    │
│            │                               │                               │             │
│            └───────────────────────────────┼───────────────────────────────┘             │
│                                            │                                              │
│                          Internal DNS Resolution (*.local)                               │
│                                            │                                              │
│     ┌──────────────┬──────────────┬───────┴────────┬──────────────┬──────────────┐      │
│     │              │              │                │              │              │      │
│     ▼              ▼              ▼                ▼              ▼              ▼      │
│ ┌────────┐   ┌────────┐   ┌────────────┐   ┌────────────┐   ┌────────┐   ┌────────────┐│
│ │ Lead   │   │Message │   │   Queue    │   │     AI     │   │Channel │   │   Event    ││
│ │Service │   │Service │   │  Service   │   │  Service   │   │Service │   │  Service   ││
│ │        │   │        │   │            │   │            │   │        │   │            ││
│ │lead.   │   │message.│   │queue.      │   │ai.         │   │channel.│   │event.      ││
│ │local   │   │local   │   │local       │   │local       │   │local   │   │local       ││
│ └───┬────┘   └───┬────┘   └─────┬──────┘   └─────┬──────┘   └───┬────┘   └─────┬──────┘│
│     │            │              │                │              │              │       │
│     └────────────┴──────────────┼────────────────┴──────────────┴──────────────┘       │
│                                 │                                                       │
│                                 ▼                                                       │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐   │
│  │                           DATA LAYER (Private)                                   │   │
│  │  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐       │   │
│  │  │ PostgreSQL  │    │    Redis    │    │    Redis    │    │     S3      │       │   │
│  │  │  (Primary)  │    │   (Cache)   │    │   (Queue)   │    │  (Storage)  │       │   │
│  │  │             │    │             │    │             │    │             │       │   │
│  │  │ postgres.   │    │ cache.      │    │ queue.      │    │ Via IAM     │       │   │
│  │  │ local       │    │ local       │    │ local       │    │ Role        │       │   │
│  │  └─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘       │   │
│  └─────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### How Services Talk to Each Other

| From | To | Protocol | DNS Name | Port |
|------|-----|----------|----------|------|
| ALB | API Gateway | HTTPS | api-gateway.local | 3000 |
| API Gateway | Lead Service | gRPC/HTTP | lead.local | 3001 |
| API Gateway | Message Service | gRPC/HTTP | message.local | 3002 |
| API Gateway | AI Service | gRPC/HTTP | ai.local | 3003 |
| Any Service | Queue Service | HTTP | queue.local | 3004 |
| Any Service | Event Service | HTTP | event.local | 3005 |
| Queue Service | Channel Service | HTTP | channel.local | 3006 |
| All Services | PostgreSQL | TCP | postgres.local | 5432 |
| All Services | Redis (Cache) | TCP | cache.local | 6379 |
| Queue Service | Redis (Queue) | TCP | queue.local | 6380 |

### ALB Setup

```yaml
Type: Public-facing
Listeners:
  - HTTPS:443 → API Gateway Target Group
Health Check: /health
SSL: ACM Certificate (auto-renewed)
WAF: Enabled (rate limiting, SQL injection protection)
```

### Service Discovery

```yaml
Namespace: salespad.local

Services:
  - api-gateway.local    → ECS/K8s Service (3+ instances)
  - lead.local           → ECS/K8s Service (2+ instances)
  - message.local        → ECS/K8s Service (2+ instances)
  - queue.local          → ECS/K8s Service (2+ instances)
  - ai.local             → ECS/K8s Service (2+ instances)
  - channel.local        → ECS/K8s Service (2+ instances)
  - event.local          → ECS/K8s Service (2+ instances)

# These resolve only inside the VPC - not exposed to internet
```

### Security Zones

```
┌─────────────────────────────────────────────────────────────┐
│                     SECURITY ZONES                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  PUBLIC ZONE (Internet-facing)                              │
│  ├── ALB only                                               │
│  └── WAF + DDoS protection                                  │
│                                                             │
│  DMZ (API Layer)                                            │
│  ├── API Gateway services                                   │
│  ├── Rate limiting                                          │
│  └── JWT validation                                         │
│                                                             │
│  PRIVATE ZONE (Internal services)                           │
│  ├── All microservices                                      │
│  ├── Service-to-service auth (mTLS or JWT)                  │
│  └── No direct internet access                              │
│                                                             │
│  DATA ZONE (Most restricted)                                │
│  ├── PostgreSQL, Redis                                      │
│  ├── Accessible only from Private Zone                      │
│  └── Encrypted at rest + in transit                         │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Resource Allocation

```yaml
Services:
  api-gateway:
    replicas: 3
    cpu: 512
    memory: 1024
    autoscaling:
      min: 3
      max: 10
      metric: CPU > 70%

  lead-service:
    replicas: 2
    cpu: 256
    memory: 512

  queue-service:
    replicas: 2
    cpu: 512
    memory: 1024
    # needs more juice for job processing

  ai-service:
    replicas: 2
    cpu: 1024
    memory: 2048
    # LLM calls are heavier
```

### Request Flow (Example)

```
User Request: POST /api/leads
─────────────────────────────────────────────────────────────────────

1. Internet → ALB (salespad-api.example.com:443)
   │
   │  [SSL termination, WAF check]
   │
2. ALB → API Gateway (api-gateway.local:3000)
   │
   │  [JWT validation, rate limiting, request logging]
   │
3. API Gateway → Lead Service (lead.local:3001)
   │
   │  [Business logic, validation]
   │
4. Lead Service → PostgreSQL (postgres.local:5432)
   │
   │  [Data persistence]
   │
5. Lead Service → Event Service (event.local:3005)
   │
   │  [Async event logging]
   │
6. Lead Service → Queue Service (queue.local:3004)
   │
   │  [Enqueue welcome email job]
   │
7. Response bubbles back through the chain

─────────────────────────────────────────────────────────────────────
Total internal hops: 4 (all via local DNS, sub-millisecond resolution)
```

### When to Migrate

```
Phase 1 (Current)          Phase 2                    Phase 3
─────────────────          ─────────────────          ─────────────────
┌─────────────┐            ┌─────────────┐            ┌─────────────┐
│  Monolith   │     →      │ API Gateway │     →      │ API Gateway │
│  (all in    │            │     +       │            │     +       │
│   one)      │            │  Monolith   │            │ Microservices│
└─────────────┘            │  (behind)   │            │  (all split) │
                           └─────────────┘            └─────────────┘

Trigger: >1000 leads/day   Trigger: >10K leads/day    Trigger: Team >5 devs
```

---

## Design Decisions

**Why modular monolith?** Shipping speed matters more than theoretical scalability right now. Clean boundaries mean we can split later.

**Why Postgres?** One database to manage. JSONB handles the schema flexibility we need without adding MongoDB complexity.

**Why BullMQ?** It's battle-tested and gives us retry logic, delayed jobs, and job visibility without building anything custom.

**Why event logging?** Every action gets recorded. Useful for debugging, auditing, and eventually building analytics.

**Why the adapter pattern for channels?** Each channel has different APIs, rate limits, and quirks. The adapter abstracts that away so the core system doesn't care which channel it's using.

---

## What I'd Add Next

- **Sequence builder** - Let users configure multi-step outreach flows
- **A/B testing** - Compare message variants, track what converts
- **Analytics** - Funnel views, channel performance, response rates
- **Webhook verification** - HMAC signatures on all inbound hooks
- **Multi-tenant support** - Per-organization data isolation

---

*Jawad | January 2026*
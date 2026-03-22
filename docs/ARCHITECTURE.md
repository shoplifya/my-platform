# Multi-Tenant SaaS Platform Architecture

## 1. High-Level Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENTS                                   │
│   Web Dashboard │ Mobile Apps │ Tenant Storefronts │ Admin Panel │
└────────────────────────┬────────────────────────────────────────┘
                         │
                    ┌────▼────┐
                    │ Traefik │  (API Gateway / Ingress Controller)
                    │  + SSL  │  (Custom Domain Routing)
                    └────┬────┘
                         │
         ┌───────────────┼───────────────────────────┐
         │               │                           │
    ┌────▼────┐    ┌────▼────────┐           ┌─────▼──────┐
    │  Auth   │    │   Tenant    │           │  Catalog   │
    │ Service │    │   Service   │           │  Service   │
    └────┬────┘    └────┬────────┘           └─────┬──────┘
         │               │                         │
    ┌────▼────┐    ┌────▼────────┐           ┌────▼──────┐
    │  Theme  │    │   Payment   │           │  Mobile   │
    │ Service │    │   Service   │           │  Service  │
    └────┬────┘    └────┬────────┘           └────┬──────┘
         │               │                        │
         │          ┌────▼────────┐               │
         │          │Notification │               │
         │          │  Service    │               │
         │          └─────────────┘               │
         │                                        │
    ┌────▼────────────────────────────────────────▼──┐
    │              Event Bus (Apache Kafka)           │
    └────┬───────────────────────────────────────┬───┘
         │                                       │
    ┌────▼────┐                            ┌────▼────┐
    │  Redis  │  (Cache + Sessions)        │  MinIO  │ (S3-compatible)
    │ Cluster │                            │ Storage │
    └─────────┘                            └─────────┘
         │
    ┌────▼──────────────────────────────────────────┐
    │         PostgreSQL (Per-Service Databases)     │
    │  auth_db │ tenant_db │ catalog_db │ theme_db  │
    │  payment_db │ notification_db │ mobile_db     │
    └───────────────────────────────────────────────┘
```

## 2. Multi-Tenant Strategy

### Strategy: Hybrid (Database-per-Service + Schema-level Tenant Isolation)

We use a **database-per-service** approach (each microservice owns its database) combined with **row-level tenant isolation** using `tenant_id` foreign keys.

**Why not database-per-tenant?**
- At scale (10K+ tenants), managing thousands of databases becomes operationally expensive
- Connection pooling becomes a nightmare
- Schema migrations must be applied to every database individually
- Monitoring and alerting complexity grows linearly

**Why row-level isolation with tenant_id?**
- Single database per service with `tenant_id` column on every tenant-scoped table
- All queries are automatically filtered by `tenant_id` via middleware
- Prisma middleware enforces tenant isolation at the ORM level
- Redis keys are namespaced by `tenant:{tenant_id}:*`
- Kafka events include `tenantId` in the event envelope
- Session tokens are bound to `tenant_id`

**Isolation Guarantees:**
1. **Database**: Every query includes `WHERE tenant_id = ?` enforced at middleware level
2. **Cache**: Redis keys namespaced `tenant:{id}:resource:{key}`
3. **Sessions**: JWT tokens embed `tenantId`, validated on every request
4. **Events**: Kafka messages include `tenantId` in headers + payload
5. **Storage**: S3/MinIO paths prefixed with `tenants/{tenant_id}/`

### Tenant Resolution Flow
```
Request → Extract tenant from:
  1. JWT token (tenantId claim)
  2. Custom domain → DNS lookup → tenant mapping
  3. Subdomain: {tenant}.platform.com
  4. Header: X-Tenant-ID (internal service-to-service)
→ Validate tenant exists + is active
→ Inject tenantId into request context
→ All downstream queries scoped to tenant
```

## 3. Service Responsibilities

### auth-service
- User registration & login (email/password, OAuth providers)
- JWT access/refresh token management
- API key generation and validation
- Role-based access control (RBAC)
- Employee invitation & permission management
- Multi-factor authentication (TOTP)
- Session management with Redis

### tenant-service
- Tenant (store) creation and management
- Store type configuration (Restaurant, E-commerce, etc.)
- Custom domain management (DNS verification, SSL)
- Tenant settings and preferences
- Subscription status tracking
- Tenant lifecycle events

### catalog-service
- Product/item management with dynamic schemas
- Category management
- Custom field definitions per store type
- Inventory tracking
- Product variants and options
- Search and filtering

### theme-service
- Theme marketplace and listing
- Theme purchase and licensing
- Theme application and switching
- Theme asset storage (S3/MinIO)
- Theme customization (colors, fonts, layouts)
- Theme builder/editor API

### payment-service
- Subscription plan management
- Stripe integration (cards, subscriptions)
- PayPal integration
- Regional payment gateway support
- Invoice generation
- Usage-based billing
- Webhook handling

### notification-service
- Real-time WebSocket connections (Socket.io)
- Push notifications (FCM/APNs)
- Email notifications (templates)
- SMS notifications
- In-app notification feed
- Kafka event consumption for triggers

### mobile-service
- Mobile app project generation (Expo/React Native)
- App configuration per tenant
- Build queue management
- App Store / Google Play submission tracking
- App versioning and updates
- Deep link configuration

## 4. Event-Driven Flows

### User Signup → Store Created → Subscription Activated
```
1. User registers via auth-service
   → Publishes: user.registered {userId, email, name}

2. tenant-service consumes user.registered
   → Creates default tenant/store
   → Publishes: tenant.created {tenantId, userId, storeType}

3. payment-service consumes tenant.created
   → Creates free trial subscription
   → Publishes: subscription.activated {tenantId, plan: 'trial', expiresAt}

4. notification-service consumes subscription.activated
   → Sends welcome email
   → Sends in-app notification

5. catalog-service consumes tenant.created
   → Seeds default categories for store type
   → Publishes: catalog.initialized {tenantId}

6. theme-service consumes tenant.created
   → Assigns default theme
   → Publishes: theme.applied {tenantId, themeId}
```

### Theme Purchase Flow
```
1. Tenant selects theme in marketplace
   → theme-service validates theme availability

2. payment-service processes payment
   → Publishes: payment.completed {tenantId, themeId, amount}

3. theme-service consumes payment.completed
   → Grants theme license to tenant
   → Publishes: theme.purchased {tenantId, themeId}

4. notification-service sends confirmation
```

### Order Flow (Tenant's Customer)
```
1. Customer places order via storefront
   → catalog-service validates inventory
   → Publishes: order.created {tenantId, orderId, items}

2. payment-service processes customer payment
   → Publishes: order.payment.completed {tenantId, orderId}

3. notification-service notifies tenant + customer
4. catalog-service updates inventory
```

## 5. Kafka Topics

| Topic | Publisher | Consumers |
|-------|-----------|-----------|
| user.registered | auth-service | tenant-service, notification-service |
| user.updated | auth-service | tenant-service |
| tenant.created | tenant-service | payment-service, catalog-service, theme-service, notification-service |
| tenant.updated | tenant-service | all services |
| tenant.suspended | tenant-service | all services |
| subscription.activated | payment-service | tenant-service, notification-service |
| subscription.cancelled | payment-service | tenant-service, notification-service |
| payment.completed | payment-service | theme-service, notification-service |
| payment.failed | payment-service | notification-service |
| theme.purchased | theme-service | notification-service |
| theme.applied | theme-service | notification-service |
| catalog.initialized | catalog-service | notification-service |
| order.created | catalog-service | payment-service, notification-service |
| notification.send | any service | notification-service |
| mobile.build.requested | mobile-service | notification-service |
| mobile.build.completed | mobile-service | notification-service |

## 6. Deployment Strategy

### Docker Compose (Development)
- All services + infrastructure (PostgreSQL, Redis, Kafka, MinIO) in one compose file
- Hot reload with volume mounts
- Shared network for service discovery

### Kubernetes (Production)
- Each service as a Deployment with HPA (Horizontal Pod Autoscaler)
- PostgreSQL via StatefulSet or managed service (RDS)
- Redis via StatefulSet or managed (ElastiCache)
- Kafka via Strimzi operator or managed (MSK)
- MinIO via StatefulSet or managed (S3)

### Traefik Ingress
- Dynamic routing based on custom domains
- Automatic SSL via Let's Encrypt
- Rate limiting per tenant
- Circuit breaker for failing services
- Middleware chain: Auth → Tenant Resolution → Rate Limit → Service

### CI/CD Pipeline
```
Code Push → GitHub Actions → 
  Build Docker Images →
  Run Tests →
  Push to Registry →
  Deploy to K8s (ArgoCD) →
  Health Check →
  Notify
```

## 7. Security Best Practices

1. **JWT tokens** with short expiry (15 min) + refresh tokens (7 days)
2. **API keys** hashed with bcrypt, stored in DB, never in plain text
3. **Tenant isolation** enforced at middleware level (cannot be bypassed)
4. **Rate limiting** per tenant and per IP
5. **CORS** configured per tenant's allowed domains
6. **Input validation** using Zod schemas on all endpoints
7. **SQL injection** prevented by Prisma's parameterized queries
8. **XSS** prevention with output sanitization
9. **HTTPS only** enforced at Traefik level
10. **Secrets** managed via Kubernetes Secrets / HashiCorp Vault
11. **Audit logging** for all admin actions
12. **RBAC** with granular permissions per role

## 8. Scaling Strategy

1. **Horizontal scaling**: Each service scales independently via K8s HPA
2. **Database**: Read replicas for heavy-read services (catalog, theme)
3. **Caching**: Redis for hot data (sessions, tenant configs, product listings)
4. **CDN**: CloudFront/Cloudflare for static assets and themes
5. **Event processing**: Kafka consumer groups for parallel processing
6. **Connection pooling**: PgBouncer for database connection management
7. **Async operations**: Background jobs via Kafka for heavy operations (mobile builds, exports)
8. **Monitoring**: Prometheus + Grafana for metrics, ELK for logs, Jaeger for tracing

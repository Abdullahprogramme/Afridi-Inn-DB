# Afridi Inn — Orders, Queues & Tracking API Contract (Person 2)

**Owner:** Person 2 (Backend A: Orders and Workflow)  
**Scope:** Order listing/detail, dine-in order creation, public online order creation, pre-billing order modification, online order confirmation, butcher/kitchen/dispatch workflow advancement, authorized cancellation, kitchen/dispatch queues, and public order tracking.

---

## Global Conventions

- **Content-Type:** `application/json` for requests with a body and all responses.
- **Authentication:** Staff routes verify the `afridi_session` cookie via `requireRole([...])` from `src/lib/auth/guards.ts`. Unauthenticated requests throw `AuthError` (`401 UNAUTHORIZED`); unauthorized roles throw `AuthError` (`403 FORBIDDEN`).
- **Branch Scoping:**
  - Non-owner staff (`session.branch_id !== null`) are strictly scoped to `session.branch_id` on every read and write. Any request body/query `branchId` is ignored or rejected if mismatched.
  - `OWNER` (`session.branch_id === null`) may pass `?branchId=<id>` (or `branch_id` in body); if omitted on reads, returns across branches.
- **Error Envelope:** All error responses return:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | BUSINESS_RULE_ERROR | RATE_LIMITED | INTERNAL_ERROR",
      "message": "Human-readable error message"
    }
  }
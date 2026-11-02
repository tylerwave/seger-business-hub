---
name: Quote approval evidence
description: Retention and invalidation decisions for customer-approved offers.
---

Keep the original customer-approved offer and consent evidence independently of the resulting invoice, including if the owner later edits or permanently deletes that invoice.

**Why:** Customer approval applies to what was offered at the time, not to subsequent owner edits. Removing a business document should not silently rewrite or erase the recorded agreement.

**How to apply:** Avoid cascading deletion from invoices into acceptance evidence. Saving any quote edit invalidates outstanding approval links, even when the edit appears minor or is later reverted.

Owner acceptance emails use best-effort, at-most-once delivery rather than automatic retries.

**Why:** A mail provider can deliver a message and then report an error. Retrying from a customer’s approval link could duplicate owner alerts, and delivery must never compromise a committed acceptance.

**How to apply:** Keep delivery outside the acceptance transaction and never resend on token retries. Any future delivery recovery needs a separate durable workflow with an explicit duplicate-delivery policy.

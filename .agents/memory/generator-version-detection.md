---
name: Generator version detection
description: Orval dependency auto-detection with pnpm catalog versions.
---

Do not rely on Orval's automatic dependency-version detection when packages declare versions through the pnpm catalog.

**Why:** Auto-detection generated Zod 4 validators for the project's Zod 3 runtime and assumed React Query 4 for a React Query 5 application. The validators compiled into the server but crashed at startup.

**How to apply:** When changing generator or runtime versions, keep explicit generator targets aligned with the actual runtime, regenerate, and verify server startup rather than treating generated source as runtime-safe merely because generation succeeded.

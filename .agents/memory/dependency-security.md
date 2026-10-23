---
name: Dependency security updates
description: Constraints for dependency security maintenance and preview glob discovery.
---

Keep security overrides within the dependency's compatible major version where possible; do not retain unbounded ranges produced by automated audit fixes.

**Why:** Automated fixes can select newer, incompatible majors for CommonJS consumers and leave overlapping overrides that do not consistently replace every installed copy.

**How to apply:** Consolidate overlapping overrides, update direct pins, regenerate the shared lockfile, and verify both the audit and actual resolved versions.

Avoid reintroducing fast-glob into preview discovery while its braces dependency has no patched release for the deeply nested pattern stack-exhaustion advisory.

**Why:** Even though preview discovery uses trusted, fixed patterns, replacing the glob implementation removes the unpatched dependency without suppressing a scanner finding.

**How to apply:** Preserve recursive TSX discovery and underscore-prefixed file/directory exclusions when changing the glob implementation.

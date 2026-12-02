# Admin class joining for a selected student

A verified System Admin in **Admin · Student** can enter the instructor’s code on Student Home, review the matching class and confirm for the named student. The existing support gateway revalidates the role and student on every request and records actor and subject. A lost response can be retried; the membership operation is idempotent. Reload restores the verified dialog with an empty code field.

Apply migration `20261202034227` before the matching deployment. [Support workflow and capture](../system-manual/23-account-support-and-pulse-context/README.md).


## Verification

The native database tests exercise ordinary student joining, verified Admin delegation, safe retry, duplicate-block rejection, suspended subjects, and rejection of a non-Admin caller. A rolled-back linked-database rehearsal confirmed lookup, a single membership, retry, and audit attribution with no test accounts left behind.

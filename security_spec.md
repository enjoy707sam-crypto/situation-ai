# SITUATION AI — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Master Gate Ownership**: A document in `/users/{userId}/situations/{situationId}` cannot exist without an active parent `/users/{userId}` document whose `uid` equals `request.auth.uid`.
2. **Verified Identity Only**: All reads and writes require `request.auth != null` and `request.auth.token.email_verified == true`.
3. **PII Isolation**: Email addresses live strictly under `/users/{userId}/private/{docId}` and are readable/writable only by `request.auth.uid == userId`.
4. **Strict Payload Boundaries (Anti-Update-Gap & Anti-Shadow-Field)**: Every `create` requires exact `hasAll(...)` and `hasOnly(...)` key allowlists, plus `.size()` bounds on every string and array. Every `update` validates `isValid[Entity](incoming())` and restricts mutated keys with `affectedKeys().hasOnly(...)`.
5. **Temporal & Ownership Immutability**: `createdAt` must equal `request.time` on `create` and remain immutable on `update`; `updatedAt` must equal `request.time`; `ownerId` and `id` are immutable after creation.
6. **Terminal State Locking**: Once a `SituationReport` transitions to `status: 'archived'`, no subsequent updates are permitted.
7. **Secure List Queries**: `allow list` on `/users/{userId}/situations/{situationId}` explicitly checks `resource.data.ownerId == request.auth.uid` without calling `get()` or `exists()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: Create `/users/userA/situations/sit_1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Create `/users/userA/situations/sit_1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Cross-User Ownership Spoof**: UserB creates `/users/userA/situations/sit_1` with `ownerId: "userB"` or `ownerId: "userA"` -> `PERMISSION_DENIED`.
4. **Orphaned Subcollection Write**: UserA creates `/users/userA/situations/sit_1` before `/users/userA` parent profile exists -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field Injection**: UserA creates `sit_1` with extra `isAdmin: true` or `verified: true` key -> `PERMISSION_DENIED`.
6. **ID Poisoning Attack**: UserA creates `/users/userA/situations/bad$id..1234` or a 300-char ID -> `PERMISSION_DENIED`.
7. **Denial-of-Wallet Oversized String**: UserA writes a `title` of 5,000 chars or `overviewSummary` of 50,000 chars -> `PERMISSION_DENIED`.
8. **Unbounded Array Injection**: UserA writes `attachmentNames` with 15 items (max 5) or non-string first element -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: UserA creates `sit_1` with backdated `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: UserA updates `sit_1` attempting to modify `createdAt`, `ownerId`, or `dangerPrediction` -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: UserA updates `sit_1` after `status` is already `'archived'` -> `PERMISSION_DENIED`.
12. **PII Cross-Tenant Read**: UserB attempts `get` on `/users/userA/private/info` or `list` on `/users/userA/situations` -> `PERMISSION_DENIED`.

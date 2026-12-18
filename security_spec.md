# Security Specification — The Flames Calendar

## 1. Data Invariants
1. **Owner Isolation (PII Protection)**: Every document in `/users/{userId}` and `/events/{eventId}` belongs strictly to a single authenticated and email-verified user (`uid == request.auth.uid` / `ownerId == request.auth.uid`). No cross-user reads or writes are permitted.
2. **Identity & Temporal Integrity**:
   - `ownerId` and `uid` must match `request.auth.uid` on creation and remain immutable on update.
   - `createdAt` must equal `request.time` on creation and remain immutable on update.
   - `updatedAt` must equal `request.time` on both creation and update.
3. **Volumetric & Structural Boundaries**:
   - All document IDs (`userId`, `eventId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 chars.
   - `eventDates` is strictly bounded to `[1, 31]` items, each a `YYYY-MM-DD` string.
   - All text fields enforce strict `maxLength` matching `firebase-blueprint.json`.
   - `contactStatus` is restricted to `['pendiente', 'contactado', 'confirmado', 'descartado']`.
   - `year`, `eventPrice`, `hoursCount`, `amountBilled`, `rating`, `leadMonths`, `leadDays`, `alarmAcknowledgedForYear` must be valid numeric bounds.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Request with `auth: null` attempting `get`/`list`/`create` on `/events/evt_1`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting `create` on `/events/evt_1`.
3. **Identity Spoofing on Create**: User `uid_A` creating `/events/evt_1` with `ownerId: "uid_B"`.
4. **Shadow / Ghost Field Injection**: User `uid_A` creating `/events/evt_1` with an extra undeclared field `isAdmin: true`.
5. **Cross-Owner List Scraping**: User `uid_B` running a `list` query on `/events` without filtering `ownerId == "uid_B"`.
6. **Cross-Owner Get/Update/Delete**: User `uid_B` attempting `get`, `update`, or `delete` on `/events/evt_owned_by_A`.
7. **Immortal Field Mutation**: User `uid_A` updating `/events/evt_1` and changing `ownerId` or `createdAt`.
8. **Client-Forged Timestamp**: User `uid_A` creating `/events/evt_1` with a past `createdAt` or `updatedAt` instead of `serverTimestamp()`.
9. **Path ID Poisoning**: User `uid_A` creating `/events/invalid$id!with*spaces` or a >128 char ID.
10. **Array Exhaustion / Type Poisoning**: User `uid_A` sending `eventDates: [12345]` or `eventDates` with 40 items (>31).
11. **Value Poisoning on Update**: User `uid_A` updating `contactStatus: "hacked_status"` or `comments` > 4000 characters.
12. **PII Profile Leak**: User `uid_B` attempting `get` or `list` on `/users/uid_A`.

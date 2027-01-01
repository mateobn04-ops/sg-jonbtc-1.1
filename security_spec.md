# Security Specification — Stumble JonBTC Online (Google + Invitado Persistente)

## 1. Data Invariants
1. **Unique Ownership (Google & Guest Isolation)**:
   - Authenticated Google accounts (`request.auth != null`) may only create/mutate records matching `request.auth.uid`.
   - Unauthenticated guest sessions (`request.auth == null`) use a persistent local identity (`guest_<id>`) matching `^guest_[a-zA-Z0-9_\-]+$` (10..64 chars). Guest sessions CANNOT impersonate, overwrite, or delete any Google-owned UID.
2. **Immutable Username Reservations**: `/usernames/{nameHash}` documents are keyed by the 64-character lowercase SHA-256 hex digest of `name.trim().toLowerCase()`. Updates are forbidden (`allow update: if false`). Renaming uses an atomic `writeBatch` creating the new claim and deleting the old claim.
3. **Atomic Sync with Player Profile**: Creating or updating `/players/{userId}` requires an owned `/usernames/{nameHash}` reservation (`getAfter` on claim change or existing matching claim).
4. **No PII Exposure**: `/usernames`, `/players`, `/rooms`, `/friendships`, `/gameInvites`, and `/customSkins` never store emails, phone numbers, or addresses.
5. **Bounded Queries & No Blanket Scraping**: `allow list: if false` on `/usernames`, `/rooms`, and `/customSkins/*/chunks`; `allow list` on `/players`, `/friendships`, `/gameInvites`, and `/customSkins` enforces explicit query `limit` caps and record invariants.
6. **Immutable Identity & Server Timestamps**: `ownerUid`, `hostUid`, `uploaderUid`, `pairId`, `participants`, `requesterUid`, `fromUid`, `toUid`, and `createdAt` cannot be modified after creation. All `createdAt`/`updatedAt` timestamps must equal `request.time`.
7. **Friendship & Invite Integrity**:
   - `/friendships/{pairId}` enforces canonical sorted `uid1 < uid2`, `participants == [uid1, uid2]`, and transitions only `'pending' -> 'accepted'`.
   - `/gameInvites/{inviteId}` requires an existing `/rooms/{roomCode}` AND an `'accepted'` `/friendships/{pairId}`, transitions only `'pending' -> 'accepted' | 'declined'`, and locks terminal states.

## 2. Attack Payloads Rejected (`PERMISSION_DENIED`)
1. Guest (`request.auth == null`) trying to claim or overwrite a Google UID's `/usernames/{hash}` or `/players/{googleUid}`
2. Guest using an invalid/non-`guest_` UID (e.g. `admin` or someone else's 28-char Firebase UID)
3. Overwriting an existing `/usernames/{validHash}` owned by another user
4. Updating `/usernames/{validHash}` (immutable record)
5. Deleting another user's `/usernames/{validHash}`
6. Shadow field injection (`isAdmin: true`) on `/players/{uid}`, `/rooms/{code}`, `/friendships/{pairId}`, `/gameInvites/{id}`, or `/customSkins/{id}`
7. Client-forged `createdAt` / `updatedAt` timestamp
8. Orphaned `/players/{uid}` referencing an unowned `nameHash`
9. Sender self-accepting a Google user's friend request (`requesterUid == request.auth.uid`)
10. Sending a `/gameInvites/{inviteId}` to a non-friend or non-existent `/rooms/{roomCode}`
11. Unbounded `list` scraping on `/players` (`limit > 50`) or `list` on `/usernames` / `/rooms`
12. Deleting an active non-stale public room (`/rooms/PUBQ01`) by a non-host

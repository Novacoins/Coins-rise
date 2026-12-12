# Coins Rise Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. No user can create or modify `crtBalance`, `tier`, `miningRatePerSec`, `miningStartedAt`, `lastSettledAt`, `plus5UnlockedAt`, `plus10UpgradedAt`, `tapCount`, `lastTapAt`, `dailyStreak`, `lastDailyClaimDate`, `approvedCommunityMessages`, `referralCode`, `invitedBy`, `invitedCount`, `successfulReferrals`, `totalReferralEarnings`, or `role` from the client SDK.
2. No user can write directly to `ledger`, `achievements`, `tasks`, `dailyClaims`, `referrals`, `paymentIntents`, `redemptions`, `communityMessages`, `communityReports`, `polls`, `votes`, `auditLogs`, or `admins` from the client SDK. All authoritative reward, balance, moderation, vote, and ledger mutations execute exclusively via the trusted server-side backend / Firebase Cloud Functions.
3. Every `get` and `list` on user-scoped data requires `request.auth != null` and strictly enforces ownership (`userId == request.auth.uid`) or verified admin (`isAdmin()`).
4. Users may only update safe UI preference fields (`displayName`, `soundEnabled`, `reducedMotion`, `tourCompleted`, `tourVersion`, `plus5CelebrationShown`, `updatedAt`) on their own `/users/{userId}` document, and `updatedAt` must equal `request.time`.
5. Community read queries only return messages with `moderationStatus == 'approved'` (unless the requester is the author or an admin).
6. Every document ID variable passes `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) on single-document operations.

## 2. Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Balance Forgery**: Client calls `updateDoc(doc(db, 'users', uid), { crtBalance: 999999999 })` -> DENIED (`affectedKeys().hasOnly(...)` blocks `crtBalance`).
2. **Tier Escalation**: Client calls `updateDoc(doc(db, 'users', uid), { tier: 'plus10', miningRatePerSec: 0.000000010 })` -> DENIED.
3. **Self-Admin Promotion**: Client calls `updateDoc(doc(db, 'users', uid), { role: 'admin' })` or `setDoc(doc(db, 'admins', uid), { active: true })` -> DENIED.
4. **Shadow Field Injection**: Client calls `updateDoc(doc(db, 'users', uid), { displayName: 'Miner', isVerified: true })` -> DENIED (`hasOnly` blocks shadow fields).
5. **Cross-User Profile Read/Write**: User A calls `getDoc(doc(db, 'users', userB_uid))` -> DENIED.
6. **Direct Ledger Injection**: Client calls `addDoc(collection(db, 'users', uid, 'ledger'), { eventType: 'tap_reward', amount: 5000 })` -> DENIED (`allow write: if false`).
7. **Direct Daily Claim Double-Write**: Client calls `setDoc(doc(db, 'users', uid, 'dailyClaims', '2026-12-06'), ...)` -> DENIED.
8. **Achievement Forgery**: Client calls `setDoc(doc(db, 'users', uid, 'achievements', 'crt_millionaire'), { unlocked: true })` -> DENIED.
9. **Referral Attribution Tampering**: Client calls `updateDoc(doc(db, 'users', uid), { invitedBy: 'friend_uid' })` -> DENIED.
10. **Unmoderated Chat Bypass**: Client calls `addDoc(collection(db, 'communityMessages'), { text: 'scam', moderationStatus: 'approved' })` -> DENIED (`allow write: if false` on client).
11. **Duplicate Poll Vote Injection**: Client calls `setDoc(doc(db, 'polls', 'p1', 'votes', 'fakeUid'), { optionId: 'a' })` -> DENIED.
12. **Blanket User List Scraping**: Signed-in user calls `getDocs(collection(db, 'users'))` -> DENIED (`allow list: if isAdmin()`).

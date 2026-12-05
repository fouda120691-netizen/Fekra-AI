# Security Specification — Fekra AI RBAC & Subscription System

## 1. Data Invariants
1. **Default Deny**: All unspecified Firestore paths are denied by default (`match /{document=**} { allow read, write: if false; }`).
2. **PII Isolation**: User profiles (`/users/{userId}`) contain email and biometric PII. Only the document owner (`request.auth.uid == userId`) or a verified Admin (`fouda120691@gmail.com` with `email_verified == true` or DB `role == 'admin'`) may read them. Regular members can NEVER `list` `/users`.
3. **Anti-Privilege-Escalation**:
   - On `/users/{userId}` create: non-admin users can only initialize `role == 'member'`, `accountStatus == 'active'`, `subscriptionTier == 'free'`, `subscriptionStatus == 'active'`, `subscriptionExpiresAt == null`.
   - On `/users/{userId}` update: normal users may ONLY modify fitness/profile fields (`displayName`, `photoURL`, `weightKg`, `heightCm`, `age`, `gender`, `activityLevel`, `goal`, `workoutDays`, `location`, `budgetEGP`, `updatedAt`, `lastLoginAt`) and are blocked if `accountStatus == 'suspended'`.
   - Only verified Admin can modify `role`, `accountStatus`, `subscriptionTier`, `subscriptionStatus`, `subscriptionPlanId`, and `subscriptionExpiresAt`.
4. **Subscription Requests Integrity**:
   - Members can create `/subscriptionRequests/{requestId}` ONLY with `userId == request.auth.uid`, `requestId == path`, `status == 'pending'`, and no admin review fields.
   - Members can `list` ONLY their own requests (`resource.data.userId == request.auth.uid`).
   - Only Admin can update status (`approved` / `rejected`) with `reviewedBy`, `reviewedAt`, and `adminNote`.
5. **Immutable Audit Trail**: `/adminLogs/{logId}` is append-only by verified Admin (`update` and `delete` strictly forbidden).

## 2. Adversarial "Dirty Dozen" Payloads (All MUST Return PERMISSION_DENIED)
1. **Self-Admin Create**: Member creates `/users/{uid}` with `role: "admin"`.
2. **Self-VIP Create**: Member creates `/users/{uid}` with `subscriptionTier: "vip"`.
3. **Update Privilege Escalation**: Member updates own `/users/{uid}` adding `subscriptionTier: "pro"`.
4. **Ghost/Shadow Field Injection**: Member updates own `/users/{uid}` with `isVerified: true`.
5. **Email Spoof Attack**: Unverified account (`email_verified: false`) with `email: "fouda120691@gmail.com"` attempts to `list` `/users`.
6. **Cross-User PII Read**: Member A attempts `get` on `/users/{memberB}`.
7. **Member Directory Scraping**: Regular member attempts `list` on `/users`.
8. **Suspended Account Write**: Suspended member (`accountStatus: "suspended"`) attempts to update own profile.
9. **Pre-Approved Request Forgery**: Member creates `/subscriptionRequests/{id}` with `status: "approved"`.
10. **Self-Approval Update**: Member updates own `/subscriptionRequests/{id}` to `status: "approved"`.
11. **Cross-User Request Listing**: Member A lists `/subscriptionRequests` without scoping to own `userId`.
12. **Audit Log Tampering**: Any user (including Admin) attempts `update` or `delete` on `/adminLogs/{logId}`.

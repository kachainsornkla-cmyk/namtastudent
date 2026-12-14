# Security Specification — SANTAL & SILK Haute Parfumerie

## 1. Data Invariants
1. **Default Deny**: All unspecified Firestore paths deny read and write.
2. **Product Catalog Integrity**: Any shopper can read `/products/{productId}`, but only verified store admins can create/delete products or increase stock. Verified signed-in shoppers may only decrement stock during checkout (`newStock < oldStock`, `newStock >= 0`, `totalSold > oldTotalSold`) with exact `affectedKeys().hasOnly(['stock', 'totalSold', 'updatedAt'])`.
3. **Order PII Isolation**: `/orders/{orderId}` contains customer phone and shipping address. Only the order owner (`userId == request.auth.uid`) or a verified admin (`isAdmin()`) may `get` or `list` orders.
4. **Order State Integrity & Terminal Locking**: Orders must be created with `status == 'paid'` and server timestamp `request.time`. Once an order reaches terminal state (`delivered` or `cancelled`), non-admins cannot mutate it; only admins can advance fulfillment statuses.
5. **LINE Notification Referential Integrity**: Every `/lineNotifications/{notificationId}` document must reference an existing order via `exists(/databases/$(database)/documents/orders/$(incoming().orderId))`, be immutable after creation, and be readable only by the order owner or an admin.
6. **Stock Log Immutability**: `/stockLogs/{logId}` must reference an existing product, is immutable after creation, and is readable only by admins. Non-admins may only log `order_deduction` events with `delta < 0` and `actorId == request.auth.uid`.
7. **Behavioral Profile Privacy**: `/userProfiles/{userId}` is strictly isolated to `userId == request.auth.uid` or `isAdmin()`, with bounded arrays (`<= 20`) and bounded affinity scores (`0..10000`).
8. **Admin Privilege Protection**: `/admins/{adminId}` is never writable by regular users; bootstrapped admin checks require `request.auth.token.email == "kachainsornkla@gmail.com" && request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Order Create**: Valid order payload + `{ "isAdminApproved": true }`.
2. **Identity Spoofing on Order Create**: Authenticated as `userA`, creating order with `userId: "userB"`.
3. **PII Blanket Read Attack**: Authenticated as `userB`, attempting `get` or `list` on `userA`'s order or `userA`'s profile.
4. **Unverified Admin Email Spoof**: Token has `email: "kachainsornkla@gmail.com"` with `email_verified: false`, attempting to write to `/products`.
5. **Stock Inflation Attack by Shopper**: Non-admin shopper updating `/products/santal-nocturne` with `stock: 999` (`newStock > oldStock`).
6. **Price Tampering by Shopper**: Non-admin shopper updating `/products/santal-nocturne` with `priceThb: 1`.
7. **Order Status Shortcutting by Shopper**: Non-admin owner updating their own order from `paid` to `delivered`.
8. **Terminal State Tampering**: Attempting to modify an order whose existing status is `delivered` as non-admin.
9. **Orphaned LINE Notification**: Creating `/lineNotifications/notif-fake` pointing to non-existent `orderId: "non-existent-order"`.
10. **Client Timestamp Forgery**: Creating an order with `createdAt` set to a client-chosen past date instead of `request.time`.
11. **Path Variable ID Poisoning**: Creating a document with an ID containing invalid characters (`../admin` or >128 chars).
12. **Array & String Denial-of-Wallet Poisoning**: Writing `viewedProductIds` with 25 entries (>20 cap) or a 10KB `shippingAddress` (>400 chars) to `/userProfiles` or `/orders`.

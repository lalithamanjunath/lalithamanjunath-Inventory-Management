# Database design

**Status:** Phase 1 design baseline carried into Phase 2.
**Implementation status:** Phase 2 adds a configurable Mongoose connection helper, but no MongoDB instance is connected and no business Mongoose schema exists. The schema below is a planning contract, not deployed code.

## Data ownership and relationships

The proposed first release uses one business workspace per deployment. Users belong to that workspace through their role. Products may refer to one category and an optional preferred supplier. Purchases refer to one supplier and embed a bounded list of product line snapshots. Sales embed product snapshots. Stock movements refer to a product and, when applicable, a purchase, sale, or manual adjustment.

If multiple businesses will share one deployment, add a `Business` collection and a required `businessId` to every business-owned record before implementation. Include that scope in unique indexes and every read/write query. Never rely on a client-supplied tenant identifier without checking the authenticated user's membership.

## Collections

### Users

| Field | Type and rule | Purpose |
| --- | --- | --- |
| `displayName` | String, required, trimmed | User name shown in the application. |
| `email` | String, required, normalized, unique | Login identifier. |
| `passwordHash` | String, required, select-hidden | bcrypt hash; never return from API responses. |
| `role` | Enum: `owner`, `manager`, `staff` | Server-enforced permissions. |
| `status` | Enum: `active`, `disabled` | Prevent login for disabled accounts. |
| `createdAt`, `updatedAt` | Dates | Audit timestamps. |

Index: unique `{ email: 1 }`. Add `{ businessId: 1, email: 1 }` instead if multi-business hosting is approved.

### Categories

| Field | Type and rule | Purpose |
| --- | --- | --- |
| `name` | String, required, normalized | Category label. |
| `description` | String, optional | Category details. |
| `isActive` | Boolean, default true | Deactivate categories without breaking historical references. |
| `createdAt`, `updatedAt` | Dates | Audit timestamps. |

Index: unique normalized name within the workspace. Do not hard-delete a category referenced by products; require reassignment or deactivation.

### Products

| Field | Type and rule | Purpose |
| --- | --- | --- |
| `sku` | String, required, normalized, unique | Product identifier. |
| `name` | String, required | Display name. |
| `description` | String, optional | Product details. |
| `categoryId` | ObjectId, optional reference to Categories | Product grouping. |
| `preferredSupplierId` | ObjectId, optional reference to Suppliers | Optional reorder helper. |
| `unit` | Approved unit enum or configured unit | Piece, weight, volume, pack, or other unit. |
| `purchasePrice` | Decimal128, non-negative | Current unit cost for valuation. |
| `sellingPrice` | Decimal128, non-negative | Default sale price. |
| `currency` | ISO 4217 code, workspace setting | Currency for prices and documents. |
| `stockOnHand` | Decimal128, non-negative | Current balance; changed only by the inventory service. |
| `reorderLevel` | Decimal128, non-negative | Low-stock threshold. |
| `imageUrl` | URL string, optional | External image location; no binary image in MongoDB. |
| `isActive` | Boolean, default true | Prevent new use while retaining transaction history. |
| `createdAt`, `updatedAt` | Dates | Audit timestamps. |

Indexes: unique `{ sku: 1 }`; `{ categoryId: 1, isActive: 1 }`; `{ isActive: 1, stockOnHand: 1, reorderLevel: 1 }` for low-stock queries. If multiple businesses share the deployment, scope SKU uniqueness and indexes by `businessId`.

### Suppliers

| Field | Type and rule | Purpose |
| --- | --- | --- |
| `name` | String, required | Supplier or company name. |
| `email`, `phone` | Strings, optional | Contact details. |
| `address` | Structured object or optional string | Supplier address. |
| `notes` | String, optional | Internal notes. |
| `isActive` | Boolean, default true | Preserve purchase history when a supplier is retired. |
| `createdAt`, `updatedAt` | Dates | Audit timestamps. |

Index: text/search fields as needed; do not enforce email uniqueness unless the business requires one supplier per email.

### Purchases

| Field | Type and rule | Purpose |
| --- | --- | --- |
| `purchaseNumber` | String, required, unique | Human-readable purchase reference. |
| `supplierId` | ObjectId, required reference to Suppliers | Purchase source. |
| `items[]` | Embedded line snapshots | Product reference, SKU/name snapshot, quantity, unit cost, line total. |
| `subtotal`, `total`, `currency` | Decimal128 values and ISO code | Purchase totals. Tax treatment remains to be confirmed. |
| `status` | `draft`, `received`, `cancelled` in the initial proposal | Controls whether stock has been posted. |
| `createdBy`, `receivedBy` | ObjectId references to Users | Actors responsible for creation and receipt. |
| `createdAt`, `receivedAt`, `updatedAt` | Dates | Purchase lifecycle timestamps. |
| `idempotencyKey` | String, unique when present | Prevent a repeated receipt request from posting stock twice. |

Indexes: unique `{ purchaseNumber: 1 }`; `{ supplierId: 1, createdAt: -1 }`; `{ status: 1, createdAt: -1 }`; unique receipt key or source-line key for posting. A simple full receipt is proposed; partial receipts need explicit per-line received quantities.

### Sales

| Field | Type and rule | Purpose |
| --- | --- | --- |
| `invoiceNumber` | String, required, unique | Bill or receipt reference. |
| `items[]` | Embedded line snapshots | Product reference, SKU/name snapshot, quantity, unit price, cost snapshot, line total. |
| `subtotal`, `total`, `currency` | Decimal128 values and ISO code | Sale totals. Tax and discounts remain to be confirmed. |
| `status` | `completed`, `voided` in the initial proposal | Sale lifecycle; voiding requires reversal movements. |
| `paymentMethod` | Optional approved enum | Payment record only; no payment processing. |
| `createdBy`, `voidedBy` | ObjectId references to Users | Actors responsible for the sale. |
| `createdAt`, `voidedAt` | Dates | Sale lifecycle timestamps. |
| `idempotencyKey` | String, unique when present | Prevent duplicate sale posting after retries. |

Indexes: unique `{ invoiceNumber: 1 }`; `{ createdAt: -1 }`; `{ status: 1, createdAt: -1 }`; unique idempotency key. Preserve product and price snapshots even if the product is later renamed or deactivated.

### StockMovements

| Field | Type and rule | Purpose |
| --- | --- | --- |
| `productId` | ObjectId, required reference to Products | Product whose balance changed. |
| `kind` | Enum: opening, purchase receipt, sale, adjustment-in, adjustment-out, reversal | Reason class for the stock change. |
| `quantityDelta` | Decimal128, signed, non-zero | Positive for stock-in and negative for stock-out. |
| `quantityBefore`, `quantityAfter` | Decimal128, non-negative | Auditable balance at the time of the movement. |
| `sourceType`, `sourceId`, `sourceLineId` | Typed reference fields | Purchase, sale, adjustment, and line that caused the movement. |
| `reason` | String, required for manual adjustments | Human explanation. |
| `actorId` | ObjectId reference to Users | User or approved system process that posted the movement. |
| `createdAt` | Date | Movement time. |

Indexes: `{ productId: 1, createdAt: -1 }`; `{ sourceType: 1, sourceId: 1 }`; a unique compound source-line/movement-kind key to prevent duplicate posting. Movements are append-only. Corrections use compensating entries.

## Relationship summary

```text
Category 1 ── * Product
Supplier 1 ── * Purchase
Purchase 1 ── * embedded purchase item ── 1 Product
Sale 1 ── * embedded sale item ── 1 Product
Product 1 ── * StockMovement
User 1 ── * Purchase / Sale / StockMovement (actor references)
```

For transactions, line items retain product name, SKU, unit, price, and quantity snapshots. The ObjectId reference supports navigation to the current product, while snapshots keep old invoices and reports stable.

## Consistency and validation rules

- Store stock quantities as decimals only if fractional units are approved. Reject zero and negative movement quantities from user input.
- Store monetary values with an exact decimal representation. Accept and return decimal strings at the API boundary; do not use JavaScript binary floating-point values for totals.
- Use MongoDB schema validation and Mongoose validation for required fields, bounds, enums, and references. Server-side checks remain authoritative.
- Post a purchase receipt or sale and all associated stock movements in one MongoDB transaction.
- For a sale, use a conditional stock update that succeeds only when `stockOnHand >= requestedQuantity`. A failed line aborts the whole sale.
- Enforce idempotency for sale posting, purchase receiving, and reversal requests.
- Calculate low stock when `stockOnHand <= reorderLevel` and the product is active.
- Avoid hard deletion of products, categories, suppliers, or users that are referenced by history. Prefer deactivation.

## Open schema decisions

Approve the workspace model, registration flow, allowed units, currency, partial purchase receipt behavior, tax/invoice needs, and sale returns/voids before Phase 4 database implementation. These choices are also tracked in [requirements.md](requirements.md).

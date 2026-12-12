import { z } from 'zod';
import { objectIdSchema, paginationSchema } from './common.js';

const shortText = (max) => z.string().trim().min(1).max(max);
const optionalText = (max) => z.string().trim().max(max).optional().default('');
const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const moneyInput = z.union([
  z.string().regex(/^(?:0|[1-9]\d*)(?:\.\d{1,4})?$/, 'Use a non-negative decimal string with up to four fractional digits.'),
  z.number().finite().nonnegative().transform((value) => String(value)),
]);
const priceInput = z.union([
  z.string().regex(/^(?:0|[1-9]\d*)(?:\.\d{1,4})?$/, 'Use a non-negative decimal string with up to four fractional digits.'),
  z.number().finite().nonnegative().transform((value) => String(value)),
]);
const currencySchema = z.string().trim().regex(/^[A-Za-z]{3}$/, 'Use a three-letter ISO 4217 currency code.').transform((value) => value.toUpperCase());
const quantitySchema = z.number().int().min(0).max(2_000_000_000);
const positiveQuantity = z.number().int().min(1).max(2_000_000_000);
const dateString = z.string().datetime({ offset: true });
const idParams = z.object({ id: objectIdSchema });
const listQuery = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  startDate: dateString.optional(),
  endDate: dateString.optional(),
});

export const registerSchema = z.object({
  name: shortText(100),
  email: emailSchema,
  password: z.string().min(12).max(128),
  businessName: shortText(120),
}).strict();

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
}).strict();

export const invitationCreateSchema = z.object({
  email: emailSchema,
  role: z.enum(['manager', 'staff']),
}).strict();

export const invitationAcceptSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, 'The invitation token is invalid.'),
  name: shortText(100),
  password: z.string().min(12).max(128),
}).strict();

export const invitationTokenParams = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, 'The invitation token is invalid.'),
});

export const profileUpdateSchema = registerSchema.pick({ name: true, businessName: true })
  .partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.');

export const productCreateSchema = z.object({
  name: shortText(120),
  sku: z.string().trim().min(1).max(64).transform((value) => value.toUpperCase()),
  description: optionalText(2000),
  category: objectIdSchema.optional().nullable(),
  supplier: objectIdSchema.optional().nullable(),
  unit: shortText(40).optional(),
  purchasePrice: priceInput,
  sellingPrice: priceInput,
  currency: currencySchema,
  quantity: quantitySchema.default(0),
  minimumStock: quantitySchema.default(0),
  image: z.string().trim().max(2048).optional().default(''),
}).strict();

export const productUpdateSchema = productCreateSchema.omit({ quantity: true, currency: true }).extend({
  description: z.string().trim().max(2000),
  image: z.string().trim().max(2048),
  minimumStock: quantitySchema,
  stockAdjustment: z.object({ quantity: quantitySchema, expectedQuantity: quantitySchema }).strict(),
}).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.');
export const productListSchema = listQuery.extend({
  category: objectIdSchema.optional(),
  supplier: objectIdSchema.optional(),
  status: z.enum(['active', 'inactive', 'low_stock', 'out_of_stock']).optional(),
});

export const categoryCreateSchema = z.object({ name: shortText(100), description: optionalText(1000) }).strict();
export const categoryUpdateSchema = categoryCreateSchema.extend({
  description: z.string().trim().max(1000),
}).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.');
export const categoryListSchema = listQuery.extend({ status: z.enum(['active', 'inactive']).optional() });

export const supplierCreateSchema = z.object({
  name: shortText(160),
  contactPerson: optionalText(120),
  email: z.union([emailSchema, z.literal('')]).optional().default(''),
  phone: optionalText(50),
  address: optionalText(500),
}).strict();
export const supplierUpdateSchema = supplierCreateSchema.extend({
  contactPerson: z.string().trim().max(120),
  email: z.union([emailSchema, z.literal('')]),
  phone: z.string().trim().max(50),
  address: z.string().trim().max(500),
}).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.');
export const supplierListSchema = listQuery.extend({ status: z.enum(['active', 'inactive']).optional() });

export const inventoryListSchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  category: objectIdSchema.optional(),
  status: z.enum(['all', 'low_stock', 'out_of_stock']).optional(),
});
export const movementListSchema = paginationSchema.extend({
  product: objectIdSchema.optional(),
  movementType: z.enum(['stock_in', 'stock_out', 'adjustment_in', 'adjustment_out', 'purchase', 'sale']).optional(),
  startDate: dateString.optional(),
  endDate: dateString.optional(),
});
const inventoryAdjustmentSchema = z.object({
  product: objectIdSchema,
  quantity: positiveQuantity,
  reason: z.string().trim().min(3).max(500),
  reference: z.string().trim().max(100).optional().default(''),
}).strict();
export const stockInSchema = inventoryAdjustmentSchema;
export const stockOutSchema = inventoryAdjustmentSchema;

const purchaseItemSchema = z.object({ product: objectIdSchema, quantity: positiveQuantity, purchasePrice: priceInput.optional() }).strict();
export const purchaseCreateSchema = z.object({
  purchaseNumber: z.string().trim().min(1).max(64),
  supplier: objectIdSchema,
  items: z.array(purchaseItemSchema).min(1).max(100),
  paymentStatus: z.enum(['pending', 'partial', 'paid']).default('pending'),
  purchaseDate: dateString.optional(),
}).strict();
export const purchaseListSchema = listQuery.extend({ supplier: objectIdSchema.optional(), paymentStatus: z.enum(['pending', 'partial', 'paid', 'refunded']).optional() });

const saleItemSchema = z.object({ product: objectIdSchema, quantity: positiveQuantity }).strict();
export const saleCreateSchema = z.object({
  invoiceNumber: z.string().trim().min(1).max(64).optional(),
  items: z.array(saleItemSchema).min(1).max(100),
  discount: moneyInput.optional().default('0'),
  taxRateBps: z.number().int().min(0).max(100000).default(0),
  paymentMethod: z.enum(['cash', 'card', 'bank_transfer', 'mobile_money', 'credit', 'other']).default('other'),
  saleDate: dateString.optional(),
}).strict();
export const saleListSchema = listQuery.extend({ paymentMethod: z.enum(['cash', 'card', 'bank_transfer', 'mobile_money', 'credit', 'other']).optional() });

export const dateRangeSchema = z.object({
  startDate: dateString.optional(),
  endDate: dateString.optional(),
  interval: z.enum(['day', 'month']).optional().default('day'),
  page: paginationSchema.shape.page,
  limit: paginationSchema.shape.limit,
});
export const reportQuerySchema = dateRangeSchema;

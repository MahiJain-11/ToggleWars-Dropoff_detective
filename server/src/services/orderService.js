import crypto from 'node:crypto';
import { AppError } from '../middleware/errorHandler.js';
import {
  ALLOWED_VARIANTS,
  isUuid,
  validateCustomerDetails,
  validateOrderItems
} from '../utils/validators.js';

// Uniform shipping & tax rules across Checkout A and Checkout B (zero confounding price bias)
export const FREE_SHIPPING_THRESHOLD_CENTS = 500000; // Rs 5,000
export const STANDARD_SHIPPING_CENTS = 9900; // Rs 99

export function calculateOrderTotals(lineItems) {
  const subtotal_cents = lineItems.reduce((sum, item) => sum + item.line_total_cents, 0);
  const shipping_cents = subtotal_cents >= FREE_SHIPPING_THRESHOLD_CENTS || subtotal_cents === 0 ? 0 : STANDARD_SHIPPING_CENTS;
  const tax_cents = 0;
  const total_cents = subtotal_cents + shipping_cents + tax_cents;
  return { subtotal_cents, shipping_cents, tax_cents, total_cents };
}

function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ORD-${datePart}-${randomPart}`;
}

export function createOrderService({ productRepo, orderRepo, experimentRepo, eventService }) {
  return {
    async placeDemoOrder(payload = {}) {
      const { checkout_attempt_id, visitor_id, session_id, variant, customer, items } = payload;

      if (!isUuid(checkout_attempt_id)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Valid checkout_attempt_id UUID is required.');
      }
      if (!isUuid(visitor_id) || !isUuid(session_id)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Valid visitor_id and session_id UUIDs are required.');
      }

      const customerCheck = validateCustomerDetails(customer);
      if (!customerCheck.valid) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid customer details.', customerCheck.errors);
      }

      const itemsCheck = validateOrderItems(items);
      if (!itemsCheck.valid) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid order items.', itemsCheck.errors);
      }

      // Idempotency: return existing order if this checkout attempt already succeeded
      const existingOrder = await orderRepo.findByCheckoutAttemptId(checkout_attempt_id);
      if (existingOrder) {
        return { order: existingOrder, deduplicated: true };
      }

      // Cross-check authoritative variant assignment if available
      let resolvedVariant = ALLOWED_VARIANTS.includes(variant) ? variant : 'checkout_a';
      if (experimentRepo) {
        try {
          const assignment = await experimentRepo.findAssignment('checkout_experience', visitor_id);
          if (assignment?.variant) {
            resolvedVariant = assignment.variant;
          }
        } catch (err) {
          if (err?.code !== 'DATABASE_NOT_CONFIGURED') throw err;
        }
      }

      // Fetch authoritative prices from database (never trust client-submitted prices)
      const productIds = itemsCheck.sanitized.map((i) => i.product_id);
      const dbProducts = await productRepo.findManyByIds(productIds);
      const productMap = new Map(dbProducts.map((p) => [p.id, p]));

      const pricedItems = [];
      for (const reqItem of itemsCheck.sanitized) {
        const dbProduct = productMap.get(reqItem.product_id);
        if (!dbProduct) {
          throw new AppError(400, 'PRODUCT_UNAVAILABLE', `Product ${reqItem.product_id} is unavailable.`);
        }
        if (dbProduct.stock_quantity < reqItem.quantity) {
          throw new AppError(400, 'INSUFFICIENT_STOCK', `Insufficient stock for ${dbProduct.name}.`);
        }
        pricedItems.push({
          product_id: dbProduct.id,
          product_name: dbProduct.name,
          unit_price_cents: dbProduct.price_cents,
          quantity: reqItem.quantity,
          line_total_cents: dbProduct.price_cents * reqItem.quantity
        });
      }

      const totals = calculateOrderTotals(pricedItems);

      const orderRecord = {
        order_number: generateOrderNumber(),
        visitor_id,
        session_id,
        checkout_attempt_id,
        experiment_key: 'checkout_experience',
        variant: resolvedVariant,
        customer_name: customerCheck.sanitized.full_name,
        customer_email: customerCheck.sanitized.email,
        customer_phone: customerCheck.sanitized.phone,
        shipping_address: customerCheck.sanitized.address,
        shipping_city: customerCheck.sanitized.city,
        shipping_state: customerCheck.sanitized.state,
        shipping_pincode: customerCheck.sanitized.pincode,
        subtotal_cents: totals.subtotal_cents,
        shipping_cents: totals.shipping_cents,
        tax_cents: totals.tax_cents,
        total_cents: totals.total_cents,
        currency: 'INR',
        status: 'confirmed',
        is_demo_order: true,
        is_demo_data: false
      };

      const createdOrder = await orderRepo.createOrder({
        order: orderRecord,
        items: pricedItems
      });

      // Record checkout_completed event server-side so completion is never lost
      if (eventService) {
        await eventService.recordEvent({
          idempotency_key: `checkout_completed:${checkout_attempt_id}`,
          event_name: 'checkout_completed',
          visitor_id,
          session_id,
          checkout_attempt_id,
          experiment_key: 'checkout_experience',
          variant: resolvedVariant,
          order_id: createdOrder.id,
          page_path: '/order-success',
          metadata: {
            total_cents: createdOrder.total_cents,
            item_count: pricedItems.reduce((sum, i) => sum + i.quantity, 0)
          }
        });
      }

      return { order: createdOrder, items: pricedItems, deduplicated: false };
    }
  };
}

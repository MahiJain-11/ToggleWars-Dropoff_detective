import { AppError } from '../middleware/errorHandler.js';

function assertDb(supabase) {
  if (!supabase) {
    throw new AppError(
      503,
      'DATABASE_NOT_CONFIGURED',
      'Supabase PostgreSQL is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env.'
    );
  }
}

export function createOrderRepo(supabase) {
  return {
    async findByCheckoutAttemptId(attemptId) {
      assertDb(supabase);
      const { data, error } = await supabase
        .from('orders')
        .select('id, order_number, variant, subtotal_cents, shipping_cents, tax_cents, total_cents, currency, status, is_demo_order, created_at')
        .eq('checkout_attempt_id', attemptId)
        .maybeSingle();

      if (error) throw new AppError(500, 'DB_QUERY_FAILED', 'Failed to check existing order.');
      return data || null;
    },

    async createOrder({ order, items }) {
      assertDb(supabase);
      const { data: insertedOrder, error: orderError } = await supabase
        .from('orders')
        .insert(order)
        .select('id, order_number, variant, subtotal_cents, shipping_cents, tax_cents, total_cents, currency, status, is_demo_order, created_at')
        .single();

      if (orderError) {
        if (orderError.code === '23505') {
          const existing = await this.findByCheckoutAttemptId(order.checkout_attempt_id);
          if (existing) return existing;
        }
        throw new AppError(500, 'ORDER_CREATE_FAILED', 'Failed to create order.');
      }

      const itemRows = items.map((item) => ({
        order_id: insertedOrder.id,
        product_id: item.product_id,
        product_name: item.product_name,
        unit_price_cents: item.unit_price_cents,
        quantity: item.quantity,
        line_total_cents: item.line_total_cents
      }));

      const { error: itemsError } = await supabase.from('order_items').insert(itemRows);
      if (itemsError) {
        // Compensating cleanup if order_items failed
        await supabase.from('orders').delete().eq('id', insertedOrder.id);
        throw new AppError(500, 'ORDER_ITEMS_FAILED', 'Failed to record order items.');
      }

      return insertedOrder;
    }
  };
}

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

export function createProductRepo(supabase) {
  return {
    async listActive({ category, featured, search } = {}) {
      assertDb(supabase);
      let query = supabase
        .from('products')
        .select('id, slug, name, short_description, category, price_cents, currency, image_url, stock_quantity, rating, is_featured')
        .eq('is_active', true)
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: true });

      if (category && category !== 'all') {
        query = query.eq('category', category);
      }
      if (featured === true) {
        query = query.eq('is_featured', true);
      }
      if (search) {
        const sanitized = search.replace(/[%_,()]/g, ' ').trim();
        if (sanitized) {
          query = query.or(`name.ilike.%${sanitized}%,short_description.ilike.%${sanitized}%`);
        }
      }

      const { data, error } = await query;
      if (error) throw new AppError(500, 'DB_QUERY_FAILED', 'Failed to fetch products.');
      return data || [];
    },

    async findBySlugOrId(slugOrId) {
      assertDb(supabase);
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(slugOrId);
      let query = supabase
        .from('products')
        .select('id, slug, name, short_description, description, category, price_cents, currency, image_url, gallery_urls, stock_quantity, rating, is_featured')
        .eq('is_active', true);

      query = isUuid ? query.eq('id', slugOrId) : query.eq('slug', slugOrId);

      const { data, error } = await query.maybeSingle();
      if (error) throw new AppError(500, 'DB_QUERY_FAILED', 'Failed to fetch product.');
      return data || null;
    },

    async findManyByIds(ids) {
      assertDb(supabase);
      const { data, error } = await supabase
        .from('products')
        .select('id, name, price_cents, currency, stock_quantity, is_active')
        .in('id', ids)
        .eq('is_active', true);

      if (error) throw new AppError(500, 'DB_QUERY_FAILED', 'Failed to verify product pricing.');
      return data || [];
    }
  };
}

import { AppError } from '../middleware/errorHandler.js';

export function createSupabaseAuthVerifier(supabase) {
  return async function verifyAdminToken(token) {
    if (!supabase) {
      throw new AppError(
        503,
        'DATABASE_NOT_CONFIGURED',
        'Supabase is not configured. Admin authentication requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
      );
    }

    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      throw new AppError(401, 'INVALID_TOKEN', 'Authentication token is invalid or expired.');
    }

    const user = data.user;
    const { data: profile, error: profileError } = await supabase
      .from('user_profiles')
      .select('id, email, role, full_name')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      throw new AppError(500, 'AUTH_LOOKUP_FAILED', 'Failed to verify administrator permissions.');
    }

    const resolvedRole = profile?.role || user.app_metadata?.role || 'customer';
    if (resolvedRole !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'Administrator access is required for this resource.');
    }

    return {
      id: user.id,
      email: profile?.email || user.email,
      role: resolvedRole,
      full_name: profile?.full_name || 'Administrator'
    };
  };
}

export function createRequireAdmin(verifyAdminToken) {
  return async function requireAdmin(req, _res, next) {
    try {
      const authHeader = req.headers.authorization || '';
      if (!authHeader.startsWith('Bearer ')) {
        throw new AppError(401, 'AUTH_REQUIRED', 'Missing Bearer authentication token.');
      }
      const token = authHeader.slice(7).trim();
      if (!token) {
        throw new AppError(401, 'AUTH_REQUIRED', 'Empty authentication token.');
      }

      req.admin = await verifyAdminToken(token);
      next();
    } catch (err) {
      next(err);
    }
  };
}

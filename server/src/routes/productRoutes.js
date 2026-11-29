import { Router } from 'express';

export function createProductRouter(productService) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const { category, featured, search } = req.query;
      const products = await productService.getProducts({
        category: typeof category === 'string' ? category : undefined,
        featured: featured === 'true',
        search: typeof search === 'string' ? search : undefined
      });
      res.json({ success: true, data: products });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:slugOrId', async (req, res, next) => {
    try {
      const product = await productService.getProductDetail(req.params.slugOrId);
      res.json({ success: true, data: product });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

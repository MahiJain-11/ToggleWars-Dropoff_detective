import { AppError } from '../middleware/errorHandler.js';

export function createProductService(productRepo) {
  return {
    async getProducts(filters) {
      return productRepo.listActive(filters);
    },

    async getProductDetail(slugOrId) {
      const product = await productRepo.findBySlugOrId(slugOrId);
      if (!product) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
      }
      return product;
    }
  };
}

import { Response, NextFunction } from 'express';
import { PrismaClient, Prisma } from '@prisma/client';
import { AuthenticatedRequest, validateSchema, KafkaProducer, KAFKA_TOPICS, TenantCache, logger } from '@saas-platform/shared';
import { CreateProductDto, UpdateProductDto, ProductQueryDto } from '../../application/dtos/catalog.dto';
import { ValidationError, NotFoundError } from '@saas-platform/shared/dist/middleware/error-handler';

export class ProductController {
  private cache: TenantCache;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly kafkaProducer: KafkaProducer,
  ) {
    this.cache = new TenantCache(300); // 5 minute cache
  }

  createProduct = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(CreateProductDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const data = validation.data!;

      // Check slug uniqueness within tenant
      const existing = await this.prisma.product.findUnique({
        where: { tenantId_slug: { tenantId, slug: data.slug } },
      });

      if (existing) {
        throw new ValidationError('A product with this slug already exists in your store');
      }

      const product = await this.prisma.$transaction(async (tx) => {
        const newProduct = await tx.product.create({
          data: {
            tenantId,
            name: data.name,
            slug: data.slug,
            description: data.description,
            shortDesc: data.shortDesc,
            sku: data.sku,
            price: data.price,
            comparePrice: data.comparePrice,
            costPrice: data.costPrice,
            currency: data.currency,
            status: data.status,
            productType: data.productType,
            images: data.images,
            tags: data.tags,
            customFields: data.customFields,
            seoTitle: data.seoTitle,
            seoDesc: data.seoDesc,
          },
        });

        // Create category associations
        if (data.categoryIds.length > 0) {
          await tx.productCategory.createMany({
            data: data.categoryIds.map((categoryId, index) => ({
              productId: newProduct.id,
              categoryId,
              sortOrder: index,
            })),
          });
        }

        // Create default inventory record
        await tx.inventory.create({
          data: {
            productId: newProduct.id,
            tenantId,
            stock: 0,
          },
        });

        return newProduct;
      });

      // Invalidate cache
      await this.cache.invalidateResource(tenantId, 'products');

      // Publish event
      await this.kafkaProducer.publish(
        KAFKA_TOPICS.PRODUCT_CREATED,
        { productId: product.id, name: product.name, tenantId },
        tenantId,
        req.userId,
      );

      res.status(201).json({
        success: true,
        data: product,
      });
    } catch (error) {
      next(error);
    }
  };

  getProduct = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const { productId } = req.params;

      // Check cache first
      const cached = await this.cache.get(tenantId, 'products', productId);
      if (cached) {
        res.json({ success: true, data: cached });
        return;
      }

      const product = await this.prisma.product.findFirst({
        where: { id: productId, tenantId },
        include: {
          categories: { include: { category: true } },
          variants: true,
          inventory: true,
        },
      });

      if (!product) {
        throw new NotFoundError('Product');
      }

      // Cache the result
      await this.cache.set(tenantId, 'products', productId, product);

      res.json({ success: true, data: product });
    } catch (error) {
      next(error);
    }
  };

  listProducts = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const validation = validateSchema(ProductQueryDto, req.query);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const query = validation.data!;
      const skip = (query.page - 1) * query.limit;

      const where: Prisma.ProductWhereInput = {
        tenantId,
        ...(query.status && { status: query.status }),
        ...(query.isFeatured !== undefined && { isFeatured: query.isFeatured }),
        ...(query.search && {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' as Prisma.QueryMode } },
            { description: { contains: query.search, mode: 'insensitive' as Prisma.QueryMode } },
            { sku: { contains: query.search, mode: 'insensitive' as Prisma.QueryMode } },
          ],
        }),
        ...(query.categoryId && {
          categories: { some: { categoryId: query.categoryId } },
        }),
      };

      const [products, total] = await Promise.all([
        this.prisma.product.findMany({
          where,
          include: {
            categories: { include: { category: true } },
            inventory: true,
          },
          skip,
          take: query.limit,
          orderBy: { [query.sortBy]: query.sortOrder },
        }),
        this.prisma.product.count({ where }),
      ]);

      res.json({
        success: true,
        data: products,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: Math.ceil(total / query.limit),
        },
      });
    } catch (error) {
      next(error);
    }
  };

  updateProduct = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(UpdateProductDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const { productId } = req.params;
      const data = validation.data!;

      const existing = await this.prisma.product.findFirst({
        where: { id: productId, tenantId },
      });

      if (!existing) {
        throw new NotFoundError('Product');
      }

      const { categoryIds, ...updateData } = data;

      const updated = await this.prisma.$transaction(async (tx) => {
        const product = await tx.product.update({
          where: { id: productId },
          data: updateData,
        });

        // Update categories if provided
        if (categoryIds !== undefined) {
          await tx.productCategory.deleteMany({
            where: { productId },
          });

          if (categoryIds.length > 0) {
            await tx.productCategory.createMany({
              data: categoryIds.map((categoryId, index) => ({
                productId,
                categoryId,
                sortOrder: index,
              })),
            });
          }
        }

        return product;
      });

      // Invalidate cache
      await this.cache.invalidate(tenantId, 'products', productId);

      // Publish event
      await this.kafkaProducer.publish(
        KAFKA_TOPICS.PRODUCT_UPDATED,
        { productId, changes: data, tenantId },
        tenantId,
        req.userId,
      );

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  };

  deleteProduct = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const { productId } = req.params;

      const existing = await this.prisma.product.findFirst({
        where: { id: productId, tenantId },
      });

      if (!existing) {
        throw new NotFoundError('Product');
      }

      await this.prisma.product.delete({ where: { id: productId } });

      await this.cache.invalidate(tenantId, 'products', productId);

      await this.kafkaProducer.publish(
        KAFKA_TOPICS.PRODUCT_DELETED,
        { productId, name: existing.name, tenantId },
        tenantId,
        req.userId,
      );

      res.json({ success: true, data: { message: 'Product deleted' } });
    } catch (error) {
      next(error);
    }
  };
}

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/utils/extensions.dart';
import '../../../../core/widgets/error_widget.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../domain/entities/product_entity.dart';
import '../providers/product_provider.dart';

class ProductDetailScreen extends ConsumerWidget {
  const ProductDetailScreen({super.key, required this.productId});

  final String productId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final productAsync = ref.watch(productDetailProvider(productId));

    return Scaffold(
      appBar: AppBar(
        title: const Text('Product Details'),
      ),
      body: productAsync.when(
        loading: () => const LoadingWidget(),
        error: (error, _) => AppErrorWidget(
          message: error.toString(),
          onRetry: () => ref.invalidate(productDetailProvider(productId)),
        ),
        data: (product) => _ProductDetailBody(product: product),
      ),
    );
  }
}

class _ProductDetailBody extends StatelessWidget {
  const _ProductDetailBody({required this.product});

  final ProductEntity product;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Image carousel placeholder
          Container(
            height: 250,
            width: double.infinity,
            decoration: BoxDecoration(
              color: context.colorScheme.surfaceContainerHigh,
              borderRadius: BorderRadius.circular(16),
            ),
            child: product.primaryImage != null
                ? ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: Image.network(
                      product.primaryImage!,
                      fit: BoxFit.cover,
                      errorBuilder: (_, _, _) => Center(
                        child: Icon(
                          Icons.image_outlined,
                          size: 64,
                          color: context.colorScheme.outline,
                        ),
                      ),
                    ),
                  )
                : Center(
                    child: Icon(
                      Icons.inventory_2_outlined,
                      size: 64,
                      color: context.colorScheme.outline,
                    ),
                  ),
          ),
          const SizedBox(height: 20),

          // Title & Price
          Text(
            product.name,
            style: context.textTheme.headlineSmall?.copyWith(
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              if (product.hasDiscount) ...[
                Text(
                  '\$${product.effectivePrice.toStringAsFixed(2)}',
                  style: context.textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: context.colorScheme.primary,
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  '\$${product.price.toStringAsFixed(2)}',
                  style: context.textTheme.titleMedium?.copyWith(
                    decoration: TextDecoration.lineThrough,
                    color: context.colorScheme.outline,
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: Colors.red.withAlpha(25),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    '-${product.discountPercentage.toStringAsFixed(0)}%',
                    style: context.textTheme.labelMedium?.copyWith(
                      color: Colors.red,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ] else
                Text(
                  '\$${product.price.toStringAsFixed(2)}',
                  style: context.textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: context.colorScheme.primary,
                  ),
                ),
            ],
          ),
          const SizedBox(height: 16),

          // Status badges
          Wrap(
            spacing: 8,
            children: [
              _DetailChip(
                icon: product.inStock
                    ? Icons.check_circle_outline
                    : Icons.cancel_outlined,
                label: product.inStock
                    ? 'In Stock (${product.quantity})'
                    : 'Out of Stock',
                color: product.inStock ? Colors.green : Colors.red,
              ),
              if (product.isFeatured)
                const _DetailChip(
                  icon: Icons.star,
                  label: 'Featured',
                  color: Colors.amber,
                ),
              _DetailChip(
                icon: product.isActive
                    ? Icons.visibility
                    : Icons.visibility_off,
                label: product.isActive ? 'Active' : 'Inactive',
                color: product.isActive ? Colors.green : Colors.grey,
              ),
            ],
          ),
          const SizedBox(height: 20),

          // Description
          if (product.description != null) ...[
            Text(
              'Description',
              style: context.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              product.description!,
              style: context.textTheme.bodyLarge,
            ),
            const SizedBox(height: 20),
          ],

          // Details card
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Details',
                    style: context.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const Divider(),
                  if (product.sku != null)
                    _DetailRow(label: 'SKU', value: product.sku!),
                  _DetailRow(
                    label: 'Quantity',
                    value: product.quantity.toString(),
                  ),
                  _DetailRow(label: 'Slug', value: product.slug),
                  _DetailRow(
                    label: 'Created',
                    value: product.createdAt.toString().substring(0, 10),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DetailChip extends StatelessWidget {
  const _DetailChip({
    required this.icon,
    required this.label,
    required this.color,
  });

  final IconData icon;
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Chip(
      avatar: Icon(icon, size: 16, color: color),
      label: Text(label),
      visualDensity: VisualDensity.compact,
      side: BorderSide(color: color.withAlpha(50)),
      backgroundColor: color.withAlpha(15),
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: context.textTheme.bodyMedium?.copyWith(
              color: context.colorScheme.outline,
            ),
          ),
          Text(value, style: context.textTheme.bodyMedium),
        ],
      ),
    );
  }
}

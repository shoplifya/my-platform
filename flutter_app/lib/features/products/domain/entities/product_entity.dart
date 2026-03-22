import 'package:equatable/equatable.dart';

class ProductEntity extends Equatable {
  const ProductEntity({
    required this.id,
    required this.storeId,
    required this.name,
    required this.slug,
    required this.price,
    required this.quantity,
    required this.isActive,
    required this.isFeatured,
    required this.createdAt,
    this.categoryId,
    this.description,
    this.salePrice,
    this.sku,
    this.images,
    this.metadata,
  });

  final String id;
  final String storeId;
  final String? categoryId;
  final String name;
  final String slug;
  final String? description;
  final double price;
  final double? salePrice;
  final String? sku;
  final int quantity;
  final List<String>? images;
  final bool isActive;
  final bool isFeatured;
  final Map<String, dynamic>? metadata;
  final DateTime createdAt;

  bool get hasDiscount => salePrice != null && salePrice! < price;
  double get effectivePrice => salePrice ?? price;
  double get discountPercentage =>
      hasDiscount ? ((price - salePrice!) / price * 100) : 0;
  bool get inStock => quantity > 0;
  String? get primaryImage =>
      images != null && images!.isNotEmpty ? images!.first : null;

  @override
  List<Object?> get props => [id, storeId, name, price, quantity, isActive];
}

class CategoryEntity extends Equatable {
  const CategoryEntity({
    required this.id,
    required this.storeId,
    required this.name,
    required this.slug,
    required this.sortOrder,
    required this.isActive,
    required this.createdAt,
    this.description,
    this.image,
    this.parentId,
  });

  final String id;
  final String storeId;
  final String name;
  final String slug;
  final String? description;
  final String? image;
  final String? parentId;
  final int sortOrder;
  final bool isActive;
  final DateTime createdAt;

  @override
  List<Object?> get props => [id, storeId, name, slug];
}

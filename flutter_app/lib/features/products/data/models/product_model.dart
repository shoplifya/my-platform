import '../../domain/entities/product_entity.dart';

class ProductModel {
  ProductModel({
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

  factory ProductModel.fromJson(Map<String, dynamic> json) {
    return ProductModel(
      id: json['id'] as String,
      storeId: json['storeId'] as String,
      categoryId: json['categoryId'] as String?,
      name: json['name'] as String,
      slug: json['slug'] as String,
      description: json['description'] as String?,
      price: (json['price'] as num).toDouble(),
      salePrice: json['salePrice'] != null
          ? (json['salePrice'] as num).toDouble()
          : null,
      sku: json['sku'] as String?,
      quantity: json['quantity'] as int? ?? 0,
      images: json['images'] != null
          ? List<String>.from(json['images'] as List)
          : null,
      isActive: json['isActive'] as bool? ?? true,
      isFeatured: json['isFeatured'] as bool? ?? false,
      metadata: json['metadata'] as Map<String, dynamic>?,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }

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

  ProductEntity toEntity() => ProductEntity(
        id: id,
        storeId: storeId,
        categoryId: categoryId,
        name: name,
        slug: slug,
        description: description,
        price: price,
        salePrice: salePrice,
        sku: sku,
        quantity: quantity,
        images: images,
        isActive: isActive,
        isFeatured: isFeatured,
        metadata: metadata,
        createdAt: createdAt,
      );
}

class CategoryModel {
  CategoryModel({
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

  factory CategoryModel.fromJson(Map<String, dynamic> json) {
    return CategoryModel(
      id: json['id'] as String,
      storeId: json['storeId'] as String,
      name: json['name'] as String,
      slug: json['slug'] as String,
      description: json['description'] as String?,
      image: json['image'] as String?,
      parentId: json['parentId'] as String?,
      sortOrder: json['sortOrder'] as int? ?? 0,
      isActive: json['isActive'] as bool? ?? true,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }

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

  CategoryEntity toEntity() => CategoryEntity(
        id: id,
        storeId: storeId,
        name: name,
        slug: slug,
        description: description,
        image: image,
        parentId: parentId,
        sortOrder: sortOrder,
        isActive: isActive,
        createdAt: createdAt,
      );
}

import '../../domain/entities/store_entity.dart';

class StoreModel {
  StoreModel({
    required this.id,
    required this.tenantId,
    required this.name,
    required this.slug,
    required this.storeType,
    required this.isActive,
    required this.verificationStatus,
    required this.createdAt,
    this.description,
    this.logo,
    this.favicon,
    this.metadata,
  });

  factory StoreModel.fromJson(Map<String, dynamic> json) {
    return StoreModel(
      id: json['id'] as String,
      tenantId: json['tenantId'] as String,
      name: json['name'] as String,
      slug: json['slug'] as String,
      description: json['description'] as String?,
      storeType: json['storeType'] as String,
      logo: json['logo'] as String?,
      favicon: json['favicon'] as String?,
      isActive: json['isActive'] as bool? ?? true,
      verificationStatus: json['verificationStatus'] as String? ?? 'PENDING',
      metadata: json['metadata'] as Map<String, dynamic>?,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }

  final String id;
  final String tenantId;
  final String name;
  final String slug;
  final String? description;
  final String storeType;
  final String? logo;
  final String? favicon;
  final bool isActive;
  final String verificationStatus;
  final Map<String, dynamic>? metadata;
  final DateTime createdAt;

  StoreEntity toEntity() => StoreEntity(
        id: id,
        tenantId: tenantId,
        name: name,
        slug: slug,
        description: description,
        storeType: storeType,
        logo: logo,
        favicon: favicon,
        isActive: isActive,
        verificationStatus: verificationStatus,
        metadata: metadata,
        createdAt: createdAt,
      );
}

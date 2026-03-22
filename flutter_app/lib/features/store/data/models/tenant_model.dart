import '../../domain/entities/tenant_entity.dart';

class TenantModel {
  TenantModel({
    required this.id,
    required this.name,
    required this.slug,
    required this.ownerId,
    required this.isActive,
    required this.createdAt,
    this.logo,
  });

  factory TenantModel.fromJson(Map<String, dynamic> json) {
    return TenantModel(
      id: json['id'] as String,
      name: json['name'] as String,
      slug: json['slug'] as String,
      logo: json['logo'] as String?,
      ownerId: json['ownerId'] as String,
      isActive: json['isActive'] as bool? ?? true,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }

  final String id;
  final String name;
  final String slug;
  final String? logo;
  final String ownerId;
  final bool isActive;
  final DateTime createdAt;

  TenantEntity toEntity() => TenantEntity(
        id: id,
        name: name,
        slug: slug,
        logo: logo,
        ownerId: ownerId,
        isActive: isActive,
        createdAt: createdAt,
      );
}

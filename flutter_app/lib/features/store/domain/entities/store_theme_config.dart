import 'package:equatable/equatable.dart';

/// Represents the dynamic theme configuration for a store.
/// This is what drives the dynamic theming per store.
class StoreThemeConfig extends Equatable {
  const StoreThemeConfig({
    this.primaryColor,
    this.secondaryColor,
    this.fontFamily,
    this.logoUrl,
    this.faviconUrl,
    this.isDarkMode = false,
    this.customization,
  });

  factory StoreThemeConfig.fromJson(Map<String, dynamic> json) {
    final customization = json['customization'] as Map<String, dynamic>?;
    return StoreThemeConfig(
      primaryColor: customization?['primaryColor'] as String? ??
          json['primaryColor'] as String?,
      secondaryColor: customization?['secondaryColor'] as String? ??
          json['secondaryColor'] as String?,
      fontFamily: customization?['fontFamily'] as String? ??
          json['fontFamily'] as String?,
      logoUrl: json['logoUrl'] as String?,
      faviconUrl: json['faviconUrl'] as String?,
      isDarkMode: customization?['isDarkMode'] as bool? ?? false,
      customization: customization,
    );
  }

  final String? primaryColor;
  final String? secondaryColor;
  final String? fontFamily;
  final String? logoUrl;
  final String? faviconUrl;
  final bool isDarkMode;
  final Map<String, dynamic>? customization;

  @override
  List<Object?> get props =>
      [primaryColor, secondaryColor, fontFamily, logoUrl, isDarkMode];
}

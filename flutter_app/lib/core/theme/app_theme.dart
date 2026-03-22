import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Default app theme and dynamic theme builder from store config.
class AppTheme {
  AppTheme._();

  // Default brand colors
  static const Color _primaryColor = Color(0xFF6366F1);
  static const Color _secondaryColor = Color(0xFF8B5CF6);

  static ThemeData get lightTheme => _buildTheme(
        primaryColor: _primaryColor,
        secondaryColor: _secondaryColor,
        brightness: Brightness.light,
      );

  static ThemeData get darkTheme => _buildTheme(
        primaryColor: _primaryColor,
        secondaryColor: _secondaryColor,
        brightness: Brightness.dark,
      );

  /// Build a dynamic theme from store configuration colors.
  static ThemeData fromStoreConfig({
    required String? primaryColorHex,
    required String? secondaryColorHex,
    String? fontFamily,
    bool isDark = false,
  }) {
    final primary = _hexToColor(primaryColorHex) ?? _primaryColor;
    final secondary = _hexToColor(secondaryColorHex) ?? _secondaryColor;
    return _buildTheme(
      primaryColor: primary,
      secondaryColor: secondary,
      brightness: isDark ? Brightness.dark : Brightness.light,
      fontFamily: fontFamily,
    );
  }

  static ThemeData _buildTheme({
    required Color primaryColor,
    required Color secondaryColor,
    required Brightness brightness,
    String? fontFamily,
  }) {
    final colorScheme = ColorScheme.fromSeed(
      seedColor: primaryColor,
      secondary: secondaryColor,
      brightness: brightness,
    );

    final textTheme = GoogleFonts.getTextTheme(
      fontFamily ?? 'Inter',
      brightness == Brightness.dark
          ? ThemeData.dark().textTheme
          : ThemeData.light().textTheme,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      textTheme: textTheme,
      appBarTheme: AppBarTheme(
        centerTitle: true,
        elevation: 0,
        backgroundColor: colorScheme.surface,
        foregroundColor: colorScheme.onSurface,
      ),
      cardTheme: CardThemeData(
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(color: colorScheme.outlineVariant),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: colorScheme.surfaceContainerLow,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide.none,
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: colorScheme.outlineVariant),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: primaryColor, width: 2),
        ),
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: primaryColor,
          foregroundColor: Colors.white,
          minimumSize: const Size(double.infinity, 52),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(double.infinity, 52),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          side: BorderSide(color: primaryColor),
        ),
      ),
    );
  }

  static Color? _hexToColor(String? hex) {
    if (hex == null || hex.isEmpty) return null;
    final buffer = StringBuffer();
    if (hex.length == 6 || hex.length == 7) buffer.write('ff');
    buffer.write(hex.replaceFirst('#', ''));
    final value = int.tryParse(buffer.toString(), radix: 16);
    return value != null ? Color(value) : null;
  }
}

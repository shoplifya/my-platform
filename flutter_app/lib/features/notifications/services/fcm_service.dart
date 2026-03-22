import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

/// Service for handling Firebase Cloud Messaging (FCM).
/// Handles token retrieval, foreground/background message handling,
/// and topic subscriptions per store.
class FcmService {
  FcmService._();

  static final FcmService instance = FcmService._();

  final FirebaseMessaging _messaging = FirebaseMessaging.instance;

  /// Request notification permissions and return the FCM token.
  Future<String?> initialize() async {
    // Request permissions (iOS / web)
    final settings = await _messaging.requestPermission(
      alert: true,
      badge: true,
      sound: true,
    );

    if (settings.authorizationStatus == AuthorizationStatus.denied) {
      debugPrint('FCM: User denied notifications');
      return null;
    }

    // Get the device token
    final token = await _messaging.getToken();
    debugPrint('FCM token: $token');

    // Listen for token refresh
    _messaging.onTokenRefresh.listen((newToken) {
      debugPrint('FCM token refreshed: $newToken');
      _onTokenRefresh?.call(newToken);
    });

    // Foreground messages
    FirebaseMessaging.onMessage.listen(_handleForegroundMessage);

    // Background message tap (app was in background)
    FirebaseMessaging.onMessageOpenedApp.listen(_handleMessageTap);

    // Check if the app was opened from a terminated state
    final initialMessage = await _messaging.getInitialMessage();
    if (initialMessage != null) {
      _handleMessageTap(initialMessage);
    }

    return token;
  }

  void Function(String token)? _onTokenRefresh;
  void Function(RemoteMessage message)? _onForegroundMessage;
  void Function(RemoteMessage message)? _onMessageTap;

  /// Set callback for token refresh events.
  void setOnTokenRefresh(void Function(String token) callback) {
    _onTokenRefresh = callback;
  }

  /// Set callback for foreground message events.
  void setOnForegroundMessage(void Function(RemoteMessage message) callback) {
    _onForegroundMessage = callback;
  }

  /// Set callback for message tap events (background/terminated).
  void setOnMessageTap(void Function(RemoteMessage message) callback) {
    _onMessageTap = callback;
  }

  void _handleForegroundMessage(RemoteMessage message) {
    debugPrint('FCM foreground message: ${message.notification?.title}');
    _onForegroundMessage?.call(message);
  }

  void _handleMessageTap(RemoteMessage message) {
    debugPrint('FCM message tap: ${message.data}');
    _onMessageTap?.call(message);
  }

  /// Subscribe to a topic (e.g., per-store notifications).
  Future<void> subscribeToTopic(String topic) async {
    await _messaging.subscribeToTopic(topic);
    debugPrint('FCM subscribed to topic: $topic');
  }

  /// Unsubscribe from a topic.
  Future<void> unsubscribeFromTopic(String topic) async {
    await _messaging.unsubscribeFromTopic(topic);
    debugPrint('FCM unsubscribed from topic: $topic');
  }

  /// Subscribe to store-specific notifications.
  Future<void> subscribeToStore(String storeId) async {
    await subscribeToTopic('store_$storeId');
  }

  /// Unsubscribe from store-specific notifications.
  Future<void> unsubscribeFromStore(String storeId) async {
    await unsubscribeFromTopic('store_$storeId');
  }
}

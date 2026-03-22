import 'dart:io';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_exception.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../../data/datasources/notification_remote_datasource.dart';
import '../../domain/entities/notification_entity.dart';

final notificationRemoteDataSourceProvider =
    Provider<NotificationRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return NotificationRemoteDataSource(apiClient: apiClient);
});

class NotificationState {
  const NotificationState({
    this.notifications = const [],
    this.isLoading = false,
    this.error,
    this.unreadCount = 0,
  });

  final List<NotificationEntity> notifications;
  final bool isLoading;
  final String? error;
  final int unreadCount;

  NotificationState copyWith({
    List<NotificationEntity>? notifications,
    bool? isLoading,
    String? error,
    int? unreadCount,
  }) =>
      NotificationState(
        notifications: notifications ?? this.notifications,
        isLoading: isLoading ?? this.isLoading,
        error: error,
        unreadCount: unreadCount ?? this.unreadCount,
      );
}

class NotificationNotifier extends StateNotifier<NotificationState> {
  NotificationNotifier({required NotificationRemoteDataSource remote})
      : _remote = remote,
        super(const NotificationState());

  final NotificationRemoteDataSource _remote;

  Future<void> loadNotifications() async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final data = await _remote.getNotifications();
      final notifications =
          data.map((e) => NotificationEntity.fromJson(e)).toList();
      final unread = notifications.where((n) => !n.isRead).length;
      state = state.copyWith(
        notifications: notifications,
        isLoading: false,
        unreadCount: unread,
      );
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
    }
  }

  Future<void> markAsRead(String id) async {
    try {
      await _remote.markAsRead(id);
      state = state.copyWith(
        notifications: state.notifications
            .map(
              (n) => n.id == id
                  ? NotificationEntity(
                      id: n.id,
                      title: n.title,
                      body: n.body,
                      type: n.type,
                      isRead: true,
                      data: n.data,
                      createdAt: n.createdAt,
                    )
                  : n,
            )
            .toList(),
        unreadCount: (state.unreadCount - 1).clamp(0, state.unreadCount),
      );
    } catch (_) {}
  }

  Future<void> markAllAsRead() async {
    try {
      await _remote.markAllAsRead();
      state = state.copyWith(
        notifications: state.notifications
            .map(
              (n) => NotificationEntity(
                id: n.id,
                title: n.title,
                body: n.body,
                type: n.type,
                isRead: true,
                data: n.data,
                createdAt: n.createdAt,
              ),
            )
            .toList(),
        unreadCount: 0,
      );
    } catch (_) {}
  }

  /// Register the device for push notifications.
  Future<void> registerDeviceToken(String token) async {
    try {
      final platform = Platform.isIOS ? 'ios' : 'android';
      await _remote.registerDeviceToken(token: token, platform: platform);
    } catch (_) {
      // Silently fail – device registration is best-effort
    }
  }
}

final notificationProvider =
    StateNotifierProvider<NotificationNotifier, NotificationState>((ref) {
  final remote = ref.watch(notificationRemoteDataSourceProvider);
  return NotificationNotifier(remote: remote);
});

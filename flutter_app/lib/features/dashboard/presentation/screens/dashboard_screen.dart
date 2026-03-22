import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/utils/extensions.dart';
import '../../../notifications/presentation/providers/notification_provider.dart';
import '../../../store/presentation/providers/store_provider.dart';

class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final storeState = ref.watch(storeProvider);
    final notifState = ref.watch(notificationProvider);
    final store = storeState.selectedStore;

    return Scaffold(
      appBar: AppBar(
        title: Text(store?.name ?? 'Dashboard'),
        leading: IconButton(
          icon: const Icon(Icons.swap_horiz),
          tooltip: 'Switch Store',
          onPressed: () => context.go('/stores'),
        ),
        actions: [
          Badge(
            isLabelVisible: notifState.unreadCount > 0,
            label: Text('${notifState.unreadCount}'),
            child: IconButton(
              icon: const Icon(Icons.notifications_outlined),
              onPressed: () => context.push('/notifications'),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.person_outline),
            onPressed: () => context.push('/profile'),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Welcome section
            Text(
              'Welcome back!',
              style: context.textTheme.headlineSmall?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              store != null
                  ? 'Managing ${store.name}'
                  : 'Select a store to get started',
              style: context.textTheme.bodyLarge?.copyWith(
                color: context.colorScheme.outline,
              ),
            ),
            const SizedBox(height: 24),

            // Quick actions grid
            GridView.count(
              crossAxisCount: context.isMobile ? 2 : 4,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              children: [
                _DashboardTile(
                  icon: Icons.inventory_2_outlined,
                  label: 'Products',
                  color: Colors.blue,
                  onTap: () => context.push('/products'),
                ),
                _DashboardTile(
                  icon: Icons.receipt_long_outlined,
                  label: 'Orders',
                  color: Colors.orange,
                  onTap: () => context.push('/orders'),
                ),
                _DashboardTile(
                  icon: Icons.notifications_outlined,
                  label: 'Notifications',
                  color: Colors.purple,
                  badge: notifState.unreadCount > 0
                      ? '${notifState.unreadCount}'
                      : null,
                  onTap: () => context.push('/notifications'),
                ),
                _DashboardTile(
                  icon: Icons.settings_outlined,
                  label: 'Settings',
                  color: Colors.teal,
                  onTap: () => context.push('/settings'),
                ),
              ],
            ),
            const SizedBox(height: 24),

            // Store info card
            if (store != null)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Store Info',
                        style: context.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const Divider(),
                      _InfoRow(label: 'Name', value: store.name),
                      _InfoRow(label: 'Slug', value: store.slug),
                      _InfoRow(
                        label: 'Type',
                        value: store.storeType.replaceAll('_', ' '),
                      ),
                      _InfoRow(
                        label: 'Status',
                        value: store.isActive ? 'Active' : 'Inactive',
                      ),
                      _InfoRow(
                        label: 'Verification',
                        value: store.verificationStatus,
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _DashboardTile extends StatelessWidget {
  const _DashboardTile({
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
    this.badge,
  });

  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;
  final String? badge;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Badge(
                isLabelVisible: badge != null,
                label: badge != null ? Text(badge!) : null,
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: color.withAlpha(25),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(icon, color: color, size: 28),
                ),
              ),
              const SizedBox(height: 12),
              Text(
                label,
                style: context.textTheme.titleSmall?.copyWith(
                  fontWeight: FontWeight.w600,
                ),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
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

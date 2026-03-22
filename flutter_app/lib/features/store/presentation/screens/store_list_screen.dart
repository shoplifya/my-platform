import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/utils/extensions.dart';
import '../../../../core/widgets/empty_state_widget.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../domain/entities/store_entity.dart';
import '../providers/store_provider.dart';

class StoreListScreen extends ConsumerStatefulWidget {
  const StoreListScreen({super.key});

  @override
  ConsumerState<StoreListScreen> createState() => _StoreListScreenState();
}

class _StoreListScreenState extends ConsumerState<StoreListScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(storeProvider.notifier).loadStores();
    });
  }

  @override
  Widget build(BuildContext context) {
    final storeState = ref.watch(storeProvider);
    final tenantState = ref.watch(tenantProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(tenantState.selectedTenant?.name ?? 'Stores'),
        leading: IconButton(
          icon: const Icon(Icons.swap_horiz),
          tooltip: 'Switch Organization',
          onPressed: () => context.go('/tenants'),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.person_outline),
            onPressed: () => context.push('/profile'),
          ),
        ],
      ),
      body: _buildBody(storeState),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _showCreateStoreDialog(context),
        icon: const Icon(Icons.add),
        label: const Text('New Store'),
      ),
    );
  }

  Widget _buildBody(StoreState state) {
    if (state.isLoading) {
      return const LoadingWidget(message: 'Loading stores...');
    }

    if (state.stores.isEmpty) {
      return EmptyStateWidget(
        icon: Icons.storefront_outlined,
        title: 'No Stores Yet',
        subtitle: 'Create your first store to start selling',
        actionLabel: 'Create Store',
        onAction: () => _showCreateStoreDialog(context),
      );
    }

    return RefreshIndicator(
      onRefresh: () => ref.read(storeProvider.notifier).loadStores(),
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: state.stores.length,
        itemBuilder: (context, index) {
          final store = state.stores[index];
          return _StoreCard(
            store: store,
            isSelected: state.selectedStore?.id == store.id,
            onTap: () {
              ref.read(storeProvider.notifier).selectStore(store);
              context.go('/dashboard');
            },
          );
        },
      ),
    );
  }

  void _showCreateStoreDialog(BuildContext context) {
    final nameController = TextEditingController();
    final descController = TextEditingController();
    String selectedType = 'GENERAL';

    const storeTypes = [
      'GENERAL',
      'RESTAURANT',
      'FASHION',
      'REAL_ESTATE',
      'HOSPITAL',
      'SCHOOL',
      'BOOKING',
    ];

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Create Store'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: nameController,
                  decoration: const InputDecoration(
                    labelText: 'Store Name',
                    hintText: 'My Awesome Store',
                  ),
                  autofocus: true,
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: descController,
                  decoration: const InputDecoration(
                    labelText: 'Description (optional)',
                    hintText: 'Tell us about your store',
                  ),
                  maxLines: 2,
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: selectedType,
                  decoration: const InputDecoration(
                    labelText: 'Store Type',
                  ),
                  items: storeTypes
                      .map((t) => DropdownMenuItem(
                            value: t,
                            child: Text(t.replaceAll('_', ' ').capitalize),
                          ))
                      .toList(),
                  onChanged: (val) {
                    if (val != null) {
                      setDialogState(() => selectedType = val);
                    }
                  },
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () async {
                final name = nameController.text.trim();
                if (name.isEmpty) return;
                Navigator.pop(ctx);
                await ref.read(storeProvider.notifier).createStore(
                      name: name,
                      storeType: selectedType,
                      description: descController.text.trim().isNotEmpty
                          ? descController.text.trim()
                          : null,
                    );
                if (context.mounted) {
                  context.go('/dashboard');
                }
              },
              child: const Text('Create'),
            ),
          ],
        ),
      ),
    );
  }
}

class _StoreCard extends StatelessWidget {
  const _StoreCard({
    required this.store,
    required this.isSelected,
    required this.onTap,
  });

  final StoreEntity store;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: isSelected ? context.colorScheme.primaryContainer : null,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: BoxDecoration(
                  color: context.colorScheme.secondaryContainer,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  _getStoreIcon(store.storeType),
                  color: context.colorScheme.onSecondaryContainer,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      store.name,
                      style: context.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        _StatusChip(
                          label: store.storeType.replaceAll('_', ' '),
                          color: context.colorScheme.tertiary,
                        ),
                        const SizedBox(width: 8),
                        _StatusChip(
                          label: store.isActive ? 'Active' : 'Inactive',
                          color: store.isActive
                              ? Colors.green
                              : context.colorScheme.error,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              Icon(
                Icons.chevron_right,
                color: context.colorScheme.outline,
              ),
            ],
          ),
        ),
      ),
    );
  }

  IconData _getStoreIcon(String type) {
    switch (type) {
      case 'RESTAURANT':
        return Icons.restaurant;
      case 'FASHION':
        return Icons.checkroom;
      case 'REAL_ESTATE':
        return Icons.home_work;
      case 'HOSPITAL':
        return Icons.local_hospital;
      case 'SCHOOL':
        return Icons.school;
      case 'BOOKING':
        return Icons.calendar_month;
      default:
        return Icons.storefront;
    }
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: color.withAlpha(25),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        label,
        style: context.textTheme.labelSmall?.copyWith(
          color: color,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

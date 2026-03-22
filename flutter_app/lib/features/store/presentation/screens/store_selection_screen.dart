import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/utils/extensions.dart';
import '../../../../core/widgets/empty_state_widget.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../providers/store_provider.dart';

class StoreSelectionScreen extends ConsumerStatefulWidget {
  const StoreSelectionScreen({super.key});

  @override
  ConsumerState<StoreSelectionScreen> createState() =>
      _StoreSelectionScreenState();
}

class _StoreSelectionScreenState extends ConsumerState<StoreSelectionScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(tenantProvider.notifier).loadTenants();
    });
  }

  @override
  Widget build(BuildContext context) {
    final tenantState = ref.watch(tenantProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Select Organization'),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_business),
            onPressed: () => _showCreateTenantDialog(context),
          ),
        ],
      ),
      body: _buildBody(tenantState),
    );
  }

  Widget _buildBody(TenantState state) {
    if (state.isLoading) {
      return const LoadingWidget(message: 'Loading organizations...');
    }

    if (state.tenants.isEmpty) {
      return EmptyStateWidget(
        icon: Icons.business_outlined,
        title: 'No Organizations Yet',
        subtitle: 'Create your first organization to get started',
        actionLabel: 'Create Organization',
        onAction: () => _showCreateTenantDialog(context),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: state.tenants.length,
      itemBuilder: (context, index) {
        final tenant = state.tenants[index];
        final isSelected = state.selectedTenant?.id == tenant.id;
        return Card(
          margin: const EdgeInsets.only(bottom: 12),
          color: isSelected
              ? context.colorScheme.primaryContainer
              : null,
          child: ListTile(
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 16,
              vertical: 8,
            ),
            leading: CircleAvatar(
              backgroundColor: context.colorScheme.primary,
              child: Text(
                tenant.name.isNotEmpty ? tenant.name[0].toUpperCase() : 'T',
                style: const TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
            title: Text(
              tenant.name,
              style: context.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            subtitle: Text(tenant.slug),
            trailing: isSelected
                ? Icon(
                    Icons.check_circle,
                    color: context.colorScheme.primary,
                  )
                : const Icon(Icons.chevron_right),
            onTap: () async {
              await ref.read(tenantProvider.notifier).selectTenant(tenant);
              if (context.mounted) {
                context.go('/stores');
              }
            },
          ),
        );
      },
    );
  }

  void _showCreateTenantDialog(BuildContext context) {
    final controller = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Create Organization'),
        content: TextField(
          controller: controller,
          decoration: const InputDecoration(
            labelText: 'Organization Name',
            hintText: 'My Business',
          ),
          autofocus: true,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () async {
              final name = controller.text.trim();
              if (name.isEmpty) return;
              Navigator.pop(ctx);
              await ref.read(tenantProvider.notifier).createTenant(name);
              if (context.mounted) {
                context.go('/stores');
              }
            },
            child: const Text('Create'),
          ),
        ],
      ),
    );
  }
}

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/utils/extensions.dart';
import '../providers/payment_provider.dart';

class PaymentScreen extends ConsumerStatefulWidget {
  const PaymentScreen({
    super.key,
    required this.orderId,
    required this.amount,
    this.currency = 'USD',
  });

  final String orderId;
  final double amount;
  final String currency;

  @override
  ConsumerState<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends ConsumerState<PaymentScreen> {
  String _selectedMethod = 'PAYPAL';
  final _notesController = TextEditingController();

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final paymentState = ref.watch(paymentProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Payment')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Order summary
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Order Summary',
                      style: context.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const Divider(),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('Order ID', style: context.textTheme.bodyMedium),
                        Text(
                          widget.orderId.substring(0, 8),
                          style: context.textTheme.bodyMedium?.copyWith(
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'Total',
                          style: context.textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        Text(
                          '${widget.currency} ${widget.amount.toStringAsFixed(2)}',
                          style: context.textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                            color: context.colorScheme.primary,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 20),

            // Payment method selection
            Text(
              'Payment Method',
              style: context.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            _PaymentMethodTile(
              icon: Icons.paypal_outlined,
              title: 'PayPal',
              subtitle: 'Pay securely with PayPal',
              isSelected: _selectedMethod == 'PAYPAL',
              onTap: () => setState(() => _selectedMethod = 'PAYPAL'),
            ),
            const SizedBox(height: 8),
            _PaymentMethodTile(
              icon: Icons.account_balance,
              title: 'Bank Transfer',
              subtitle: 'Direct bank transfer',
              isSelected: _selectedMethod == 'BANK_TRANSFER',
              onTap: () => setState(() => _selectedMethod = 'BANK_TRANSFER'),
            ),
            const SizedBox(height: 8),
            _PaymentMethodTile(
              icon: Icons.money,
              title: 'Cash on Delivery',
              subtitle: 'Pay when you receive',
              isSelected: _selectedMethod == 'CASH',
              onTap: () => setState(() => _selectedMethod = 'CASH'),
            ),
            const SizedBox(height: 16),

            if (_selectedMethod != 'PAYPAL') ...[
              TextField(
                controller: _notesController,
                decoration: const InputDecoration(
                  labelText: 'Notes (optional)',
                  hintText: 'Add payment notes...',
                ),
                maxLines: 2,
              ),
              const SizedBox(height: 16),
            ],

            if (paymentState.error != null) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: context.colorScheme.errorContainer,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  paymentState.error!,
                  style: TextStyle(color: context.colorScheme.onErrorContainer),
                ),
              ),
              const SizedBox(height: 16),
            ],

            FilledButton.icon(
              onPressed: paymentState.isLoading ? null : _processPayment,
              icon: paymentState.isLoading
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Icon(Icons.payment),
              label: Text(
                paymentState.isLoading
                    ? 'Processing...'
                    : 'Pay ${widget.currency} ${widget.amount.toStringAsFixed(2)}',
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _processPayment() async {
    ref.read(paymentProvider.notifier).clearError();

    if (_selectedMethod == 'PAYPAL') {
      final approvalUrl =
          await ref.read(paymentProvider.notifier).initiatePaypalPayment(
                orderId: widget.orderId,
                amount: widget.amount,
                currency: widget.currency,
              );
      if (approvalUrl != null && mounted) {
        context.showSnackBar('Redirecting to PayPal...');
        // In a real app, open approvalUrl in a WebView or external browser
      }
    } else {
      final payment =
          await ref.read(paymentProvider.notifier).createLocalPayment(
                orderId: widget.orderId,
                amount: widget.amount,
                currency: widget.currency,
                method: _selectedMethod,
                notes: _notesController.text.trim().isNotEmpty
                    ? _notesController.text.trim()
                    : null,
              );
      if (payment != null && mounted) {
        context.showSnackBar('Payment recorded successfully');
        Navigator.of(context).pop(payment);
      }
    }
  }
}

class _PaymentMethodTile extends StatelessWidget {
  const _PaymentMethodTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.isSelected,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      color: isSelected ? context.colorScheme.primaryContainer : null,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Icon(
                icon,
                size: 28,
                color: isSelected
                    ? context.colorScheme.primary
                    : context.colorScheme.outline,
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: context.textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    Text(
                      subtitle,
                      style: context.textTheme.bodySmall?.copyWith(
                        color: context.colorScheme.outline,
                      ),
                    ),
                  ],
                ),
              ),
              if (isSelected)
                Icon(
                  Icons.check_circle,
                  color: context.colorScheme.primary,
                ),
            ],
          ),
        ),
      ),
    );
  }
}

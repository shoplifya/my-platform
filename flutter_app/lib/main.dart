import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'features/auth/presentation/providers/auth_provider.dart';
import 'features/store/presentation/providers/store_provider.dart';
import 'router/app_router.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(
    const ProviderScope(
      child: MyPlatformApp(),
    ),
  );
}

class MyPlatformApp extends ConsumerStatefulWidget {
  const MyPlatformApp({super.key});

  @override
  ConsumerState<MyPlatformApp> createState() => _MyPlatformAppState();
}

class _MyPlatformAppState extends ConsumerState<MyPlatformApp> {
  @override
  void initState() {
    super.initState();
    // Check auth status on app start
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(authProvider.notifier).checkAuthStatus();
    });
  }

  @override
  Widget build(BuildContext context) {
    final router = ref.watch(routerProvider);
    final theme = ref.watch(dynamicThemeProvider);

    return MaterialApp.router(
      title: 'My Platform',
      debugShowCheckedModeBanner: false,
      theme: theme,
      routerConfig: router,
    );
  }
}

/// Centralized API endpoint definitions matching the backend routes.
class ApiEndpoints {
  ApiEndpoints._();

  // Auth
  static const String register = '/auth/register';
  static const String login = '/auth/login';
  static const String verifyEmail = '/auth/verify-email';
  static const String forgotPassword = '/auth/forgot-password';
  static const String resetPassword = '/auth/reset-password';
  static const String refreshToken = '/auth/refresh-token';
  static const String logout = '/auth/logout';
  static const String profile = '/auth/profile';

  // Tenants
  static const String tenants = '/tenants';
  static String tenantById(String id) => '/tenants/$id';

  // Stores
  static const String stores = '/stores';
  static String storeById(String id) => '/stores/$id';

  // Products
  static String storeProducts(String storeId) => '/stores/$storeId/products';
  static String productById(String productId) => '/products/$productId';
  static String searchProducts(String storeId) =>
      '/stores/$storeId/products/search';

  // Categories
  static String storeCategories(String storeId) =>
      '/stores/$storeId/categories';
  static String categoryById(String categoryId) => '/categories/$categoryId';
  static String subcategories(String categoryId) =>
      '/categories/$categoryId/subcategories';

  // Orders
  static String storeOrders(String storeId) => '/stores/$storeId/orders';
  static String orderById(String orderId) => '/orders/$orderId';
  static String updateOrderStatus(String orderId) =>
      '/orders/$orderId/status';

  // Customers
  static String storeCustomers(String storeId) =>
      '/stores/$storeId/customers';
  static String customerById(String customerId) => '/customers/$customerId';

  // Themes
  static const String themes = '/themes';
  static String themeById(String id) => '/themes/$id';
  static String purchaseTheme(String themeId) => '/themes/$themeId/purchase';
  static String activateTheme(String storeId, String themeId) =>
      '/themes/stores/$storeId/themes/$themeId/activate';

  // Employees
  static const String employees = '/employees';
  static String employeeById(String id) => '/employees/$id';

  // Subscriptions
  static const String subscriptions = '/subscriptions';

  // Settings
  static const String settings = '/settings';

  // Notifications (custom endpoints)
  static const String registerDevice = '/notifications/register-device';
  static const String notifications = '/notifications';

  // Payments
  static const String createPayment = '/payments/create';
  static const String capturePayment = '/payments/capture';
  static const String verifyPayment = '/payments/verify';
  static String paymentById(String id) => '/payments/$id';
  static String orderPayments(String orderId) => '/orders/$orderId/payments';
}

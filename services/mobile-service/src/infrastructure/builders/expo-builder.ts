import { logger } from '@saas-platform/shared';

interface BuildConfig {
  appName: string;
  bundleId: string;
  platform: 'ios' | 'android';
  version: string;
  buildNumber: number;
  branding: {
    primaryColor?: string;
    secondaryColor?: string;
    logo?: string;
    splashScreen?: string;
    icon?: string;
  };
  features: Record<string, boolean>;
  storeType: string;
  apiBaseUrl: string;
}

interface ExpoConfig {
  name: string;
  slug: string;
  version: string;
  orientation: string;
  icon: string;
  splash: {
    image: string;
    resizeMode: string;
    backgroundColor: string;
  };
  ios?: {
    bundleIdentifier: string;
    buildNumber: string;
    supportsTablet: boolean;
  };
  android?: {
    package: string;
    versionCode: number;
    adaptiveIcon: {
      foregroundImage: string;
      backgroundColor: string;
    };
  };
  extra: {
    apiBaseUrl: string;
    storeType: string;
    features: Record<string, boolean>;
    branding: Record<string, unknown>;
  };
  plugins: string[];
}

/**
 * Generates Expo/React Native app configuration and triggers builds.
 * In production, this would use EAS Build (Expo Application Services)
 * to compile the app and generate IPA/APK files.
 */
export class ExpoBuilder {
  /**
   * Generate app.json / app.config.js for Expo
   */
  generateExpoConfig(config: BuildConfig): ExpoConfig {
    const slug = config.appName.toLowerCase().replace(/[^a-z0-9]/g, '-');

    const expoConfig: ExpoConfig = {
      name: config.appName,
      slug,
      version: config.version,
      orientation: 'portrait',
      icon: config.branding.icon || './assets/icon.png',
      splash: {
        image: config.branding.splashScreen || './assets/splash.png',
        resizeMode: 'contain',
        backgroundColor: config.branding.primaryColor || '#4F46E5',
      },
      extra: {
        apiBaseUrl: config.apiBaseUrl,
        storeType: config.storeType,
        features: config.features,
        branding: config.branding,
      },
      plugins: ['expo-router'],
    };

    if (config.platform === 'ios' || config.platform === 'android') {
      if (config.platform === 'ios') {
        expoConfig.ios = {
          bundleIdentifier: config.bundleId,
          buildNumber: config.buildNumber.toString(),
          supportsTablet: true,
        };
      }

      if (config.platform === 'android') {
        expoConfig.android = {
          package: config.bundleId,
          versionCode: config.buildNumber,
          adaptiveIcon: {
            foregroundImage: config.branding.icon || './assets/adaptive-icon.png',
            backgroundColor: config.branding.primaryColor || '#4F46E5',
          },
        };
      }
    }

    // Add feature-specific plugins
    if (config.features.pushNotifications) {
      expoConfig.plugins.push('expo-notifications');
    }
    if (config.features.biometricAuth) {
      expoConfig.plugins.push('expo-local-authentication');
    }

    logger.info('Expo config generated', {
      appName: config.appName,
      platform: config.platform,
      version: config.version,
    });

    return expoConfig;
  }

  /**
   * Generate the React Native app structure based on store type.
   * Returns a map of file paths to file contents.
   */
  generateAppStructure(storeType: string, features: Record<string, boolean>): Record<string, string> {
    const files: Record<string, string> = {};

    // App entry point
    files['App.tsx'] = this.generateAppEntry(storeType, features);

    // Navigation
    files['src/navigation/index.tsx'] = this.generateNavigation(storeType);

    // Screens based on store type
    const screens = this.getScreensForStoreType(storeType);
    for (const screen of screens) {
      files[`src/screens/${screen.name}Screen.tsx`] = this.generateScreen(screen.name, screen.title);
    }

    // Common components
    files['src/components/Header.tsx'] = this.generateHeaderComponent();

    // API client
    files['src/api/client.ts'] = this.generateApiClient();

    // Theme provider
    files['src/theme/index.ts'] = this.generateThemeFile();

    return files;
  }

  private generateAppEntry(storeType: string, features: Record<string, boolean>): string {
    return `
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider } from './src/theme';
import { NavigationContainer } from '@react-navigation/native';
import RootNavigator from './src/navigation';
${features.pushNotifications ? "import * as Notifications from 'expo-notifications';" : ''}

export default function App() {
  return (
    <ThemeProvider>
      <NavigationContainer>
        <StatusBar style="auto" />
        <RootNavigator storeType="${storeType}" />
      </NavigationContainer>
    </ThemeProvider>
  );
}
`.trim();
  }

  private generateNavigation(storeType: string): string {
    const screens = this.getScreensForStoreType(storeType);
    const imports = screens.map((s) => `import ${s.name}Screen from '../screens/${s.name}Screen';`).join('\n');
    const stacks = screens.map((s) => `        <Stack.Screen name="${s.name}" component={${s.name}Screen} options={{ title: '${s.title}' }} />`).join('\n');

    return `
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
${imports}

const Stack = createNativeStackNavigator();

interface Props {
  storeType: string;
}

export default function RootNavigator({ storeType }: Props) {
  return (
    <Stack.Navigator>
${stacks}
    </Stack.Navigator>
  );
}
`.trim();
  }

  private getScreensForStoreType(storeType: string): Array<{ name: string; title: string }> {
    const commonScreens = [
      { name: 'Home', title: 'Home' },
      { name: 'Profile', title: 'Profile' },
      { name: 'Settings', title: 'Settings' },
    ];

    const typeScreens: Record<string, Array<{ name: string; title: string }>> = {
      restaurant: [
        { name: 'Menu', title: 'Menu' },
        { name: 'Cart', title: 'Cart' },
        { name: 'OrderTracking', title: 'Track Order' },
        { name: 'TableBooking', title: 'Book Table' },
      ],
      real_estate: [
        { name: 'Listings', title: 'Properties' },
        { name: 'PropertyDetail', title: 'Property' },
        { name: 'Search', title: 'Search' },
        { name: 'Favorites', title: 'Favorites' },
      ],
      ecommerce: [
        { name: 'Products', title: 'Products' },
        { name: 'ProductDetail', title: 'Product' },
        { name: 'Cart', title: 'Cart' },
        { name: 'Checkout', title: 'Checkout' },
        { name: 'Orders', title: 'Orders' },
      ],
      hospital: [
        { name: 'Doctors', title: 'Doctors' },
        { name: 'Appointments', title: 'Appointments' },
        { name: 'BookAppointment', title: 'Book Appointment' },
        { name: 'MedicalRecords', title: 'Records' },
      ],
      school: [
        { name: 'Courses', title: 'Courses' },
        { name: 'CourseDetail', title: 'Course' },
        { name: 'Enrollment', title: 'Enrollment' },
        { name: 'Grades', title: 'Grades' },
      ],
      booking: [
        { name: 'Services', title: 'Services' },
        { name: 'Calendar', title: 'Calendar' },
        { name: 'BookService', title: 'Book' },
        { name: 'MyBookings', title: 'My Bookings' },
      ],
    };

    return [...commonScreens, ...(typeScreens[storeType] || typeScreens.ecommerce)];
  }

  private generateScreen(name: string, title: string): string {
    return `
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function ${name}Screen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>${title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
});
`.trim();
  }

  private generateHeaderComponent(): string {
    return `
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

interface Props {
  title: string;
  onBack?: () => void;
}

export default function Header({ title, onBack }: Props) {
  return (
    <View style={styles.container}>
      {onBack && (
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
      )}
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  backButton: { marginRight: 12 },
  backText: { color: '#4F46E5', fontSize: 16 },
  title: { fontSize: 18, fontWeight: '600' },
});
`.trim();
  }

  private generateApiClient(): string {
    return `
import Constants from 'expo-constants';

const API_BASE_URL = Constants.expirationDate
  ? Constants.expoConfig?.extra?.apiBaseUrl || 'https://api.platform.com'
  : 'http://localhost:3000';

class ApiClient {
  private token: string | null = null;

  setToken(token: string) {
    this.token = token;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };

    if (this.token) {
      headers.Authorization = \`Bearer \${this.token}\`;
    }

    const response = await fetch(\`\${API_BASE_URL}\${path}\`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Request failed' }));
      throw new Error(error.message || 'Request failed');
    }

    return response.json();
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
`.trim();
  }

  private generateThemeFile(): string {
    return `
import React, { createContext, useContext, useState, ReactNode } from 'react';

interface Theme {
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
    textSecondary: string;
    border: string;
    error: string;
    success: string;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
}

const lightTheme: Theme = {
  colors: {
    primary: '#4F46E5',
    secondary: '#10B981',
    background: '#F9FAFB',
    surface: '#FFFFFF',
    text: '#111827',
    textSecondary: '#6B7280',
    border: '#E5E7EB',
    error: '#EF4444',
    success: '#10B981',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
};

const ThemeContext = createContext<{ theme: Theme; toggleTheme: () => void }>({
  theme: lightTheme,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme] = useState(lightTheme);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme: () => {} }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
`.trim();
  }

  /**
   * Trigger a build via EAS (Expo Application Services).
   * In production, this would call the EAS Build API.
   */
  async triggerBuild(buildConfig: BuildConfig): Promise<{
    buildId: string;
    status: string;
    estimatedTime: string;
  }> {
    logger.info('Triggering EAS build', {
      appName: buildConfig.appName,
      platform: buildConfig.platform,
      version: buildConfig.version,
    });

    // In production, this would call:
    // POST https://api.expo.dev/v2/eas/builds
    // with proper authentication and configuration

    return {
      buildId: `build-${Date.now()}`,
      status: 'queued',
      estimatedTime: buildConfig.platform === 'ios' ? '15-20 minutes' : '10-15 minutes',
    };
  }
}

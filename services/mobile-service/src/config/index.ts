export const config = {
  serviceName: process.env.SERVICE_NAME || 'mobile-service',
  port: parseInt(process.env.PORT || '3007', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwt: {
    secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
  },
  kafka: {
    brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
  },
  expo: {
    username: process.env.EXPO_USERNAME || '',
    password: process.env.EXPO_PASSWORD || '',
  },
  appStore: {
    keyId: process.env.APP_STORE_KEY_ID || '',
    issuerId: process.env.APP_STORE_ISSUER_ID || '',
    privateKey: process.env.APP_STORE_PRIVATE_KEY || '',
  },
  playStore: {
    serviceAccountJson: process.env.PLAY_STORE_SERVICE_ACCOUNT || '',
  },
};

import { Platform } from 'react-native';

// Android-емулятор бачить комп'ютер як 10.0.2.2, браузер та iOS-симулятор — як localhost.
// Для телефону в тій самій Wi-Fi мережі задайте EXPO_PUBLIC_API_URL=http://<IP комп'ютера>:8080
const defaultHost = Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080';

export const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL ?? defaultHost).replace(/\/$/, '');
export const API_URL = `${API_ORIGIN}/api/v1`;
export const WS_URL = API_URL.replace(/^http/, 'ws');

import { Alert, Platform } from 'react-native';

/** Підтвердження дії: Alert на телефоні, window.confirm у браузері (там Alert не працює). */
export function confirmAction(title: string, message: string, okText = 'Так'): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? true);
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Скасувати', style: 'cancel', onPress: () => resolve(false) },
      { text: okText, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

import { Alert, Platform } from 'react-native';

// En react-native-web Alert.alert no hace nada. Este parche lo sustituye en web
// por window.alert / window.confirm para que los flujos de confirmación funcionen.
export function installWebAlert() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  Alert.alert = (title, message, buttons) => {
    const text = [title, message].filter(Boolean).join('\n\n');
    if (!buttons || buttons.length <= 1) {
      window.alert(text);
      buttons?.[0]?.onPress?.();
      return;
    }
    const cancel = buttons.find(b => b.style === 'cancel');
    const action = [...buttons].reverse().find(b => b.style !== 'cancel') ?? buttons[buttons.length - 1];
    if (window.confirm(text)) action.onPress?.();
    else cancel?.onPress?.();
  };
}

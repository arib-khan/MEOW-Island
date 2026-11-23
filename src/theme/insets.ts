import { StatusBar } from 'react-native';
/**
 * The app already draws under a translucent status bar (the original shell padded by StatusBar.currentHeight), so that behaviour is kept in ONE place.
 * If react-native-safe-area-context is ever added, only this hook needs to change.
 */
export function useInsets() {
  return { top: StatusBar.currentHeight ?? 24, bottom: 0 };
}

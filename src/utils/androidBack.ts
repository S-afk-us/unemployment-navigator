import { App } from '@capacitor/app'

/** Android's Back button: closes an open box first, then goes back a screen, then leaves the app. */
export function handleAndroidBack(canGoBack: boolean): void {
  const openBox = document.querySelector<HTMLDialogElement>('dialog[open]')
  if (openBox) openBox.close()
  else if (canGoBack) window.history.back()
  else void App.minimizeApp()
}

/** Without this, Back would do nothing on the first screen instead of leaving the app. */
export function listenForAndroidBack(): void {
  void App.addListener('backButton', ({ canGoBack }) => handleAndroidBack(canGoBack))
}

import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  // The app stores never let this change once the app is published.
  appId: 'com.claimpath.guide',
  appName: 'ClaimPath',
  webDir: 'dist',
  plugins: {
    SystemBars: {
      // Dark clock and battery icons. Our header is always light, even when the phone is in dark mode.
      style: 'LIGHT',
      // Matches viewport-fit in index.html, so the page doesn't jump as it opens.
      initialViewportFitValueHint: 'cover',
    },
    LocalNotifications: {
      // android/app/src/main/res/drawable/ic_reminder.xml
      smallIcon: 'ic_reminder',
      iconColor: '#1E3A5F',
    },
  },
}

export default config

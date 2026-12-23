import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.piyushxe1.thewishlist',
  appName: 'The Wishlist',
  webDir: 'dist',
  backgroundColor: '#07060f',
  android: {
    backgroundColor: '#07060f',
  },
  plugins: {
    SystemBars: {
      // The web layer draws edge to edge and pads itself with --safe-area-inset-* variables.
      insetsHandling: 'css',
      style: 'DARK',
    },
    SplashScreen: {
      launchShowDuration: 900,
      launchAutoHide: true,
      launchFadeOutDuration: 400,
      backgroundColor: '#07060f',
      showSpinner: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_wish',
      iconColor: '#B79BFF',
    },
  },
};

export default config;

import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.piyushxe1.thewishlist',
  appName: 'The Wishlist',
  webDir: 'dist',
  backgroundColor: '#f6d199',
  android: {
    backgroundColor: '#f6d199',
  },
  plugins: {
    SystemBars: {
      // The web layer draws edge to edge and pads itself with --safe-area-inset-* variables.
      insetsHandling: 'css',
      style: 'DEFAULT',
    },
    SplashScreen: {
      launchShowDuration: 500,
      launchAutoHide: true,
      launchFadeOutDuration: 250,
      backgroundColor: '#E2702E',
      showSpinner: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_wish',
      iconColor: '#E2702E',
    },
  },
};

export default config;

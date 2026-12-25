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
      // The web start animation hides the launch screen once it is drawn underneath, so there is no jump.
      launchShowDuration: 3000,
      launchAutoHide: false,
      launchFadeOutDuration: 220,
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

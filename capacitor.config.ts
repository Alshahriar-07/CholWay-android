import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.trafficmind.ai',
  appName: 'TRAFFICMIND AI',
  webDir: 'dist',
  android: {
    backgroundColor: '#101114',
    allowMixedContent: false,
    adjustMarginsForEdgeToEdge: 'auto',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;

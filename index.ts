import { registerRootComponent } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import { createElement, useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import StartupScreen from './src/StartupScreen';

declare const require: (name: string) => any;

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

type MainApp = ComponentType<{ onStartupReady?: () => void }>;

function LaunchRoot() {
  const [App, setApp] = useState<MainApp | null>(null);
  const [showArtwork, setShowArtwork] = useState(true);
  const started = useRef(false);
  const scheduled = useRef(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startApp = useCallback(() => {
    if (started.current) return;
    started.current = true;
    // Do not import the large bundled catalog or the main application until
    // the cinematic artwork is on-screen. The same overlay stays mounted.
    const { installStartupContentGate } = require('./src/startupContentGate');
    installStartupContentGate();
    const Main = require('./App').default as MainApp;
    setApp(() => Main);
  }, []);

  const onArtworkReady = useCallback(() => {
    if (scheduled.current) return;
    scheduled.current = true;
    if (timeout.current) clearTimeout(timeout.current);
    // Let the lightweight view commit and display before expensive JS begins.
    requestAnimationFrame(() => {
      void SplashScreen.hideAsync().catch(() => undefined).finally(() => {
        requestAnimationFrame(() => requestAnimationFrame(startApp));
      });
    });
  }, [startApp]);

  useEffect(() => {
    // Local image errors must not deadlock entry on an unusual device.
    timeout.current = setTimeout(onArtworkReady, 750);
    return () => { if (timeout.current) clearTimeout(timeout.current); };
  }, [onArtworkReady]);

  const onStartupReady = useCallback(() => setShowArtwork(false), []);

  return createElement(View, { style: styles.root },
    App ? createElement(App, { onStartupReady }) : null,
    showArtwork ? createElement(StartupScreen, { onArtworkReady }) : null,
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#07090c' } });
registerRootComponent(LaunchRoot);

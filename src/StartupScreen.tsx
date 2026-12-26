declare const require: (assetPath: string) => number;
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';

export default function StartupScreen({ onArtworkReady }: { onArtworkReady?: () => void }) {
  const reveal = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    const animation = Animated.timing(reveal, {
      toValue: 1,
      duration: 900,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [reveal]);

  const brandTranslate = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 0],
  });

  return (
    <View style={styles.startupOverlay}>
      <StatusBar style="light" />
      <Image
        source={require('../assets/splash-cinema-v2.png')}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        cachePolicy="memory"
        transition={0}
        onLoad={onArtworkReady}
        onError={onArtworkReady}
      />
      <LinearGradient
        colors={['rgba(7,9,12,0.30)', 'rgba(7,9,12,0.02)', 'rgba(7,9,12,0.48)']}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Animated.View
        style={[
          styles.startupArtworkBrand,
          {
            opacity: reveal,
            transform: [{ translateY: brandTranslate }],
          },
        ]}
      >
        <Image source={require('../assets/aparatchi-logo-transparent.png')} style={styles.startupArtworkLogo} contentFit="contain" />
        <Text style={styles.startupArtworkTitle}>آپاراتچی</Text>
        <Text style={styles.startupArtworkTagline}>دنیای فیلم و سریال در آپاراتچی</Text>
      </Animated.View>
      <Animated.View style={[styles.startupArtworkLoading, { opacity: reveal }]}>
        <ActivityIndicator color="#D8B45A" size="large" />
        <View style={[styles.startupArtworkLoadingLine, { marginTop: 16 }]} />
        <Text style={styles.startupArtworkLoadingText}>در حال دریافت تازه‌ترین‌های آپاراتچی…</Text>
      </Animated.View>
    </View>
  );
}

const rtlText = { writingDirection: 'rtl' as const, textAlign: 'right' as const, includeFontPadding: false };
const styles = StyleSheet.create({
  startupOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 5000, elevation: 5000, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#05070A' },
  startupArtworkBrand: { position: 'absolute', top: '24%', left: 24, right: 24, alignItems: 'center' },
  startupArtworkLogo: { width: 88, height: 88, borderRadius: 28, borderWidth: 1, borderColor: 'rgba(216,180,90,0.52)', shadowColor: '#D8B45A', shadowOpacity: 0.24, shadowRadius: 18, elevation: 8 },
  startupArtworkTitle: { ...rtlText, color: '#F7F2E8', fontSize: 34, lineHeight: 46, fontWeight: '900', textAlign: 'center', marginTop: 14, textShadowColor: 'rgba(0,0,0,0.88)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 12 },
  startupArtworkTagline: { ...rtlText, color: '#D8B45A', fontSize: 12, lineHeight: 22, fontWeight: '800', textAlign: 'center', marginTop: 2, textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 8 },
  startupArtworkLoading: { position: 'absolute', bottom: '8%', left: 30, right: 30, alignItems: 'center' },
  startupArtworkLoadingLine: { width: 56, height: 2, borderRadius: 2, backgroundColor: 'rgba(216,180,90,0.74)', marginBottom: 9 },
  startupArtworkLoadingText: { ...rtlText, color: 'rgba(244,239,229,0.72)', fontSize: 10, lineHeight: 18, fontWeight: '700', textAlign: 'center' },
});

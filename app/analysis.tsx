import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Animated, 
  Dimensions,
  BackHandler,
  Alert
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from '../hooks/useColorScheme';
import { useThemeColor } from '../hooks/useThemeColor';
import Colors from '../constants/Colors';
import { ThemedView } from '../components/ThemedView';
import { ThemedText } from '../components/ThemedText';

const { width } = Dimensions.get('window');

export default function AnalysisScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const backgroundColor = useThemeColor({ light: Colors.light.background, dark: Colors.dark.background }, 'background');
  
  useEffect(() => {
    // This screen is deprecated - redirect to home
    const timer = setTimeout(() => {
      router.replace('/');
    }, 2000);
    
    return () => clearTimeout(timer);
  }, []);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      
      <View style={styles.contentContainer}>
        <ThemedText style={styles.analysisTitle}>
          Analysis Complete
        </ThemedText>
        
        <ThemedText 
          style={styles.stepText}
          lightColor={Colors.light.subtext} 
          darkColor={Colors.dark.subtext}
        >
          Redirecting to home...
        </ThemedText>
      </View>
    </SafeAreaView>
  );
}const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  logoContainer: {
    width: 120,
    height: 120,
    marginBottom: 40,
  },
  logoBackground: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoInner: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  analysisTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
  },
  stepText: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 32,
  },
  progressContainer: {
    width: width - 80,
    height: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 32,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
  },
  infoText: {
    fontSize: 14,
    textAlign: 'center',
  },
});
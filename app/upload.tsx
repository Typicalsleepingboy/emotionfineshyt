import React, { useState } from 'react';
import { 
  StyleSheet, 
  View, 
  TouchableOpacity, 
  Image, 
  Alert,
  ActivityIndicator,
  Text
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import type { DocumentPickerAsset } from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from '../hooks/useColorScheme';
import { useThemeColor } from '../hooks/useThemeColor';
import Colors from '../constants/Colors';
import { ThemedView } from '../components/ThemedView';
import { ThemedText } from '../components/ThemedText';
import { PageHeader } from '../components/PageHeader';

export default function UploadScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const backgroundColor = useThemeColor({ light: Colors.light.background, dark: Colors.dark.background }, 'background');
  const borderColor = useThemeColor({ light: Colors.light.border, dark: Colors.dark.border }, 'border');
  const [selectedFile, setSelectedFile] = useState<DocumentPickerAsset | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const pickAudioFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'audio/mpeg', 
          'audio/mp3', 
          'audio/mp4', 
          'audio/wav', 
          'audio/x-wav', 
          'audio/x-m4a',
          'audio/*'
        ],
        copyToCacheDirectory: true
      });
      
      if (result.canceled) {
        return;
      }
      
      // Check file size (max 10MB)
      const fileInfo = await FileSystem.getInfoAsync(result.assets[0].uri);
      if (fileInfo.exists && 'size' in fileInfo && fileInfo.size > 10 * 1024 * 1024) {
        Alert.alert(
          'File Too Large', 
          'Please select an audio file smaller than 10MB.'
        );
        return;
      }
      
      setSelectedFile(result.assets[0]);
    } catch (error) {
      console.error('Error picking document', error);
      Alert.alert('Error', 'Failed to select audio file.');
    }
  };
  
  const formatBytes = (bytes: number | undefined, decimals = 2) => {
    if (!bytes || bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };
  
  const analyzeFile = async () => {
    if (!selectedFile) return;
    
    setIsProcessing(true);
    
    try {
      // Create form data for API request
      const formData = new FormData();
      
      // Create file object to append to FormData
      const fileToUpload = {
        uri: selectedFile.uri,
        name: selectedFile.name || 'uploaded_file.wav',
        type: selectedFile.mimeType || 'audio/wav'
      } as any;
      
      // Add the file to FormData
      formData.append('audio', fileToUpload);
      
      // Make API request to emotion detection
      const response = await fetch('https://emotion.my.id/predict', {
        method: 'POST',
        body: formData,
        headers: {
          'X-Debug-Filename': fileToUpload.name,
          'X-Debug-Source': 'upload'
        }
      });
      
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }
      
      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Unknown API error');
      }
      
      // Map the API emotion names to our app's format
      const emotionMapping: {[key: string]: string} = {
        'happy': 'Happy',
        'sad': 'Sad',
        'angry': 'Angry',
        'fear': 'Fear',
        'disgust': 'Disgust',
        'surprise': 'Shock'
      };
      
      // Get the predicted emotion
      let dominantEmotion = result.predicted_emotion || 'Happy';
      dominantEmotion = emotionMapping[dominantEmotion.toLowerCase()] || dominantEmotion;
      
      // Convert probability distribution to our format
      const emotionData: { [key: string]: number } = {};
      
      // Initialize all emotions with 0
      ['Happy', 'Sad', 'Angry', 'Fear', 'Disgust', 'Shock'].forEach(emotion => {
        emotionData[emotion] = 0;
      });
      
      // Fill in values from API response
      if (result.probability_distribution) {
        Object.entries(result.probability_distribution).forEach(([key, value]) => {
          const mappedEmotion = emotionMapping[key.toLowerCase()] || key;
          emotionData[mappedEmotion] = (value as number) * 100;
        });
      } else {
        // Fallback if API doesn't return distribution
        emotionData[dominantEmotion] = result.confidence ? result.confidence * 100 : 80;
        
        // Add small values for other emotions
        Object.keys(emotionData).forEach(key => {
          if (key !== dominantEmotion) {
            emotionData[key] = (20 / (Object.keys(emotionData).length - 1));
          }
        });
      }
      
      // Save results
      const analysisResult = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        source: 'upload',
        uri: selectedFile.uri,
        title: 'Uploaded Recording',
        dominantEmotion: dominantEmotion,
        emotionData: emotionData,
        confidence: result.confidence || 0.8,
        processingTime: result.processing_time || 0
      };
      
      // Save to history
      try {
        const existingHistory = await AsyncStorage.getItem('analysisHistory');
        let historyItems = [];
        
        if (existingHistory) {
          historyItems = JSON.parse(existingHistory);
        }
        
        historyItems.unshift(analysisResult);
        
        // Keep only the last 50 items
        if (historyItems.length > 50) {
          historyItems = historyItems.slice(0, 50);
        }
        
        await AsyncStorage.setItem('analysisHistory', JSON.stringify(historyItems));
      } catch (storageError) {
        console.error('Error saving analysis to history', storageError);
      }
      
      setIsProcessing(false);
      
      // Navigate to emotion animation screen
      router.push({
        pathname: '/emotionAnimation',
        params: { id: analysisResult.id }
      });
      
    } catch (error) {
      console.error('Failed to analyze file', error);
      Alert.alert('Error', 'Failed to analyze audio file. Please try again.');
      setIsProcessing(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      
      <PageHeader title="Upload Voice" onBack={undefined} />
      
      <View style={styles.contentContainer}>
        <ThemedView 
          style={styles.uploadCard} 
          lightColor={Colors.light.card} 
          darkColor={Colors.dark.card}
        >
          <Image 
            source={require('../assets/images/logo.png')}
            style={styles.uploadImage}
            resizeMode="contain"
          />
          
          <ThemedText style={styles.instructionText}>
            {selectedFile 
              ? "File selected successfully" 
              : "Upload an audio file to analyze emotions"}
          </ThemedText>
          
          <ThemedText 
            lightColor={Colors.light.subtext} 
            darkColor={Colors.dark.subtext} 
            style={styles.subtitleText}
          >
            {selectedFile 
              ? "" 
              : "Supported formats: MP3, WAV, M4A (Max. 10MB)"}
          </ThemedText>
          
          {selectedFile ? (
            <View style={styles.fileInfoContainer}>
              <View style={[styles.fileTypeIcon, { backgroundColor: Colors[colorScheme].tint + '20' }]}>
                <Ionicons name="musical-note" size={24} color={Colors[colorScheme].tint} />
              </View>
              
              <View style={styles.fileDetails}>
                <ThemedText style={styles.fileName} numberOfLines={1}>
                  {selectedFile.name}
                </ThemedText>
                
                <ThemedText 
                  lightColor={Colors.light.subtext} 
                  darkColor={Colors.dark.subtext} 
                  style={styles.fileSize}
                >
                  {formatBytes(selectedFile.size)}
                </ThemedText>
              </View>
              
              <TouchableOpacity 
                style={styles.removeFileButton}
                onPress={() => setSelectedFile(null)}
                disabled={isProcessing}
              >
                <Ionicons name="close-circle" size={24} color={Colors[colorScheme].error} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity 
              style={[
                styles.uploadButton, 
                { 
                  borderColor: borderColor,
                  borderStyle: 'dashed', 
                }
              ]}
              onPress={pickAudioFile}
            >
              <Ionicons 
                name="cloud-upload-outline" 
                size={40} 
                color={Colors[colorScheme].tint} 
              />
              <ThemedText 
                style={styles.uploadButtonText}
                lightColor={Colors[colorScheme].tint}
                darkColor={Colors[colorScheme].tint}
              >
                Select Audio File
              </ThemedText>
            </TouchableOpacity>
          )}
        </ThemedView>
        
        {selectedFile && (
          <TouchableOpacity
            style={[
              styles.analyzeButton,
              { backgroundColor: Colors[colorScheme].primaryButton }
            ]}
            onPress={analyzeFile}
            disabled={isProcessing}
          >
            {isProcessing ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <Ionicons name="analytics" size={20} color="#FFFFFF" />
                <Text style={styles.analyzeButtonText}>Analyze</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  uploadCard: {
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
  },
  uploadImage: {
    width: 100,
    height: 100,
    marginBottom: 24,
  },
  instructionText: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  subtitleText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  uploadButton: {
    width: '100%',
    height: 160,
    borderWidth: 2,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  uploadButtonText: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 12,
  },
  fileInfoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginTop: 24,
    padding: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderRadius: 12,
  },
  fileTypeIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  fileDetails: {
    flex: 1,
  },
  fileName: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  fileSize: {
    fontSize: 14,
  },
  removeFileButton: {
    padding: 8,
  },
  analyzeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 12,
    marginTop: 24,
  },
  analyzeButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});
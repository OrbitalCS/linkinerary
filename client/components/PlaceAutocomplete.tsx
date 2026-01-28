import React, { useState, useCallback, useRef, useEffect } from "react";
import {
  View,
  TextInput,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Keyboard,
} from "react-native";
import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { apiRequest } from "@/lib/query-client";

export interface PlaceResult {
  name: string;
  placeId: string | null;
  latitude: number | null;
  longitude: number | null;
}

interface Prediction {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
}

interface PlaceAutocompleteProps {
  value: string;
  onChangeText: (text: string) => void;
  onPlaceSelected: (place: PlaceResult) => void;
  placeholder?: string;
  testID?: string;
}

export function PlaceAutocomplete({
  value,
  onChangeText,
  onPlaceSelected,
  placeholder = "Search for a place...",
  testID,
}: PlaceAutocompleteProps) {
  const { theme, isDark } = useTheme();
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounced search
  const searchPlaces = useCallback(async (input: string) => {
    if (input.length < 2) {
      setPredictions([]);
      setShowDropdown(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiRequest(
        "GET",
        `/api/places/autocomplete?input=${encodeURIComponent(input)}`
      );
      const data = await response.json();
      setPredictions(data.predictions || []);
      setShowDropdown(data.predictions?.length > 0);
    } catch (error) {
      console.error("Places autocomplete error:", error);
      setPredictions([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleTextChange = useCallback(
    (text: string) => {
      onChangeText(text);

      // Clear existing debounce
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      // Debounce the API call
      debounceRef.current = setTimeout(() => {
        searchPlaces(text);
      }, 300);
    },
    [onChangeText, searchPlaces]
  );

  const handleSelectPrediction = useCallback(
    async (prediction: Prediction) => {
      Keyboard.dismiss();
      setShowDropdown(false);
      setPredictions([]);
      onChangeText(prediction.mainText);

      // Fetch place details to get coordinates
      setIsFetchingDetails(true);
      try {
        const response = await apiRequest(
          "GET",
          `/api/places/details?place_id=${encodeURIComponent(prediction.placeId)}`
        );
        const details = await response.json();

        onPlaceSelected({
          name: details.name || prediction.mainText,
          placeId: prediction.placeId,
          latitude: details.latitude || null,
          longitude: details.longitude || null,
        });
      } catch (error) {
        console.error("Place details error:", error);
        // Still set the place name even if details fail
        onPlaceSelected({
          name: prediction.mainText,
          placeId: prediction.placeId,
          latitude: null,
          longitude: null,
        });
      } finally {
        setIsFetchingDetails(false);
      }
    },
    [onChangeText, onPlaceSelected]
  );

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.inputContainer}>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: isDark
                ? theme.backgroundSecondary
                : theme.backgroundDefault,
              color: theme.text,
              borderColor: theme.border,
            },
          ]}
          placeholder={placeholder}
          placeholderTextColor={theme.textTertiary}
          value={value}
          onChangeText={handleTextChange}
          onFocus={() => {
            if (predictions.length > 0) {
              setShowDropdown(true);
            }
          }}
          returnKeyType="search"
          testID={testID}
          editable={!isFetchingDetails}
        />
        {(isLoading || isFetchingDetails) && (
          <ActivityIndicator
            style={styles.loader}
            size="small"
            color={theme.link}
          />
        )}
      </View>

      {showDropdown && predictions.length > 0 && (
        <View
          style={[
            styles.dropdown,
            {
              backgroundColor: theme.backgroundDefault,
              borderColor: theme.border,
            },
          ]}
        >
          {predictions.map((prediction, index) => (
            <Pressable
              key={prediction.placeId}
              style={({ pressed }) => [
                styles.predictionItem,
                {
                  backgroundColor: pressed
                    ? theme.backgroundSecondary
                    : theme.backgroundDefault,
                  borderBottomColor: theme.border,
                  borderBottomWidth:
                    index < predictions.length - 1 ? StyleSheet.hairlineWidth : 0,
                },
              ]}
              onPress={() => handleSelectPrediction(prediction)}
            >
              <ThemedText style={styles.mainText} numberOfLines={1}>
                {prediction.mainText}
              </ThemedText>
              {prediction.secondaryText && (
                <ThemedText
                  style={[styles.secondaryText, { color: theme.textSecondary }]}
                  numberOfLines={1}
                >
                  {prediction.secondaryText}
                </ThemedText>
              )}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    zIndex: 1000,
  },
  inputContainer: {
    position: "relative",
  },
  input: {
    height: Spacing.inputHeight,
    borderWidth: 1,
    borderRadius: BorderRadius.xs,
    paddingHorizontal: Spacing.lg,
    fontSize: 16,
  },
  loader: {
    position: "absolute",
    right: Spacing.md,
    top: (Spacing.inputHeight - 20) / 2,
  },
  dropdown: {
    position: "absolute",
    top: Spacing.inputHeight + Spacing.xs,
    left: 0,
    right: 0,
    borderWidth: 1,
    borderRadius: BorderRadius.xs,
    maxHeight: 250,
    overflow: "hidden",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  predictionItem: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  mainText: {
    fontSize: 15,
    fontWeight: "500",
  },
  secondaryText: {
    fontSize: 13,
    marginTop: 2,
  },
});

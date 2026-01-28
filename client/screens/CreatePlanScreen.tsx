import React, { useState } from "react";
import {
  View,
  StyleSheet,
  TextInput,
  Pressable,
  Platform,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useMutation } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Colors } from "@/constants/theme";
import { apiRequest } from "@/lib/query-client";
import type { RootStackParamList } from "@/types/navigation";

type NavigationProp = NativeStackNavigationProp<RootStackParamList, "CreatePlan">;

export default function CreatePlanScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const { theme, isDark } = useTheme();

  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
  );
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  const createPlanMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/plans", {
        title: title.trim() || "My Trip",
        startDate: formatDateForApi(startDate),
        endDate: formatDateForApi(endDate),
      });
      return response.json();
    },
    onSuccess: async (data: { planId: string; editSecret: string }) => {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await AsyncStorage.setItem(`editSecret_${data.planId}`, data.editSecret);
      navigation.replace("Timeline", {
        planId: data.planId,
        editSecret: data.editSecret,
      });
    },
    onError: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });

  const formatDateForApi = (date: Date): string => {
    return date.toISOString().split("T")[0];
  };

  const formatDateDisplay = (date: Date): string => {
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  const handleStartDateChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date
  ) => {
    if (Platform.OS === "android") {
      setShowStartPicker(false);
    }
    if (selectedDate) {
      setStartDate(selectedDate);
      if (selectedDate > endDate) {
        setEndDate(new Date(selectedDate.getTime() + 24 * 60 * 60 * 1000));
      }
    }
  };

  const handleEndDateChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date
  ) => {
    if (Platform.OS === "android") {
      setShowEndPicker(false);
    }
    if (selectedDate && selectedDate >= startDate) {
      setEndDate(selectedDate);
    }
  };

  const handleCreate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    createPlanMutation.mutate();
  };

  const isValid = title.trim().length > 0;

  return (
    <ThemedView style={styles.container}>
      <KeyboardAwareScrollViewCompat
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + Spacing["4xl"],
            paddingBottom: insets.bottom + Spacing["3xl"],
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerContainer}>
          <Image
            source={require("../../assets/images/icon.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          <ThemedText style={styles.appName}>Linkinerary</ThemedText>
          <ThemedText
            style={[styles.tagline, { color: theme.textSecondary }]}
          >
            Plan together. Navigate anywhere.
          </ThemedText>
        </View>

        <View
          style={[
            styles.formCard,
            {
              backgroundColor: theme.backgroundDefault,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.inputGroup}>
            <ThemedText style={styles.label}>Trip Name</ThemedText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: isDark
                    ? theme.backgroundSecondary
                    : theme.backgroundRoot,
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholder="Weekend in Tokyo"
              placeholderTextColor={theme.textTertiary}
              value={title}
              onChangeText={setTitle}
              returnKeyType="done"
              testID="input-title"
            />
          </View>

          <View style={styles.dateRow}>
            <View style={styles.dateInputGroup}>
              <ThemedText style={styles.label}>Start Date</ThemedText>
              <Pressable
                onPress={() => setShowStartPicker(true)}
                style={({ pressed }) => [
                  styles.dateButton,
                  {
                    backgroundColor: isDark
                      ? theme.backgroundSecondary
                      : theme.backgroundRoot,
                    borderColor: theme.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
                testID="button-start-date"
              >
                <ThemedText style={styles.dateButtonText}>
                  {formatDateDisplay(startDate)}
                </ThemedText>
              </Pressable>
            </View>

            <View style={styles.dateInputGroup}>
              <ThemedText style={styles.label}>End Date</ThemedText>
              <Pressable
                onPress={() => setShowEndPicker(true)}
                style={({ pressed }) => [
                  styles.dateButton,
                  {
                    backgroundColor: isDark
                      ? theme.backgroundSecondary
                      : theme.backgroundRoot,
                    borderColor: theme.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
                testID="button-end-date"
              >
                <ThemedText style={styles.dateButtonText}>
                  {formatDateDisplay(endDate)}
                </ThemedText>
              </Pressable>
            </View>
          </View>

          <Button
            onPress={handleCreate}
            disabled={!isValid || createPlanMutation.isPending}
            style={styles.createButton}
          >
            {createPlanMutation.isPending ? "Creating..." : "Create Link"}
          </Button>
        </View>

        <ThemedText
          style={[styles.footerText, { color: theme.textTertiary }]}
        >
          No account needed. Share the link to collaborate.
        </ThemedText>
      </KeyboardAwareScrollViewCompat>

      {(showStartPicker || showEndPicker) && Platform.OS === "ios" && (
        <View
          style={[
            styles.pickerOverlay,
            { backgroundColor: isDark ? "rgba(0,0,0,0.6)" : "rgba(0,0,0,0.4)" },
          ]}
        >
          <View
            style={[
              styles.pickerContainer,
              { backgroundColor: theme.backgroundDefault },
            ]}
          >
            <View style={styles.pickerHeader}>
              <Pressable
                onPress={() => {
                  setShowStartPicker(false);
                  setShowEndPicker(false);
                }}
              >
                <ThemedText type="link">Done</ThemedText>
              </Pressable>
            </View>
            <DateTimePicker
              value={showStartPicker ? startDate : endDate}
              mode="date"
              display="spinner"
              onChange={
                showStartPicker ? handleStartDateChange : handleEndDateChange
              }
              minimumDate={showEndPicker ? startDate : undefined}
              themeVariant={isDark ? "dark" : "light"}
            />
          </View>
        </View>
      )}

      {showStartPicker && Platform.OS === "android" && (
        <DateTimePicker
          value={startDate}
          mode="date"
          display="default"
          onChange={handleStartDateChange}
        />
      )}

      {showEndPicker && Platform.OS === "android" && (
        <DateTimePicker
          value={endDate}
          mode="date"
          display="default"
          onChange={handleEndDateChange}
          minimumDate={startDate}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
    justifyContent: "center",
  },
  headerContainer: {
    alignItems: "center",
    marginBottom: Spacing["3xl"],
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: Spacing.lg,
  },
  appName: {
    fontSize: 32,
    fontWeight: "700",
    marginBottom: Spacing.xs,
  },
  tagline: {
    fontSize: 16,
  },
  formCard: {
    borderRadius: BorderRadius.lg,
    padding: Spacing["2xl"],
    borderWidth: 1,
    marginBottom: Spacing.lg,
  },
  inputGroup: {
    marginBottom: Spacing.lg,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: Spacing.sm,
  },
  input: {
    height: Spacing.inputHeight,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    fontSize: 16,
    borderWidth: 1,
  },
  dateRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing["2xl"],
  },
  dateInputGroup: {
    flex: 1,
  },
  dateButton: {
    height: Spacing.inputHeight,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    justifyContent: "center",
    borderWidth: 1,
  },
  dateButtonText: {
    fontSize: 15,
  },
  createButton: {
    marginTop: Spacing.sm,
  },
  footerText: {
    textAlign: "center",
    fontSize: 13,
  },
  pickerOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "flex-end",
  },
  pickerContainer: {
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    paddingBottom: Spacing["2xl"],
  },
  pickerHeader: {
    flexDirection: "row",
    justifyContent: "flex-end",
    padding: Spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(128,128,128,0.2)",
  },
});

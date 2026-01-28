import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  StyleSheet,
  TextInput,
  Pressable,
  Platform,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { apiRequest } from "@/lib/query-client";
import type { RootStackParamList } from "@/types/navigation";

type NavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  "ActivityModal"
>;
type ActivityModalRouteProp = RouteProp<RootStackParamList, "ActivityModal">;

export default function ActivityModal() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<ActivityModalRouteProp>();
  const { theme, isDark } = useTheme();
  const queryClient = useQueryClient();

  const { planId, editSecret, activity, startDate, endDate } = route.params;
  const isEditing = Boolean(activity);

  const availableDates = useMemo(() => {
    const dates: Date[] = [];
    const start = new Date(startDate + "T12:00:00");
    const end = new Date(endDate + "T12:00:00");
    const current = new Date(start);

    while (current <= end) {
      dates.push(new Date(current));
      current.setDate(current.getDate() + 1);
    }

    return dates;
  }, [startDate, endDate]);

  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    if (activity?.date) {
      return new Date(activity.date + "T12:00:00");
    }
    return availableDates[0] || new Date();
  });

  const [time, setTime] = useState<Date>(() => {
    if (activity?.time) {
      const [hours, minutes] = activity.time.split(":");
      const date = new Date();
      date.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);
      return date;
    }
    const date = new Date();
    date.setHours(9, 0, 0, 0);
    return date;
  });

  const [place, setPlace] = useState(activity?.place || "");
  const [notes, setNotes] = useState(activity?.notes || "");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: isEditing ? "Edit Activity" : "Add Activity",
    });
  }, [navigation, isEditing]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const dateStr = formatDateForApi(selectedDate);
      const timeStr = formatTimeForApi(time);
      const body = {
        date: dateStr,
        time: timeStr,
        place: place.trim(),
        notes: notes.trim() || null,
      };

      if (isEditing && activity) {
        await apiRequest(
          "PUT",
          `/api/activities/${activity.id}?edit=${editSecret}`,
          body
        );
      } else {
        await apiRequest(
          "POST",
          `/api/plans/${planId}/activities?edit=${editSecret}`,
          body
        );
      }
    },
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["/api/plans", planId] });
      navigation.goBack();
    },
    onError: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });

  const formatDateForApi = (date: Date): string => {
    return date.toISOString().split("T")[0];
  };

  const formatTimeForApi = (date: Date): string => {
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${hours}:${minutes}`;
  };

  const formatDateDisplay = (date: Date): string => {
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  const formatTimeDisplay = (date: Date): string => {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const handleDateChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }
    if (date) {
      setSelectedDate(date);
    }
  };

  const handleTimeChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") {
      setShowTimePicker(false);
    }
    if (date) {
      setTime(date);
    }
  };

  const handleSave = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    saveMutation.mutate();
  };

  const handleCancel = () => {
    navigation.goBack();
  };

  const isValid = place.trim().length > 0;

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: headerHeight + Spacing.lg,
            paddingBottom: insets.bottom + Spacing["2xl"],
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formGroup}>
          <ThemedText style={styles.label}>Date</ThemedText>
          <Pressable
            onPress={() => setShowDatePicker(true)}
            style={({ pressed }) => [
              styles.pickerButton,
              {
                backgroundColor: isDark
                  ? theme.backgroundSecondary
                  : theme.backgroundDefault,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
            testID="button-select-date"
          >
            <ThemedText>{formatDateDisplay(selectedDate)}</ThemedText>
          </Pressable>
        </View>

        <View style={styles.formGroup}>
          <ThemedText style={styles.label}>Time</ThemedText>
          <Pressable
            onPress={() => setShowTimePicker(true)}
            style={({ pressed }) => [
              styles.pickerButton,
              {
                backgroundColor: isDark
                  ? theme.backgroundSecondary
                  : theme.backgroundDefault,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
            testID="button-select-time"
          >
            <ThemedText>{formatTimeDisplay(time)}</ThemedText>
          </Pressable>
        </View>

        <View style={styles.formGroup}>
          <ThemedText style={styles.label}>Place</ThemedText>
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
            placeholder="e.g., Tokyo Tower"
            placeholderTextColor={theme.textTertiary}
            value={place}
            onChangeText={setPlace}
            returnKeyType="next"
            testID="input-place"
          />
        </View>

        <View style={styles.formGroup}>
          <ThemedText style={styles.label}>Notes (optional)</ThemedText>
          <TextInput
            style={[
              styles.textArea,
              {
                backgroundColor: isDark
                  ? theme.backgroundSecondary
                  : theme.backgroundDefault,
                color: theme.text,
                borderColor: theme.border,
              },
            ]}
            placeholder="Any details or reminders..."
            placeholderTextColor={theme.textTertiary}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            testID="input-notes"
          />
        </View>

        <View style={styles.buttonRow}>
          <Pressable
            onPress={handleCancel}
            style={({ pressed }) => [
              styles.cancelButton,
              { opacity: pressed ? 0.6 : 1 },
            ]}
            testID="button-cancel"
          >
            <ThemedText type="link">Cancel</ThemedText>
          </Pressable>

          <Button
            onPress={handleSave}
            disabled={!isValid || saveMutation.isPending}
            style={styles.saveButton}
          >
            {saveMutation.isPending ? "Saving..." : "Save"}
          </Button>
        </View>
      </ScrollView>

      {showDatePicker && Platform.OS === "ios" && (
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
              <Pressable onPress={() => setShowDatePicker(false)}>
                <ThemedText type="link">Done</ThemedText>
              </Pressable>
            </View>
            <DateTimePicker
              value={selectedDate}
              mode="date"
              display="spinner"
              onChange={handleDateChange}
              minimumDate={new Date(startDate + "T00:00:00")}
              maximumDate={new Date(endDate + "T23:59:59")}
              themeVariant={isDark ? "dark" : "light"}
            />
          </View>
        </View>
      )}

      {showTimePicker && Platform.OS === "ios" && (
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
              <Pressable onPress={() => setShowTimePicker(false)}>
                <ThemedText type="link">Done</ThemedText>
              </Pressable>
            </View>
            <DateTimePicker
              value={time}
              mode="time"
              display="spinner"
              onChange={handleTimeChange}
              themeVariant={isDark ? "dark" : "light"}
            />
          </View>
        </View>
      )}

      {showDatePicker && Platform.OS === "android" && (
        <DateTimePicker
          value={selectedDate}
          mode="date"
          display="default"
          onChange={handleDateChange}
          minimumDate={new Date(startDate + "T00:00:00")}
          maximumDate={new Date(endDate + "T23:59:59")}
        />
      )}

      {showTimePicker && Platform.OS === "android" && (
        <DateTimePicker
          value={time}
          mode="time"
          display="default"
          onChange={handleTimeChange}
        />
      )}
    </View>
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
    paddingHorizontal: Spacing.lg,
  },
  formGroup: {
    marginBottom: Spacing.xl,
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
  textArea: {
    minHeight: 100,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    fontSize: 16,
    borderWidth: 1,
  },
  pickerButton: {
    height: Spacing.inputHeight,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    justifyContent: "center",
    borderWidth: 1,
  },
  buttonRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: Spacing.lg,
    marginTop: Spacing.lg,
  },
  cancelButton: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  saveButton: {
    minWidth: 120,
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

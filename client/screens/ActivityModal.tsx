
import React, { useState, useEffect, useMemo, useCallback } from "react";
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
import { PlaceAutocomplete, PlaceResult } from "@/components/PlaceAutocomplete";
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
  const [placeId, setPlaceId] = useState<string | null>(activity?.placeId || null);
  const [latitude, setLatitude] = useState<number | null>(activity?.latitude || null);
  const [longitude, setLongitude] = useState<number | null>(activity?.longitude || null);
  const [notes, setNotes] = useState(activity?.notes || "");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  // Pending values for iOS date picker
  const [pendingDate, setPendingDate] = useState<Date>(selectedDate);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: isEditing ? "Edit Activity" : "Add Activity",
    });
  }, [navigation, isEditing]);

  const handlePlaceSelected = useCallback((result: PlaceResult) => {
    setPlace(result.name);
    setPlaceId(result.placeId);
    setLatitude(result.latitude);
    setLongitude(result.longitude);
  }, []);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const dateStr = formatDateForApi(selectedDate);
      const timeStr = formatTimeForApi(time);
      const body = {
        date: dateStr,
        time: timeStr,
        place: place.trim(),
        placeId: placeId || null,
        latitude: latitude || null,
        longitude: longitude || null,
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
      if (date) {
        setSelectedDate(date);
      }
    } else if (date) {
      // On iOS, update pending value (committed when Done is pressed)
      setPendingDate(date);
    }
  };

  // Android time picker handler
  const handleTimeChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") {
      setShowTimePicker(false);
      if (date) {
        setTime(date);
      }
    }
  };

  // Track picker open count to force remount
  const [datePickerKey, setDatePickerKey] = useState(0);

  const handleDatePickerOpen = () => {
    setPendingDate(new Date(selectedDate.getTime()));
    setDatePickerKey(k => k + 1);
    setShowDatePicker(true);
  };

  const handleDatePickerDone = () => {
    setSelectedDate(pendingDate);
    setShowDatePicker(false);
  };

  const handleTimePickerOpen = () => {
    setShowTimePicker(true);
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
            onPress={handleDatePickerOpen}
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
            onPress={handleTimePickerOpen}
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

        <View style={[styles.formGroup, { zIndex: 1000 }]}>
          <ThemedText style={styles.label}>Place</ThemedText>
          <PlaceAutocomplete
            value={place}
            onChangeText={(text) => {
              setPlace(text);
              // Clear coordinates when manually typing (not selecting from dropdown)
              if (placeId) {
                setPlaceId(null);
                setLatitude(null);
                setLongitude(null);
              }
            }}
            onPlaceSelected={handlePlaceSelected}
            placeholder="Search for a place..."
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
              { backgroundColor: theme.backgroundDefault, alignItems: 'center', paddingVertical: Spacing["3xl"] },
            ]}
          >
            <ThemedText style={{ marginBottom: Spacing.lg, fontSize: 16 }}>Select Date</ThemedText>
            <DateTimePicker
              key={`date-picker-${datePickerKey}`}
              value={pendingDate}
              mode="date"
              display="compact"
              onChange={(event, date) => {
                if (date && date.getFullYear() >= 2000) {
                  setPendingDate(date);
                }
              }}
              minimumDate={new Date(startDate + "T00:00:00")}
              maximumDate={new Date(endDate + "T23:59:59")}
              themeVariant={isDark ? "dark" : "light"}
            />
            <Pressable 
              onPress={handleDatePickerDone} 
              style={{ marginTop: Spacing.xl, paddingVertical: Spacing.md, paddingHorizontal: Spacing["2xl"] }}
            >
              <ThemedText type="link" style={{ fontSize: 18 }}>Done</ThemedText>
            </Pressable>
          </View>
        </View>
      )}

      {showTimePicker && Platform.OS === "ios" && (() => {
        const currentHour = time.getHours();
        const currentMinute = time.getMinutes();
        const isPM = currentHour >= 12;
        const displayHour = currentHour % 12 || 12;
        
        const hours = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
        const minutes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
        
        const setHour = (h: number, pm: boolean) => {
          const newTime = new Date(time);
          let hour24 = h;
          if (h === 12) hour24 = pm ? 12 : 0;
          else hour24 = pm ? h + 12 : h;
          newTime.setHours(hour24, currentMinute, 0, 0);
          setTime(newTime);
        };
        
        const setMinute = (m: number) => {
          const newTime = new Date(time);
          newTime.setMinutes(m, 0, 0);
          setTime(newTime);
        };
        
        const toggleAMPM = () => {
          const newTime = new Date(time);
          const newHour = isPM ? currentHour - 12 : currentHour + 12;
          newTime.setHours(newHour, currentMinute, 0, 0);
          setTime(newTime);
        };
        
        return (
          <View
            style={[
              styles.pickerOverlay,
              { backgroundColor: isDark ? "rgba(0,0,0,0.6)" : "rgba(0,0,0,0.4)" },
            ]}
          >
            <View
              style={[
                styles.pickerContainer,
                { backgroundColor: theme.backgroundDefault, paddingVertical: Spacing["2xl"], paddingHorizontal: Spacing.lg },
              ]}
            >
              <ThemedText style={{ textAlign: 'center', marginBottom: Spacing.lg, fontSize: 16, fontWeight: '600' }}>Select Time</ThemedText>
              
              {/* Current time display */}
              <ThemedText style={{ textAlign: 'center', marginBottom: Spacing.xl, fontSize: 32, fontWeight: '700' }}>
                {displayHour}:{String(currentMinute).padStart(2, '0')} {isPM ? 'PM' : 'AM'}
              </ThemedText>
              
              {/* Hour selector */}
              <ThemedText style={{ marginBottom: Spacing.sm, fontSize: 14, color: theme.textSecondary }}>Hour</ThemedText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.lg }}>
                <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                  {hours.map((h) => (
                    <Pressable
                      key={h}
                      onPress={() => setHour(h, isPM)}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: displayHour === h ? theme.link : theme.backgroundSecondary,
                      }}
                    >
                      <ThemedText style={{ color: displayHour === h ? '#fff' : theme.text, fontWeight: '600' }}>{h}</ThemedText>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
              
              {/* Minute selector */}
              <ThemedText style={{ marginBottom: Spacing.sm, fontSize: 14, color: theme.textSecondary }}>Minute</ThemedText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.lg }}>
                <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                  {minutes.map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => setMinute(m)}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: currentMinute === m ? theme.link : theme.backgroundSecondary,
                      }}
                    >
                      <ThemedText style={{ color: currentMinute === m ? '#fff' : theme.text, fontWeight: '600' }}>{String(m).padStart(2, '0')}</ThemedText>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
              
              {/* AM/PM toggle */}
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: Spacing.md, marginBottom: Spacing.xl }}>
                <Pressable
                  onPress={() => !isPM || toggleAMPM()}
                  style={{
                    paddingVertical: Spacing.md,
                    paddingHorizontal: Spacing.xl,
                    borderRadius: BorderRadius.sm,
                    backgroundColor: !isPM ? theme.link : theme.backgroundSecondary,
                  }}
                >
                  <ThemedText style={{ color: !isPM ? '#fff' : theme.text, fontWeight: '600' }}>AM</ThemedText>
                </Pressable>
                <Pressable
                  onPress={() => isPM || toggleAMPM()}
                  style={{
                    paddingVertical: Spacing.md,
                    paddingHorizontal: Spacing.xl,
                    borderRadius: BorderRadius.sm,
                    backgroundColor: isPM ? theme.link : theme.backgroundSecondary,
                  }}
                >
                  <ThemedText style={{ color: isPM ? '#fff' : theme.text, fontWeight: '600' }}>PM</ThemedText>
                </Pressable>
              </View>
              
              {/* Done button */}
              <Pressable 
                onPress={() => setShowTimePicker(false)} 
                style={{ alignSelf: 'center', paddingVertical: Spacing.md, paddingHorizontal: Spacing["2xl"] }}
              >
                <ThemedText type="link" style={{ fontSize: 18 }}>Done</ThemedText>
              </Pressable>
            </View>
          </View>
        );
      })()}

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

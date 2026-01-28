import React, { useCallback, useMemo } from "react";
import {
  View,
  StyleSheet,
  SectionList,
  Pressable,
  Linking,
  Image,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { apiRequest } from "@/lib/query-client";
import type { RootStackParamList } from "@/types/navigation";
import type { Activity, PlanWithActivities } from "@shared/schema";

type NavigationProp = NativeStackNavigationProp<RootStackParamList, "Timeline">;
type TimelineRouteProp = RouteProp<RootStackParamList, "Timeline">;

interface ActivitySection {
  title: string;
  date: string;
  data: Activity[];
}

export default function TimelineScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<TimelineRouteProp>();
  const { theme, isDark } = useTheme();
  const queryClient = useQueryClient();

  const { planId, editSecret } = route.params;
  const canEdit = Boolean(editSecret);

  const { data, isLoading, error, refetch } = useQuery<PlanWithActivities>({
    queryKey: ["/api/plans", planId],
  });

  const deleteActivityMutation = useMutation({
    mutationFn: async (activityId: string) => {
      await apiRequest(
        "DELETE",
        `/api/activities/${activityId}?edit=${editSecret}`
      );
    },
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["/api/plans", planId] });
    },
    onError: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });

  const sections = useMemo<ActivitySection[]>(() => {
    if (!data?.activities) return [];

    const grouped: Record<string, Activity[]> = {};
    for (const activity of data.activities) {
      const dateKey = activity.date;
      if (!grouped[dateKey]) {
        grouped[dateKey] = [];
      }
      grouped[dateKey].push(activity);
    }

    return Object.entries(grouped)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, activities]) => ({
        title: formatDayHeader(date),
        date,
        data: activities.sort((a, b) => a.time.localeCompare(b.time)),
      }));
  }, [data?.activities]);

  const handleAddActivity = useCallback(() => {
    if (!data?.plan || !editSecret) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    navigation.navigate("ActivityModal", {
      planId,
      editSecret,
      startDate: data.plan.startDate,
      endDate: data.plan.endDate,
    });
  }, [data?.plan, editSecret, navigation, planId]);

  const handleEditActivity = useCallback(
    (activity: Activity) => {
      if (!data?.plan || !editSecret) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      navigation.navigate("ActivityModal", {
        planId,
        editSecret,
        activity: {
          id: activity.id,
          date: activity.date,
          time: activity.time,
          place: activity.place,
          notes: activity.notes,
        },
        startDate: data.plan.startDate,
        endDate: data.plan.endDate,
      });
    },
    [data?.plan, editSecret, navigation, planId]
  );

  const handleDeleteActivity = useCallback(
    (activityId: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      deleteActivityMutation.mutate(activityId);
    },
    [deleteActivityMutation]
  );

  const handleOpenMaps = useCallback(
    (
      place: string,
      type: "apple" | "google",
      latitude?: number | null,
      longitude?: number | null
    ) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const encoded = encodeURIComponent(place);
      
      let url: string;
      if (latitude && longitude) {
        // Use coordinates for precise navigation
        url =
          type === "apple"
            ? `http://maps.apple.com/?ll=${latitude},${longitude}&q=${encoded}`
            : `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
      } else {
        // Fallback to text-based search for legacy data
        url =
          type === "apple"
            ? `http://maps.apple.com/?q=${encoded}`
            : `https://www.google.com/maps/search/?api=1&query=${encoded}`;
      }
      Linking.openURL(url);
    },
    []
  );

  const handleShare = useCallback(() => {
    if (!data?.plan) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    navigation.navigate("ShareModal", {
      planId,
      planTitle: data.plan.title,
    });
  }, [data?.plan, navigation, planId]);

  const handleBack = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const renderActivity = useCallback(
    ({ item }: { item: Activity }) => (
      <View
        style={[
          styles.activityCard,
          {
            backgroundColor: theme.backgroundDefault,
            borderColor: theme.border,
          },
        ]}
      >
        <View style={styles.activityContent}>
          <ThemedText style={[styles.activityTime, { color: theme.link }]}>
            {formatTime(item.time)}
          </ThemedText>
          <ThemedText style={styles.activityPlace}>{item.place}</ThemedText>
          {item.notes ? (
            <ThemedText
              style={[styles.activityNotes, { color: theme.textSecondary }]}
            >
              {item.notes}
            </ThemedText>
          ) : null}

          <View style={styles.mapsRow}>
            <Pressable
              onPress={() => handleOpenMaps(item.place, "apple", item.latitude, item.longitude)}
              style={({ pressed }) => [
                styles.mapButton,
                {
                  backgroundColor: isDark
                    ? theme.backgroundSecondary
                    : "#F0F5FF",
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
              testID={`button-apple-maps-${item.id}`}
            >
              <Feather name="map-pin" size={16} color={theme.appleBlue} />
              <ThemedText
                style={[styles.mapButtonText, { color: theme.appleBlue }]}
              >
                Apple Maps
              </ThemedText>
            </Pressable>

            <Pressable
              onPress={() => handleOpenMaps(item.place, "google", item.latitude, item.longitude)}
              style={({ pressed }) => [
                styles.mapButton,
                {
                  backgroundColor: isDark
                    ? theme.backgroundSecondary
                    : "#F0F5FF",
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
              testID={`button-google-maps-${item.id}`}
            >
              <Feather name="navigation" size={16} color={theme.googleBlue} />
              <ThemedText
                style={[styles.mapButtonText, { color: theme.googleBlue }]}
              >
                Google Maps
              </ThemedText>
            </Pressable>
          </View>
        </View>

        {canEdit ? (
          <View style={styles.activityActions}>
            <Pressable
              onPress={() => handleEditActivity(item)}
              style={({ pressed }) => [
                styles.actionButton,
                { opacity: pressed ? 0.6 : 1 },
              ]}
              testID={`button-edit-${item.id}`}
            >
              <Feather name="edit-2" size={18} color={theme.textSecondary} />
            </Pressable>
            <Pressable
              onPress={() => handleDeleteActivity(item.id)}
              style={({ pressed }) => [
                styles.actionButton,
                { opacity: pressed ? 0.6 : 1 },
              ]}
              testID={`button-delete-${item.id}`}
            >
              <Feather name="trash-2" size={18} color={theme.error} />
            </Pressable>
          </View>
        ) : null}
      </View>
    ),
    [
      theme,
      isDark,
      canEdit,
      handleEditActivity,
      handleDeleteActivity,
      handleOpenMaps,
    ]
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: ActivitySection }) => (
      <View
        style={[
          styles.sectionHeader,
          { backgroundColor: theme.backgroundRoot },
        ]}
      >
        <View style={[styles.sectionBorder, { backgroundColor: theme.link }]} />
        <ThemedText style={styles.sectionTitle}>{section.title}</ThemedText>
      </View>
    ),
    [theme]
  );

  const renderEmpty = useCallback(
    () => (
      <View style={styles.emptyContainer}>
        <Image
          source={require("../../assets/images/empty-timeline.png")}
          style={styles.emptyImage}
          resizeMode="contain"
        />
        <ThemedText style={styles.emptyTitle}>Add your first stop</ThemedText>
        <ThemedText
          style={[styles.emptySubtitle, { color: theme.textSecondary }]}
        >
          {canEdit
            ? "Tap + to start building your day"
            : "Waiting for the organizer to add activities"}
        </ThemedText>
      </View>
    ),
    [theme, canEdit]
  );

  if (isLoading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={theme.link} />
      </ThemedView>
    );
  }

  if (error || !data) {
    return (
      <ThemedView style={styles.centerContainer}>
        <Feather name="alert-circle" size={48} color={theme.error} />
        <ThemedText style={styles.errorText}>Plan not found</ThemedText>
        <Pressable
          onPress={() => refetch()}
          style={[styles.retryButton, { backgroundColor: theme.link }]}
        >
          <ThemedText style={{ color: "#fff" }}>Retry</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + Spacing.md,
            backgroundColor: theme.backgroundDefault,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <Pressable
          onPress={handleBack}
          style={({ pressed }) => [
            styles.headerButton,
            { opacity: pressed ? 0.6 : 1 },
          ]}
          testID="button-back"
        >
          <Feather name="chevron-left" size={24} color={theme.text} />
        </Pressable>

        <View style={styles.headerCenter}>
          <ThemedText style={styles.headerTitle} numberOfLines={1}>
            {data.plan.title}
          </ThemedText>
          <ThemedText
            style={[styles.headerSubtitle, { color: theme.textSecondary }]}
          >
            {formatDateRange(data.plan.startDate, data.plan.endDate)}
          </ThemedText>
        </View>

        <Pressable
          onPress={handleShare}
          style={({ pressed }) => [
            styles.headerButton,
            { opacity: pressed ? 0.6 : 1 },
          ]}
          testID="button-share"
        >
          <Feather name="share-2" size={22} color={theme.link} />
        </Pressable>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={renderActivity}
        renderSectionHeader={renderSectionHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + 100 },
        ]}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
      />

      {canEdit ? (
        <Pressable
          onPress={handleAddActivity}
          style={({ pressed }) => [
            styles.fab,
            {
              backgroundColor: theme.link,
              bottom: insets.bottom + Spacing.lg,
              transform: [{ scale: pressed ? 0.95 : 1 }],
            },
          ]}
          testID="button-add-activity"
        >
          <Feather name="plus" size={24} color="#fff" />
        </Pressable>
      ) : null}
    </ThemedView>
  );
}

function formatDayHeader(dateStr: string): string {
  const date = new Date(dateStr + "T12:00:00");
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

function formatDateRange(startStr: string, endStr: string): string {
  const start = new Date(startStr + "T12:00:00");
  const end = new Date(endStr + "T12:00:00");
  const startMonth = start.toLocaleDateString("en-US", { month: "short" });
  const endMonth = end.toLocaleDateString("en-US", { month: "short" });

  if (startMonth === endMonth) {
    return `${startMonth} ${start.getDate()} - ${end.getDate()}`;
  }
  return `${startMonth} ${start.getDate()} - ${endMonth} ${end.getDate()}`;
}

function formatTime(timeStr: string): string {
  const [hours, minutes] = timeStr.split(":");
  const hour = parseInt(hours, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  return `${hour12}:${minutes} ${ampm}`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: Spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "600",
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
  },
  sectionHeader: {
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.sm,
  },
  sectionBorder: {
    height: 2,
    width: 40,
    borderRadius: 1,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  activityCard: {
    flexDirection: "row",
    borderRadius: BorderRadius.sm,
    padding: Spacing.lg,
    marginVertical: Spacing.xs,
    borderWidth: 1,
  },
  activityContent: {
    flex: 1,
  },
  activityTime: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: Spacing.xs,
  },
  activityPlace: {
    fontSize: 16,
    marginBottom: Spacing.xs,
  },
  activityNotes: {
    fontSize: 14,
    fontStyle: "italic",
    marginBottom: Spacing.md,
  },
  mapsRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  mapButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.xs,
    gap: Spacing.xs,
  },
  mapButtonText: {
    fontSize: 13,
    fontWeight: "500",
  },
  activityActions: {
    justifyContent: "flex-start",
    gap: Spacing.sm,
    paddingLeft: Spacing.sm,
  },
  actionButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing["5xl"],
  },
  emptyImage: {
    width: 200,
    height: 150,
    marginBottom: Spacing.xl,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: Spacing.sm,
  },
  emptySubtitle: {
    fontSize: 15,
    textAlign: "center",
  },
  fab: {
    position: "absolute",
    right: Spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.fab,
  },
  errorText: {
    fontSize: 18,
    marginTop: Spacing.md,
  },
  retryButton: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
  },
});

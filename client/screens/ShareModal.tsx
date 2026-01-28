import React, { useMemo, useCallback } from "react";
import {
  View,
  StyleSheet,
  Pressable,
  Linking,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useRoute, RouteProp } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import SvgQRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { getApiUrl } from "@/lib/query-client";
import type { RootStackParamList } from "@/types/navigation";

type ShareModalRouteProp = RouteProp<RootStackParamList, "ShareModal">;

export default function ShareModal() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const route = useRoute<ShareModalRouteProp>();
  const { theme, isDark } = useTheme();

  const { planId, planTitle } = route.params;

  const viewUrl = useMemo(() => {
    try {
      const baseUrl = getApiUrl();
      return `${baseUrl}p/${planId}`;
    } catch {
      return `https://linkinerary.app/p/${planId}`;
    }
  }, [planId]);

  const exportTxtUrl = useMemo(() => {
    try {
      const baseUrl = getApiUrl();
      return `${baseUrl}api/plans/${planId}/export.txt`;
    } catch {
      return "";
    }
  }, [planId]);

  const exportIcsUrl = useMemo(() => {
    try {
      const baseUrl = getApiUrl();
      return `${baseUrl}api/plans/${planId}/export.ics`;
    } catch {
      return "";
    }
  }, [planId]);

  const handleCopyLink = useCallback(async () => {
    await Clipboard.setStringAsync(viewUrl);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [viewUrl]);

  const handleExportTxt = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Linking.openURL(exportTxtUrl);
  }, [exportTxtUrl]);

  const handleExportIcs = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Linking.openURL(exportIcsUrl);
  }, [exportIcsUrl]);

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <KeyboardAwareScrollViewCompat
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: headerHeight + Spacing.lg,
            paddingBottom: insets.bottom + Spacing["2xl"],
          },
        ]}
      >
        <ThemedText style={styles.sectionTitle}>Share this plan</ThemedText>
        <ThemedText
          style={[styles.sectionSubtitle, { color: theme.textSecondary }]}
        >
          Anyone with this link can view "{planTitle}"
        </ThemedText>

        <View
          style={[
            styles.linkBox,
            {
              backgroundColor: isDark
                ? theme.backgroundSecondary
                : theme.backgroundDefault,
              borderColor: theme.border,
            },
          ]}
        >
          <ThemedText style={styles.linkText} numberOfLines={1}>
            {viewUrl}
          </ThemedText>
          <Pressable
            onPress={handleCopyLink}
            style={({ pressed }) => [
              styles.copyButton,
              {
                backgroundColor: theme.link,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
            testID="button-copy-link"
          >
            <Feather name="copy" size={18} color="#fff" />
          </Pressable>
        </View>

        <View style={styles.qrContainer}>
          <View
            style={[
              styles.qrWrapper,
              {
                backgroundColor: "#fff",
                borderColor: theme.border,
              },
            ]}
          >
            <SvgQRCode value={viewUrl} size={180} backgroundColor="#fff" />
          </View>
          <ThemedText
            style={[styles.qrHint, { color: theme.textTertiary }]}
          >
            Scan to view on another device
          </ThemedText>
        </View>

        <View style={styles.exportSection}>
          <ThemedText style={styles.exportTitle}>Download</ThemedText>

          <Pressable
            onPress={handleExportTxt}
            style={({ pressed }) => [
              styles.exportButton,
              {
                backgroundColor: isDark
                  ? theme.backgroundSecondary
                  : theme.backgroundDefault,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
            testID="button-export-txt"
          >
            <View style={styles.exportButtonContent}>
              <Feather
                name="file-text"
                size={20}
                color={theme.textSecondary}
              />
              <View style={styles.exportButtonText}>
                <ThemedText style={styles.exportButtonLabel}>
                  Text Agenda
                </ThemedText>
                <ThemedText
                  style={[
                    styles.exportButtonHint,
                    { color: theme.textTertiary },
                  ]}
                >
                  .txt file
                </ThemedText>
              </View>
            </View>
            <Feather name="download" size={20} color={theme.link} />
          </Pressable>

          <Pressable
            onPress={handleExportIcs}
            style={({ pressed }) => [
              styles.exportButton,
              {
                backgroundColor: isDark
                  ? theme.backgroundSecondary
                  : theme.backgroundDefault,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
            testID="button-export-ics"
          >
            <View style={styles.exportButtonContent}>
              <Feather
                name="calendar"
                size={20}
                color={theme.textSecondary}
              />
              <View style={styles.exportButtonText}>
                <ThemedText style={styles.exportButtonLabel}>
                  Calendar
                </ThemedText>
                <ThemedText
                  style={[
                    styles.exportButtonHint,
                    { color: theme.textTertiary },
                  ]}
                >
                  .ics file for Apple/Google Calendar
                </ThemedText>
              </View>
            </View>
            <Feather name="download" size={20} color={theme.link} />
          </Pressable>
        </View>
      </KeyboardAwareScrollViewCompat>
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
  sectionTitle: {
    fontSize: 22,
    fontWeight: "600",
    marginBottom: Spacing.xs,
  },
  sectionSubtitle: {
    fontSize: 15,
    marginBottom: Spacing.xl,
  },
  linkBox: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  linkText: {
    flex: 1,
    fontSize: 14,
  },
  copyButton: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.xs,
    alignItems: "center",
    justifyContent: "center",
  },
  qrContainer: {
    alignItems: "center",
    marginVertical: Spacing["3xl"],
  },
  qrWrapper: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  qrHint: {
    fontSize: 13,
    marginTop: Spacing.md,
  },
  exportSection: {
    gap: Spacing.md,
  },
  exportTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: Spacing.sm,
  },
  exportButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  exportButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  exportButtonText: {
    gap: 2,
  },
  exportButtonLabel: {
    fontSize: 15,
    fontWeight: "500",
  },
  exportButtonHint: {
    fontSize: 12,
  },
});

import { useState, type PropsWithChildren } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { TextInputProps } from 'react-native';
import { colors, radii, spacing } from '@caterly/ui-tokens';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from './api';
import { useTranslation } from 'react-i18next';

const errors: Record<string, string> = {
  NETWORK_ERROR: 'networkError',
  VALIDATION_FAILED: 'invalid',
  AUTH_OTP_INVALID: 'otpInvalid',
  AUTH_OTP_EXPIRED: 'otpExpired',
  AUTH_OTP_RATE_LIMITED: 'otpLimited',
  INVITATION_NOT_FOUND: 'invalidInvitation',
  FORBIDDEN: 'forbidden',
  SMS_UNAVAILABLE: 'smsUnavailable',
  ENTITLEMENT_LIMIT_EXCEEDED: 'limit',
  ENTITLEMENT_EXPIRED: 'accessExpired',
  FORCE_DISABLED: 'accessForcedOff',
  TENANT_SUSPENDED: 'accessSuspended',
  INVALID_PAYMENT_AMOUNT: 'invalidPayment',
  RECORD_ALREADY_EXISTS: 'recordExists',
  ENTITLEMENT_REQUIRED: 'requiredPlan',
  PAGE_UNPUBLISHED: 'notPublished',
  STAFF_OVERLAP: 'staffConflict',
  INVALID_IMAGE: 'invalidImage',
  GALLERY_FULL: 'galleryFull',
};

export function Screen({ children, standalone = false }: PropsWithChildren<{ standalone?: boolean }>) {
  return (
    <SafeAreaView
      style={styles.safe}
      edges={standalone ? ['top', 'bottom', 'left', 'right'] : ['bottom', 'left', 'right']}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Heading({ children }: PropsWithChildren) {
  return (
    <Text accessibilityRole="header" style={styles.heading}>
      {children}
    </Text>
  );
}

export function SectionTitle({ children }: PropsWithChildren) {
  return (
    <Text accessibilityRole="header" style={styles.sectionTitle}>
      {children}
    </Text>
  );
}

export function Copy({ children }: PropsWithChildren) {
  return <Text style={styles.copy}>{children}</Text>;
}

export function Card({ children }: PropsWithChildren) {
  return <View style={styles.card}>{children}</View>;
}

export function Pill({ label, tone = 'brand' }: { label: string; tone?: 'brand' | 'neutral' | 'warning' }) {
  return (
    <View
      style={[
        styles.pill,
        tone === 'neutral' && styles.pillNeutral,
        tone === 'warning' && styles.pillWarning,
      ]}
    >
      <Text
        style={[
          styles.pillText,
          tone === 'neutral' && styles.pillTextNeutral,
          tone === 'warning' && styles.pillTextWarning,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export function Button({
  label,
  action,
  secondary = false,
  disabled = false,
}: {
  label: string;
  action: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        pressed && !disabled && (secondary ? styles.secondaryPressed : styles.primaryPressed),
        disabled && styles.disabled,
      ]}
      onPress={action}
      disabled={disabled}
    >
      <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...input }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textTertiary}
        style={[styles.input, focused && styles.inputFocused, input.multiline && styles.inputMultiline]}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        {...input}
      />
    </View>
  );
}

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const key = typeof error === 'string' ? error : error instanceof ApiError ? errors[error.code] : undefined;
  return (
    <View accessibilityRole="alert" style={styles.problemBanner}>
      <Text style={styles.problem}>{t(key ?? 'defaultError')}</Text>
    </View>
  );
}

export function Spinner() {
  const { t } = useTranslation();
  return (
    <ActivityIndicator accessibilityLabel={t('loading')} color={colors.primary} size="large" style={styles.spinner} />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: colors.backgroundAlt },
  content: {
    flexGrow: 1,
    padding: spacing.base,
    gap: spacing.md,
    width: '100%',
    maxWidth: 580,
    alignSelf: 'center',
  },
  heading: { color: colors.textPrimary, fontSize: 24, lineHeight: 36, fontWeight: '700' },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: spacing.xs,
  },
  copy: { color: colors.textSecondary, fontSize: 15, lineHeight: 24 },
  card: {
    padding: spacing.base,
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
  },
  pillNeutral: { backgroundColor: colors.surfaceSubtle },
  pillWarning: { backgroundColor: colors.errorLight },
  pillText: { color: colors.primary, fontSize: 12, lineHeight: 18, fontWeight: '700' },
  pillTextNeutral: { color: colors.textSecondary },
  pillTextWarning: { color: colors.error },
  button: {
    minHeight: 48,
    borderRadius: radii.button,
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primary,
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.base,
  },
  primaryPressed: { backgroundColor: colors.primaryHover, borderColor: colors.primaryHover },
  buttonText: { textAlign: 'center', color: colors.textInverse, fontSize: 15, lineHeight: 24, fontWeight: '600' },
  secondary: { backgroundColor: colors.surface, borderColor: colors.border },
  secondaryPressed: { backgroundColor: colors.surfaceSubtle, borderColor: colors.mutedWine },
  secondaryText: { color: colors.primary },
  disabled: { opacity: 0.55 },
  field: { gap: spacing.xs },
  label: { fontSize: 14, lineHeight: 22, color: colors.textPrimary, fontWeight: '600' },
  input: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.textPrimary,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.button,
    fontSize: 16,
    backgroundColor: colors.surface,
  },
  inputFocused: { borderColor: colors.primary, borderWidth: 1.5 },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  problemBanner: {
    backgroundColor: colors.errorLight,
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  problem: { color: colors.error, fontSize: 14, lineHeight: 22, fontWeight: '500' },
  spinner: { marginVertical: spacing.lg },
});

import { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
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
import { colors, motion, nativeType, radii, spacing, touchTargets } from '@caterly/ui-tokens';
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
  LOGO_TOO_LARGE: 'logoTooLarge',
  GALLERY_PHOTO_TOO_LARGE: 'galleryPhotoTooLarge',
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

export function BrandHeader({ title, subtitle, children }: PropsWithChildren<{ title: string; subtitle?: string }>) {
  return <View style={styles.masthead}>
    <View pointerEvents="none" style={styles.arch} />
    <Text accessibilityRole="header" style={styles.brandTitle}>{title}</Text>
    {subtitle && <Text style={styles.brandCopy}>{subtitle}</Text>}
    {children}
  </View>;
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

export function Card({ children, variant = 'panel' }: PropsWithChildren<{ variant?: 'panel' | 'row' | 'accent' }>) {
  return <View style={[styles.card, variant === 'row' && styles.record, variant === 'accent' && styles.accent]}>{children}</View>;
}

export function EmptyState({ children }: PropsWithChildren) {
  return <View style={styles.empty}><Copy>{children}</Copy></View>;
}

export function Amount({ children, prominent = false }: PropsWithChildren<{ prominent?: boolean }>) {
  return <Text style={[styles.amount, prominent && styles.amountProminent]}>{children}</Text>;
}

export function useReduceMotion() {
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    let active = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduce(value);
    }).catch(() => {});
    return () => { active = false; subscription.remove(); };
  }, []);
  return reduce;
}

export function Entrance({ children }: PropsWithChildren) {
  const reduce = useReduceMotion();
  const offset = useRef(new Animated.Value(0)).current;
  const played = useRef(false);
  useEffect(() => {
    if (reduce) {
      offset.stopAnimation();
      offset.setValue(0);
      return;
    }
    if (played.current) return;
    played.current = true;
    offset.setValue(9);
    const effect = Animated.timing(offset, {
      toValue: 0,
      duration: motion.enter,
      easing: Easing.bezier(0.2, 0.75, 0.25, 1),
      useNativeDriver: true,
    });
    effect.start();
    return () => effect.stop();
  }, [offset, reduce]);
  return <Animated.View style={{ transform: [{ translateY: offset }] }}>{children}</Animated.View>;
}

const pillColors = {
  brand: [colors.primaryLight, colors.primary],
  neutral: [colors.surfaceSubtle, colors.textSecondary],
  warning: [colors.warningLight, colors.warning],
  success: [colors.successLight, colors.success],
  info: [colors.infoLight, colors.info],
  danger: [colors.errorLight, colors.error],
} as const;

export function Pill({ label, tone = 'brand' }: { label: string; tone?: keyof typeof pillColors }) {
  const [backgroundColor, color] = pillColors[tone];
  return <View style={[styles.pill, { backgroundColor }]}><View style={[styles.dot, { backgroundColor: color }]} />
    <Text style={[styles.pillText, { color }]}>{label}</Text>
  </View>;
}

export function Button({
  label,
  action,
  secondary = false,
  disabled = false,
  selected,
  quiet = false,
}: {
  label: string;
  action: () => void;
  secondary?: boolean;
  disabled?: boolean;
  selected?: boolean;
  quiet?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        quiet && styles.quiet,
        pressed && !disabled && (quiet ? styles.quietPressed : secondary ? styles.secondaryPressed : styles.primaryPressed),
        disabled && styles.disabled,
      ]}
      onPress={action}
      disabled={disabled}
    >
      <Text style={[styles.buttonText, (secondary || quiet) && styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, style, onFocus, onBlur, ...input }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textTertiary}
        style={[styles.input, input.editable === false && styles.inputReadOnly, focused && styles.inputFocused, input.multiline && styles.inputMultiline, style]}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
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

export function RecordSkeleton() {
  const { t } = useTranslation();
  return (
    <View accessible accessibilityLabel={t('loading')} accessibilityState={{ busy: true }} style={styles.card}>
      <View style={[styles.skeleton, styles.skeletonTitle]} />
      <View style={styles.skeleton} />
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
  masthead: { overflow: 'hidden', backgroundColor: colors.primaryHover, padding: spacing.xl, gap: spacing.sm, borderBottomWidth: 3, borderBottomColor: colors.antiqueGold, borderTopRightRadius: 16, borderBottomRightRadius: 16, borderTopLeftRadius: 16, borderBottomLeftRadius: 16 },
  arch: { position: 'absolute', top: -54, right: -44, width: 180, height: 220, borderRadius: 90, borderWidth: 1, borderColor: '#81535A' },
  brandTitle: { fontSize: 30, lineHeight: 40, fontWeight: '700', color: colors.ivory },
  brandCopy: { ...nativeType.body, color: colors.ivory },
  heading: { color: colors.primaryHover, ...nativeType.title, fontSize: 28, lineHeight: 38, fontWeight: '700' },
  sectionTitle: { color: colors.primaryHover, ...nativeType.section, fontWeight: '600', marginTop: spacing.sm },
  copy: { color: colors.textSecondary, ...nativeType.body },
  card: {
    padding: spacing.base,
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  record: { paddingHorizontal: spacing.base, borderLeftWidth: 3, borderLeftColor: colors.antiqueGold, borderRadius: radii.sm },
  accent: { backgroundColor: colors.ivory, borderWidth: 0, borderLeftWidth: 3, borderLeftColor: colors.primary },
  empty: { borderStyle: 'dashed', padding: spacing.lg, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, backgroundColor: colors.surfaceSubtle },
  dot: { width: 6, height: 6, borderRadius: 3 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.sm },
  pillText: { flexShrink: 1, ...nativeType.caption, fontWeight: '600' },
  amount: { color: colors.textPrimary, ...nativeType.body, fontWeight: '700', fontVariant: ['tabular-nums'] },
  amountProminent: { color: colors.primary, fontSize: 28, lineHeight: 37 },
  button: {
    minHeight: touchTargets.comfortable,
    maxWidth: '100%',
    borderRadius: radii.button,
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primary,
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.base,
  },
  primaryPressed: { transform: [{scale: 0.986}], backgroundColor: colors.primaryHover, borderColor: colors.primaryHover },
  buttonText: { textAlign: 'center', color: colors.textInverse, fontSize: 15, lineHeight: 24, fontWeight: '600' },
  secondary: { backgroundColor: colors.surface, borderColor: colors.borderStrong },
  quiet: { backgroundColor: 'transparent', borderColor: 'transparent', paddingHorizontal: spacing.sm },
  quietPressed: { backgroundColor: colors.primaryLight },
  secondaryPressed: { backgroundColor: colors.surfaceSubtle, borderColor: colors.mutedWine },
  secondaryText: { color: colors.primary },
  disabled: { opacity: 0.55 },
  field: { gap: spacing.xs },
  label: { fontSize: 14, lineHeight: 22, color: colors.textPrimary, fontWeight: '600' },
  input: {
    minHeight: touchTargets.comfortable,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.textPrimary,
    borderColor: colors.borderStrong,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.button,
    fontSize: 16,
    backgroundColor: colors.surface,
  },
  inputFocused: { borderColor: colors.primary, borderWidth: 2 },
  inputReadOnly: { backgroundColor: colors.surfaceSubtle },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  problemBanner: {
    backgroundColor: colors.errorLight,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  problem: { color: colors.error, fontSize: 14, lineHeight: 22, fontWeight: '500' },
  skeleton: { height: 12, borderRadius: radii.sm, backgroundColor: colors.border, width: '70%' },
  skeletonTitle: { height: 18, width: '42%' },
  spinner: { marginVertical: spacing.lg },
});

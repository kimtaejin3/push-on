import React, {useCallback, useEffect, useState} from 'react';
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {ProgressBar} from '../components/features/achievements/ProgressBar';
import {Button} from '../components/ui/Button';
import {Card} from '../components/ui/Card';
import {Icon} from '../components/ui/Icon';
import {Pressable} from '../components/ui/Pressable';
import {ScreenHeader} from '../components/ui/ScreenHeader';
import {Text} from '../components/ui/Text';
import {ErrorState} from '../components/ui/feedback/ErrorState';
import {Skeleton} from '../components/ui/feedback/Skeleton';
import {useToast} from '../components/ui/feedback/ToastProvider';
import {
  CONTACT_MAX_LENGTH,
  formatEventPeriodKST,
  formatEventRules,
  getEntryStatusLabel,
  getEventParticipation,
  mapEventEntryError,
  missionUnit,
  validateEventContact,
  type AppEvent,
  type EventEntryStatus,
} from '../domain/event';
import {useNow} from '../hooks/useNow';
import {useSession} from '../hooks/useSession';
import type {AppStackParamList} from '../navigations/AppNavigation';
import {
  fetchEventById,
  fetchEventStatus,
  submitEventEntry,
} from '../remote/events';
import {isGuestUser} from '../remote/guest';
import {queryKeys} from '../tanstack-query/queryKeys';
import {color, fontFamilyFor, layout, radius, space} from '../theme';

const FIVE_MINUTES = 5 * 60 * 1000;

const ENTRY_DESCRIPTION: Record<EventEntryStatus, string> = {
  pending: '응모가 접수됐어요. 확인이 끝나면 여기에서 상태를 알려드릴게요.',
  verified: '참여 기록 확인이 끝났어요. 기프티콘 발송을 조금만 기다려 주세요.',
  sent: '입력하신 연락처로 기프티콘 발송을 완료했어요.',
  rejected: '참여 조건 확인 결과 지급 대상에서 제외됐어요.',
};

function EventDetailScreen(): React.JSX.Element {
  const navigation = useNavigation();
  const {params} = useRoute<RouteProp<AppStackParamList, 'EventDetail'>>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const toast = useToast();
  const {user} = useSession();
  const isGuest = isGuestUser(user);
  const {now, refresh: refreshNow} = useNow();

  const [imageFailed, setImageFailed] = useState(false);
  const [showEntryForm, setShowEntryForm] = useState(false);
  const [contact, setContact] = useState('');
  const [contactFocused, setContactFocused] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const eventQuery = useQuery({
    queryKey: queryKeys.events.detail(params.eventId),
    queryFn: () => fetchEventById(params.eventId),
    initialData: () => {
      const cached = queryClient.getQueryData<AppEvent | null>(
        queryKeys.events.active,
      );
      return cached && cached.id === params.eventId ? cached : undefined;
    },
    staleTime: FIVE_MINUTES,
  });

  const statusQuery = useQuery({
    queryKey: queryKeys.events.status(params.eventId, user?.id ?? '', isGuest),
    queryFn: () => fetchEventStatus(params.eventId),
    enabled: !!user && !isGuest,
  });

  const {refetch: refetchStatus} = statusQuery;
  // 운동 후 돌아왔을 때 진행도를 즉시 반영하도록 화면 포커스마다 상태를 다시 조회한다
  useFocusEffect(
    useCallback(() => {
      refreshNow();
      if (user && !isGuest) {
        refetchStatus();
      }
    }, [refreshNow, user, isGuest, refetchStatus]),
  );

  const event = eventQuery.data ?? null;
  const status = statusQuery.data ?? null;

  useEffect(() => {
    setImageFailed(false);
  }, [event?.image_url]);

  const handleSubmitEntry = async () => {
    if (!event || submitting || !agreed) {
      return;
    }
    const validation = validateEventContact(contact);
    if (validation) {
      setSubmitError(validation);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      await submitEventEntry(event.id, contact);
      setShowEntryForm(false);
      setContact('');
      setAgreed(false);
      await Promise.all([
        queryClient.invalidateQueries({queryKey: queryKeys.events.all}),
        refetchStatus(),
      ]);
      toast.show('응모가 완료됐어요');
    } catch (error) {
      setSubmitError(mapEventEntryError(error));
      const code = (error as {code?: string} | null)?.code;
      if (code === '23505') {
        setShowEntryForm(false);
        await Promise.all([
          queryClient.invalidateQueries({queryKey: queryKeys.events.all}),
          refetchStatus(),
        ]);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const renderParticipationCard = (
    currentEvent: AppEvent,
    participation: ReturnType<typeof getEventParticipation>,
  ) => {
    const unit = missionUnit(currentEvent.mission_type);
    const progress = status?.progress ?? 0;
    const target = status?.target ?? currentEvent.mission_target;
    const ratio = target > 0 ? progress / target : 0;

    if (!isGuest && statusQuery.isPending && !status) {
      return (
        <Card>
          <Skeleton width={120} height={20} />
          <Skeleton width="fill" height={12} radius={radius.pill} />
          <Skeleton width={180} height={16} />
        </Card>
      );
    }

    if (!isGuest && statusQuery.isError && !status) {
      return (
        <ErrorState
          title="참여 상태를 불러오지 못했어요"
          actionLabel="다시 시도"
          onAction={() => refetchStatus()}
        />
      );
    }

    if (participation === 'guest') {
      return (
        <Card style={styles.highlightCard}>
          <View style={styles.statusHeader}>
            <Icon name="lock" size={18} color="active" />
            <Text weight={800}>로그인이 필요해요</Text>
          </View>
          <Text variant="label" color="textMuted" style={styles.cardBody}>
            로그인하면 참여할 수 있어요. 운동 기록은 계정별로 계산돼요.
          </Text>
          <Button
            variant="primary"
            title="로그인하고 참여하기"
            onPress={() => navigation.navigate('Login')}
          />
        </Card>
      );
    }

    if (participation === 'upcoming') {
      return (
        <Card>
          <View style={styles.statusHeader}>
            <Icon name="calendar-days" size={18} color="active" />
            <Text weight={800}>곧 시작해요</Text>
          </View>
          <Text variant="label" color="textMuted" style={styles.cardBody}>
            {formatEventPeriodKST(currentEvent.start_at, currentEvent.end_at)}{' '}
            동안 운동 기록이 자동으로 집계돼요.
          </Text>
        </Card>
      );
    }

    if (participation === 'in_progress') {
      const remaining = Math.max(0, target - progress);
      return (
        <Card style={styles.highlightCard}>
          <View style={styles.progressHeader}>
            <View style={styles.statusHeader}>
              <Icon name="target" size={18} color="active" />
              <Text weight={800}>미션 참여 중</Text>
            </View>
            <Text weight={800} color="active">
              {progress.toLocaleString()} / {target.toLocaleString()}
              {unit}
            </Text>
          </View>
          <ProgressBar progress={ratio} height={12} />
          <Text variant="caption" color="textMuted">
            목표까지 {remaining.toLocaleString()}
            {unit} 남았어요. 평소처럼 운동하면 자동으로 채워져요.
          </Text>
        </Card>
      );
    }

    if (participation === 'achieved') {
      return (
        <Card style={styles.achievedCard}>
          <View style={styles.progressHeader}>
            <View style={styles.statusHeader}>
              <Icon name="sparkles" size={18} color="record" />
              <Text weight={800} color="record">
                미션 달성!
              </Text>
            </View>
            <Text weight={800} color="record">
              {progress.toLocaleString()} / {target.toLocaleString()}
              {unit}
            </Text>
          </View>
          <ProgressBar progress={1} height={12} tone="record" />
          <Text variant="label" color="textMuted" style={styles.cardBody}>
            목표를 달성했어요. 아래 버튼을 눌러 기프티콘 응모를 완료해 주세요.
          </Text>
          {!showEntryForm ? (
            <Button
              variant="primary"
              title="응모하기"
              onPress={() => {
                setSubmitError(null);
                setShowEntryForm(true);
              }}
            />
          ) : null}
        </Card>
      );
    }

    if (participation === 'entered' || participation === 'ended_entered') {
      const entryStatus: EventEntryStatus = status?.entry_status ?? 'pending';
      const isRejected = entryStatus === 'rejected';
      return (
        <Card style={isRejected ? styles.mutedCard : styles.highlightCard}>
          <View style={styles.statusHeader}>
            <Icon
              name={isRejected ? 'info' : 'circle-check'}
              size={18}
              color={isRejected ? 'alert' : 'active'}
            />
            <Text weight={800} color={isRejected ? 'alert' : 'text'}>
              {getEntryStatusLabel(entryStatus)}
            </Text>
          </View>
          <Text variant="label" color="textMuted" style={styles.cardBody}>
            {ENTRY_DESCRIPTION[entryStatus]}
          </Text>
          {status ? (
            <View style={styles.finalProgress}>
              <ProgressBar
                progress={ratio}
                height={8}
                tone={isRejected ? 'quiet' : 'active'}
                animate={false}
              />
              <Text variant="caption" color="textMuted">
                참여 기록 {progress.toLocaleString()} /{' '}
                {target.toLocaleString()}
                {unit}
              </Text>
            </View>
          ) : null}
        </Card>
      );
    }

    if (participation === 'ended_entry_closed') {
      return (
        <Card style={styles.mutedCard}>
          <View style={styles.statusHeader}>
            <Icon name="info" size={18} color="textMuted" />
            <Text weight={800}>응모 기간이 끝났어요</Text>
          </View>
          <Text variant="label" color="textMuted" style={styles.cardBody}>
            미션은 달성했지만 응모 기간이 마감됐어요. 다음 이벤트에서 다시
            만나요.
          </Text>
          {status ? (
            <Text variant="caption" color="textMuted">
              최종 기록 {progress.toLocaleString()} / {target.toLocaleString()}
              {unit}
            </Text>
          ) : null}
        </Card>
      );
    }

    return (
      <Card style={styles.mutedCard}>
        <View style={styles.statusHeader}>
          <Icon name="info" size={18} color="textMuted" />
          <Text weight={800}>이벤트가 종료됐어요</Text>
        </View>
        {!isGuest && status ? (
          <View style={styles.finalProgress}>
            <ProgressBar
              progress={ratio}
              height={10}
              tone="quiet"
              animate={false}
            />
            <Text variant="caption" color="textMuted">
              최종 기록 {progress.toLocaleString()} / {target.toLocaleString()}
              {unit}
            </Text>
          </View>
        ) : (
          <Text variant="label" color="textMuted" style={styles.cardBody}>
            다음 이벤트가 열리면 홈에서 다시 알려드릴게요.
          </Text>
        )}
      </Card>
    );
  };

  const renderEntryForm = (
    participation: ReturnType<typeof getEventParticipation>,
  ) => {
    if (!showEntryForm || !event || participation !== 'achieved') {
      return null;
    }
    const trimmedLength = contact.trim().length;
    const isOverLimit = trimmedLength > CONTACT_MAX_LENGTH;

    return (
      <Card style={styles.entryCard}>
        <View style={styles.entryHeader}>
          <Text variant="headline" weight={800}>
            이벤트 응모
          </Text>
          <Pressable
            trackName="이벤트 응모 폼 닫기"
            accessibilityRole="button"
            accessibilityLabel="닫기"
            hitSlop={12}
            onPress={() => setShowEntryForm(false)}
            style={({pressed}) => pressed && styles.pressed}>
            <Icon name="x" size={20} color="textMuted" />
          </Pressable>
        </View>

        <View style={styles.field}>
          <Text variant="label" color="textMuted">
            기프티콘 받을 연락처
          </Text>
          <View
            style={[
              styles.inputBox,
              contactFocused && styles.inputFocused,
              (!!submitError || isOverLimit) && styles.inputError,
              submitting && styles.disabled,
            ]}>
            <TextInput
              accessibilityLabel="기프티콘 받을 연락처"
              style={styles.input}
              value={contact}
              onChangeText={value => {
                setContact(value);
                if (submitError) {
                  setSubmitError(null);
                }
              }}
              onFocus={() => setContactFocused(true)}
              onBlur={() => setContactFocused(false)}
              editable={!submitting}
              placeholder="휴대폰 번호 또는 카카오톡 ID"
              placeholderTextColor={color.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text
              variant="caption"
              color={isOverLimit ? 'alert' : 'textMuted'}>
              {trimmedLength}/{CONTACT_MAX_LENGTH}
            </Text>
          </View>
        </View>

        <Pressable
          trackName="이벤트 연락처 수집 동의"
          accessibilityRole="checkbox"
          accessibilityState={{checked: agreed}}
          onPress={() => setAgreed(prev => !prev)}
          style={({pressed}) => [styles.consentRow, pressed && styles.pressed]}>
          <View style={[styles.checkbox, agreed && styles.checkboxChecked]}>
            {agreed ? <Icon name="check" size={14} color="onBrand" /> : null}
          </View>
          <Text variant="caption" color="text" style={styles.consentText}>
            [필수] 기프티콘 발송을 위해 연락처를 수집·이용하는 데 동의합니다.
            발송이 끝나면 바로 삭제합니다.
          </Text>
        </Pressable>

        {submitError ? (
          <View accessibilityLiveRegion="polite" style={styles.errorRow}>
            <Icon name="info" size={14} color="alert" />
            <Text variant="caption" color="alert" style={styles.errorCopy}>
              {submitError}
            </Text>
          </View>
        ) : null}

        <Button
          variant="primary"
          title={submitting ? '제출 중…' : '응모 제출하기'}
          loading={submitting}
          disabled={!agreed || submitting}
          onPress={handleSubmitEntry}
        />
      </Card>
    );
  };

  const renderContent = () => {
    if (!event && eventQuery.isPending) {
      return (
        <View style={styles.loading}>
          <Skeleton width="fill" height={124} radius={radius.l} />
          <Skeleton width={220} height={28} />
          <Skeleton width={160} height={18} />
          <Skeleton width="fill" height={130} radius={radius.l} />
        </View>
      );
    }

    if (!event) {
      return (
        <ErrorState
          title="이벤트 정보를 불러오지 못했어요"
          message="잠시 뒤 다시 시도해 주세요."
          actionLabel="다시 시도"
          onAction={() => eventQuery.refetch()}
        />
      );
    }

    const period = formatEventPeriodKST(event.start_at, event.end_at);
    const rulesText = formatEventRules(event.rules);
    const participation = getEventParticipation({
      event,
      status,
      isGuest,
      now,
    });

    return (
      <>
        {event.image_url && !imageFailed ? (
          <View style={styles.heroImageWrap}>
            <Image
              source={{uri: event.image_url}}
              resizeMode="cover"
              style={styles.heroImage}
              onError={() => setImageFailed(true)}
            />
          </View>
        ) : null}

        <View style={styles.headerSection}>
          <Text variant="title">{event.title}</Text>
          {event.subtitle ? (
            <Text variant="body" color="textMuted">
              {event.subtitle}
            </Text>
          ) : null}
          {period ? (
            <View style={styles.metaRow}>
              <Icon name="calendar-days" size={16} color="active" />
              <Text variant="label" color="textMuted">
                {period}
              </Text>
            </View>
          ) : null}
          {event.prize_text ? (
            <View style={styles.metaRow}>
              <Icon name="award" size={16} color="record" />
              <Text variant="label" color="record" style={styles.metaCopy}>
                {event.prize_text}
                {event.winner_count ? ` (최대 ${event.winner_count}명)` : ''}
              </Text>
            </View>
          ) : null}
        </View>

        {event.body ? (
          <Text variant="body" style={styles.bodyText}>
            {event.body}
          </Text>
        ) : null}

        {renderParticipationCard(event, participation)}
        {renderEntryForm(participation)}

        <View style={styles.rulesSection}>
          <Text variant="label" weight={800} color="textMuted">
            이벤트 규정
          </Text>
          <View style={styles.rulesBox}>
            <Text variant="caption" color="textMuted" style={styles.rulesText}>
              {rulesText}
            </Text>
          </View>
        </View>
      </>
    );
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <ScreenHeader title="이벤트" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            {paddingBottom: Math.max(space[48], insets.bottom + space[24])},
          ]}>
          {renderContent()}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: color.bg},
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: space[8],
    gap: space[20],
  },
  loading: {gap: space[16]},
  heroImageWrap: {
    width: '100%',
    aspectRatio: 3,
    borderRadius: radius.l,
    overflow: 'hidden',
    backgroundColor: color.surface,
  },
  heroImage: {width: '100%', height: '100%'},
  headerSection: {gap: space[8]},
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
  },
  metaCopy: {flex: 1},
  bodyText: {lineHeight: 24},
  highlightCard: {
    borderWidth: 1,
    borderColor: color.activeLine,
  },
  achievedCard: {
    borderWidth: 1,
    borderColor: `${color.record}66`,
  },
  mutedCard: {
    borderWidth: 1,
    borderColor: color.border,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[8],
  },
  cardBody: {lineHeight: 21},
  finalProgress: {gap: space[8]},
  entryCard: {
    borderWidth: 1,
    borderColor: color.activeFill,
    gap: space[16],
  },
  entryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  field: {gap: space[8]},
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[16],
    borderRadius: radius.m,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.border,
  },
  inputFocused: {borderColor: color.active},
  inputError: {borderColor: color.alert},
  disabled: {opacity: 0.5},
  input: {
    flex: 1,
    minHeight: 50,
    color: color.text,
    fontSize: 15,
    fontFamily: fontFamilyFor(
      'ko',
      600,
      Platform.OS === 'ios' ? 'ios' : 'android',
    ),
    paddingVertical: space[12],
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[12],
    paddingVertical: space[4],
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: color.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: color.activeFill,
    borderColor: color.activeFill,
  },
  consentText: {flex: 1, lineHeight: 20},
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
  },
  errorCopy: {flex: 1},
  pressed: {opacity: 0.7},
  rulesSection: {gap: space[8], marginTop: space[4]},
  rulesBox: {
    backgroundColor: color.surface,
    borderRadius: radius.m,
    padding: space[16],
  },
  rulesText: {lineHeight: 20},
});

export default EventDetailScreen;

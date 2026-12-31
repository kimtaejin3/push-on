import React, {useCallback, useEffect, useState} from 'react';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {useQuery} from '@tanstack/react-query';
import {Image, StyleSheet, View} from 'react-native';
import Svg, {Defs, LinearGradient, Rect, Stop} from 'react-native-svg';
import {
  getEntryStatusLabel,
  getEventParticipation,
  missionUnit,
  type EventParticipation,
} from '../../../domain/event';
import {useSession} from '../../../hooks/useSession';
import {fetchActiveEvent, fetchEventStatus} from '../../../remote/events';
import {isGuestUser} from '../../../remote/guest';
import {queryKeys} from '../../../tanstack-query/queryKeys';
import {color, radius, space} from '../../../theme';
import {Icon} from '../../ui/Icon';
import {Pressable} from '../../ui/Pressable';
import {Text} from '../../ui/Text';

interface EventBannerProps {
  now?: Date;
}

const FIVE_MINUTES = 5 * 60 * 1000;

/**
 * 홈 상단 이벤트 배너.
 * 로딩 중이거나 활성 이벤트가 없으면 아무것도 그리지 않아 홈 레이아웃에 빈 자리를 남기지 않는다.
 */
export function EventBanner({now}: EventBannerProps) {
  const navigation = useNavigation();
  const {user} = useSession();
  const isGuest = isGuestUser(user);
  const [imageFailed, setImageFailed] = useState(false);

  const eventQuery = useQuery({
    queryKey: queryKeys.events.active,
    queryFn: fetchActiveEvent,
    staleTime: FIVE_MINUTES,
    networkMode: 'always',
    retry: false,
  });

  const event = eventQuery.data ?? null;

  useEffect(() => {
    setImageFailed(false);
  }, [event?.image_url]);

  const statusQuery = useQuery({
    queryKey: queryKeys.events.status(event?.id ?? '', user?.id ?? '', isGuest),
    queryFn: () => fetchEventStatus(event!.id),
    enabled: !!event && !!user && !isGuest,
    staleTime: 60 * 1000,
    retry: false,
  });

  const {refetch: refetchStatus} = statusQuery;
  useFocusEffect(
    useCallback(() => {
      if (event && user && !isGuest) {
        refetchStatus();
      }
    }, [event, user, isGuest, refetchStatus]),
  );

  if (eventQuery.isPending || !event) {
    return null;
  }

  const status = statusQuery.data ?? null;
  const participation = getEventParticipation({
    event,
    status,
    isGuest,
    now,
  });

  const unit = missionUnit(event.mission_type);
  const progress = status?.progress ?? 0;
  const target = status?.target ?? event.mission_target;
  const hasImage = !!event.image_url && !imageFailed;

  const badge = resolveBadge({
    participation,
    statusLoaded: !!status,
    progress,
    target,
    unit,
    entryStatus: status?.entry_status,
  });

  return (
    <Pressable
      trackName="홈 이벤트 배너"
      accessibilityRole="button"
      accessibilityLabel={`${event.title}${event.subtitle ? `, ${event.subtitle}` : ''}`}
      onPress={() => navigation.navigate('EventDetail', {eventId: event.id})}
      style={({pressed}) => [
        styles.card,
        !hasImage && styles.fallbackCard,
        pressed && styles.pressed,
      ]}>
      {hasImage && (
        <>
          <Image
            source={{uri: event.image_url!}}
            resizeMode="cover"
            style={StyleSheet.absoluteFill}
            onError={() => setImageFailed(true)}
          />
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient
                  id="event-banner-scrim"
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="0">
                  <Stop offset="0" stopColor="#0B0D10" stopOpacity="0.9" />
                  <Stop offset="0.6" stopColor="#0B0D10" stopOpacity="0.62" />
                  <Stop offset="1" stopColor="#0B0D10" stopOpacity="0.08" />
                </LinearGradient>
              </Defs>
              <Rect
                x="0"
                y="0"
                width="100%"
                height="100%"
                fill="url(#event-banner-scrim)"
              />
            </Svg>
          </View>
        </>
      )}

      <View style={[styles.content, hasImage && styles.contentOnImage]}>
        {badge ? (
          <View style={styles.badgeRow}>
            <View
              style={[
                styles.badge,
                badge.tone === 'record' && styles.badgeRecord,
                badge.tone === 'muted' && styles.badgeMuted,
              ]}>
              <Text
                variant="caption"
                weight={800}
                color={
                  badge.tone === 'record'
                    ? 'record'
                    : badge.tone === 'muted'
                    ? 'textMuted'
                    : 'active'
                }
                style={styles.badgeText}
                numberOfLines={1}>
                {badge.label}
              </Text>
            </View>
            {badge.progressText ? (
              <Text
                variant="caption"
                weight={800}
                color="text"
                style={styles.progressText}
                numberOfLines={1}>
                {badge.progressText}
              </Text>
            ) : null}
          </View>
        ) : null}

        <Text
          weight={800}
          style={styles.title}
          numberOfLines={1}>
          {event.title}
        </Text>

        {event.subtitle ? (
          <Text
            variant="caption"
            color="textMuted"
            style={hasImage ? styles.subtitleOnImage : undefined}
            numberOfLines={1}>
            {event.subtitle}
          </Text>
        ) : null}

        {participation === 'guest' ? (
          <View style={styles.guestCta}>
            <Text variant="caption" weight={700} color="active">
              로그인하고 참여하기
            </Text>
            <Icon name="chevron-right" size={14} color="active" />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

interface BannerBadge {
  label: string;
  progressText?: string;
  tone: 'active' | 'record' | 'muted';
}

function resolveBadge({
  participation,
  statusLoaded,
  progress,
  target,
  unit,
  entryStatus,
}: {
  participation: EventParticipation;
  statusLoaded: boolean;
  progress: number;
  target: number;
  unit: string;
  entryStatus: 'pending' | 'verified' | 'rejected' | 'sent' | null | undefined;
}): BannerBadge | null {
  switch (participation) {
    case 'guest':
    case 'upcoming':
      return null;
    case 'in_progress':
      return {
        label: '미션 참여 중',
        progressText: statusLoaded
          ? `${progress.toLocaleString()}/${target.toLocaleString()}${unit}`
          : undefined,
        tone: 'active',
      };
    case 'achieved':
      return {label: '미션 달성! 응모하기', tone: 'record'};
    case 'entered':
    case 'ended_entered':
      return {label: getEntryStatusLabel(entryStatus), tone: 'active'};
    case 'ended_not_achieved':
    case 'ended_entry_closed':
      return {label: '이벤트 종료', tone: 'muted'};
  }
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    aspectRatio: 3,
    minHeight: 112,
    borderRadius: radius.l,
    overflow: 'hidden',
    justifyContent: 'center',
    backgroundColor: color.surface,
  },
  fallbackCard: {
    borderWidth: 1,
    borderColor: color.activeFill,
  },
  pressed: {opacity: 0.85},
  content: {
    paddingHorizontal: space[16],
    paddingVertical: space[12],
    gap: 3,
  },
  contentOnImage: {
    maxWidth: '74%',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    marginBottom: 2,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: space[8],
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: color.activeTint,
  },
  badgeRecord: {
    backgroundColor: `${color.record}26`,
  },
  badgeMuted: {
    backgroundColor: color.surface2,
  },
  badgeText: {fontSize: 12, lineHeight: 16},
  progressText: {fontSize: 12, lineHeight: 16},
  title: {fontSize: 17, lineHeight: 22},
  subtitleOnImage: {color: '#D5D9E0'},
  guestCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
});

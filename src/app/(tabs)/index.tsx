import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { listBodyMetrics } from '../../db/body';
import type { Db } from '../../db/db';
import { listEquipment } from '../../db/equipment';
import { getActivePlan, getNextPlanDay } from '../../db/plans';
import { getLatestReport } from '../../db/reports';
import { getActiveClock, startSessionFromPlanDay } from '../../db/sessions';
import { getProfile, getSavedWatch, getSetting } from '../../db/settings';
import { getMuscleSetRows, getSessionStartTimes } from '../../db/stats';
import { DAY_MS } from '../../domain/analysis';
import { elapsedMs } from '../../domain/sessionClock';
import type { TrendStatus } from '../../domain/types';
import { FOCUSES, suggestFocus } from '../../domain/workout';
import { formatDate, formatDuration, formatTime, relativeDay } from '../../lib/dates';
import { useAction, useFocusQuery } from '../../lib/hooks';
import { askForNotifications } from '../../lib/notify';
import { getApiKey } from '../../lib/secure';
import { useStore } from '../../lib/store';
import { refreshLive } from '../../live/engine';
import { liveStore } from '../../live/store';
import { Button, ErrorBox, Group, ListRow, Loading, Row, Screen, SectionTitle, Small, StatusBadge } from '../../ui/components';
import { BodyFigure } from '../../ui/Pictures';
import { Display, Text } from '../../ui/Text';
import { colors, radius } from '../../ui/theme';
import { watchStore } from '../../watch/manager';

async function loadHome(db: Db) {
  const now = Date.now();
  const [profile, hasProfile, equipment, plan, active, body, report, apiKey, starts, muscleRows, savedWatch] = await Promise.all([
    getProfile(db),
    getSetting<object>(db, 'profile'),
    listEquipment(db),
    getActivePlan(db),
    getActiveClock(db),
    listBodyMetrics(db),
    getLatestReport(db, 'coach'),
    getApiKey(),
    getSessionStartTimes(db, 0),
    getMuscleSetRows(db, now - 14 * DAY_MS),
    getSavedWatch(db),
  ]);
  const nextDay = plan ? await getNextPlanDay(db, plan) : null;
  return {
    now,
    profile,
    hasProfile: !!hasProfile,
    hasEquipment: equipment.length > 0,
    plan,
    nextDay,
    active,
    weight: body.length ? body[body.length - 1] : null,
    report,
    hasKey: !!apiKey,
    starts,
    suggestion: suggestFocus(muscleRows, now),
    savedWatch,
  };
}

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** The last seven days; a day with a workout is a loaded plate. */
function Week({ starts, now, goal }: { starts: number[]; now: number; goal: number }) {
  const days = Array.from({ length: 7 }, (_, i) => new Date(now - (6 - i) * DAY_MS));
  const trained = new Set(starts.filter((s) => s > now - 8 * DAY_MS).map((s) => new Date(s).toDateString()));
  const done = days.filter((d) => trained.has(d.toDateString())).length;
  return (
    <Group style={{ padding: 16, gap: 14 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 16, fontWeight: '600' }}>Last 7 days</Text>
        <Small>
          {done} of {goal} workouts
        </Small>
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        {days.map((d) => {
          const on = trained.has(d.toDateString());
          const today = d.toDateString() === new Date(now).toDateString();
          return (
            <View key={d.toISOString()} style={{ alignItems: 'center', gap: 6 }}>
              <View
                accessibilityLabel={`${formatDate(d.getTime())}: ${on ? 'trained' : 'no workout'}`}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: on ? colors.text : 'transparent',
                  borderWidth: 2,
                  borderColor: on ? colors.text : today ? colors.work : colors.border,
                }}
              >
                {on ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.surface }} /> : null}
              </View>
              <Text style={{ fontSize: 13, color: today ? colors.text : colors.textFaint, fontWeight: today ? '700' : '400' }}>{DAY_LETTERS[d.getDay()]}</Text>
            </View>
          );
        })}
      </Row>
    </Group>
  );
}

function ClosedNotice() {
  const { closed } = useStore(liveStore);
  if (closed.length === 0) return null;
  return (
    <Group>
      {closed.map((c, i) => (
        <ListRow
          key={c.id}
          first={i === 0}
          left={<Ionicons name={c.removed ? 'trash-outline' : 'checkmark-circle'} size={22} color={c.removed ? colors.textFaint : colors.good} />}
          title={c.removed ? `“${c.name}” was empty, so it was removed` : `“${c.name}” ended by itself`}
          detail={
            c.removed
              ? 'It was left open without any set.'
              : `You did not press Finish. Saved until your last set at ${formatTime(c.endedAt)}: ${formatDuration(c.endedAt - c.startedAt)}, ${c.setCount} sets.`
          }
          onPress={c.removed ? undefined : () => router.push(`/workout/${c.id}`)}
        />
      ))}
      <Pressable accessibilityRole="button" onPress={() => liveStore.set({ closed: [] })} style={{ padding: 12, alignItems: 'center' }}>
        <Text style={{ fontWeight: '600' }}>OK</Text>
      </Pressable>
    </Group>
  );
}

export default function HomeScreen() {
  const { data, error, loading, reload, db } = useFocusQuery(loadHome);
  const live = useStore(liveStore);
  const watch = useStore(watchStore);
  const action = useAction();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, []);
  // The engine may have ended a forgotten workout after this screen loaded.
  useEffect(() => {
    void reload();
  }, [live.sessionId, live.closed.length, reload]);

  if (!data) return <Screen bottomInset={false}>{error ? <ErrorBox message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const { profile, plan, nextDay, active, weight, report, starts, suggestion, savedWatch } = data;

  const steps = [
    { done: data.hasEquipment, title: 'Choose the machines in your gym', onPress: () => router.push('/catalog') },
    { done: data.hasProfile, title: 'Set your goal and training days', onPress: () => router.push('/profile') },
    { done: data.hasKey, title: 'Add your OpenRouter key for the AI coach', onPress: () => router.push('/ai') },
  ].filter((s) => !s.done);

  const focus = suggestion ? FOCUSES.find((f) => f.key === suggestion.key) : null;
  const startPlanDay = () =>
    action.run(async () => {
      if (!nextDay) return;
      const id = await startSessionFromPlanDay(db, nextDay);
      await askForNotifications();
      await refreshLive(db);
      router.push(`/workout/${id}`);
    });

  return (
    <Screen bottomInset={false} refreshing={loading} onRefresh={reload}>
      <ClosedNotice />

      <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden', minHeight: 236 }}>
        <BodyFigure of={active ? 'full-body' : (focus?.key ?? 'upper')} size={228} style={{ position: 'absolute', right: -52, bottom: 0 }} />
        <View style={{ padding: 20, width: '56%', gap: 6 }}>
          <View style={{ gap: 6 }}>
            <Text style={{ color: colors.textDim, fontSize: 15 }}>{active ? 'Workout in progress' : formatDate(now)}</Text>
            <Display size={36}>{active ? active.name : focus ? `${focus.label} today?` : profile.name ? `Ready, ${profile.name}?` : 'Ready to train?'}</Display>
            <Text style={{ color: colors.textDim, fontSize: 15, lineHeight: 21 }}>
              {active
                ? `${formatDuration(elapsedMs(active, now))}, ${active.setCount} sets`
                : focus
                  ? suggestion?.restDays === null
                    ? 'Not trained in the last two weeks.'
                    : suggestion?.restDays === 0
                      ? 'Everything was trained today.'
                      : `${suggestion?.restDays} ${suggestion?.restDays === 1 ? 'day' : 'days'} of rest`
                  : 'Pick what to train and get a workout for your gym.'}
            </Text>
          </View>
        </View>
      </View>
      {active ? (
        <Button title="Continue workout" icon="play" variant="work" onPress={() => router.push(`/workout/${active.id}`)} />
      ) : (
        <>
          <Button
            title={focus ? `Start ${focus.label.toLowerCase()}` : 'Start workout'}
            icon="play"
            variant="work"
            onPress={() => router.push(focus ? { pathname: '/start', params: { focus: focus.key } } : '/start')}
          />
          <Row>
            {focus ? <Button title="Something else" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/start')} /> : null}
            {plan && nextDay ? <Button title={`Plan: ${nextDay.name}`} variant="secondary" style={{ flex: 1 }} onPress={startPlanDay} loading={action.busy} /> : null}
          </Row>
        </>
      )}
      {action.error ? <ErrorBox message={action.error} /> : null}

      {steps.length ? (
        <>
          <SectionTitle title="Finish setting up" />
          <Group>
            {steps.map((s, i) => (
              <ListRow key={s.title} first={i === 0} title={s.title} onPress={s.onPress} />
            ))}
          </Group>
        </>
      ) : null}

      <Week starts={starts} now={now} goal={profile.daysPerWeek} />

      <Group>
        <ListRow
          first
          left={<Ionicons name="heart" size={22} color={watch.bpm ? colors.work : colors.textFaint} />}
          title={savedWatch ? savedWatch.name : 'Connect your watch'}
          detail={savedWatch ? (watch.bpm ? 'Pulse is live' : 'Connects by itself when you start a workout') : 'Follow your pulse and know when to rest or go lighter'}
          right={watch.bpm ? <Display size={26}>{watch.bpm}</Display> : undefined}
          onPress={() => router.push('/watch')}
        />
        <ListRow
          left={<Ionicons name="scale-outline" size={22} color={colors.textDim} />}
          title="Body weight"
          detail={weight ? relativeDay(new Date(`${weight.date}T12:00:00`).getTime(), now) : 'Not logged yet'}
          right={weight ? <Display size={24}>{`${weight.weight} kg`}</Display> : undefined}
          onPress={() => router.push('/body')}
        />
        <ListRow
          left={<Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.textDim} />}
          title="AI coach"
          detail={report ? `Last review: ${relativeDay(report.createdAt, now).toLowerCase()}` : 'A review of your progress after a few workouts'}
          right={report?.status ? <StatusBadge status={report.status as TrendStatus} /> : undefined}
          onPress={() => router.push('/report')}
        />
      </Group>
    </Screen>
  );
}

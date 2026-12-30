import { useEffect, useState } from 'react';
import { AppState, Linking, Switch, View } from 'react-native';
import type { Db } from '../db/db';
import { getNotificationPrefs, saveNotificationPrefs } from '../db/settings';
import type { NotificationPrefs } from '../domain/reminders';
import { useAction, useFocusQuery } from '../lib/hooks';
import { askForNotifications, notificationsAllowed, notify } from '../lib/notify';
import { applyNotificationPrefs } from '../live/engine';
import { Button, Card, Chip, ErrorBox, Group, ListRow, Loading, Row, Screen, SectionTitle, Small, Title } from '../ui/components';
import { Display } from '../ui/Text';
import { colors } from '../ui/theme';

async function load(db: Db) {
  const [prefs, allowed] = await Promise.all([getNotificationPrefs(db), notificationsAllowed()]);
  return { prefs, allowed };
}

// The week starts on Saturday here.
const WEEK = [6, 0, 1, 2, 3, 4, 5];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.good, false: colors.border }} thumbColor={colors.surface} />;
}

function clock(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export default function NotificationsScreen() {
  const { data, error, reload, db } = useFocusQuery(load);
  const action = useAction();
  const [sent, setSent] = useState(false);

  // Coming back from the system settings.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reload();
    });
    return () => subscription.remove();
  }, [reload]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  const { prefs, allowed } = data;

  const change = (patch: Partial<NotificationPrefs>) =>
    void action.run(async () => {
      await saveNotificationPrefs(db, { ...prefs, ...patch });
      await reload();
      await applyNotificationPrefs(db);
    });
  const allow = () =>
    void action.run(async () => {
      if (!(await askForNotifications())) await Linking.openSettings();
      await reload();
      await applyNotificationPrefs(db);
    });
  const toggleDay = (day: number) => change({ days: prefs.days.includes(day) ? prefs.days.filter((d) => d !== day) : [...prefs.days, day] });
  const moveTime = (delta: number) => change({ time: (prefs.time + delta + 1440) % 1440 });

  return (
    <Screen>
      {!allowed ? (
        <Card>
          <Title>Notifications are off</Title>
          <Small>Allow them, so the rest timer and the coach reach you while the phone is locked.</Small>
          <Button title="Allow notifications" onPress={allow} loading={action.busy} />
        </Card>
      ) : null}
      {action.error ? <ErrorBox message={action.error} /> : null}

      <SectionTitle title="While you train" />
      <Group>
        <ListRow first title="Rest is over" detail="With the name of the next set" right={<Toggle label="Rest is over" value={prefs.rest} onChange={(rest) => change({ rest })} />} />
        <ListRow
          title="Pulse and fatigue"
          detail="Rest longer, go lighter, or you are ready"
          right={<Toggle label="Pulse and fatigue" value={prefs.coach} onChange={(coach) => change({ coach })} />}
        />
        <ListRow
          title="Forgotten workout"
          detail="Asks after 20 minutes without a set, ends it after an hour"
          right={<Toggle label="Forgotten workout" value={prefs.forgotten} onChange={(forgotten) => change({ forgotten })} />}
        />
      </Group>

      <SectionTitle title="Between workouts" />
      <Group>
        <ListRow
          first
          title="Training days"
          detail={prefs.trainingDays ? (prefs.days.length ? 'On the days below' : 'Choose your days') : 'A reminder on the days you choose'}
          right={<Toggle label="Training days" value={prefs.trainingDays} onChange={(trainingDays) => change({ trainingDays })} />}
        />
        {prefs.trainingDays ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 14 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {WEEK.map((d) => (
                <Chip key={d} label={DAY_NAMES[d]} selected={prefs.days.includes(d)} onPress={() => toggleDay(d)} />
              ))}
            </View>
          </View>
        ) : null}
        <ListRow
          title="Time of the reminder"
          right={
            <Row style={{ gap: 10 }}>
              <Button title="−" compact variant="secondary" onPress={() => moveTime(-30)} />
              <Display size={24}>{clock(prefs.time)}</Display>
              <Button title="+" compact variant="secondary" onPress={() => moveTime(30)} />
            </Row>
          }
        />
        <ListRow title="Come back" detail="After 3 and 7 days without a workout" right={<Toggle label="Come back" value={prefs.comeback} onChange={(comeback) => change({ comeback })} />} />
        <ListRow title="Week summary" detail="Friday at 19:00" right={<Toggle label="Week summary" value={prefs.weekly} onChange={(weekly) => change({ weekly })} />} />
      </Group>

      {allowed ? (
        <Button
          title={sent ? 'Sent. Look at the top of the screen.' : 'Send a test notification'}
          variant="secondary"
          onPress={() =>
            void action.run(async () => {
              await notify({ id: 'test', kind: 'test', title: 'Notifications work', body: 'This is how Sport AI will reach you.' });
              setSent(true);
            })
          }
        />
      ) : null}
      <Small>On some phones (Xiaomi, Oppo, Samsung) also set the battery use of Sport AI to “Unrestricted”, or the phone may delay them.</Small>
    </Screen>
  );
}

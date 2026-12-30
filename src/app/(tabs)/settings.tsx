import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import type { Db } from '../../db/db';
import { getAiConfig, getNotificationPrefs, getProfile, getSavedWatch } from '../../db/settings';
import { getDataCounts } from '../../db/stats';
import { labelize } from '../../domain/types';
import { restoreBackup, shareBackup } from '../../lib/backupFiles';
import { useAction, useFocusQuery } from '../../lib/hooks';
import { notificationsAllowed } from '../../lib/notify';
import { getApiKey } from '../../lib/secure';
import { refreshLive } from '../../live/engine';
import { Button, Card, ErrorBox, Group, ListRow, Loading, Row, Screen, Small, Title, type IconName } from '../../ui/components';
import { colors } from '../../ui/theme';

async function loadSettings(db: Db) {
  const [profile, ai, apiKey, counts, watch, prefs, allowed] = await Promise.all([
    getProfile(db),
    getAiConfig(db),
    getApiKey(),
    getDataCounts(db),
    getSavedWatch(db),
    getNotificationPrefs(db),
    notificationsAllowed(),
  ]);
  return { profile, ai, hasKey: !!apiKey, counts, watch, prefs, allowed };
}

function icon(name: IconName) {
  return <Ionicons name={name} size={22} color={colors.textDim} />;
}

function DataSection({ db, counts, onChanged }: { db: Db; counts: Record<string, number>; onChanged: () => void }) {
  const action = useAction();
  const [message, setMessage] = useState<string | null>(null);

  const restore = () =>
    Alert.alert('Restore a backup?', 'This replaces ALL data on this phone with the backup file.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Choose file',
        style: 'destructive',
        onPress: () =>
          void action.run(async () => {
            const result = await restoreBackup(db);
            if (result) {
              await refreshLive(db);
              setMessage(`Restored ${result.sessions ?? 0} workouts and ${result.set_logs ?? 0} sets.`);
              onChanged();
            }
          }),
      },
    ]);

  return (
    <Card style={{ gap: 12 }}>
      <Title>Your data</Title>
      <Small>
        Everything stays on this phone: {counts.sessions ?? 0} workouts, {counts.sets ?? 0} sets, {counts.equipment ?? 0} machines. Save a backup before you change phones.
      </Small>
      <Row>
        <Button title="Save backup" variant="secondary" style={{ flex: 1 }} onPress={() => void action.run(() => shareBackup(db))} />
        <Button title="Restore" variant="secondary" style={{ flex: 1 }} onPress={restore} />
      </Row>
      {message ? <Small color={colors.good}>{message}</Small> : null}
      {action.error ? <ErrorBox message={action.error} /> : null}
    </Card>
  );
}

export default function SettingsScreen() {
  const { data, error, reload, db } = useFocusQuery(loadSettings);
  if (error) return <Screen bottomInset={false}><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen bottomInset={false}><Loading /></Screen>;
  const { profile, prefs, allowed } = data;
  const on = [prefs.rest, prefs.forgotten, prefs.coach, prefs.trainingDays, prefs.comeback, prefs.weekly].filter(Boolean).length;

  return (
    <Screen bottomInset={false}>
      <Group>
        <ListRow
          first
          left={icon('person-outline')}
          title={profile.name || 'Your profile'}
          detail={`${labelize(profile.goal)}, ${profile.daysPerWeek} days a week, ${profile.sessionMinutes} minutes`}
          onPress={() => router.push('/profile')}
        />
        <ListRow left={icon('watch-outline')} title="Watch and pulse" detail={data.watch ? data.watch.name : 'Not connected'} onPress={() => router.push('/watch')} />
        <ListRow
          left={icon('notifications-outline')}
          title="Notifications"
          detail={allowed ? `${on} of 6 on` : 'Not allowed yet'}
          detailColor={allowed ? undefined : colors.warning}
          onPress={() => router.push('/notifications')}
        />
        <ListRow
          left={icon('sparkles-outline')}
          title="AI coach"
          detail={data.hasKey ? `Key saved, ${data.ai.language}` : 'Needs your OpenRouter key'}
          detailColor={data.hasKey ? undefined : colors.warning}
          onPress={() => router.push('/ai')}
        />
      </Group>
      <DataSection db={db} counts={data.counts} onChanged={() => void reload()} />
      <Small color={colors.textFaint}>
        Sport AI {Constants.expoConfig?.version ?? ''}. The exercise pictures were made for this app; the body in them comes from the MakeHuman project (CC0).
      </Small>
    </Screen>
  );
}

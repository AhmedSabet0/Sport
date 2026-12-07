import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { testConnection } from '../../ai/services';
import type { Db } from '../../db/db';
import { getAiConfig, getProfile, saveAiConfig, saveProfile } from '../../db/settings';
import { getDataCounts } from '../../db/stats';
import { AI_LANGUAGES, DEFAULT_AI_CONFIG, GOALS, LEVELS, SEXES, type AiConfig, type Profile } from '../../domain/types';
import { loadAiContext } from '../../lib/ai';
import { restoreBackup, shareBackup } from '../../lib/backupFiles';
import { useAction, useFocusQuery } from '../../lib/hooks';
import { getApiKey, maskKey, setApiKey } from '../../lib/secure';
import {
  Body,
  Button,
  Card,
  ChipGroup,
  ErrorBox,
  Field,
  Loading,
  Row,
  Screen,
  SectionTitle,
  Small,
  Title,
} from '../../ui/components';
import { NumberStepper } from '../../ui/NumberStepper';
import { colors } from '../../ui/theme';

async function loadSettings(db: Db) {
  const [profile, ai, apiKey, counts] = await Promise.all([getProfile(db), getAiConfig(db), getApiKey(), getDataCounts(db)]);
  return { profile, ai, apiKey, counts };
}

function numberOrNull(text: string): number | null {
  const n = Number(text);
  return text.trim() && Number.isFinite(n) ? n : null;
}

function ProfileSection({ db, initial }: { db: Db; initial: Profile }) {
  const [profile, setProfile] = useState(initial);
  const [height, setHeight] = useState(initial.heightCm ? String(initial.heightCm) : '');
  const [age, setAge] = useState(initial.age ? String(initial.age) : '');
  const [saved, setSaved] = useState(false);
  const action = useAction();
  const update = (patch: Partial<Profile>) => {
    setSaved(false);
    setProfile((p) => ({ ...p, ...patch }));
  };

  const save = () =>
    action.run(async () => {
      const clean = await saveProfile(db, { ...profile, heightCm: numberOrNull(height), age: numberOrNull(age) });
      setProfile(clean);
      setSaved(true);
    });

  return (
    <Card>
      <Title>Profile</Title>
      <Field label="Name" value={profile.name} onChangeText={(name) => update({ name })} placeholder="Your name" />
      <Small>Goal</Small>
      <ChipGroup options={GOALS} value={profile.goal} onChange={(goal) => update({ goal })} />
      <Small>Experience</Small>
      <ChipGroup options={LEVELS} value={profile.level} onChange={(level) => update({ level })} />
      <Row>
        <NumberStepper label="Days / week" value={profile.daysPerWeek} step={1} min={1} max={7} onChange={(daysPerWeek) => update({ daysPerWeek })} />
        <NumberStepper label="Minutes / session" value={profile.sessionMinutes} step={15} min={15} max={180} onChange={(sessionMinutes) => update({ sessionMinutes })} />
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field label="Height (cm)" value={height} onChangeText={(t) => { setSaved(false); setHeight(t); }} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Age" value={age} onChangeText={(t) => { setSaved(false); setAge(t); }} keyboardType="number-pad" />
        </View>
      </Row>
      <Small>Sex (helps the AI set expectations)</Small>
      <ChipGroup options={SEXES} value={profile.sex} onChange={(sex) => update({ sex })} />
      <Field
        label="Notes for the AI"
        value={profile.notes}
        onChangeText={(notes) => update({ notes })}
        placeholder="Injuries, exercises you hate, priorities…"
        multiline
      />
      <Button title={saved ? 'Saved ✓' : 'Save profile'} icon="save-outline" onPress={save} loading={action.busy} variant={saved ? 'secondary' : 'primary'} />
      {action.error ? <ErrorBox message={action.error} /> : null}
    </Card>
  );
}

function AiSection({ db, ai, apiKey, onChanged }: { db: Db; ai: AiConfig; apiKey: string | null; onChanged: () => void }) {
  const [keyInput, setKeyInput] = useState('');
  const [baseUrlDraft, setBaseUrlDraft] = useState<string | null>(null);
  const baseUrl = baseUrlDraft ?? ai.baseUrl;
  const [testResult, setTestResult] = useState<string | null>(null);
  const action = useAction();

  const saveKey = () =>
    action.run(async () => {
      if (!keyInput.trim()) throw new Error('Paste your OpenRouter key first (it starts with sk-or-).');
      await setApiKey(keyInput);
      setKeyInput('');
      onChanged();
    });

  const removeKey = () =>
    action.run(async () => {
      await setApiKey('');
      onChanged();
    });

  const saveConfig = (patch: Partial<AiConfig>) =>
    action.run(async () => {
      await saveAiConfig(db, { ...ai, ...patch });
      if (patch.baseUrl !== undefined) setBaseUrlDraft(null);
      onChanged();
    });

  const test = () =>
    action.run(async () => {
      setTestResult(null);
      const ctx = await loadAiContext(db);
      setTestResult(`Connected ✓ ${await testConnection(ctx)}`);
    });

  return (
    <Card>
      <Title>AI (OpenRouter)</Title>
      <Small>
        Your key is stored in the phone’s secure keystore, never in backups or in the app code. Get one at openrouter.ai →
        Keys.
      </Small>
      {apiKey ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Body>Key: {maskKey(apiKey)}</Body>
          <Button title="Remove" compact variant="danger" onPress={removeKey} />
        </Row>
      ) : null}
      <Field
        label={apiKey ? 'Replace key' : 'API key'}
        value={keyInput}
        onChangeText={setKeyInput}
        placeholder="sk-or-v1-…"
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button title="Save key" icon="key-outline" variant="secondary" onPress={saveKey} disabled={!keyInput.trim()} />

      <SectionTitle title="Models" />
      <Card onPress={() => router.push({ pathname: '/models', params: { field: 'vision' } })} style={{ backgroundColor: colors.surfaceAlt }}>
        <Small>Vision model (reads equipment photos)</Small>
        <Body>{ai.visionModel}</Body>
      </Card>
      <Card onPress={() => router.push({ pathname: '/models', params: { field: 'text' } })} style={{ backgroundColor: colors.surfaceAlt }}>
        <Small>Coach model (plans and reviews)</Small>
        <Body>{ai.textModel}</Body>
      </Card>
      <Small>AI language</Small>
      <ChipGroup options={AI_LANGUAGES} value={ai.language} onChange={(language) => void saveConfig({ language })} format={(l) => l} />

      <Field
        label="API base URL (advanced)"
        value={baseUrl}
        onChangeText={setBaseUrlDraft}
        autoCapitalize="none"
        autoCorrect={false}
        hint="Keep the default unless you run your own OpenAI-compatible proxy."
      />
      {baseUrl !== ai.baseUrl ? (
        <Row>
          <Button title="Save URL" compact variant="secondary" onPress={() => void saveConfig({ baseUrl })} />
          <Button title="Reset" compact variant="ghost" onPress={() => void saveConfig({ baseUrl: DEFAULT_AI_CONFIG.baseUrl })} />
        </Row>
      ) : null}

      <Button title="Test connection" icon="pulse" variant="secondary" onPress={test} loading={action.busy} disabled={!apiKey} />
      {testResult ? <Small color={colors.primary}>{testResult}</Small> : null}
      {action.error ? <ErrorBox message={action.error} /> : null}
    </Card>
  );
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
              setMessage(`Restored ${result.sessions ?? 0} workouts and ${result.set_logs ?? 0} sets.`);
              onChanged();
            }
          }),
      },
    ]);

  return (
    <Card>
      <Title>Your data</Title>
      <Small>
        Everything stays on this phone: {counts.equipment ?? 0} equipment, {counts.exercises ?? 0} exercises,{' '}
        {counts.sessions ?? 0} workouts, {counts.sets ?? 0} sets, {counts.bodyMetrics ?? 0} weigh-ins.
      </Small>
      <Row>
        <Button title="Export backup" icon="share-outline" variant="secondary" style={{ flex: 1 }} onPress={() => void action.run(() => shareBackup(db))} />
        <Button title="Restore" icon="download-outline" variant="secondary" style={{ flex: 1 }} onPress={restore} />
      </Row>
      {message ? <Small color={colors.primary}>{message}</Small> : null}
      {action.error ? <ErrorBox message={action.error} /> : null}
    </Card>
  );
}

export default function SettingsScreen() {
  const { data, error, reload, db } = useFocusQuery(loadSettings);
  if (error) return <Screen bottomInset={false}><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen bottomInset={false}><Loading /></Screen>;

  return (
    <Screen bottomInset={false}>
      <ProfileSection db={db} initial={data.profile} />
      <AiSection db={db} ai={data.ai} apiKey={data.apiKey} onChanged={() => void reload()} />
      <DataSection db={db} counts={data.counts} onChanged={() => void reload()} />
      <Small color={colors.textFaint}>Sport AI v{Constants.expoConfig?.version ?? '0.1.0'}</Small>
      <Small color={colors.textFaint}>
        Machine line drawings: Everkinetic (everkinetic.com) by Greg Priday, licensed CC BY-SA 4.0, cropped and resized.
        Other machine pictures were generated for this app.
      </Small>
    </Screen>
  );
}

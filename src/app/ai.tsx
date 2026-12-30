import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { testConnection } from '../ai/services';
import type { Db } from '../db/db';
import { getAiConfig, saveAiConfig } from '../db/settings';
import { AI_LANGUAGES, DEFAULT_AI_CONFIG, type AiConfig } from '../domain/types';
import { loadAiContext } from '../lib/ai';
import { useAction, useFocusQuery } from '../lib/hooks';
import { getApiKey, maskKey, setApiKey } from '../lib/secure';
import { Body, Button, Card, ChipGroup, ErrorBox, Field, Group, ListRow, Loading, Row, Screen, Small, Title } from '../ui/components';
import { colors } from '../ui/theme';

async function loadAi(db: Db) {
  const [ai, apiKey] = await Promise.all([getAiConfig(db), getApiKey()]);
  return { ai, apiKey };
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
      setTestResult(`Works. ${await testConnection(ctx)}`);
    });

  return (
    <View style={{ gap: 12 }}>
    <Card style={{ gap: 12 }}>
      <Title>OpenRouter key</Title>
      <Small>The AI builds workouts, reads machine labels and reviews your progress. Get a key at openrouter.ai under Keys. It is kept in the phone’s secure storage, never in backups. For a review, your training numbers are sent to the model you choose, with your pulse if a watch is connected.</Small>
      {apiKey ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Body>{maskKey(apiKey)}</Body>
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
      <Row>
        <Button title="Save key" style={{ flex: 1 }} onPress={saveKey} disabled={!keyInput.trim()} />
        <Button title="Test" variant="secondary" style={{ flex: 1 }} onPress={test} loading={action.busy} disabled={!apiKey} />
      </Row>
      {testResult ? <Small color={colors.good}>{testResult}</Small> : null}
      {action.error ? <ErrorBox message={action.error} /> : null}
    </Card>

    <Group>
      <ListRow first title="Model for photos" detail={ai.visionModel} onPress={() => router.push({ pathname: '/models', params: { field: 'vision' } })} />
      <ListRow title="Model for coaching" detail={ai.textModel} onPress={() => router.push({ pathname: '/models', params: { field: 'text' } })} />
    </Group>

    <Card style={{ gap: 12 }}>
      <Title>Language of the coach</Title>
      <ChipGroup options={AI_LANGUAGES} value={ai.language} onChange={(language) => void saveConfig({ language })} format={(l) => l} />

      <Field
        label="Server address (advanced)"
        value={baseUrl}
        onChangeText={setBaseUrlDraft}
        autoCapitalize="none"
        autoCorrect={false}
        hint="Leave it as it is unless you run your own server."
      />
      {baseUrl !== ai.baseUrl ? (
        <Row>
          <Button title="Save URL" compact variant="secondary" onPress={() => void saveConfig({ baseUrl })} />
          <Button title="Reset" compact variant="ghost" onPress={() => void saveConfig({ baseUrl: DEFAULT_AI_CONFIG.baseUrl })} />
        </Row>
      ) : null}
    </Card>
    </View>
  );
}

export default function AiScreen() {
  const { data, error, reload, db } = useFocusQuery(loadAi);
  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  return (
    <Screen>
      <AiSection db={db} ai={data.ai} apiKey={data.apiKey} onChanged={() => void reload()} />
    </Screen>
  );
}

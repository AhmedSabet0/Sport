import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { listModels, type ModelInfo } from '../ai/openrouter';
import { getAiConfig, saveAiConfig } from '../db/settings';
import { errorMessage } from '../lib/errors';
import { useDb } from '../lib/hooks';
import { Badge, Button, Card, Chip, ErrorBox, Field, Loading, Row, Screen, Small, Title } from '../ui/components';
import { colors } from '../ui/theme';

function price(m: ModelInfo): string {
  if (m.promptPricePerM === null) return 'price n/a';
  if (m.promptPricePerM === 0 && (m.completionPricePerM ?? 0) === 0) return 'free';
  return `$${m.promptPricePerM.toFixed(2)} in / $${(m.completionPricePerM ?? 0).toFixed(2)} out per 1M tokens`;
}

export default function ModelsScreen() {
  const { field } = useLocalSearchParams<{ field?: string }>();
  const target = field === 'vision' ? 'vision' : 'text';
  const db = useDb();
  const [models, setModels] = useState<ModelInfo[] | null>(null);
  const [current, setCurrent] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [visionOnly, setVisionOnly] = useState(target === 'vision');
  const [manual, setManual] = useState('');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const config = await getAiConfig(db);
        if (cancelled) return;
        setCurrent(target === 'vision' ? config.visionModel : config.textModel);
        const list = await listModels(config.baseUrl);
        if (!cancelled) setModels(list.sort((a, b) => a.id.localeCompare(b.id)));
      } catch (e) {
        if (!cancelled) setError(errorMessage(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db, target]);

  const choose = async (id: string) => {
    try {
      const config = await getAiConfig(db);
      await saveAiConfig(db, target === 'vision' ? { ...config, visionModel: id } : { ...config, textModel: id });
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const q = query.trim().toLowerCase();
  const filtered = (models ?? [])
    .filter((m) => !visionOnly || m.inputModalities.includes('image'))
    .filter((m) => !q || m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
    .slice(0, 80);

  return (
    <Screen>
      <Small>
        {target === 'vision'
          ? 'Pick a model that accepts images. It reads your equipment photos.'
          : 'Pick the model that writes plans and coach reviews.'}{' '}
        Current: {current || '…'}
      </Small>
      <Field placeholder="Search, e.g. gemini, gpt, claude, qwen" value={query} onChangeText={setQuery} autoCapitalize="none" />
      <Row>
        <Chip label="Accepts images" selected={visionOnly} onPress={() => setVisionOnly((v) => !v)} />
      </Row>
      {error ? <ErrorBox message={error} /> : null}
      {!models && !error ? <Loading label="Loading models" /> : null}

      {filtered.map((m) => (
        <Card key={m.id} onPress={() => void choose(m.id)} style={{ paddingVertical: 12, borderWidth: 2, borderColor: m.id === current ? colors.text : colors.surface }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Title>{m.name}</Title>
            {m.inputModalities.includes('image') ? <Badge label="vision" color={colors.info} background={colors.infoDim} /> : null}
          </Row>
          <Small>{m.id}</Small>
          <Small color={colors.textFaint}>{price(m)}</Small>
        </Card>
      ))}

      <Card>
        <Title>Enter a model id</Title>
        <Field placeholder="provider/model-name" value={manual} onChangeText={setManual} autoCapitalize="none" autoCorrect={false} />
        <Button title="Use this id" variant="secondary" onPress={() => void choose(manual.trim())} disabled={!manual.trim()} />
      </Card>
    </Screen>
  );
}

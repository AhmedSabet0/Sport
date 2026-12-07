import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import type { GeneratedPlan } from '../../ai/schemas';
import { generatePlan, planToNewPlan } from '../../ai/services';
import type { Db } from '../../db/db';
import { listEquipment, listExercises } from '../../db/equipment';
import { savePlan } from '../../db/plans';
import { getProfile, saveProfile } from '../../db/settings';
import { GOALS, LEVELS, labelize, type Profile } from '../../domain/types';
import { loadAiContext } from '../../lib/ai';
import { useAction, useFocusQuery } from '../../lib/hooks';
import {
  Badge,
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

async function loadInputs(db: Db) {
  const [profile, equipment, exercises] = await Promise.all([getProfile(db), listEquipment(db), listExercises(db)]);
  return { profile, equipment, exercises };
}

const MINUTES = ['30', '45', '60', '75', '90'] as const;

export default function GeneratePlanScreen() {
  const { data, error, reload, db } = useFocusQuery(loadInputs);
  const action = useAction();
  const [profileDraft, setProfile] = useState<Profile | null>(null);
  const [request, setRequest] = useState('');
  const [plan, setPlan] = useState<(GeneratedPlan & { model: string }) | null>(null);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  const profile = profileDraft ?? data.profile;

  const update = (patch: Partial<Profile>) => setProfile({ ...profile, ...patch });

  const generate = () =>
    action.run(async () => {
      setPlan(null);
      const saved = await saveProfile(db, profile);
      const ctx = await loadAiContext(db);
      const result = await generatePlan(ctx, {
        profile: saved,
        equipment: data.equipment.map((e) => ({ id: e.id, name: e.name, category: e.category })),
        exercises: data.exercises.map((e) => ({
          id: e.id,
          name: e.name,
          equipmentId: e.equipmentId,
          primaryMuscle: e.primaryMuscle,
        })),
        request,
      });
      setPlan(result);
    });

  const save = () =>
    action.run(async () => {
      if (!plan) return;
      await savePlan(db, planToNewPlan(plan, profile.goal));
      router.back();
    });

  const knownIds = new Set(data.exercises.map((e) => e.id));

  return (
    <Screen
      footer={
        plan ? (
          <Row>
            <Button title="Regenerate" icon="refresh" variant="secondary" style={{ flex: 1 }} onPress={generate} disabled={action.busy} />
            <Button title="Use this plan" icon="checkmark" style={{ flex: 1 }} onPress={save} loading={action.busy} />
          </Row>
        ) : (
          <Button title="Generate plan" icon="sparkles" onPress={generate} loading={action.busy} />
        )
      }
    >
      {data.equipment.length === 0 ? (
        <Card style={{ borderColor: colors.warning }}>
          <Title>No equipment yet</Title>
          <Small>Without equipment the AI can only use bodyweight exercises. Scan your gym first for a better plan.</Small>
          <Button title="Go to My Gym" variant="secondary" compact onPress={() => router.push('/gym')} />
        </Card>
      ) : (
        <Small>
          Using {data.equipment.length} pieces of equipment and {data.exercises.length} known exercises.
        </Small>
      )}

      <SectionTitle title="Goal" />
      <ChipGroup options={GOALS} value={profile.goal} onChange={(goal) => update({ goal })} />
      <SectionTitle title="Level" />
      <ChipGroup options={LEVELS} value={profile.level} onChange={(level) => update({ level })} />
      <Row style={{ alignItems: 'flex-start' }}>
        <NumberStepper label="Days / week" value={profile.daysPerWeek} step={1} min={1} max={7} onChange={(daysPerWeek) => update({ daysPerWeek })} />
        <View style={{ flex: 1.4, gap: 6 }}>
          <Small>Minutes per session</Small>
          <ChipGroup
            options={MINUTES}
            value={(MINUTES as readonly string[]).includes(String(profile.sessionMinutes)) ? (String(profile.sessionMinutes) as (typeof MINUTES)[number]) : null}
            onChange={(m) => update({ sessionMinutes: Number(m) })}
            format={(m) => m}
          />
        </View>
      </Row>
      <Field
        label="Anything else? (optional)"
        placeholder="e.g. focus on back, avoid overhead press (shoulder pain)"
        value={request}
        onChangeText={setRequest}
        multiline
      />
      {profile.notes ? <Small>Your profile notes are included: “{profile.notes}”</Small> : null}

      {action.busy && !plan ? <Loading label="Designing your plan…" /> : null}
      {action.error ? <ErrorBox message={action.error} /> : null}

      {plan ? (
        <>
          <SectionTitle title={plan.name} />
          {plan.notes ? <Body dim>{plan.notes}</Body> : null}
          {plan.days.map((day, i) => (
            <Card key={`${day.name}-${i}`}>
              <Title>{day.name}</Title>
              {day.focus ? <Small>{day.focus}</Small> : null}
              {day.exercises.map((e, j) => (
                <View key={`${e.name}-${j}`} style={{ gap: 2 }}>
                  <Row>
                    <Body style={{ flex: 1 }}>
                      {e.name} — {e.sets}×{e.rep_min === e.rep_max ? e.rep_min : `${e.rep_min}-${e.rep_max}`} · {e.rest_seconds}s
                    </Body>
                    {e.exercise_id && knownIds.has(e.exercise_id) ? null : <Badge label="new" color={colors.info} background={colors.infoDim} />}
                  </Row>
                  {e.notes ? <Small color={colors.textFaint}>{e.notes}</Small> : null}
                </View>
              ))}
            </Card>
          ))}
          <Small color={colors.textFaint}>
            Generated by {plan.model} · goal {labelize(profile.goal)}
          </Small>
        </>
      ) : null}
    </Screen>
  );
}

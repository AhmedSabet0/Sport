import { useState } from 'react';
import { View } from 'react-native';
import type { Db } from '../db/db';
import { getProfile, saveProfile } from '../db/settings';
import { GOALS, LEVELS, SEXES, type Profile } from '../domain/types';
import { useAction, useFocusQuery } from '../lib/hooks';
import { Button, Card, ChipGroup, ErrorBox, Field, Loading, Row, Screen, Title } from '../ui/components';
import { NumberStepper } from '../ui/NumberStepper';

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
    <Card style={{ gap: 14 }}>
      <Field label="Name" value={profile.name} onChangeText={(name) => update({ name })} placeholder="Your name" />
      <Title>Goal</Title>
      <ChipGroup options={GOALS} value={profile.goal} onChange={(goal) => update({ goal })} />
      <Title>Experience</Title>
      <ChipGroup options={LEVELS} value={profile.level} onChange={(level) => update({ level })} />
      <Row style={{ gap: 10 }}>
        <NumberStepper label="Days a week" value={profile.daysPerWeek} step={1} min={1} max={7} onChange={(daysPerWeek) => update({ daysPerWeek })} />
        <NumberStepper label="Minutes a workout" value={profile.sessionMinutes} step={15} min={15} max={180} onChange={(sessionMinutes) => update({ sessionMinutes })} />
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field label="Height (cm)" value={height} onChangeText={(t) => { setSaved(false); setHeight(t); }} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Age" value={age} onChangeText={(t) => { setSaved(false); setAge(t); }} keyboardType="number-pad" />
        </View>
      </Row>
      <Title>Sex</Title>
      <ChipGroup options={SEXES} value={profile.sex} onChange={(sex) => update({ sex })} />
      <Field
        label="Notes for the AI coach"
        value={profile.notes}
        onChangeText={(notes) => update({ notes })}
        placeholder="Injuries, priorities, what you want to improve"
        multiline
      />
      <Button title={saved ? 'Saved' : 'Save profile'} icon={saved ? 'checkmark' : undefined} onPress={save} loading={action.busy} variant={saved ? 'secondary' : 'primary'} />
      {action.error ? <ErrorBox message={action.error} /> : null}
    </Card>
  );
}

export default function ProfileScreen() {
  const { data, error, reload, db } = useFocusQuery(getProfile);
  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  return (
    <Screen>
      <ProfileSection db={db} initial={data} />
    </Screen>
  );
}

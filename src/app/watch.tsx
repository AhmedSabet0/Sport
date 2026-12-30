import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Share, Switch, View } from 'react-native';
import type { Db } from '../db/db';
import { getActiveSession } from '../db/sessions';
import { getHeartSettings, getSavedWatch, saveHeartSettings, saveWatch } from '../db/settings';
import { effort, LEARN_SETS, LEARN_WORKOUTS, readyBpm, restingFrom, zoneOf, type HrSample } from '../domain/heart';
import { useAction, useFocusQuery } from '../lib/hooks';
import { useStore } from '../lib/store';
import { loadHeartProfile } from '../live/engine';
import { Button, Card, ErrorBox, Group, ListRow, Loading, Row, Screen, SectionTitle, Small, Title } from '../ui/components';
import { NumberStepper } from '../ui/NumberStepper';
import { Sheet } from '../ui/Sheet';
import { Display, Text } from '../ui/Text';
import { colors, radius } from '../ui/theme';
import { connect, connectionLog, deviceScore, disconnect, endScan, isConnected, onPulse, scan, watchStore, type WatchPhase } from '../watch/manager';

const REST_TEST_MS = 60_000;

async function loadWatch(db: Db) {
  const [saved, settings, profile, active] = await Promise.all([getSavedWatch(db), getHeartSettings(db), loadHeartProfile(db), getActiveSession(db)]);
  return { saved, settings, profile, training: active !== null };
}

const PHASE_TEXT: Record<WatchPhase, string> = {
  off: 'Not connected',
  connecting: 'Connecting',
  waiting: 'Connected, waiting for the first pulse',
  live: 'Connected',
  lost: 'Connection lost. It comes back by itself when the watch is near.',
  unsupported: 'Connected, but the pulse cannot be read',
  error: 'Could not connect',
};

export default function WatchScreen() {
  const { data, error, reload, db } = useFocusQuery(loadWatch);
  const state = useStore(watchStore);
  const action = useAction();
  const [choosing, setChoosing] = useState(false);
  const [editing, setEditing] = useState<{ resting: number; max: number } | null>(null);
  const [test, setTest] = useState<{ until: number; samples: HrSample[] } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const training = data?.training ?? false;

  // Outside a workout the watch is only needed while this screen is open.
  useEffect(() => {
    if (!data || training) return;
    if (data.saved && !isConnected()) void connect(data.saved);
    return () => {
      endScan();
      void disconnect();
    };
  }, [data === undefined, training]); // eslint-disable-line react-hooks/exhaustive-deps

  const testing = test !== null;
  useEffect(() => {
    if (!testing) return;
    const off = onPulse((bpm, at) => setTest((t) => (t ? { ...t, samples: [...t.samples, { at, bpm }] } : t)));
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => {
      off();
      clearInterval(timer);
    };
  }, [testing]);

  const testOver = test !== null && now >= test.until;
  useEffect(() => {
    if (!testOver || !test) return;
    const resting = restingFrom(test.samples) ?? (test.samples.length >= 2 ? Math.min(...test.samples.map((s) => s.bpm)) : null);
    void action.run(async () => {
      setTest(null);
      if (resting === null) throw new Error('Too few readings. Tighten the strap a little and try again.');
      await saveHeartSettings(db, { resting });
      await reload();
    });
  }, [testOver]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  const { saved, settings, profile } = data;
  const { bpm, phase } = state;

  const search = () => {
    setChoosing(true);
    void scan();
  };
  const choose = (device: { id: string; name: string }) =>
    void action.run(async () => {
      setChoosing(false);
      const watch = { id: device.id, name: device.name || 'Watch' };
      await saveWatch(db, watch);
      await reload();
      await connect(watch);
    });
  const forget = () =>
    void action.run(async () => {
      await disconnect();
      await saveWatch(db, null);
      await reload();
    });

  const found = [...state.found].filter((d) => d.name).sort((a, b) => deviceScore(b) - deviceScore(a) || Number(b.known) - Number(a.known) || (b.rssi ?? -100) - (a.rssi ?? -100));
  const nameless = state.found.length - found.length;
  const learnShare = Math.min(1, Math.min(profile.workouts / LEARN_WORKOUTS, profile.sets / LEARN_SETS));

  return (
    <Screen>
      <Card style={{ gap: 14, padding: 20 }}>
        {saved ? (
          <>
            <Row style={{ alignItems: 'flex-end', gap: 12 }}>
              <Display size={72} color={bpm ? colors.text : colors.border}>
                {bpm ?? '––'}
              </Display>
              <View style={{ flex: 1, paddingBottom: 12 }}>
                <Text style={{ fontWeight: '600', fontSize: 16 }}>{bpm ? zoneOf(bpm, profile).label : 'bpm'}</Text>
                {bpm ? <Small>{Math.round(effort(bpm, profile) * 100)}% of your range</Small> : null}
              </View>
              {phase === 'connecting' || phase === 'waiting' ? <ActivityIndicator color={colors.work} style={{ marginBottom: 20 }} /> : null}
            </Row>
            <Row style={{ alignItems: 'flex-start' }}>
              <Ionicons name="watch-outline" size={20} color={phase === 'live' ? colors.good : colors.textDim} />
              <Text style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>
                <Text style={{ fontWeight: '600' }}>{saved.name}</Text>. {PHASE_TEXT[phase]}
                {state.battery !== null ? `, battery ${state.battery}%` : ''}
              </Text>
            </Row>
            {state.message ? <Small color={colors.danger}>{state.message}</Small> : null}
            <Row>
              {isConnected() ? (
                <Button title="Disconnect" variant="secondary" style={{ flex: 1 }} onPress={() => void disconnect()} />
              ) : (
                <Button title="Connect" style={{ flex: 1 }} onPress={() => void connect(saved)} />
              )}
              <Button title="Other watch" variant="secondary" style={{ flex: 1 }} onPress={search} />
            </Row>
          </>
        ) : (
          <>
            <Display size={30}>Connect your watch</Display>
            <Text style={{ fontSize: 16, lineHeight: 23, color: colors.textDim }}>
              The app reads your pulse during the workout, learns what is normal for you, and tells you when to rest longer or go lighter.
            </Text>
            <Button title="Find my watch" icon="search" onPress={search} />
          </>
        )}
      </Card>

      {saved && phase !== 'live' ? (
        <Card>
          <Title>No pulse on the screen?</Title>
          {[
            'On the watch, start a workout (Strength or Free training). Then it measures all the time instead of every few minutes.',
            'Wear it two fingers above the wrist bone, snug.',
            'Close the JR Smart app completely. Some watches talk to one app at a time.',
            'Still nothing? Send the connection report, and support for your watch can be added.',
          ].map((tip) => (
            <Row key={tip} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.work, marginTop: 8 }} />
              <Text style={{ flex: 1, fontSize: 15, lineHeight: 21 }}>{tip}</Text>
            </Row>
          ))}
          <Button title="Share connection report" icon="share-outline" variant="secondary" compact onPress={() => void Share.share({ message: `Sport AI watch report\n${saved.name}\n${connectionLog() || 'No connection yet'}` })} />
        </Card>
      ) : null}
      {action.error ? <ErrorBox message={action.error} /> : null}

      <SectionTitle title="What the app knows about you" />
      <Card style={{ gap: 12 }}>
        {profile.learned ? (
          <Text style={{ fontSize: 16, lineHeight: 23 }}>
            On a hard set your pulse goes to about {Math.round(profile.typicalPeak ?? 0)}, and it falls {Math.round(profile.typicalDrop ?? 0)} beats in the first minute of rest. When a set is far from that, you get a warning.
          </Text>
        ) : (
          <>
            <Text style={{ fontSize: 16, lineHeight: 23 }}>
              Still learning. After {LEARN_WORKOUTS} workouts and {LEARN_SETS} sets with the watch, the advice is based on your own pulse instead of general numbers.
            </Text>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
              <View style={{ height: 8, backgroundColor: colors.work, width: `${learnShare * 100}%` }} />
            </View>
            <Small>
              {profile.workouts} of {LEARN_WORKOUTS} workouts, {profile.sets} of {LEARN_SETS} sets
            </Small>
          </>
        )}
      </Card>

      <Group>
        <ListRow
          first
          title="Resting pulse"
          detail={test ? 'Sit still and breathe normally' : profile.restingKnown ? 'Measured or typed in' : 'Not measured yet, 70 is assumed'}
          right={<Display size={24}>{test ? `${Math.max(0, Math.ceil((test.until - now) / 1000))} s` : String(profile.resting)}</Display>}
        />
        <ListRow
          title="Highest pulse"
          detail={{ manual: 'Typed in', observed: 'Seen in your workouts', age: 'Estimated from your age', default: 'Estimated. Add your age in the profile.' }[profile.maxSource]}
          right={<Display size={24}>{String(profile.max)}</Display>}
        />
        <ListRow title="Start the next set at about" detail="Longer rest is suggested above this" right={<Display size={24}>{String(readyBpm(profile))}</Display>} />
        <ListRow
          title="Let the coach act"
          detail={settings.auto ? 'It adds rest and lowers the next weight by itself' : 'It only suggests, you decide'}
          right={
            <Switch
              accessibilityLabel="Let the coach act"
              value={settings.auto}
              onValueChange={(auto) =>
                void action.run(async () => {
                  await saveHeartSettings(db, { auto });
                  await reload();
                })
              }
              trackColor={{ true: colors.good, false: colors.border }}
              thumbColor={colors.surface}
            />
          }
        />
      </Group>
      <Row>
        <Button
          title={test ? 'Measuring' : 'Measure at rest'}
          variant="secondary"
          style={{ flex: 1 }}
          disabled={phase !== 'live' || test !== null}
          onPress={() => {
            setNow(Date.now());
            setTest({ until: Date.now() + REST_TEST_MS, samples: [] });
          }}
        />
        <Button title="Type in" variant="secondary" style={{ flex: 1 }} onPress={() => setEditing({ resting: profile.resting, max: profile.max })} />
      </Row>
      <Small>
        This is training advice from a wrist sensor, not a medical device. If you have a heart condition or feel chest pain or dizziness, stop and see a doctor.
      </Small>
      {saved ? <Button title="Forget this watch" variant="ghost" compact onPress={forget} /> : null}

      <Sheet
        visible={choosing}
        title="Which one is your watch?"
        onClose={() => {
          endScan();
          setChoosing(false);
        }}
        footer={state.scanning ? undefined : <Button title="Search again" icon="refresh" variant="secondary" onPress={() => void scan()} />}
      >
        {state.message ? <ErrorBox message={state.message} /> : null}
        {state.scanning ? (
          <Row>
            <ActivityIndicator color={colors.work} />
            <Small>Searching. Keep the watch close to the phone.</Small>
          </Row>
        ) : null}
        {found.length ? (
          <Group>
            {found.map((d, i) => (
              <ListRow
                key={d.id}
                first={i === 0}
                left={<Ionicons name={deviceScore(d) ? 'watch' : 'bluetooth'} size={22} color={deviceScore(d) === 2 ? colors.work : colors.textFaint} />}
                title={d.name}
                detail={[deviceScore(d) === 2 ? 'Probably this one' : null, d.known ? 'Paired with this phone' : null].filter(Boolean).join('. ') || 'Nearby'}
                onPress={() => choose(d)}
              />
            ))}
          </Group>
        ) : null}
        {!state.scanning && found.length === 0 && !state.message ? <Text style={{ fontSize: 16, lineHeight: 22 }}>Nothing found. Wake the watch, switch its Bluetooth on, and close the JR Smart app.</Text> : null}
        {nameless > 0 && !state.scanning ? <Small>{nameless} devices without a name are hidden.</Small> : null}
      </Sheet>

      <Sheet
        visible={editing !== null}
        title="Your pulse"
        onClose={() => setEditing(null)}
        footer={
          <Button
            title="Save"
            onPress={() =>
              void action.run(async () => {
                if (!editing) return;
                await saveHeartSettings(db, { resting: editing.resting, max: editing.max === profile.max && profile.maxSource !== 'manual' ? null : editing.max });
                setEditing(null);
                await reload();
              })
            }
          />
        }
      >
        {editing ? (
          <View style={{ gap: 16, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16 }}>
            <NumberStepper label="Resting pulse, in the morning before you get up" value={editing.resting} step={1} min={35} max={120} onChange={(resting) => setEditing({ ...editing, resting })} />
            <NumberStepper label="Highest pulse you ever reached" value={editing.max} step={1} min={120} max={230} onChange={(max) => setEditing({ ...editing, max })} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

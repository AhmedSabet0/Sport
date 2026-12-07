import { extractJson } from '../src/ai/json';
import { AiError, chatCompletion, listModels } from '../src/ai/openrouter';
import { CoachReportSchema, EquipmentScanSchema, PlanSchema } from '../src/ai/schemas';
import { generatePlan, generateWorkout, planToNewPlan, scanEquipmentPhoto } from '../src/ai/services';
import { DEFAULT_AI_CONFIG, DEFAULT_PROFILE } from '../src/domain/types';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function completion(content: string, model = 'test/model'): Response {
  return jsonResponse({ model, choices: [{ message: { content }, finish_reason: 'stop' }] });
}

describe('extractJson', () => {
  it('parses plain, fenced and embedded JSON', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractJson('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(extractJson('Sure! Here it is: {"a":{"b":"x}y"}} Hope it helps.')).toEqual({ a: { b: 'x}y' } });
    expect(extractJson('{"a":[1,2,],}')).toEqual({ a: [1, 2] });
  });

  it('throws when there is no JSON', () => {
    expect(() => extractJson('no json here')).toThrow(SyntaxError);
  });
});

describe('schemas', () => {
  it('normalizes an equipment scan and drops broken items', () => {
    const scan = EquipmentScanSchema.parse({
      items: [
        {
          name: ' Lat Pulldown Machine ',
          category: 'Selectorized',
          primary_muscles: ['Lats', 'Biceps', 'lats'],
          confidence: 1.7,
          exercises: [{ name: 'Wide-Grip Pulldown', primary_muscle: 'lats', is_compound: 'true' }, { primary_muscle: 'x' }],
        },
        { category: 'machine' },
      ],
    });
    expect(scan.items).toHaveLength(1);
    const item = scan.items[0];
    expect(item.name).toBe('Lat Pulldown Machine');
    expect(item.category).toBe('machine');
    expect(item.primary_muscles).toEqual(['back', 'biceps']);
    expect(item.confidence).toBe(1);
    expect(item.exercises).toEqual([
      { name: 'Wide-Grip Pulldown', primary_muscle: 'back', secondary_muscles: [], is_compound: true },
    ]);
    expect(scan.notes).toBe('');
    expect(EquipmentScanSchema.parse({}).items).toEqual([]);
  });

  it('coerces and clamps a generated plan', () => {
    const plan = PlanSchema.parse({
      name: 'Upper/Lower',
      days: [
        {
          name: 'Upper',
          exercises: [
            { exercise_id: 'E12', name: 'Bench', sets: '4', rep_min: 12, rep_max: 8, rest_seconds: 5, primary_muscle: 'pecs' },
            { name: 'Row', equipment_id: 'abc', sets: 40 },
          ],
        },
        { name: 'Empty', exercises: [] },
      ],
    });
    expect(plan.days).toHaveLength(1);
    const [bench, row] = plan.days[0].exercises;
    expect(bench).toMatchObject({ exercise_id: 12, sets: 4, rep_min: 8, rep_max: 12, rest_seconds: 15, primary_muscle: 'chest' });
    expect(row).toMatchObject({ exercise_id: null, equipment_id: null, sets: 10, rep_min: 8, rep_max: 12 });
    expect(() => PlanSchema.parse({ days: [] })).toThrow();
  });

  it('normalizes a coach report', () => {
    const report = CoachReportSchema.parse({ overall_status: 'Progressing', wins: 'Bench up 5%', recommendations: [{ title: 'x' }, {}] });
    expect(report.overall_status).toBe('progressing');
    expect(report.wins).toEqual(['Bench up 5%']);
    expect(report.recommendations).toEqual([{ title: 'x', detail: '' }]);
    expect(CoachReportSchema.parse({ overall_status: 'great' }).overall_status).toBe('insufficient_data');
  });
});

describe('OpenRouter client', () => {
  it('sends model, messages, headers and JSON mode', async () => {
    const fetchImpl = jest.fn(async (_url: unknown, _init?: RequestInit) => completion('hello'));
    const reply = await chatCompletion({
      apiKey: 'sk-test',
      baseUrl: 'https://openrouter.ai/api/v1/',
      model: 'google/gemini-3.5-flash',
      messages: [{ role: 'user', content: 'hi' }],
      jsonMode: true,
      maxTokens: 100,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(reply.content).toBe('hello');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer sk-test');
    const body = JSON.parse(String(init?.body));
    expect(body).toMatchObject({ model: 'google/gemini-3.5-flash', max_tokens: 100, response_format: { type: 'json_object' } });
  });

  it('maps HTTP errors to friendly error kinds', async () => {
    const call = (status: number) =>
      chatCompletion({
        apiKey: 'k',
        baseUrl: 'https://x',
        model: 'm',
        messages: [],
        fetchImpl: (async () => jsonResponse({ error: { message: 'nope' } }, status)) as unknown as typeof fetch,
      });
    await expect(call(401)).rejects.toMatchObject({ kind: 'auth' });
    await expect(call(402)).rejects.toMatchObject({ kind: 'credits' });
    await expect(call(429)).rejects.toMatchObject({ kind: 'rate_limit' });
    await expect(call(400)).rejects.toMatchObject({ kind: 'bad_request' });
    await expect(call(502)).rejects.toMatchObject({ kind: 'server' });
  });

  it('reports missing key, network failures and empty answers', async () => {
    await expect(chatCompletion({ apiKey: '', baseUrl: 'https://x', model: 'm', messages: [] })).rejects.toMatchObject({
      kind: 'config',
    });
    const offline = (async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    await expect(
      chatCompletion({ apiKey: 'k', baseUrl: 'https://x', model: 'm', messages: [], fetchImpl: offline }),
    ).rejects.toMatchObject({ kind: 'network' });
    const empty = (async () => completion('   ')) as unknown as typeof fetch;
    await expect(
      chatCompletion({ apiKey: 'k', baseUrl: 'https://x', model: 'm', messages: [], fetchImpl: empty }),
    ).rejects.toBeInstanceOf(AiError);
  });

  it('lists models with vision capability and prices per million tokens', async () => {
    const fetchImpl = (async () =>
      jsonResponse({
        data: [
          { id: 'a/vision', name: 'Vision', architecture: { input_modalities: ['text', 'image'] }, pricing: { prompt: '0.0000003', completion: '0.0000025' } },
          { id: 'b/text', name: 'Text', architecture: { modality: 'text->text' }, pricing: {} },
        ],
      })) as unknown as typeof fetch;
    const models = await listModels('https://openrouter.ai/api/v1', fetchImpl);
    expect(models[0].inputModalities).toContain('image');
    expect(models[0].promptPricePerM).toBeCloseTo(0.3);
    expect(models[1].inputModalities).toEqual(['text']);
    expect(models[1].promptPricePerM).toBeNull();
  });
});

describe('AI services', () => {
  const ctx = (fetchImpl: jest.Mock) => ({
    apiKey: 'k',
    config: DEFAULT_AI_CONFIG,
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });

  it('sends the photo to the vision model and parses the result', async () => {
    const fetchImpl = jest.fn(async (_url: unknown, _init?: RequestInit) =>
      completion('```json\n{"items":[{"name":"Leg Press","category":"machine","primary_muscles":["quads"],"exercises":[{"name":"Leg Press","primary_muscle":"quads"}]}]}\n```'),
    );
    const scan = await scanEquipmentPhoto(ctx(fetchImpl), 'BASE64DATA');
    expect(scan.items[0].name).toBe('Leg Press');
    const body = JSON.parse(String(fetchImpl.mock.calls[0][1]?.body));
    expect(body.model).toBe(DEFAULT_AI_CONFIG.visionModel);
    const userContent = body.messages[1].content;
    expect(userContent[1]).toEqual({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,BASE64DATA' } });
  });

  it('retries once when the first reply is malformed', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(completion('I think you should do push ups'))
      .mockResolvedValueOnce(
        completion('{"name":"Full body","days":[{"name":"A","exercises":[{"exercise_id":1,"name":"Squat","primary_muscle":"quads","sets":3,"rep_min":5,"rep_max":8,"rest_seconds":150}]}]}'),
      );
    const plan = await generatePlan(ctx(fetchImpl), {
      profile: DEFAULT_PROFILE,
      equipment: [{ id: 1, name: 'Rack', category: 'rack' }],
      exercises: [{ id: 1, name: 'Squat', equipmentId: 1, primaryMuscle: 'quads' }],
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const retryBody = JSON.parse(String(fetchImpl.mock.calls[1][1]?.body));
    expect(retryBody.messages.at(-1).content).toContain('not valid JSON');
    const stored = planToNewPlan(plan, 'strength');
    expect(stored.days[0].exercises[0]).toMatchObject({ exerciseId: 1, repMin: 5, repMax: 8, restSeconds: 150 });
  });

  it('gives up with a clear error after two bad replies', async () => {
    const fetchImpl = jest.fn(async () => completion('{"days": []}'));
    await expect(
      generatePlan(ctx(fetchImpl), { profile: DEFAULT_PROFILE, equipment: [], exercises: [] }),
    ).rejects.toMatchObject({ kind: 'bad_response' });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe('label scan and workout of the day', () => {
  const ctx = (fetchImpl: jest.Mock) => ({
    apiKey: 'k',
    config: DEFAULT_AI_CONFIG,
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });

  it('reads a machine label, lists the catalog and keeps only real catalog keys', async () => {
    const fetchImpl = jest.fn(async (_url: unknown, _init?: RequestInit) =>
      completion(
        JSON.stringify({
          items: [
            { name: 'Seated Leg Curl', catalog_key: 'leg_curl_seated', category: 'machine', primary_muscles: ['hamstrings'], confidence: 0.92 },
            { name: 'Mystery Machine', catalog_key: 'not_a_key', category: 'machine' },
          ],
          notes: 'Life Fitness Signature Series',
        }),
      ),
    );
    const scan = await scanEquipmentPhoto(ctx(fetchImpl), 'IMG', { mode: 'label', hint: 'leg area' });
    expect(scan.items.map((i) => i.catalog_key)).toEqual(['leg_curl_seated', null]);
    const body = JSON.parse(String(fetchImpl.mock.calls[0][1]?.body));
    expect(body.messages[0].content).toContain('LABEL of one gym machine');
    expect(body.messages[0].content).toContain('leg_curl_seated=Seated Leg Curl');
    expect(body.messages[1].content[0].text).toContain('leg area');
  });

  it('builds today\'s workout around the focus, time and recent training', async () => {
    const fetchImpl = jest.fn(async (_url: unknown, _init?: RequestInit) =>
      completion(
        JSON.stringify({
          name: 'Push — heavy chest',
          notes: 'Bench first while fresh.',
          exercises: [
            { exercise_id: 2, name: 'Barbell Bench Press', primary_muscle: 'chest', sets: 4, rep_min: 5, rep_max: 8, rest_seconds: 150, notes: 'Leg drive' },
            { exercise_id: null, name: 'Cable Fly', equipment_id: 3, primary_muscle: 'chest', sets: 3, rep_min: 12, rep_max: 15, rest_seconds: 60 },
          ],
        }),
      ),
    );
    const workout = await generateWorkout(ctx(fetchImpl), {
      profile: DEFAULT_PROFILE,
      focus: { label: 'Push', muscles: ['chest', 'shoulders', 'triceps'] },
      request: 'no overhead pressing',
      minutes: 45,
      energy: 'low',
      equipment: [{ id: 3, name: 'Cable Crossover', category: 'cable' }],
      exercises: [{ id: 2, name: 'Barbell Bench Press', equipmentId: 1, primaryMuscle: 'chest' }],
      recentMuscles: [{ muscle: 'back', sets: 12, daysAgo: 1 }],
      recentExercises: [{ id: 2, name: 'Barbell Bench Press', daysAgo: 4, lastSets: '80×6, 80×5' }],
    });
    expect(workout.exercises).toEqual([
      expect.objectContaining({ exerciseId: 2, sets: 4, repMin: 5, repMax: 8, notes: 'Leg drive' }),
      expect.objectContaining({ exerciseId: null, equipmentId: 3, name: 'Cable Fly' }),
    ]);
    const body = JSON.parse(String(fetchImpl.mock.calls[0][1]?.body));
    expect(body.messages[0].content).toContain("Today's focus: Push (target muscles: chest, shoulders, triceps)");
    expect(body.messages[0].content).toContain('about 45 minutes');
    expect(body.messages[0].content).toContain('Energy today: low');
    const payload = JSON.parse(body.messages[1].content);
    expect(payload.extra_request).toBe('no overhead pressing');
    expect(payload.recent_muscles).toEqual([{ muscle: 'back', sets: 12, days_ago: 1 }]);
    expect(payload.recent_exercises[0].last_sets).toBe('80×6, 80×5');
  });
});

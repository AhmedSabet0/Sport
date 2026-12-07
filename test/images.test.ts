import { generateImage, imageFromChatReply, machinePicturePrompt } from '../src/ai/images';
import { listModels } from '../src/ai/openrouter';
import { CATALOG_IN_ORDER, EQUIPMENT_CATALOG } from '../src/domain/catalog';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const B64 = 'A'.repeat(400);

describe('picture generation', () => {
  const base = { apiKey: 'k', baseUrl: 'https://openrouter.ai/api/v1', model: 'google/gemini-3.1-flash-image', prompt: 'p' };

  it('uses the images endpoint as JPEG 4:3 and reports the cost', async () => {
    const fetchImpl = jest.fn(async (_url: unknown, _init?: RequestInit) =>
      json({ created: 1, data: [{ b64_json: B64, media_type: 'image/jpeg' }], usage: { cost: 0.067 } }),
    );
    const image = await generateImage({ ...base, fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(image).toEqual({ base64: B64, mediaType: 'image/jpeg', cost: 0.067 });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/images');
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: 'google/gemini-3.1-flash-image',
      aspect_ratio: '4:3',
      output_format: 'jpeg',
      n: 1,
    });
  });

  it('falls back to chat completions when /images is missing', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(json({ error: { message: 'Not found' } }, 404))
      .mockResolvedValueOnce(
        json({
          choices: [{ message: { content: 'here', images: [{ type: 'image_url', image_url: { url: `data:image/png;base64,${B64}` } }] } }],
        }),
      );
    const image = await generateImage({ ...base, baseUrl: 'https://proxy.example/v1', fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(image.mediaType).toBe('image/png');
    expect(image.base64).toBe(B64);
    const body = JSON.parse(String(fetchImpl.mock.calls[1][1]?.body));
    expect(fetchImpl.mock.calls[1][0]).toBe('https://proxy.example/v1/chat/completions');
    expect(body).toMatchObject({ modalities: ['image', 'text'], image_config: { aspect_ratio: '4:3' } });
  });

  it('turns API errors into clear messages and never falls back on them', async () => {
    const fetchImpl = jest.fn(async () => json({ error: { message: 'Insufficient credits' } }, 402));
    await expect(generateImage({ ...base, fetchImpl: fetchImpl as unknown as typeof fetch })).rejects.toMatchObject({ kind: 'credits' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await expect(generateImage({ ...base, apiKey: '' })).rejects.toMatchObject({ kind: 'config' });
    const empty = jest.fn(async () => json({ data: [] }));
    await expect(generateImage({ ...base, fetchImpl: empty as unknown as typeof fetch })).rejects.toMatchObject({ kind: 'bad_response' });
  });

  it('reads images from either message.images or content parts', () => {
    expect(imageFromChatReply({ choices: [{ message: { content: [{ type: 'image_url', image_url: { url: `data:image/webp;base64,${B64}` } }] } }] })).toMatchObject({
      mediaType: 'image/webp',
    });
    expect(imageFromChatReply({ choices: [{ message: { content: 'no image' } }] })).toBeNull();
    expect(imageFromChatReply(null)).toBeNull();
  });

  it('builds an anatomical prompt with the machine, exercise and muscles', () => {
    const prompt = machinePicturePrompt({
      name: 'Lat Pulldown Machine',
      hint: 'A seat with thigh pads and a long bar overhead.',
      muscles: ['back', 'biceps', 'other', 'full_body'],
      exercise: 'Lat Pulldown',
    });
    expect(prompt).toContain('Lat Pulldown Machine');
    expect(prompt).toContain('"Lat Pulldown"');
    expect(prompt).toContain('(back, biceps, full body) are highlighted in red');
    expect(prompt).toContain('No text');
    expect(prompt).not.toMatch(/\([^)]*\bother\b[^)]*\) are highlighted/);
  });
});

describe('catalog size and model list', () => {
  it('offers about 90 machines, asked in section order', () => {
    expect(EQUIPMENT_CATALOG.length).toBeGreaterThanOrEqual(90);
    expect(CATALOG_IN_ORDER).toHaveLength(EQUIPMENT_CATALOG.length);
    expect(CATALOG_IN_ORDER[0].section).toBe('Free weights & benches');
    expect(CATALOG_IN_ORDER[CATALOG_IN_ORDER.length - 1].section).toBe('Accessories');
  });

  it('knows which models create images', async () => {
    const fetchImpl = (async () =>
      json({
        data: [
          { id: 'g/img', architecture: { input_modalities: ['text', 'image'], output_modalities: ['image', 'text'] } },
          { id: 'g/txt', architecture: { modality: 'text->text' } },
        ],
      })) as unknown as typeof fetch;
    const models = await listModels('https://openrouter.ai/api/v1', fetchImpl);
    expect(models[0].outputModalities).toContain('image');
    expect(models[1].outputModalities).toEqual(['text']);
  });
});

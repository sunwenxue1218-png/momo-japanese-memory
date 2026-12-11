import { spawn } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'vite';

const projectRoot = process.cwd();
const audioDir = path.join(projectRoot, 'src', 'assets', 'audio');
const pythonPath = path.join(projectRoot, '.tmp', 'pylibs');

function runEdgeTts(text, outputPath) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'python',
      [
        '-m',
        'edge_tts',
        '--voice',
        'ja-JP-NanamiNeural',
        '--rate=-12%',
        '--text',
        text,
        '--write-media',
        outputPath,
      ],
      {
        cwd: projectRoot,
        env: { ...process.env, PYTHONPATH: pythonPath },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );

    let errorText = '';
    child.stderr.on('data', (chunk) => {
      errorText += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`edge-tts failed (${code}): ${errorText}`));
    });
  });
}

async function runPool(jobs, concurrency = 4) {
  let cursor = 0;
  let completed = 0;

  async function worker() {
    while (cursor < jobs.length) {
      const job = jobs[cursor];
      cursor += 1;
      await job.run();
      completed += 1;
      if (completed % 10 === 0 || completed === jobs.length) {
        console.log(`Generated ${completed}/${jobs.length}`);
      }
    }
  }

  await Promise.all(
    Array.from({ length: concurrency }, () => worker()),
  );
}

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
});

try {
  const content = await vite.ssrLoadModule('/src/data/content.ts');
  await rm(audioDir, { recursive: true, force: true });
  await mkdir(audioDir, { recursive: true });

  const entries = [
    ...content.WORD_ENTRIES.map((entry) => ({
      id: entry.id,
      text: entry.reading.split('／')[0],
    })),
    ...content.SENTENCE_ENTRIES.map((entry) => ({
      id: entry.id,
      text: entry.reading,
    })),
  ];

  const jobs = entries.map((entry) => ({
    entry,
    outputPath: path.join(audioDir, `${entry.id}.mp3`),
  }));

  await runPool(
    jobs.map((job) => ({
      run: () => runEdgeTts(job.entry.text, job.outputPath),
    })),
  );

  const imports = jobs
    .map(
      (job, index) =>
        `import audio${index} from '../assets/audio/${job.entry.id}.mp3?inline';`,
    )
    .join('\n');
  const records = jobs
    .map((job, index) => `  '${job.entry.id}': audio${index},`)
    .join('\n');
  const generated = `${imports}

export const AUDIO_DATA: Record<string, string> = {
${records}
};
`;

  await writeFile(
    path.join(projectRoot, 'src', 'data', 'audio.generated.ts'),
    generated,
    'utf8',
  );
  console.log(`Wrote ${entries.length} audio clips and audio.generated.ts`);
} finally {
  await vite.close();
}

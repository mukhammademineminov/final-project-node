import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { openApiSpec } from '../src/docs/openapi';

async function main(): Promise<void> {
  const outputPath = resolve(process.cwd(), 'docs/openapi.json');
  await writeFile(outputPath, `${JSON.stringify(openApiSpec, null, 2)}\n`);
  process.stdout.write(`Wrote ${outputPath}\n`);
}

void main();

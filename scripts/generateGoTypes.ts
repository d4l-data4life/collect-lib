// Generates pkg/types, the Go twin of src/types (see README_GO.md). Run with `yarn generate:go`.
import { execFileSync } from 'child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import ts from 'typescript';
import { GENERATED_HEADER, generateGoTypes } from './go-types/generate';

const root = resolve(__dirname, '..');
const outDir = join(root, 'pkg', 'types');
const entry = join(root, 'src', 'types', 'index.ts');

const config = ts.getParsedCommandLineOfConfigFile(
  join(root, 'tsconfig.json'),
  {},
  {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
    },
  }
);
const program = ts.createProgram([entry], config!.options);
const files = generateGoTypes(program, entry, join(root, 'src'));

// Remove generated files first, so a TS file that went away takes its Go file with it.
for (const file of readdirSync(outDir).filter((f) => f.endsWith('.go'))) {
  if (readFileSync(join(outDir, file), 'utf8').startsWith(GENERATED_HEADER)) {
    rmSync(join(outDir, file));
  }
}
for (const [file, source] of Object.entries(files)) {
  writeFileSync(join(outDir, file), source);
}
execFileSync('gofmt', ['-w', ...Object.keys(files).map((file) => join(outDir, file))], { stdio: 'inherit' });

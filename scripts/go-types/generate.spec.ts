import ts from 'typescript';
import { generateGoTypes } from './generate';

const ENTRY = '/src/types/index.ts';

// Generates Go from in-memory TS files (path → source); the entry is /src/types/index.ts.
const generate = (files: Record<string, string>): Record<string, string> => {
  const options: ts.CompilerOptions = {
    strict: true,
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.CommonJS,
    moduleResolution: ts.ModuleResolutionKind.Node10,
    types: [],
  };
  const host = ts.createCompilerHost(options);
  const getSourceFile = host.getSourceFile;
  host.getSourceFile = (name, languageVersion, ...rest) =>
    name in files
      ? ts.createSourceFile(name, files[name], languageVersion, true)
      : getSourceFile(name, languageVersion, ...rest);
  host.fileExists = (name) => name in files || ts.sys.fileExists(name);
  host.readFile = (name) => files[name] ?? ts.sys.readFile(name);
  host.directoryExists = (name) =>
    Object.keys(files).some((file) => file.startsWith(`${name}/`)) || ts.sys.directoryExists(name);
  const program = ts.createProgram([ENTRY], options, host);
  const diagnostics = ts
    .getPreEmitDiagnostics(program)
    .map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '));
  if (diagnostics.length > 0) {
    throw new Error(`invalid TS: ${diagnostics.join('; ')}`);
  }
  return generateGoTypes(program, ENTRY, '/src');
};

// Collapses whitespace, so expectations need not match gofmt's alignment.
const norm = (go: string) => go.replace(/\s+/g, ' ').trim();

const generateOne = (source: string): string => norm(generate({ [ENTRY]: source })['types.go']);

describe('generateGoTypes', () => {
  it('turns an object type into a struct with json tags, omitting optional fields when zero', () => {
    const go = generateOne(`
      export type Consent = {
        name: string;
        tenantID: string;
        utcOffsetMinutes: string;
        published?: string;
        enabled: boolean;
        withheld?: boolean;
      };
    `);
    expect(go).toContain(
      norm(`type Consent struct {
        Name string \`json:"name"\`
        TenantID string \`json:"tenantID"\`
        UTCOffsetMinutes string \`json:"utcOffsetMinutes"\`
        Published string \`json:"published,omitzero"\`
        Enabled bool \`json:"enabled"\`
        Withheld *bool \`json:"withheld,omitzero"\`
      }`)
    );
  });

  it('turns a string literal union into a string type with a constant per value', () => {
    const go = generateOne(`
      // #### FrequencyType
      // Type | Description
      export type FrequencyType =
        // single | Occurs only once
        | 'single'
        // onDemand | There is a button that allows you to add one at any point
        | 'onDemand'
        | 'dexcom_g6+'
        | 'follow-up';
    `);
    expect(go).toContain(
      norm(`type FrequencyType string

      const (
        // Occurs only once
        FrequencyTypeSingle FrequencyType = "single"
        // There is a button that allows you to add one at any point
        FrequencyTypeOnDemand FrequencyType = "onDemand"
        FrequencyTypeDexcomG6Plus FrequencyType = "dexcom_g6+"
        FrequencyTypeFollowUp FrequencyType = "follow-up"
      )`)
    );
  });

  it('turns numbers into float64 unless a trailing go: comment names another numeric type', () => {
    const go = generateOne(`
      export type TaskFrequency = {
        threshold: number;
        factor?: number; // go:int
        // retainCTAs | false | number | Previous CTAs that remain active
        retainCTAs: number[]; // go:int64
      };
    `);
    expect(go).toContain(
      norm(`type TaskFrequency struct {
        Threshold float64 \`json:"threshold"\`
        Factor *int \`json:"factor,omitzero"\`
        // Previous CTAs that remain active
        RetainCTAs []int64 \`json:"retainCTAs"\`
      }`)
    );
  });

  it('refers to named types, generating those from outside src/types in a file of their own', () => {
    const files = generate({
      [ENTRY]: `export * from './program';`,
      '/src/types/program.ts': `
        import { DEVICE_KEY } from '../devices/types';
        // ### Program
        // The study definition.
        // Properties | Required | Type | Description
        export type Program = {
          content: ProgramContent;
          featured?: ProgramContent;
          device?: DEVICE_KEY;
        };
        export type ProgramContent = { title: string };
      `,
      '/src/devices/types.ts': `export type DEVICE_KEY = 'DOT' | 'H10';`,
    });
    expect(norm(files['program.go'])).toContain(
      norm(`// The study definition.
      type Program struct {
        Content ProgramContent \`json:"content"\`
        Featured *ProgramContent \`json:"featured,omitzero"\`
        Device DeviceKey \`json:"device,omitzero"\`
      }`)
    );
    expect(norm(files['program.go'])).toContain(norm('type ProgramContent struct {'));
    expect(norm(files['devices.go'])).toContain(
      norm('type DeviceKey string const ( DeviceKeyDOT DeviceKey = "DOT"')
    );
  });

  it('flattens extends and intersections into one struct', () => {
    const go = generateOne(`
      export interface ResponseBase { name: string; recipients?: string[] }
      export interface Message extends ResponseBase { recipients: string[] }
      export type ProgramStepBase = { required: boolean };
      export type ProgramTokenStep = ProgramStepBase & { tokenLength: number };
    `);
    expect(go).toContain(
      norm(`type Message struct {
        Recipients []string \`json:"recipients"\`
        Name string \`json:"name"\`
      }`)
    );
    expect(go).toContain(
      norm(`type ProgramTokenStep struct {
        Required bool \`json:"required"\`
        TokenLength float64 \`json:"tokenLength"\`
      }`)
    );
  });

  it('turns strings into time.Time with a trailing go:time comment', () => {
    const go = generateOne(`
      export type SubjectCompletion = {
        startDate: string; // go:time
        endDate?: string; // go:time
        responseTimes?: { [responseName: string]: string }; // go:time
      };
    `);
    expect(go).toContain('import ( "time" )');
    expect(go).toContain(
      norm(`type SubjectCompletion struct {
        StartDate time.Time \`json:"startDate"\`
        EndDate *time.Time \`json:"endDate,omitzero"\`
        ResponseTimes map[string]time.Time \`json:"responseTimes,omitzero"\`
      }`)
    );
  });

  it('fails on a go: comment that names no numeric type', () => {
    expect(() => generateOne(`export type T = { factor: number; // go:string\n };`)).toThrow(
      'T.factor: go:string is not a Go numeric type or time'
    );
  });

  it.each([
    ['a function', 'onChange: () => void', 'T.onChange: cannot map () => void'],
    ['a class from the standard library', 'loaded: Promise<string>', 'T.loaded: cannot map Promise<string>'],
    ['a bigint', 'size: bigint', 'T.size: cannot map bigint'],
    ['a symbol', 'key: symbol', 'T.key: cannot map symbol'],
  ])('fails on %s', (_, field, error) => {
    expect(() => generateOne(`export type T = { ${field} };`)).toThrow(error);
  });

  it('turns index signatures, Records and mapped types into maps', () => {
    const go = generateOne(`
      export type DeviceType = 'DOT' | 'H10';
      export type TranslatedString = { [key: string]: string };
      export type Display = {
        scores: Record<string, { [code: string]: number }>;
        charts?: { [key in DeviceType]?: string[] };
        label: { name: string } & TranslatedString;
      };
    `);
    expect(go).toContain(norm('type TranslatedString map[string]string'));
    expect(go).toContain(
      norm(`type Display struct {
        Scores map[string]map[string]float64 \`json:"scores"\`
        Charts map[DeviceType][]string \`json:"charts,omitzero"\`
        Label map[string]string \`json:"label"\`
      }`)
    );
  });

  it('turns Pick and Partial of an object type into a struct', () => {
    const go = generateOne(`
      export type Survey = { name: string; withheld: boolean; publishedAt?: string };
      export type CompletionTask = Pick<Survey, 'name' | 'publishedAt'>;
      export type SurveyPatch = Partial<Survey>;
    `);
    expect(go).toContain(
      norm(`type CompletionTask struct {
        Name string \`json:"name"\`
        PublishedAt string \`json:"publishedAt,omitzero"\`
      }`)
    );
    expect(go).toContain(norm('type SurveyPatch struct { Name string `json:"name,omitzero"`'));
  });

  it('turns Dates into time.Time, nullable types into pointers, tuples into arrays and mixed unions into any', () => {
    const go = generateOne(`
      export type ConsentTimes = { [key: string]: Date | null };
      export type Signal = {
        date: Date;
        seenAt?: Date;
        value: Uint8Array;
        location: [string, string];
        answer: string | string[];
        metadata?: { [key: string]: string | number };
      };
    `);
    expect(go).toContain('import ( "time" )');
    expect(go).toContain(norm('type ConsentTimes map[string]*time.Time'));
    expect(go).toContain(
      norm(`type Signal struct {
        Date time.Time \`json:"date"\`
        SeenAt *time.Time \`json:"seenAt,omitzero"\`
        Value []byte \`json:"value"\`
        Location [2]string \`json:"location"\`
        Answer any \`json:"answer"\`
        Metadata map[string]any \`json:"metadata,omitzero"\`
      }`)
    );
  });

  it('merges a union of object types into one struct with the fields of all members', () => {
    const go = generateOne(`
      export type ConditionType = 'date' | 'and' | 'offset';
      // ### StepCondition
      export type StepCondition = DateCondition | AndCondition | OffsetCondition;
      export type StepConditionBase = {
        // type | true | ConditionType | Type of the condition
        type: ConditionType;
        offset?: string;
      };
      export type DateCondition = StepConditionBase & { type: 'date'; date: string };
      export type AndCondition = StepConditionBase & { type: 'and'; items: StepCondition[] };
      export type OffsetCondition = StepConditionBase & { type: 'offset'; offset: string; item: StepCondition };
    `);
    expect(go).toContain(
      norm(`type StepCondition struct {
        // Type of the condition
        Type ConditionType \`json:"type"\`
        Offset string \`json:"offset,omitzero"\`
        Date string \`json:"date,omitzero"\`
        Items []StepCondition \`json:"items,omitzero"\`
        Item *StepCondition \`json:"item,omitzero"\`
      }`)
    );
    expect(go).toContain(
      norm('type DateCondition struct { // Type of the condition Type ConditionType `json:"type"`')
    );
  });

  it('uses the named union a field is declared with, or the only exported union with exactly its values', () => {
    const files = generate({
      [ENTRY]: `
        export * from './stepCondition';
        export type QuestionType = 'coding' | 'date';
        export type OperatorType = Operators['operator'];
        type Operators = { operator: '=' | '!=' };
      `,
      '/src/types/stepCondition.ts': `
        import { OperatorType } from './index';
        export type StepCondition =
          | { questionType: 'coding'; operator: OperatorType }
          | { questionType: 'date' };
      `,
    });
    expect(Object.keys(files).sort()).toEqual(['step_condition.go', 'types.go']);
    expect(norm(files['step_condition.go'])).toContain(
      norm(`type StepCondition struct {
        QuestionType QuestionType \`json:"questionType"\`
        Operator OperatorType \`json:"operator,omitzero"\`
      }`)
    );
  });

  it('merges fields of different types into any, and names merged literals after the named union they come from', () => {
    const go = generateOne(`
      export type InputType = 'decimal' | 'string' | 'list' | 'matrix';
      export type AnswerItem =
        | { type: Exclude<InputType, 'list' | 'matrix'>; response: string | undefined }
        | { type: 'list'; response: string[] | undefined }
        | { type: 'matrix'; items: string[] };
    `);
    expect(go).toContain(
      norm(`type AnswerItem struct {
        Type InputType \`json:"type"\`
        Response any \`json:"response,omitzero"\`
        Items []string \`json:"items,omitzero"\`
      }`)
    );
  });

  it('generates exported constants and aliases, maps RecursiveKeyOf to string and skips generic types', () => {
    const go = generateOne(`
      export const RECORDING_MODEL_CURRENT_VERSION = '0.0.6';
      export const isScalar = (x: unknown) => typeof x === 'string';
      export type ResponseState = 'draft' | 'sent';
      export type MessageState = ResponseState;
      export type RecursiveKeyOf<T extends object> = { [K in keyof T & string]: K }[keyof T & string];
      export type Consent = { name: string; text: { [key: string]: string } };
      export type ConsentPath = RecursiveKeyOf<Consent>;
    `);
    expect(go).toContain(norm('const RecordingModelCurrentVersion = "0.0.6"'));
    expect(go).toContain(norm('type MessageState = ResponseState'));
    expect(go).toContain(norm('type ConsentPath string'));
    expect(go).not.toContain('RecursiveKeyOf');
    expect(go).not.toContain('IsScalar');
  });

  it('names anonymous objects and string literal unions after their owner and field', () => {
    const go = generateOne(`
      export type Featured = {
        effort?: { amount: number; unit: 'minutes' | 'hours' };
        blocks: { text: string }[];
        theme?: 'D4L' | 'GREEN';
        kind: 'single';
      };
    `);
    expect(go).toContain(
      norm(`type Featured struct {
        Effort *FeaturedEffort \`json:"effort,omitzero"\`
        Blocks []FeaturedBlocks \`json:"blocks"\`
        Theme FeaturedTheme \`json:"theme,omitzero"\`
        Kind string \`json:"kind"\`
      }`)
    );
    expect(go).toContain(
      norm(`type FeaturedEffort struct {
        Amount float64 \`json:"amount"\`
        Unit FeaturedEffortUnit \`json:"unit"\`
      }`)
    );
    expect(go).toContain(
      norm('type FeaturedEffortUnit string const ( FeaturedEffortUnitMinutes FeaturedEffortUnit = "minutes"')
    );
    expect(go).toContain(norm('type FeaturedBlocks struct { Text string `json:"text"` }'));
    expect(go).toContain(norm('type FeaturedTheme string const ( FeaturedThemeD4L FeaturedTheme = "D4L"'));
  });
});

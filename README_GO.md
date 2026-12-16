# collect-lib for Go

collect-lib is also a Go module, `github.com/d4l-data4life/collect-lib`. Go services use the
same implementation as Phoenix and Research Studio: there is no Go port. The TypeScript is
compiled into a JavaScript bundle, embedded in a Go package, and run in-process with
[goja](https://github.com/dop251/goja), a pure-Go JavaScript interpreter (no cgo, no Node).

- [Using it](#using-it)
- [Packages](#packages)
- [How it works](#how-it-works)
- [Exporting another function to Go](#exporting-another-function-to-go)
- [Maintenance](#maintenance)
- [Limits](#limits)

## Using it

```sh
go get github.com/d4l-data4life/collect-lib@latest
```

**Versions** are the npm release tags: `go get github.com/d4l-data4life/collect-lib@vX.Y.Z`
gives exactly the code published to npm as X.Y.Z. Unreleased work can be tried from any pushed
branch or commit (`go get github.com/d4l-data4life/collect-lib@<branch>`), which resolves to
a pseudo-version.
Tags from before the move to d4l-data4life declare the old module path and don't resolve under this one.

## Packages

| Package                 | Wraps (TypeScript)                                                               | Go API                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `pkg/fhirquestionnaire` | `generateFHIRQuestionnaire`, `parseFHIRQuestionnaire` (`src/fhir/questionnaire`) | `Generate(*Questionnaire, Options)`, `Parse(map[string]fhir5.Questionnaire)`                      |
| `pkg/guard`             | `generateStepGuard` (`src/helper/guard.ts`)                                      | `FulfillmentDate(StepCondition, Params)`                                                          |
| `pkg/categoricallabels` | `CATEGORICAL_LABELS` (`src/devices/annotations/categoricalLabels.ts`)            | `Label(deviceName, annotationType, column, code)`                                                 |
| `pkg/completion`        | `evaluateCriteria`, `isRelativeScheduleAllowed` (`src/completion/criteria.ts`)   | `EvaluateCriteria(types.CriteriaInput)`, `IsRelativeScheduleAllowed(types.RelativeScheduleInput)` |
| `pkg/types`             | types only: generated from `src/types`                                           | `Program`, `Survey`, `SubjectCompletion`, `CriteriaInput`, …                                      |

### pkg/fhirquestionnaire

Converts between a Questionnaire Definition (the research-pillars `Questionnaire` proto) and one FHIR R5 Questionnaire per language.
Generation and Parsing are exact inverses for Canonical Definitions (see `GLOSSARY.md`).

```go
import (
	"errors"

	"github.com/d4l-data4life/collect-lib/pkg/fhirquestionnaire"
	"github.com/d4l-data4life/go-fhir/pkg/fhir5"
)

// pq is a *researchpillars.Questionnaire from grpc-modules; fhir maps language → fhir5.Questionnaire
fhir, err := fhirquestionnaire.Generate(pq, fhirquestionnaire.Options{
	BaseURL:     "https://example.org/fhir/r5",
	StaticURL:   "https://example.org/api/static",
	ProgramName: "my_program",
	Languages:   []string{"en", "de"},
	Date:        changedAt.UTC().Format(time.RFC3339),
	Timestamp:   changedAt.UTC().Format(time.RFC3339),
})
if errors.Is(err, fhirquestionnaire.ErrInvalidDefinition) {
	// Generation rejected the definition (e.g. a missing translation)
}

q, err := fhirquestionnaire.Parse(map[string]fhir5.Questionnaire{"en": en, "de": de})
if errors.Is(err, fhirquestionnaire.ErrInvalidQuestionnaire) {
	// Parsing rejected the input (e.g. missing name or version) → a client error
}
```

- **Deterministic:** Generation reads no environment or clock.
  URLs, languages, `Questionnaire.date` and `expansion.timestamp` come from `Options`, and `expansion.identifier` is a UUIDv5 of (value set URL, language, timestamp).
  Equal inputs give equal output.
- **Languages:** the questionnaires passed to `Parse` are expected to be translations of each other.
  Only texts (title, question texts, answer labels) are taken from every language.
  Everything else (name, version, which items exist and their order, types, `required`, `enableWhen`, codes) comes from the alphabetically first language code, because Go passes the map with its keys sorted.
  This only matters if the language versions differ.
- **Errors:** errors caused by the input wrap `ErrInvalidDefinition` (`Generate`) or `ErrInvalidQuestionnaire` (`Parse`).
  Any other error points to a bug in collect-lib.
- **Output types:** results are decoded strictly into the go-fhir and grpc-modules Go types, so a field they don't model fails loudly instead of being dropped.
  `go.mod` requires the same grpc-modules version as `package.json`, so your service always has proto types at least as new as the ones the bundle reads and writes.
- **Speed:** about 9 ms for `Generate` and 4 ms for `Parse` with the 25-question en+de fixture on an Apple M-series laptop.
- **Concurrency:** safe to call from many goroutines.

### pkg/guard

Works out when a program step condition (`start`, `end`, `requiredCondition`) counts as
fulfilled, the same way Phoenix does.

```go
import "github.com/d4l-data4life/collect-lib/pkg/guard"

cond := types.StepCondition{Type: types.ConditionTypeConsent, ConsentKey: "study", Offset: "P7D"}
when, err := guard.FulfillmentDate(cond, guard.Params{
	ConsentTimes: types.ConsentTimes{"study": &consentGiven},
})
// when == nil: not fulfilled (yet)
```

- **Input:** the condition is a `types.StepCondition`, with `Type` deciding which fields apply.
  `Params` holds what the conditions refer to: survey answers with their dates, and consent, routine and response times.
- **Unknown condition types** are logged and treated as never fulfilled (`nil`, no error), as
  in TypeScript. Conditions the TS code can't process, like an `and` without `items`, return
  `ErrInvalidCondition`.
- **Time zone:** day, week and month offsets are calendar arithmetic in the service's local
  time zone (see [Limits](#limits)).
- **Speed:** under 1 ms per call.

### pkg/completion

Evaluates Recipient Criteria the same way the studio does: per participant their Latest Window of a Task (Beginning, Expiration, Completion Status), whether it has the criteria's status, and with a Relative Schedule the planned release time, matching or not.
It also checks a Relative Schedule against the range rules for N.

```go
import "github.com/d4l-data4life/collect-lib/pkg/completion"

results, err := completion.EvaluateCriteria(types.CriteriaInput{
	Statistics:       subjects, // data-receiver completion statistics plus responseTimes, by subject ID
	Criteria:         types.RecipientCriteria{TaskType: types.TaskTypeQuestionnaire, TaskName: "q3", Status: types.CompletionStatusPending},
	RelativeSchedule: &types.RelativeSchedule{Amount: 1, Unit: types.RelativeScheduleUnitDays, Anchor: types.RelativeScheduleAnchorExpiration},
	Task:             q3,    // the criteria's Task
	Steps:            steps, // the program's steps, all phases
	Now:              &now, // nil means time.Now()
})
// results["subject-id"].Matches, .LatestWindow, .PlannedReleaseTime

allowed, err := completion.IsRelativeScheduleAllowed(types.RelativeScheduleInput{
	Criteria:         criteria,
	RelativeSchedule: schedule,
	Task:             q3,
	Steps:            steps,
})
```

- **Input:** `Task` is a `types.CompletionTask`, which holds only the fields of a survey or routine payload the calculation needs, so either can be decoded into it.
  Criteria, Relative Schedule and steps are the `pkg/types` types.
  Statistics are `types.SubjectCompletion`, the type data-receiver's completion statistics are served with.
- **Time zones:** windows are calculated in each participant's zone, as in the studio, not in the service's.
  luxon has no IANA zones without `Intl`, so the bundle takes their offsets from Go's `time.LoadLocation` through a Go function defined with `jsbundle.WithGlobal`.
  Time zone data is embedded (`time/tzdata`), so zones load in images without it.
  A zone Go cannot load falls back to the participant's UTC offset, which drifts by an hour across DST changes.
- **Errors:** input the TS code can't process (e.g. an `and` condition without `items`) returns `ErrInvalidInput`.
  A missing Task or step is not an error: nobody matches, and no Relative Schedule is allowed.
- **Speed:** for 1000 participants on an Apple M1 Pro, about 0.9 s for a single Task and 1.2 s for a daily Task, however long they have been in the study.
  Time grows linearly with the number of participants.
  Call it once per item and release run, not per participant.
- **Memory:** a call for 1000 participants allocates about 570 MB (single Task) to 810 MB (daily Task), nearly all of it short-lived luxon dates.
  The heap stays under about 55 MB, so the cost is garbage collection time rather than memory held.
  Keep work that doesn't depend on the participant, like parsing a Task's times, out of the per-participant path: goja allocates about 11× what Node does for the same code.
- **Benchmark:** `BenchmarkEvaluateCriteria` measures both cases with 1000 participants: `go test ./pkg/completion -run '^$' -bench . -benchmem`.
- **Concurrency:** safe to call from many goroutines.

### pkg/types

The Go twin of the TS types in `src/types`: programs, surveys, routines, displays, consents, messages, notifications, responses and recordings, data-receiver's completion statistics and the input and result of `evaluateCriteria`, plus the device and tracking types they use.
The package has no dependencies and loads no JavaScript bundle.

```go
import "github.com/d4l-data4life/collect-lib/pkg/types"

var program types.Program
err := json.Unmarshal(payload, &program)
for _, step := range slices.Concat(program.Phases...) {
	if step.Type == types.ProgramStepTypeSurvey { /* step.SurveyName */ }
}
```

The types are generated: don't edit `pkg/types/*.go` by hand, change the TS type and run `yarn generate:go`.
The generator (`scripts/generateGoTypes.ts`) maps TS to Go like this:

| TS                                                                 | Go                                                                     |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| object type, interface, `extends`, `A & B`                         | one struct with all fields and their `json` tags                       |
| union of object types, e.g. `ProgramStep`                          | one struct with the fields of all members, optional unless all have it |
| union of string literals, e.g. `FrequencyType`                     | `type FrequencyType string` and a constant per value                   |
| an inline union of string literals or object in a field            | a type named after owner and field, e.g. `RelativeScheduleUnit`        |
| `{ [key: string]: T }`, `Record<string, T>`, `{ [k in Keys]?: T }` | `map[string]T`, `map[Keys]T`                                           |
| `number`                                                           | `float64`, or the type of a trailing `// go:int` comment on the field  |
| a `string` with a trailing `// go:time` comment                    | `time.Time`, for ISO 8601 timestamps                                   |
| `Date`, `T \| null`                                                | `time.Time`, `*T`                                                      |
| a union of different kinds, e.g. `string \| string[]`              | `any`                                                                  |
| `RecursiveKeyOf<T>` paths                                          | `string`                                                               |

- **Optional fields** have `omitzero`; optional booleans, numbers and structs are pointers, so `false`, `0` and `{}` survive a round trip.
  An optional string set to `""` is dropped when encoding.
- **Literal unions in fields:** a field uses the named union it is declared with, or the only exported union with the same values.
  Otherwise the generator names a new type after owner and field.
- **Unknown fields** in payloads are dropped when decoding, so don't decode and re-encode a stored payload you didn't write.
- The generator fails on a TS type it cannot map, or on two Go types with the same name.

### pkg/categoricallabels

Turns the codes collect-lib writes for categorical values (sleep stages, activity levels,
workout types, …) back into their labels, the same way `categoricalLabel` does in TypeScript.

```go
import "github.com/d4l-data4life/collect-lib/pkg/categoricallabels"

label, ok := categoricallabels.Label("Google Health", "heartRateZone", "heartRateZone", 2)
// label == "CARDIO", ok == true; ok == false if there is no label for the code
```

- **Input:** `deviceName` is the device's full name (`DEVICE_KEY_TO_NAME[…].fullName`, as in
  the recording's Device resource), `annotationType` the annotation item's `type`, and
  `column` the item type or, for multi-channel items, the channel label.
- **Lookup:** device-specific tables win over the `AnyDevice` ones.
- **Speed:** the JS runs once, when the package loads, to read the whole registry. `Label` is
  a plain map lookup after that, since it is meant to be called for every exported value.
- **Concurrency:** safe to call from many goroutines.

## How it works

```
src/…/*.ts ──yarn build (tsup)──▶ pkg/<package>/bundle/bundle.js ──go:embed──▶ pkg/<package>
                                    (committed IIFE, global `Exports`)          │
                                                                                ▼
                                                                    pkg/internal/jsbundle (goja)
```

1. **Bundling.** `tsup.config.ts` has a `goBundles` map (Go package → TS entry file). For each
   entry, `yarn build` writes a self-contained IIFE to `pkg/<package>/bundle/bundle.js`:
   - The output targets ES2017, the language level goja supports.
   - It resolves dependencies for the browser, so libraries pick pure-JS code over Node built-ins.
     For example, `uuid`'s `v5` brings its own SHA-1 instead of `node:crypto`.
   - Its exports end up on the global `Exports`, because goja has no module system.
   - It is left unminified so changes show up readably in PR diffs.
2. **Committing.** Go modules are downloaded from git, not from a registry. A Go service only
   gets files that are committed at the tag, so the bundles have to be committed, unlike the
   ignored `dist/`. CI rebuilds them and fails if anything under `pkg/` changes.
3. **Running.** Each Go package embeds its bundle and loads it once with `jsbundle.MustLoad`.
   `pkg/internal/jsbundle` keeps a pool of goja runtimes, because one runtime can't be used from
   two goroutines at once. `Bundle.Call(fn, args...)` borrows a runtime, calls the exported
   function and returns the result as JSON. goja has no `console`, so `jsbundle` defines one
   that logs through go-svc's `logging` package, in the calling service's log format;
   otherwise every `console.warn` in collect-lib would throw.
4. **Crossing the boundary as JSON.** Arguments are encoded with `encoding/json`, so `json`
   struct tags apply, and turned into plain JS objects with `JSON.parse`. The JS code sees
   exactly the data it would get in the browser. Results come back through `JSON.stringify`,
   and the Go package decodes them with `encoding/json` or `protojson`. Passing Go values to
   goja directly is avoided: goja would wrap them through reflection, with Go field names and
   wrapper objects instead of plain JS objects.
   The exception are Go functions the bundle calls back, defined with `jsbundle.WithGlobal`: they take and return only numbers, strings and null.
5. **Errors.** An error thrown by the JS function comes back wrapped in `jsbundle.ErrThrown`.
   Packages translate it into their own input-error sentinel, e.g.
   `fhirquestionnaire.ErrInvalidQuestionnaire`. Every other error is a bug.
   A runtime that panicked is thrown away instead of returning to the pool.

## Exporting another function to Go

### From code that is already bundled

If the function is already exported by the entry file of an existing Go package's bundle,
only Go changes:

1. Add a typed Go function to that package that calls `bundle.Call("<function>", …)` and
   decodes the result (see step 4 below).
2. Add tests (see [Tests](#tests)) and update the [Packages](#packages) table.

### As a new Go package

1. **Check that the TS code can run in goja.** The function and everything it imports end up
   in the bundle, so check all of it, including libraries:
   - No Node or browser APIs are available: no `Intl`, `Buffer`, `TextEncoder`, `crypto`,
     `fetch`, `window`, timers or `require`. `console` is provided by `jsbundle` and logs
     through go-svc's `logging` package.
   - If a library needs one of these only for something you don't use, configure it to avoid
     that path in the entry file (e.g. set a fixed locale so it never asks `Intl`).
   - Look at what the bundle pulls in. Large dependencies make every pooled runtime bigger.
2. **Write an entry file** `src/go/<package>.ts` that exports only what Go needs, with
   functions that take and return plain JSON data:
   - Go calls functions by name with JSON arguments and gets their JSON result back. Classes,
     methods, functions, `Date`, `Map` and `Set` don't survive that.
   - Where the TS code works with those, wrap it: convert the JSON input into what the code
     expects, call it, and convert the result back to JSON. Dates cross as ISO 8601 strings.
   - Keep the wrapper thin, with no logic of its own, so Go runs the same code as the apps.
   - The TS target is ES2017. Newer built-ins (e.g. `Object.fromEntries`) don't type-check.
   - If an existing entry file already exports exactly the right functions with plain-data
     signatures, use it directly instead.
3. **Register the bundle** in `goBundles` in `tsup.config.ts`, as
   `<package>: 'src/go/<package>.ts'`, and run `yarn build`. That creates
   `pkg/<package>/bundle/bundle.js`.
4. **Write the Go package** `pkg/<package>/<package>.go`:
   - Embed the bundle with `//go:embed bundle/bundle.js` and load it once in a package-level
     variable with `jsbundle.MustLoad("<package>/bundle.js", bundleSource)`.
   - Define an error sentinel for invalid input, e.g. `ErrInvalid<Thing>`.
   - Write one typed Go function per exported TS function. It calls
     `bundle.Call("<tsFunction>", args...)`, wraps `jsbundle.ErrThrown` in the sentinel,
     wraps every other error with the package name, and decodes the result.
   - Choose Go input types whose `json` encoding is exactly the JSON the TS function expects.
     Prefer existing types (go-fhir, grpc-modules) over new ones. `time.Time` works for dates.
   - Decode proto results with `protojson`, everything else with `encoding/json`. A JSON `null`
     decodes into a nil pointer.
   - Keep the TS behaviour, including its gaps.
   - Document the package: what it wraps, its errors, and anything that differs from running
     in the browser (e.g. time zone).
5. **Add tests** (see [Tests](#tests)) and a row to the [Packages](#packages) table.
6. **Commit together:** the entry file with its tests and fixture, `tsup.config.ts`, the
   generated bundle and the Go package.

`pkg/guard` follows these steps and can serve as a reference.

### Tests

Each package should prove that Go gives the same result as TypeScript, from one set of test
data:

1. **Shared fixture.** Put input and expected output in a JSON file next to the entry file,
   e.g. `src/go/fixtures/<package>.json`. A Jest test runs every case through the entry file,
   and a Go test runs the same cases through the Go function. If the TS code already has
   suitable Jest fixtures, use those instead.
2. **Round trip.** If the input passes through Go types, check that the fixture survives a JSON
   round trip through them unchanged. Otherwise fields the Go types don't model never reach
   the JS code.
3. **Errors.** Check that invalid input returns the package's error sentinel.
4. **Concurrency.** Call the function from several goroutines, and run the tests with `-race`.
5. **Time zones,** if dates are involved. Keep fixture dates away from DST changes so the
   fixture passes in every time zone. Pin time-zone behaviour in a separate Go test.
   Dates calculated in a zone given with the input, like a participant's in `pkg/completion`, don't depend on the machine's zone, so their fixture should cross DST changes.

## Maintenance

| When you…                                  | also…                                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| change TS code that a Go package bundles   | run `yarn build` and commit `pkg/*/bundle/bundle.js` (CI fails otherwise)                               |
| change a type in `src/types`               | run `yarn generate:go` and commit `pkg/types` (CI fails otherwise)                                      |
| bump `@d4l/grpc-modules` in `package.json` | `go get github.com/d4l-data4life/grpc-modules@vX.Y.Z` with the same version (a Go test fails otherwise) |
| bump Go dependencies                       | `go get -u ./... && go mod tidy`, then `go test -race ./...`                                            |

Running the Go side locally:

```sh
yarn build
yarn generate:go
go vet ./...
go test -race ./...
```

`go.mod` ignores `dist/` and `node_modules/` so `./...` doesn't walk into them. Everything
committed is still part of the downloaded module (about 4 MB), but Go only compiles `pkg/`.

## Limits

- **Language level:** bundles target ES2020, which goja supports natively. There are no Node or
  browser APIs and no `Intl`. Keep exported code pure data transformation.
- **Time zone:** JS `Date` in goja uses the Go process's local time zone (`TZ`). Offsets in
  days or months therefore follow the server's zone, while in Phoenix they follow the user's.
  Across a DST change, `P1D` can be 23 or 25 hours in one and 24 in the other.
  `pkg/completion` is the exception: it calculates in each participant's zone, with IANA zones from Go.
- **Speed:** goja interprets JavaScript, so expect it to be roughly 10–20× slower than Node.
  That's milliseconds for questionnaire-sized input, but it doesn't fit hot loops over large
  data.
- **Memory:** every pooled runtime holds the evaluated bundle (about 1.3 MB for `fhirquestionnaire`).
  The pool grows with the number of concurrent calls and shrinks again when the Go GC runs.

package completion_test

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"reflect"
	"sync"
	"testing"
	"time"

	"github.com/d4l-data4life/collect-lib/pkg/completion"
	"github.com/d4l-data4life/collect-lib/pkg/types"
)

// Shared with src/go/completion.test.ts, which checks the same cases against the TypeScript.
const fixturePath = "../../src/go/fixtures/criteria.json"

type fixtureCase struct {
	Name             string                          `json:"name"`
	Criteria         types.RecipientCriteria         `json:"criteria"`
	RelativeSchedule *types.RelativeSchedule         `json:"relativeSchedule"`
	Now              time.Time                       `json:"now"`
	Expected         map[string]types.CriteriaResult `json:"expected"`
}

type relativeScheduleCase struct {
	Name             string                  `json:"name"`
	Criteria         types.RecipientCriteria `json:"criteria"`
	RelativeSchedule types.RelativeSchedule  `json:"relativeSchedule"`
	Expected         bool                    `json:"expected"`
}

type fixture struct {
	Tasks                 map[string]map[string]types.CompletionTask `json:"tasks"`
	Steps                 []types.ProgramStep                        `json:"steps"`
	Statistics            map[string]types.SubjectCompletion         `json:"statistics"`
	Cases                 []fixtureCase                              `json:"cases"`
	RelativeScheduleCases []relativeScheduleCase                     `json:"relativeScheduleCases"`
}

func (f fixture) input(tc fixtureCase) types.CriteriaInput {
	return types.CriteriaInput{
		Statistics:       f.Statistics,
		Criteria:         tc.Criteria,
		RelativeSchedule: tc.RelativeSchedule,
		Task:             f.Tasks[string(tc.Criteria.TaskType)][tc.Criteria.TaskName],
		Steps:            f.Steps,
		Now:              &tc.Now,
	}
}

func (f fixture) relativeScheduleInput(tc relativeScheduleCase) types.RelativeScheduleInput {
	return types.RelativeScheduleInput{
		Criteria:         tc.Criteria,
		RelativeSchedule: tc.RelativeSchedule,
		Task:             f.Tasks[string(tc.Criteria.TaskType)][tc.Criteria.TaskName],
		Steps:            f.Steps,
	}
}

func readFixture(t testing.TB) (fixture, []byte) {
	t.Helper()
	raw, err := os.ReadFile(fixturePath)
	if err != nil {
		t.Fatal(err)
	}
	var f fixture
	if err := json.Unmarshal(raw, &f); err != nil {
		t.Fatal(err)
	}
	return f, raw
}

func TestEvaluateCriteria_MatchesTypeScriptFixture(t *testing.T) {
	f, _ := readFixture(t)
	for _, tc := range f.Cases {
		t.Run(tc.Name, func(t *testing.T) {
			got, err := completion.EvaluateCriteria(f.input(tc))
			if err != nil {
				t.Fatal(err)
			}
			if !equalResults(got, tc.Expected) {
				t.Errorf("got\n%s\nwant\n%s", dump(got), dump(tc.Expected))
			}
		})
	}
}

func TestIsRelativeScheduleAllowed_MatchesTypeScriptFixture(t *testing.T) {
	f, _ := readFixture(t)
	for _, tc := range f.RelativeScheduleCases {
		t.Run(tc.Name, func(t *testing.T) {
			got, err := completion.IsRelativeScheduleAllowed(f.relativeScheduleInput(tc))
			if err != nil {
				t.Fatal(err)
			}
			if got != tc.Expected {
				t.Errorf("got %v, want %v", got, tc.Expected)
			}
		})
	}
}

func TestIsRelativeScheduleAllowed_InvalidInput(t *testing.T) {
	f, _ := readFixture(t)
	in := f.relativeScheduleInput(f.RelativeScheduleCases[0])
	in.Steps = nil
	_, err := completion.IsRelativeScheduleAllowed(in)
	if !errors.Is(err, completion.ErrInvalidInput) {
		t.Fatalf("want ErrInvalidInput, got %v", err)
	}
}

// The input types must carry every field the fixture uses, or they never reach the JS code.
func TestInputTypes_RoundTripIsLossless(t *testing.T) {
	f, raw := readFixture(t)
	var want map[string]any
	if err := json.Unmarshal(raw, &want); err != nil {
		t.Fatal(err)
	}
	for key, value := range map[string]any{"tasks": f.Tasks, "steps": f.Steps, "statistics": f.Statistics} {
		assertRoundTrip(t, key, want[key], value)
	}
	wantCases := want["cases"].([]any)
	for i, tc := range f.Cases {
		wantCase := wantCases[i].(map[string]any)
		assertRoundTrip(t, tc.Name+": criteria", wantCase["criteria"], tc.Criteria)
		if tc.RelativeSchedule != nil {
			assertRoundTrip(t, tc.Name+": relativeSchedule", wantCase["relativeSchedule"], tc.RelativeSchedule)
		}
	}
	wantScheduleCases := want["relativeScheduleCases"].([]any)
	for i, tc := range f.RelativeScheduleCases {
		assertRoundTrip(t, tc.Name, wantScheduleCases[i], tc)
	}
}

func assertRoundTrip(t *testing.T, name string, want, value any) {
	t.Helper()
	out, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	var got any
	_ = json.Unmarshal(out, &got)
	if !reflect.DeepEqual(want, got) {
		t.Errorf("%s: round trip changed the input:\n got %s", name, out)
	}
}

// In goja luxon has no IANA zones; they must come from Go, or Berlin would fall back to +01:00
// and its windows would be an hour late after the DST change.
func TestEvaluateCriteria_IANAZoneFromGoAcrossDST(t *testing.T) {
	f, _ := readFixture(t)
	tc := f.Cases[0]
	berlin := f.Statistics["berlin"]
	in := f.input(tc)

	in.Statistics = map[string]types.SubjectCompletion{"berlin": berlin}
	got, err := completion.EvaluateCriteria(in)
	if err != nil {
		t.Fatal(err)
	}
	want := time.Date(2026, 3, 30, 7, 0, 0, 0, time.UTC) // 09:00 CEST
	if b := got["berlin"].LatestWindow; b == nil || !b.Beginning.Equal(want) {
		t.Errorf("Europe/Berlin: got %s, want Beginning %s", dump(got), want)
	}

	// A zone Go cannot load falls back to the UTC offset, as does "Local", which luxon rejects too.
	for _, zone := range []string{"Unknown/Zone", "Local"} {
		berlin.TimeZone = zone
		in.Statistics = map[string]types.SubjectCompletion{"berlin": berlin}
		got, err := completion.EvaluateCriteria(in)
		if err != nil {
			t.Fatal(err)
		}
		want := time.Date(2026, 3, 30, 8, 0, 0, 0, time.UTC) // 09:00 +01:00
		if b := got["berlin"].LatestWindow; b == nil || !b.Beginning.Equal(want) {
			t.Errorf("%s: got %s, want Beginning %s", zone, dump(got), want)
		}
	}
}

func TestEvaluateCriteria_InvalidInput(t *testing.T) {
	f, _ := readFixture(t)
	in := f.input(f.Cases[0])
	in.Steps = []types.ProgramStep{{Type: "survey", SurveyName: "diary", Start: &types.StepCondition{Type: "and"}}}
	_, err := completion.EvaluateCriteria(in)
	if !errors.Is(err, completion.ErrInvalidInput) {
		t.Fatalf("want ErrInvalidInput, got %v", err)
	}
}

// Run with -race: runtimes are pooled and must never be shared between goroutines.
func TestEvaluateCriteria_Concurrent(t *testing.T) {
	f, _ := readFixture(t)
	var wg sync.WaitGroup
	for i := range 16 {
		tc := f.Cases[i%len(f.Cases)]
		wg.Go(func() {
			got, err := completion.EvaluateCriteria(f.input(tc))
			if err != nil {
				t.Error(err)
				return
			}
			if !equalResults(got, tc.Expected) {
				t.Errorf("%s: got %s", tc.Name, dump(got))
			}
		})
	}
	wg.Wait()
}

// About the number of participants of a larger study, all in Europe/Berlin: for a single Task
// with a Relative Schedule in days, and a daily Task with one in hours.
func BenchmarkEvaluateCriteria(b *testing.B) {
	f, _ := readFixture(b)
	for name, tc := range map[string]fixtureCase{"single": f.Cases[2], "daily": f.Cases[1]} {
		b.Run(name, func(b *testing.B) {
			in := f.input(tc)
			in.Statistics = map[string]types.SubjectCompletion{}
			for i := range 1000 {
				s := f.Statistics["berlin"]
				s.SubjectID = fmt.Sprintf("s%d", i)
				in.Statistics[s.SubjectID] = s
			}
			for b.Loop() {
				if _, err := completion.EvaluateCriteria(in); err != nil {
					b.Fatal(err)
				}
			}
		})
	}
}

func equalResults(got, want map[string]types.CriteriaResult) bool {
	if len(got) != len(want) {
		return false
	}
	for id, w := range want {
		g, ok := got[id]
		if !ok || g.Matches != w.Matches || !equalTime(g.PlannedReleaseTime, w.PlannedReleaseTime) {
			return false
		}
		if (g.LatestWindow == nil) != (w.LatestWindow == nil) {
			return false
		}
		if gw, ww := g.LatestWindow, w.LatestWindow; gw != nil &&
			(!gw.Beginning.Equal(ww.Beginning) || !equalTime(gw.Expiration, ww.Expiration) || gw.Status != ww.Status) {
			return false
		}
	}
	return true
}

func equalTime(a, b *time.Time) bool {
	return (a == nil && b == nil) || (a != nil && b != nil && a.Equal(*b))
}

func dump(v any) string {
	out, _ := json.MarshalIndent(v, "", "  ")
	return string(out)
}

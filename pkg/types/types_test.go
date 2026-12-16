package types

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"testing"
	"time"
)

// Study JSON decodes into the generated types without unknown fields and encodes back to equal
// JSON, so the types hold every field the TS types define.
func TestStudyRoundTrip(t *testing.T) {
	tests := []struct {
		file string
		into any
	}{
		{"program.json", &Program{}},
		{"survey.json", &Survey{}},
		{"routine.json", &Routine{}},
		{"display.json", &Display{}},
	}
	for _, tt := range tests {
		t.Run(tt.file, func(t *testing.T) {
			in, err := os.ReadFile(filepath.Join("testdata", tt.file))
			if err != nil {
				t.Fatal(err)
			}
			decoder := json.NewDecoder(bytes.NewReader(in))
			decoder.DisallowUnknownFields()
			if err := decoder.Decode(tt.into); err != nil {
				t.Fatalf("decoding: %v", err)
			}
			out, err := json.Marshal(tt.into)
			if err != nil {
				t.Fatalf("encoding: %v", err)
			}
			var want, got any
			if err := json.Unmarshal(in, &want); err != nil {
				t.Fatal(err)
			}
			if err := json.Unmarshal(out, &got); err != nil {
				t.Fatal(err)
			}
			if !reflect.DeepEqual(got, want) {
				t.Errorf("round trip changed the JSON:\n got: %s\nwant: %s", out, in)
			}
		})
	}
}

// The JSON is the contract with src/types/completion.ts and the studio.
func TestSubjectCompletionJSON(t *testing.T) {
	offset := 60
	subject := SubjectCompletion{
		SubjectID:        "8f0a3c52-1b7e-4a2d-9c1f-3e5b7d9a1c2e",
		ParticipantCode:  "F9A5KK77",
		StartDate:        time.Date(2025, 3, 1, 8, 0, 0, 0, time.UTC),
		TimeZone:         "Europe/Berlin",
		UTCOffsetMinutes: &offset,
		Language:         "de",
		Questionnaires: map[string][]ResourceCompletion{
			"q3": {{ID: "a1", Time: time.Date(2025, 3, 2, 9, 0, 0, 0, time.UTC), Version: "1.0.0"}},
		},
		Routines: map[string][]ResourceCompletion{
			"walk": {{ID: "b2", Time: time.Date(2025, 3, 3, 9, 0, 0, 0, time.UTC), Skipped: true}},
		},
	}

	got, err := json.Marshal(subject)
	if err != nil {
		t.Fatal(err)
	}

	expected := `{"subjectID":"8f0a3c52-1b7e-4a2d-9c1f-3e5b7d9a1c2e","participantCode":"F9A5KK77",` +
		`"startDate":"2025-03-01T08:00:00Z","timeZone":"Europe/Berlin","utcOffsetMinutes":60,"language":"de",` +
		`"questionnaires":{"q3":[{"id":"a1","time":"2025-03-02T09:00:00Z","skipped":false,"version":"1.0.0"}]},` +
		`"routines":{"walk":[{"id":"b2","time":"2025-03-03T09:00:00Z","skipped":true}]},` +
		`"recommendations":null,"reports":null}`
	if string(got) != expected {
		t.Errorf("unexpected JSON\n got: %s\nwant: %s", got, expected)
	}
}

// 0 is UTC, not a missing offset
func TestSubjectCompletionJSON_KeepsZeroOffset(t *testing.T) {
	zero := 0
	got, err := json.Marshal(SubjectCompletion{UTCOffsetMinutes: &zero})
	if err != nil {
		t.Fatal(err)
	}
	var decoded map[string]any
	if err := json.Unmarshal(got, &decoded); err != nil {
		t.Fatal(err)
	}
	if offset, ok := decoded["utcOffsetMinutes"]; !ok || offset != float64(0) {
		t.Errorf("expected utcOffsetMinutes 0, got %s", got)
	}
}

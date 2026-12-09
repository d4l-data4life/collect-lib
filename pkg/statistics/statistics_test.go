package statistics_test

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/d4l-data4life/collect-lib/pkg/statistics"
)

func TestFormatUTCOffset(t *testing.T) {
	cases := map[int]string{
		0:    "+00:00",
		60:   "+01:00",
		330:  "+05:30",
		-300: "-05:00",
		-570: "-09:30",
	}
	for minutes, expected := range cases {
		if got := statistics.FormatUTCOffset(minutes); got != expected {
			t.Errorf("FormatUTCOffset(%d) = %q, expected %q", minutes, got, expected)
		}
	}
}

// The JSON is the contract with src/completion/types.ts and the studio.
func TestSubjectCompletionJSON(t *testing.T) {
	subject := statistics.SubjectCompletion{
		SubjectID:       "8f0a3c52-1b7e-4a2d-9c1f-3e5b7d9a1c2e",
		ParticipantCode: "F9A5KK77",
		StartDate:       time.Date(2025, 3, 1, 8, 0, 0, 0, time.UTC),
		TimeZone:        "Europe/Berlin",
		UTCOffset:       "+01:00",
		Language:        "de",
		Questionnaires: map[string][]statistics.ResourceCompletion{
			"q3": {{ID: "a1", Time: time.Date(2025, 3, 2, 9, 0, 0, 0, time.UTC), Version: "1.0.0"}},
		},
		Routines: map[string][]statistics.ResourceCompletion{
			"walk": {{ID: "b2", Time: time.Date(2025, 3, 3, 9, 0, 0, 0, time.UTC), Skipped: true}},
		},
	}

	got, err := json.Marshal(subject)
	if err != nil {
		t.Fatal(err)
	}

	expected := `{"subjectID":"8f0a3c52-1b7e-4a2d-9c1f-3e5b7d9a1c2e","participantCode":"F9A5KK77",` +
		`"startDate":"2025-03-01T08:00:00Z","timeZone":"Europe/Berlin","utcOffset":"+01:00","language":"de",` +
		`"questionnaires":{"q3":[{"id":"a1","time":"2025-03-02T09:00:00Z","skipped":false,"version":"1.0.0"}]},` +
		`"routines":{"walk":[{"id":"b2","time":"2025-03-03T09:00:00Z","skipped":true}]},` +
		`"recommendations":null,"reports":null}`
	if string(got) != expected {
		t.Errorf("unexpected JSON\n got: %s\nwant: %s", got, expected)
	}
}

// Package statistics holds the types of data-receiver's statistics responses, so data-receiver,
// research-pillars and pkg/completion share one contract. src/completion/types.ts is its
// TypeScript twin. The package has no dependencies: importing it loads no JavaScript bundle.
package statistics

import (
	"time"
)

// SubjectCompletion is one participant's completion data from data-receiver.
// research-pillars adds ResponseTimes: when each Message and Notification was sent to the participant, by name.
// UTCOffsetMinutes is the fallback when TimeZone is empty or unknown.
type SubjectCompletion struct {
	SubjectID        string                          `json:"subjectID"`
	ParticipantCode  string                          `json:"participantCode"`
	StartDate        time.Time                       `json:"startDate"`
	TimeZone         string                          `json:"timeZone,omitempty"`
	UTCOffsetMinutes *int                            `json:"utcOffsetMinutes,omitempty"`
	Language         string                          `json:"language,omitempty"`
	ResponseTimes    map[string]time.Time            `json:"responseTimes,omitzero"`
	Questionnaires   map[string][]ResourceCompletion `json:"questionnaires"`
	Routines         map[string][]ResourceCompletion `json:"routines"`
	Recommendations  map[string][]ResourceCompletion `json:"recommendations"`
	Reports          map[string][]ResourceCompletion `json:"reports"`
}

// ResourceCompletion is one questionnaire response, routine recording, recommendation or report
// of a participant. Version is the questionnaire version, for questionnaire responses only.
type ResourceCompletion struct {
	ID      string    `json:"id"`
	Time    time.Time `json:"time"`
	Skipped bool      `json:"skipped"`
	Version string    `json:"version,omitempty"`
}

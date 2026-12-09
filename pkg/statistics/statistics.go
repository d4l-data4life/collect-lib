// Package statistics holds the types of data-receiver's statistics responses, so data-receiver,
// research-pillars and pkg/completion share one contract. src/completion/types.ts is its
// TypeScript twin. The package has no dependencies: importing it loads no JavaScript bundle.
package statistics

import (
	"fmt"
	"time"
)

// SubjectCompletion is one participant's completion data, as data-receiver's completion
// statistics return it, with NotificationTimes added by research-pillars: when each
// notification, by name, was sent to the participant. TimeZone is an IANA zone and UTCOffset
// an ISO 8601 offset like "+01:00" (see FormatUTCOffset), used when TimeZone is empty or
// cannot be loaded. Language is the language of the participant's latest upload that had one.
type SubjectCompletion struct {
	SubjectID         string                          `json:"subjectID"`
	ParticipantCode   string                          `json:"participantCode"`
	StartDate         time.Time                       `json:"startDate"`
	TimeZone          string                          `json:"timeZone,omitempty"`
	UTCOffset         string                          `json:"utcOffset,omitempty"`
	Language          string                          `json:"language,omitempty"`
	NotificationTimes map[string]time.Time            `json:"notificationTimes,omitzero"`
	Questionnaires    map[string][]ResourceCompletion `json:"questionnaires"`
	Routines          map[string][]ResourceCompletion `json:"routines"`
	Recommendations   map[string][]ResourceCompletion `json:"recommendations"`
	Reports           map[string][]ResourceCompletion `json:"reports"`
}

// ResourceCompletion is one questionnaire response, routine recording, recommendation or report
// of a participant. Version is the questionnaire version, for questionnaire responses only.
type ResourceCompletion struct {
	ID      string    `json:"id"`
	Time    time.Time `json:"time"`
	Skipped bool      `json:"skipped"`
	Version string    `json:"version,omitempty"`
}

// FormatUTCOffset formats an offset in minutes east of UTC as SubjectCompletion.UTCOffset.
func FormatUTCOffset(minutes int) string {
	sign := '+'
	if minutes < 0 {
		sign = '-'
		minutes = -minutes
	}
	return fmt.Sprintf("%c%02d:%02d", sign, minutes/60, minutes%60)
}

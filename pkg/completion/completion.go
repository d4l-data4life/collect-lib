// Package completion evaluates Recipient Criteria (src/completion/criteria.ts, evaluateCriteria)
// inside a Go process: per participant their Latest Window of a Task, whether it has the
// criteria's Completion Status, and the planned release time of a Relative Schedule.
//
// Task Windows are calculated in each participant's time zone, as in the studio. goja has no
// Intl, so luxon knows no IANA zones there; this package resolves them with time.LoadLocation
// and hands luxon their offsets. Time zone data is embedded (time/tzdata), so zones load even
// where the system has none. A zone Go cannot load falls back to the participant's UTC offset,
// which drifts by an hour across DST changes, as in TypeScript without Intl.
package completion

import (
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"sync"
	"time"
	_ "time/tzdata"

	"github.com/d4l-data4life/collect-lib/pkg/guard"
	"github.com/d4l-data4life/collect-lib/pkg/internal/jsbundle"
)

//go:embed bundle/bundle.js
var bundleSource string

var bundle = jsbundle.MustLoad("completion/bundle.js", bundleSource,
	jsbundle.WithGlobal("goZoneOffset", zoneOffset))

// ErrInvalidInput wraps errors caused by input the TS code can't process, e.g. a step
// condition "and" without items. Other errors indicate a problem in this package or the bundle.
var ErrInvalidInput = errors.New("completion: invalid input")

// TaskType is the type of a Task: questionnaire or routine.
type TaskType string

const (
	TaskTypeQuestionnaire TaskType = "questionnaire"
	TaskTypeRoutine       TaskType = "routine"
)

// CompletionStatus is the status of a Task Window.
type CompletionStatus string

const (
	StatusCompleted CompletionStatus = "completed"
	StatusSkipped   CompletionStatus = "skipped"
	StatusPending   CompletionStatus = "pending"
	StatusMissed    CompletionStatus = "missed"
)

// Criteria mirrors the TS RecipientCriteria: a participant matches when their Latest Window of
// the Task has Status.
type Criteria struct {
	TaskType TaskType         `json:"taskType"`
	TaskName string           `json:"taskName"`
	Status   CompletionStatus `json:"status"`
}

// RelativeSchedule mirrors the TS RelativeSchedule: Amount Units since the Beginning or before
// the Expiration of the Latest Window.
type RelativeSchedule struct {
	Amount int            `json:"amount"`
	Unit   ScheduleUnit   `json:"unit"`
	Anchor ScheduleAnchor `json:"anchor"`
}

// ScheduleUnit is the unit of a RelativeSchedule's Amount.
type ScheduleUnit string

const (
	UnitHours ScheduleUnit = "hours"
	UnitDays  ScheduleUnit = "days"
)

// ScheduleAnchor is what a RelativeSchedule counts from.
type ScheduleAnchor string

const (
	AnchorBeginning  ScheduleAnchor = "beginning"
	AnchorExpiration ScheduleAnchor = "expiration"
)

// Task holds the fields of a questionnaire or routine (the survey and routine payloads) that
// the calculation needs.
type Task struct {
	Name        string        `json:"name"`
	Frequency   TaskFrequency `json:"frequency"`
	PublishedAt *time.Time    `json:"publishedAt,omitempty"`
}

// TaskFrequency mirrors the TS TaskFrequency. Start and End are ISO 8601 dates whose time of
// day applies in the participant's zone, so they stay strings; durations are ISO 8601.
type TaskFrequency struct {
	Type                 string `json:"type"`
	Start                string `json:"start"`
	End                  string `json:"end,omitempty"`
	Factor               int    `json:"factor,omitempty"`
	EditDuration         string `json:"editDuration,omitempty"`
	SkipFirst            bool   `json:"skipFirst,omitempty"`
	RetainCTAs           int    `json:"retainCTAs,omitempty"`
	AllowAddOnDemand     bool   `json:"allowAddOnDemand,omitempty"`
	AvailabilityDuration string `json:"availabilityDuration,omitempty"`
}

// StepCondition is a program step condition, as in pkg/guard.
type StepCondition = guard.StepCondition

// ProgramStep holds the fields of a program step (the TS ProgramStep) that the calculation
// needs: which Task it assigns and when it starts and ends for a participant.
type ProgramStep struct {
	Type        string         `json:"type"`
	SurveyName  string         `json:"surveyName,omitempty"`
	RoutineName string         `json:"routineName,omitempty"`
	Start       *StepCondition `json:"start,omitempty"`
	End         *StepCondition `json:"end,omitempty"`
}

// SubjectCompletion is one participant's completion data, as data-receiver's completion
// statistics return it, with NotificationTimes added by research-pillars: when each
// notification, by name, was sent to the participant. TimeZone is an IANA zone and UTCOffset
// an ISO 8601 offset like "+01:00", used when TimeZone is empty or cannot be loaded.
type SubjectCompletion struct {
	SubjectID         string                          `json:"subjectID"`
	ParticipantCode   string                          `json:"participantCode"`
	StartDate         time.Time                       `json:"startDate"`
	TimeZone          string                          `json:"timeZone,omitempty"`
	UTCOffset         string                          `json:"utcOffset,omitempty"`
	NotificationTimes map[string]time.Time            `json:"notificationTimes,omitzero"`
	Questionnaires    map[string][]ResourceCompletion `json:"questionnaires,omitzero"`
	Routines          map[string][]ResourceCompletion `json:"routines,omitzero"`
}

// ResourceCompletion is one questionnaire response or routine recording of a participant.
type ResourceCompletion struct {
	ID      string    `json:"id"`
	Time    time.Time `json:"time"`
	Skipped bool      `json:"skipped"`
}

// CriteriaInput is what EvaluateCriteria evaluates. Statistics are keyed by subject ID and
// Tasks by name; Tasks are those of the criteria's Task type. A zero Now means time.Now().
type CriteriaInput struct {
	Statistics       map[string]SubjectCompletion `json:"statistics"`
	Criteria         Criteria                     `json:"criteria"`
	RelativeSchedule *RelativeSchedule            `json:"relativeSchedule,omitempty"`
	Tasks            map[string]Task              `json:"tasks"`
	Steps            []ProgramStep                `json:"steps"`
	Now              time.Time                    `json:"now"`
}

// CriteriaResult is one participant's evaluation. LatestWindow is nil while the Task has not
// started for them; PlannedReleaseTime is set only for a match with a Relative Schedule and
// may lie in the past.
type CriteriaResult struct {
	LatestWindow       *LatestWindow `json:"latestWindow,omitempty"`
	Matches            bool          `json:"matches"`
	PlannedReleaseTime *time.Time    `json:"plannedReleaseTime,omitempty"`
}

// LatestWindow is a participant's Latest Window of a Task. Expiration is nil when unknown.
type LatestWindow struct {
	Beginning  time.Time        `json:"beginning"`
	Expiration *time.Time       `json:"expiration,omitempty"`
	Status     CompletionStatus `json:"status"`
}

// EvaluateCriteria evaluates the criteria for every participant in in.Statistics, each in their
// own time zone, and returns the results by subject ID. Nobody matches when the criteria's Task
// or its step is missing. Safe for concurrent use.
func EvaluateCriteria(in CriteriaInput) (map[string]CriteriaResult, error) {
	if in.Now.IsZero() {
		in.Now = time.Now()
	}
	out, err := bundle.Call("evaluateCriteria", in)
	if errors.Is(err, jsbundle.ErrThrown) {
		return nil, fmt.Errorf("%w: %w", ErrInvalidInput, err)
	}
	if err != nil {
		return nil, fmt.Errorf("completion: %w", err)
	}
	var results map[string]CriteriaResult
	if err := json.Unmarshal(out, &results); err != nil {
		return nil, fmt.Errorf("completion: decoding result: %w", err)
	}
	return results, nil
}

// locations caches time.LoadLocation by zone name; a nil *time.Location marks a zone that
// failed to load.
var locations sync.Map

// zoneOffset is goZoneOffset in the bundle (src/go/completion.ts): the UTC offset in minutes of
// the IANA zone name at ms milliseconds since the epoch, or nil if Go cannot load the zone.
func zoneOffset(name string, ms float64) any {
	loc := loadLocation(name)
	if loc == nil || math.IsNaN(ms) {
		return nil
	}
	_, seconds := time.UnixMilli(int64(ms)).In(loc).Zone()
	return float64(seconds) / 60
}

func loadLocation(name string) *time.Location {
	if cached, ok := locations.Load(name); ok {
		return cached.(*time.Location)
	}
	var loc *time.Location
	// LoadLocation maps "" to UTC and "Local" to the server's zone; neither is a participant's IANA zone.
	if name != "" && name != "Local" {
		loc, _ = time.LoadLocation(name)
	}
	locations.Store(name, loc)
	return loc
}

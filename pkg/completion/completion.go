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

	"github.com/d4l-data4life/collect-lib/pkg/internal/jsbundle"
	"github.com/d4l-data4life/collect-lib/pkg/types"
)

//go:embed bundle/bundle.js
var bundleSource string

var bundle = jsbundle.MustLoad("completion/bundle.js", bundleSource,
	jsbundle.WithGlobal("goZoneOffset", zoneOffset))

// ErrInvalidInput wraps errors caused by input the TS code can't process, e.g. a step
// condition "and" without items. Other errors indicate a problem in this package or the bundle.
var ErrInvalidInput = errors.New("completion: invalid input")

// EvaluateCriteria evaluates the criteria for every participant in in.Statistics, each in their
// own time zone, and returns the results by subject ID. in.Task is the criteria's Task and
// in.Steps the program's steps, all phases; a nil in.Now means time.Now(). A participant's
// LatestWindow is nil while the Task has not started for them, and PlannedReleaseTime is set
// only for a match with a Relative Schedule and may lie in the past. Nobody matches when the
// criteria's Task has no step. Safe for concurrent use.
func EvaluateCriteria(in types.CriteriaInput) (map[string]types.CriteriaResult, error) {
	if in.Now == nil {
		now := time.Now()
		in.Now = &now
	}
	out, err := bundle.Call("evaluateCriteria", in)
	if errors.Is(err, jsbundle.ErrThrown) {
		return nil, fmt.Errorf("%w: %w", ErrInvalidInput, err)
	}
	if err != nil {
		return nil, fmt.Errorf("completion: %w", err)
	}
	var results map[string]types.CriteriaResult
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

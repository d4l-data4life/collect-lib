// Package guard evaluates collect-lib program step conditions (src/helper/guard.ts,
// generateStepGuard) inside a Go process.
//
// Day, week and month offsets are calendar arithmetic in the process's local time zone
// (time.Local), as they are in the browser in the user's zone. Across a DST change, P1D can
// therefore be 23 or 25 hours.
package guard

import (
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/d4l-data4life/collect-lib/pkg/internal/jsbundle"
	"github.com/d4l-data4life/collect-lib/pkg/types"
)

//go:embed bundle/bundle.js
var bundleSource string

var bundle = jsbundle.MustLoad("guard/bundle.js", bundleSource)

// ErrInvalidCondition wraps errors caused by a condition the TS code can't process, e.g. an
// "and" without items. Other errors indicate a problem in this package or the bundle.
var ErrInvalidCondition = errors.New("guard: invalid step condition")

// Params holds what conditions refer to, keyed by survey name, consent key, routine name and
// response name. A nil time counts as not given.
type Params struct {
	MultiAnswers  types.MultiAnswers  `json:"multiAnswers,omitempty"`
	ConsentTimes  types.ConsentTimes  `json:"consentTimes,omitempty"`
	RoutineTimes  types.RoutineTimes  `json:"routineTimes,omitempty"`
	ResponseTimes types.ResponseTimes `json:"responseTimes,omitempty"`
}

// FulfillmentDate returns when cond counts as fulfilled, or nil if it isn't. Unknown
// condition types are logged and never fulfilled, as in TypeScript. Safe for concurrent use.
func FulfillmentDate(cond types.StepCondition, p Params) (*time.Time, error) {
	out, err := bundle.Call("stepFulfillmentDate", cond, p)
	if errors.Is(err, jsbundle.ErrThrown) {
		return nil, fmt.Errorf("%w: %w", ErrInvalidCondition, err)
	}
	if err != nil {
		return nil, fmt.Errorf("guard: %w", err)
	}
	var date *time.Time // JSON null → nil
	if err := json.Unmarshal(out, &date); err != nil {
		return nil, fmt.Errorf("guard: decoding result: %w", err)
	}
	return date, nil
}

# Collect Lib

Shared library for the collect apps and research studio.
This glossary covers the FHIR questionnaire language shared between generation and parsing, and the language of signal data.

## FHIR questionnaires

**Questionnaire Definition**:
The research-pillars protobuf `Questionnaire`: the language-independent form the studio edits.
_Avoid_: proto questionnaire, internal representation

**FHIR Questionnaire**:
One FHIR R5 `Questionnaire` resource in a single language, with its value sets contained.
_Avoid_: packed questionnaire, payload

**Generation**:
Turning a Questionnaire Definition into one FHIR Questionnaire per language.
_Avoid_: export, serialization

**Parsing**:
Turning a set of FHIR Questionnaires, one per language, back into a Questionnaire Definition.
_Avoid_: import, deserialization

**Canonical Definition**:
A Questionnaire Definition in the one form Parsing produces: defaults that FHIR makes explicit are left out or normalized.
Only Canonical Definitions survive a Round Trip unchanged.

**Round Trip**:
Generation followed by Parsing (or the reverse) that yields a deep-equal result.

**Default Code System**:
The code system URL Generation assigns to an answer set that names no system of its own; it is derived from the questionnaire URL and the question's link id.
_Avoid_: default system, generated system

**Effective Code System**:
An answer set's own system if it has one, otherwise its Default Code System.

**Enable Behavior**:
Whether a dependent question is shown when all or any of its conditions hold.
Its presence on a Questionnaire Definition marks the question as dependent.

**Follow-up Question**:
A question whose link id is its parent's link id followed by `#other`.
It is shown only when the parent is answered with "other", to capture what the participant meant.
_Avoid_: other question, sub-question

## Signal data

**Sample**:
One reading as a health data source (HealthKit, Health Connect, Garmin, …) delivers it; it becomes one item of a signal.
_Avoid_: record, data point

**Interval Signal**:
A signal whose samples each cover a time window: each item is stamped at the window start and carries the window length as its duration.
_Avoid_: end-stamped signal, period signal

## Task completion

**Task**:
A questionnaire, routine or display (recommendation or report) that a program step assigns to participants, with a frequency.
_Avoid_: activity, assignment

**Task Window**:
One period in which a participant can complete a Task once.
A single Task has one; a recurring Task has one per recurrence, starting from the Task's start for that participant.
_Avoid_: bucket, slot, occurrence

**Completion Status**:
The outcome of one Task Window for one participant: completed, skipped (routines only), pending or missed.
Pending means the window is still open; missed means it closed without a result.

**Latest Window**:
A participant's most recent Task Window that has started at a given moment.
A participant's Completion Status for a Task, without naming a window, is that of their Latest Window.
_Avoid_: current window, last window

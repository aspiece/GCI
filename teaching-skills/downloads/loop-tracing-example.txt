# Worked example: When does a loop stop?

Fictional example for a 45-minute introductory programming class. Students already know comparisons and subtraction. No external links or accounts needed.

**Goal:** I can predict when a loop stops and explain my prediction using the value checked by the loop condition.

**Evidence:** Each student submits a trace for a starting value of 2 and writes one sentence explaining why the loop body does not run when the starting value is 0.

## Slides and timing

1. **Start and predict (5 min):** Show the goal and ask, “If you start with zero lives, will the game print anything?” Students record an answer before seeing the trace.
2. **Watch the first pass (8 min):** Show the code and model the first check for starting lives of 2. Stop before giving away the remaining steps.
3. **Trace and compare (12 min):** Students record each starting value, condition result, printed number, and updated value. Circle or label the first failed check.
4. **Change the input (12 min):** Repeat with starting lives of 0 and discuss why a failed first check prints nothing. Students can run the example or trace it on paper.
5. **Show what you learned (8 min):** Students submit the trace and explanation individually. Ask volunteers to describe what changed in their thinking.

```python
lives = 2
while lives > 0:
    print(lives)
    lives = lives - 1
```

## One-page handout content

**Start here:** Write your prediction before you run the code.

| Lives before check | Is lives > 0? | Printed value | Lives after update |
| --- | --- | --- | --- |
| 2 | Yes | 2 | 1 |
|  |  |  |  |
|  |  |  |  |

**Now try 0:** “The loop body does / does not run because the first check is ___.”

**Done when:** Your trace includes the first failed check, and your explanation uses the result of the condition. If you were away, start with the completed row and continue down.

## Draft assignment

Submit your completed trace for starting lives of 2 and one sentence explaining what happens when starting lives is 0. Work individually. A paper trace or typed trace is fine. No due date or points have been specified.

## What changed after the review

- **UX:** Put “Start here” and “Done when” next to the actual student tasks.
- **Accessibility:** Made the directions readable as text and used explicit “Yes/No” results instead of color.
- **Graphic design:** Gave the code its own slide and separated the prediction from the reveal.
- **Instructional design:** Added the starting value of 0 so students must explain the condition, not just list the printed output.
- **Neurodiversity:** Added a completed first row, a predictable sequence, a sentence starter, and a clear way to rejoin.

This is a content example. Slides, screen-reader behavior, and classroom projection were not tested.
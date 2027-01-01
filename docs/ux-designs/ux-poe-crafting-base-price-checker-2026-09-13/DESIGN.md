---
title: PoE2 Crafting Base Price Checker — Design
name: Rarity Dark
description: >-
  One dark charcoal page for one player, on a second monitor beside a dark game.
  The game's rarity colours say what each row is, bronze marks what the player
  can operate, and every other colour appears only when a price needs attention.
status: final
revision: 36 # epic E07, the Craft tab
created: 2026-09-13
updated: 2027-01-01
sources:
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md
  - docs/briefs/brief-poe-crafting-base-price-checker-2026-09-12/brief.md
  - docs/briefs/brief-poe-crafting-base-price-checker-2026-09-12/addendum.md
peer-contract: EXPERIENCE.md — behaviour, every on-screen string and every fixed
  value. This document owns the look. Its YAML is the visual spec; its prose
  gives only the reasons and relationships the YAML cannot carry.
mockups:
  - mockups/key-redesign-dark.html     # current: the dark redesign
  - mockups/key-hero-resting.html      # superseded: the retired paper direction
  - mockups/key-expanded-states.html   # superseded: the retired paper direction

colors:
  # --- neutrals: no warm cast, no meaning ---
  ground: '#1A1A1D'            # page background
  surface: '#222226'           # open row, expansion panel, row hover, a pressed row, inputs
  surface-raised: '#2C2C31'    # tooltips; a pressed button or segment until release
  line: '#2E2E33'              # between rows
  line-strong: '#44444B'       # header rule, column-header rule, control borders
  text: '#D9D9D9'              # primary text and figures
  text-secondary: '#9A9A9A'    # secondary text, reasons, labels, tiers
  text-tertiary: '#8A8A8E'     # rank 6+, column headers, quiet notes, the trade link at rest
  # --- identity: the game's rarity colours ---
  rarity-magic: '#8888FF'      # crafted Item Class names; mod text in an expansion
  rarity-magic-dim: '#8C8CCF'  # mod text in a ranked row's chase cells
  rarity-normal: '#C8C8C8'     # Raw Base names
  rarity-rare: '#FFFF77'       # the Jewel Type on a Rare Jewels row
  # --- interactive: the one accent ---
  accent: '#BFA77A'            # controls, open-row bar, show-more text, the open sign
  accent-soft: 'rgba(191,167,122,.14)'  # the active segment's fill; rgba so one value serves ground and surface
  # --- attention: each one always with a mark ---
  trust-rough: '#E0913A'       # ◐ rough, ≈ estimated odds, the problem count when nothing is broken
  trust-pending: '#9898A0'     # ○ pending
  trust-broken: '#F0756C'      # ✕ broken, the problem count when anything is broken, failure-screen eyebrows. Broken things only

typography:
  stack-sans:
    fontFamily: 'Inter, system-ui, "Segoe UI", sans-serif'
  # Text quoted verbatim out of a file. System-resident. It has no size of its own.
  stack-mono:
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Cascadia Mono", monospace'

  # the failure screen; the league row uses the eyebrow role below
  title:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 18px
    fontWeight: '600'
    lineHeight: '1.15'
  eyebrow:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 11px
    fontWeight: '600'
    lineHeight: '1.15'
    letterSpacing: 0.08em
  control:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 13px
    fontWeight: '400'
    lineHeight: '1.2'
  control-figure:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 15px
    fontWeight: '600'
    lineHeight: '1.2'
  craft-cost:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 13px
    fontWeight: '400'
    lineHeight: '1.2'
  label:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 12px
    fontWeight: '400'
    lineHeight: '1.2'

  # the ranked list
  column-header:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 11px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: 0.06em
  row-name:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 15px
    fontWeight: '500'           # 600 on ranks 1-5
    lineHeight: '1.2'
  row-figure:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 15px
    fontWeight: '400'           # 650 on ranks 1-5
    lineHeight: '1.2'
  row-rank:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 13px
    fontWeight: '400'           # 600 on ranks 1-5
    lineHeight: '1.2'
  chase:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 12.5px
    fontWeight: '400'
    lineHeight: '1.2'
  # inline: sized against its host and takes the host's line height
  tier:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 0.9em
    fontWeight: '600'
    letterSpacing: 0.01em

  # expansion, marks and notes
  line-text:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 13.5px
    fontWeight: '400'
    lineHeight: '1.2'
  trust:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 12.5px
    fontWeight: '400'
    lineHeight: '1.2'
  # the line a mark stands in where no text shares it: the row's mark slot, and ≈ before the EV
  mark:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 13px
    fontWeight: '400'
    lineHeight: '1.2'
  tooltip:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 12.5px
    fontWeight: '400'
    lineHeight: '1.45'
  note:
    fontFamily: '{typography.stack-sans.fontFamily}'
    fontSize: 12px
    fontWeight: '400'
    lineHeight: '1.4'

rounded:
  none: '0px'        # rows, panels, the expansion, the appendix
  control: '6px'     # the recipe and level toggle frames, the threshold figure box, the sync button
  segment: '4px'     # one segment inside a toggle
  tooltip: '6px'

spacing:
  content-max: '1120px'          # the frame's max width, gutters included
  content-min: '1000px'          # the frame's min width; narrower viewports scroll sideways
  gutter: '24px'                 # left and right of the frame
  header-height: '80px'          # sticky; the league row over the controls row
  row-height: '38px'
  line-height-expansion: '32px'
  col-rank: '32px'
  col-name: '220px'
  col-ev: '96px'                 # figure plus mark-slot
  mark-slot: '18px'
  col-gap: '14px'
  chase-gap: '18px'
  expansion-indent: '46px'
  expansion-trust-cell: '270px'  # holds the longest reason clear of the trade link
  open-row-bar: '2px'            # drawn inset, in accent

components:
  header-bar:
    height: '{spacing.header-height}'
    position: 'sticky at the top of the viewport, above the list'
    background: '{colors.ground}'
    borderBottom: '1px solid {colors.line-strong}'
    layout: 'two rows, centred as a block in the bar height, 6px apart, 22px between groups in each, no control wraps. The league row: the league, taking the free width, then {components.filter-button} · {components.sync-button}, right-aligned. The controls row: {components.recipe-toggle} · {components.level-toggle} · {components.threshold-control}, right-aligned. No title. Both rows fit whole from {spacing.content-min} up, so nothing gives way; the header''s width budget measures them'
    league: '{typography.eyebrow}, uppercase, {colors.text-secondary}. Never the accent. It takes the league row''s free width and cuts with an ellipsis only past it. A blank league keeps the row''s height'
  recipe-toggle:
    label: '{typography.label} in {colors.text-secondary}, 10px before the toggle'
    frame: '{colors.surface} fill, 1px solid {colors.line-strong}, radius {rounded.control}, 2px padding'
    segment: '{typography.control} in {colors.text-secondary}, padding 4px 10px, radius {rounded.segment}, cursor pointer'
    segmentActive: '{colors.accent-soft} fill, {colors.accent} text, weight 600, cursor default'
    segmentHover: 'inactive segment only: text goes to {colors.text}'
    segmentPressed: 'inactive segment only: {colors.surface-raised} fill until release'
    single: 'one published recipe: the label, then the option word as plain text in {typography.control} {colors.text}, with no frame and no segment'
    none: 'no published recipe: label, toggle and Craft Cost are absent'
    craftCost: '{typography.craft-cost} in {colors.text-secondary}, 10px after the toggle, tabular figures'
    craftCostUncostable: 'the uncostable phrase in the same role and colour, never a number'
  level-toggle:
    label: '{typography.label} in {colors.text-secondary}, 10px before the toggle'
    frame: '{colors.surface} fill, 1px solid {colors.line-strong}, radius {rounded.control}, 2px padding'
    segment: '{typography.control} in {colors.text-secondary}, padding 4px 10px, radius {rounded.segment}, cursor pointer'
    segmentActive: '{colors.accent-soft} fill, {colors.accent} text, weight 600, cursor default'
    segmentHover: 'inactive segment only: text goes to {colors.text}'
    segmentPressed: 'inactive segment only: {colors.surface-raised} fill until release'
  threshold-control:
    label: '{typography.label} in {colors.text-secondary}, 10px before the figure. Its ≥ is an angle pointing right over one horizontal bar, drawn as {components.trust-mark} marks are'
    figureBox: '{colors.surface} fill, 1px solid {colors.line-strong}, radius {rounded.control}, padding 3px 8px, min-width 64px, right-aligned'
    figure: '{typography.control-figure} in {colors.text}, tabular figures. The figure is the typed input'
    unit: '{typography.label} in {colors.text-secondary}, inside the box after the figure, outside the editable region'
    figureHover: 'border goes to {colors.accent}; cursor text'
    figureEditing: 'border {colors.accent}, caret {colors.text}, selection {colors.accent-soft}'
    slider: '75px track, 4px tall, {colors.line-strong}, 2px radius; the filled part {colors.accent}; cursor pointer on the track. The track shrinks to a 24px floor only if the controls row runs short of width (Layout & Spacing, The header''s width budget)'
    sliderThumb: '12px circle in {colors.accent} with a 3px {colors.ground} ring; cursor grab, grabbing while dragged'
    sliderEndpoints: 'none drawn'
  sync-button:
    typography: '{typography.label}'
    color: '{colors.text-secondary}'
    padding: '4px 8px'
    border: '1px solid transparent at rest, radius {rounded.control}'
    openSign: '▾, a small solid triangle pointing down, in {colors.accent}, 6px after the label, drawn as {components.trust-mark} marks are'
    hover: 'border {colors.line-strong}, text {colors.text}'
    open: 'keeps the hover border while the panel is open'
    pressed: '{colors.surface-raised} fill until release'
    healthy: 'label and open sign only: no dot, no colour, no count'
    problem: 'the problem count in place of the label, before the open sign, at weight 600: in {colors.trust-broken} led by the broken mark, or in {colors.trust-rough} led by the rough mark (which: EXPERIENCE.md, Loud when wrong). Never wider than the healthy label'
  filter-button:
    look: 'the {components.sync-button} look at rest, on hover and pressed: {typography.label} in {colors.text-secondary}, padding 4px 8px, transparent border, accent open sign. It has no problem state'
  filter-modal:
    placement: 'centred over the page, 480px wide, height of its content'
    overlay: '{colors.ground} at 70% opacity over the page'
    background: '{colors.surface}'
    border: '1px solid {colors.line-strong}'
    radius: '{rounded.tooltip}'
    shadow: '0 6px 18px rgba(0,0,0,.5), the {components.mark-tooltip} shadow'
    padding: '16px'
    title: '{typography.column-header}, uppercase, {colors.text-tertiary}, as a sync report heading'
    close: 'Mantine CloseButton, size sm, top right: × in {colors.text-secondary}; {colors.text} on hover'
    body: '{typography.line-text} at line height 1.4, because it wraps, in {colors.text-secondary}; the lead, the step text and the state line'
    rhythm: '10px from the title to the lead, 12px from the lead to step 1, 8px from a step''s text to its control and from the state line to the download'
    steps: 'an ordered list, numerals in {colors.text-tertiary}, 12px between steps; a step''s control sits under its text, indented to it'
    path: '{typography.stack-mono.fontFamily} at the body size in {colors.text}, the verbatim register; the copy action 10px after it'
    copy: '{components.show-more} accent text, cursor pointer'
    field: 'the {components.threshold-control} figure box: {colors.surface-raised} fill here, 1px solid {colors.line-strong}, radius {rounded.control}, padding 3px 8px, full width, left-aligned; hover and editing as the figure box. Text {typography.line-text} in {colors.text}; placeholder in {colors.text-secondary}, never {colors.text-tertiary}, which fails the floor on this step'
    fieldError: '{typography.note} in {colors.trust-broken}, led by the broken mark, under the field; the field border goes to {colors.trust-broken}'
    download: '{components.show-more} accent text, weight 600, cursor pointer. Disabled: {colors.text-tertiary}, cursor default'
  sync-report-panel:
    placement: 'in the page flow directly under {components.header-bar}, pushing the list down. Never an overlay, a dropdown, a modal or a drawer'
    background: '{colors.surface}'
    borderBottom: '1px solid {colors.line-strong}'
    padding: '14px 16px 12px'
    maxHeight: '400px, then it scrolls inside itself'
    columns: '4 equal, one heading each; groups inside a column separated by 8px of space, with no second heading, rule or bullet. Order and content: EXPERIENCE.md, The sync report'
    heading: '{typography.column-header}, uppercase, {colors.text-tertiary}'
    body: '{typography.line-text} in {colors.text-secondary}'
    figure: '{colors.text}, tabular figures'
    brokenLine: 'leads with the broken mark in {colors.trust-broken}; the rest of the line in the body colour'
    unreliableLine: 'a starved-pin or stale-patch line leads with the rough mark in {colors.trust-rough}; the rest of the line in the body colour'
    diagnosis: '{typography.stack-mono.fontFamily} at the body size, line height and colour'
    absenceLine: 'plain body text, no mark, no colour'
    missingFigure: 'a phrase in {colors.text-secondary}, no mark'
  column-header:
    height: '30px'
    typography: '{typography.column-header}, uppercase'
    color: '{colors.text-tertiary}'
    borderBottom: '1px solid {colors.line-strong}'
    layout: 'the same grid as {components.ranked-row}'
    rankLabel: 'right-aligned'
    unitControl: 'the name column''s label: the recipe toggle''s frame, {colors.surface} fill, 1px solid {colors.line-strong}, radius {rounded.control}, 2px padding, in {typography.column-header}, uppercase. Segment padding 2px 8px, radius {rounded.segment}; inactive weight 500 in {colors.text-secondary}, cursor pointer; active weight 650, {colors.accent-soft} fill, {colors.accent} text, cursor default. Hover and pressed as the recipe toggle''s segments. About 204px wide, uppercase in Inter, inside the 220px {spacing.col-name}'
    evLabel: 'right-aligned, padding-right {spacing.mark-slot}; {colors.text-secondary} with a 1px dotted {colors.text-tertiary} underline and cursor help; it anchors {components.ev-tooltip}'
    neverEllipsises: 'true'
  ev-tooltip:
    anchor: 'the EV label in {components.column-header}; opens directly under the header'
    width: '330px'
    padding: '10px 12px'
    background: '{colors.surface-raised}'
    border: '1px solid {colors.line-strong}'
    radius: '{rounded.tooltip}'
    shadow: '0 8px 24px rgba(0,0,0,.6)'
    typography: '{typography.tooltip} in {colors.text}; sentence case, no letter-spacing'
    textAlign: 'left'
    emphasis: 'the live threshold at weight 600'
    lastParagraph: '{colors.text-secondary}; each mark it decodes in its own colour'
  ranked-row:
    height: '{spacing.row-height}'
    grid: '{spacing.col-rank} · {spacing.col-name} · {spacing.col-ev} · chase 1fr, column gap {spacing.col-gap}, items centred, white-space nowrap'
    background: '{colors.ground}'
    borderBottom: '1px solid {colors.line}'
    cursor: 'pointer'
    hover: '{colors.surface}'
    pressed: '{colors.surface} until release, never {colors.surface-raised}'
    open: '{colors.surface}, an inset {spacing.open-row-bar} {colors.accent} bar on the left edge, bottom border transparent so the row joins its panel'
    rank: '{typography.row-rank}, right-aligned, {colors.text-tertiary}'
    rankTopFive: '{colors.text} at weight 600'
    name: '{typography.row-name}, one line, ellipsis'
    nameCrafted: '{colors.rarity-magic}'
    nameRaw: '{colors.rarity-normal}, roman'
    nameTopFive: 'weight 600'
    figure: '{typography.row-figure} in {colors.text}, tabular, right-aligned, then {components.trust-mark} in {spacing.mark-slot}'
    figureTopFive: 'weight 650'
    figureNegative: '{colors.text-tertiary}; U+2212 minus'
    figureMissing: '— in {colors.text-tertiary}, weight 400'
    estimate: '{components.estimate-mark} before the figure'
    chaseCrafted: 'three or two {components.chase-cell} cells (Layout & Spacing, The chase column)'
    chaseRaw: 'one line across the chase area: {typography.chase} in {colors.text-secondary}; its lead words at weight 600 in {colors.rarity-normal}'
    skeleton: 'twenty slots of {spacing.row-height} in this grid, each cell a flat {colors.surface} bar 10px tall, as wide as its cell; no shimmer'
  trust-mark:
    drawing: 'inline SVG in a 1em box at the font size of its line, painted in currentColor set to its token; strokes as heavy as the stem of the line''s text; ◐ and ○ share one circle diameter and one ring stroke, and ✕ fills the same box'
    rough: '◐, a ring with its left half filled solid, in {colors.trust-rough}'
    pending: '○, an empty ring, in {colors.trust-pending}'
    broken: '✕, two straight strokes crossing corner to corner at the centre, in {colors.trust-broken}'
    onRow: 'the mark alone in {typography.mark}, right-aligned in {spacing.mark-slot}, cursor help; it anchors {components.mark-tooltip}'
    onLine: 'mark, word and reason inline in {typography.trust}: the mark, a 6px gap, the word in the mark colour, then a middle dot and the reason in {colors.text-secondary}'
    current: 'no element. The slot stays reserved and empty'
  estimate-mark:
    shape: '≈, two short wavy strokes stacked one above the other, drawn as {components.trust-mark} marks are, in {typography.mark}'
    color: '{colors.trust-rough}'
    stroke: 'as heavy as a weight-500 stem at its size'
    placement: 'before the EV figure, 2px gap; and once at the head of an expansion context line'
  mark-tooltip:
    anchor: 'a {components.trust-mark} on a ranked row; opens to the right of the mark, top-aligned 6px above it'
    padding: '6px 9px'
    background: '{colors.surface-raised}'
    border: '1px solid {colors.line-strong}'
    radius: '{rounded.tooltip}'
    shadow: '0 6px 18px rgba(0,0,0,.5)'
    typography: '{typography.trust} in {colors.text-secondary}, one line, no wrap'
    textAlign: 'left'
    word: 'weight 600 in the mark colour, then a middle dot and the reason'
  odds-tooltip:
    anchor: 'the odds on an {components.expansion-line}; opens above them, right edges aligned, 4px clear, so its own line stays readable'
    shell: 'the {components.mark-tooltip} shell: padding, background, border, radius and shadow'
    typography: '{typography.trust} in {colors.text-secondary}, one line, no wrap'
    textAlign: 'left'
    share: 'the lead share at weight 600 in {colors.text}, then the rest with middle-dot joiners'
  chase-cell:
    grid: 'three equal cells, or two (Layout & Spacing, The chase column), gap {spacing.chase-gap}, each one line with ellipsis'
    typography: '{typography.chase}'
    modText: '{colors.rarity-magic-dim}'
    tier: '{typography.tier} in {colors.text-secondary}'
    joiner: 'the middle dot in {colors.text-tertiary}, 4px each side'
    fallback: 'the same cell in {typography.stack-mono.fontFamily} at the line size; colour unchanged'
    cutHover: 'the shell of {components.mark-tooltip} holding the full cell text in {typography.chase}: mod text {colors.rarity-magic}, tier and joiner {colors.text-secondary}'
  expansion-panel:
    join: 'flush under its open row, no gap, no rule between'
    background: '{colors.surface}'
    borderBottom: '1px solid {colors.line}; none under the last row (Density)'
    padding: '6px 0 14px {spacing.expansion-indent}'
    bar: 'the row''s inset {spacing.open-row-bar} {colors.accent} bar continues down the panel'
    title: 'none, and no sub-line'
    contextLine: '{typography.note}, padding 4px 0 8px; the full name in the row''s name colour ({colors.rarity-magic} or {colors.rarity-normal}), then any cue sentence in {colors.text-tertiary} with ≈ in {colors.trust-rough}; the odds cue on a line of its own below, in {colors.text-tertiary}, because beside the cue sentence it would not fit one line at {spacing.content-min}'
    content: 'context line, then {components.expansion-line} rows, then {components.show-more}'
  expansion-line:
    height: '{spacing.line-height-expansion}'
    grid: 'combination 1fr · price 90px · odds 80px · trust {spacing.expansion-trust-cell} · link 24px, column gap {spacing.col-gap}, padding-right 16px'
    borderTop: '1px solid {colors.line}'
    combination: '{typography.line-text} in {colors.rarity-magic}; tiers in {typography.tier} {colors.text-secondary}; joiner in {colors.text-tertiary}; one line, white-space nowrap'
    price: '{typography.line-text} at weight 500 in {colors.text}, right-aligned, tabular'
    odds: '{typography.trust} in {colors.text-secondary}, right-aligned, tabular; on a summand only, with a 1px dotted {colors.text-tertiary} underline and cursor help; it anchors {components.odds-tooltip}. Every other line leaves the cell empty'
    trust: '{components.trust-mark} in its line form'
    link: '{components.trade-link}'
    priced: 'trust cell empty'
    rough: 'trust cell: the rough mark, word, reason'
    pending: 'price — in {colors.text-tertiary} at weight 400; trust cell: the pending mark, word, reason'
    broken: 'price — in {colors.text-tertiary} at weight 400; trust cell: the broken mark, word, reason'
    belowThreshold: 'combination, its tiers and its price in {colors.text-tertiary}, price at weight 400; trust cell holds the reason alone in {colors.text-secondary}, no mark'
    pruned: 'combination struck through in {colors.text-tertiary}, led by its curation mark; price — in {colors.text-tertiary} at weight 400; trust cell empty; no trade link; a second line in {typography.note} {colors.text-tertiary} carries the prune reason across the line''s width'
    notCounted: 'combination and its tiers in {colors.text-tertiary}, not struck through; price — in {colors.text-tertiary} at weight 400; trust cell holds the reason alone in {colors.text-secondary}, no mark; no trade link; no second line'
    pinnedMark: 'leads the combination cell, {colors.text-tertiary} at weight 600, at the line size'
    fallback: 'combination cell in {typography.stack-mono.fontFamily} at the line size; colour unchanged'
  show-more:
    typography: '{typography.trust}'
    color: '{colors.accent}'
    signs: 'a leading + when closed, − (U+2212) when open'
    paddingTop: '8px'
    cursor: 'pointer'
    chrome: 'none: no fill, no border, no button shape'
  trade-link:
    mark: '↗, a straight shaft rising to the upper right with an open arrowhead at its end, drawn as {components.trust-mark} marks are, at {typography.line-text}'
    rest: '{colors.text-tertiary}, centred in the 24px link cell'
    hover: '{colors.accent}'
    clickTarget: 'the mark only'
    absent: 'an empty cell, never a greyed mark'
  unrankable-appendix:
    placement: 'after the ranked list and its show-more, before {components.footer-legend}'
    borderTop: '1px solid {colors.line-strong}'
    title: '{typography.row-name} in {colors.text}; the count in {colors.text}, never an attention colour'
    lead: '{typography.note} in {colors.text-secondary}'
    row: 'at least {spacing.line-height-expansion} tall, a wrapped note grows it; 1px {colors.line} between rows, last row without a rule'
    grid: 'item class {spacing.col-name} (after a blank {spacing.col-rank}) · reason {spacing.expansion-trust-cell} · note 1fr, gap {spacing.col-gap}'
    itemClass: '{typography.line-text} in {colors.rarity-magic}'
    reason: '{typography.line-text} in {colors.text-secondary}, no mark'
    note: '{typography.note} in {colors.text-tertiary}, padding 4px 0; the one cell that wraps, never cut'
    empty: 'the title alone'
  footer-legend:
    marginTop: '28px'
    borderTop: '1px solid {colors.line}'
    paddingTop: '14px'
    layout: 'one flex row that may wrap, 22px gaps; the last item pushed to the right edge'
    typography: '{typography.note} in {colors.text-secondary}'
    swatches: '■, a solid square, in {colors.rarity-magic} and in {colors.rarity-normal}, drawn as {components.trust-mark} marks are, each with its words'
    marks: 'each mark in its colour, its word in the mark colour at weight 600, the meaning in {colors.text-secondary}'
  list-statement:
    placement: 'one line for each statement, between {components.header-bar} (or an open {components.sync-report-panel}) and {components.column-header}'
    typography: '{typography.label} in {colors.text-secondary}'
  mode-switch:
    placement: 'its own bar above {components.header-bar}, in the page flow, never sticky'
    height: '40px'
    width: 'the page frame: its width, minimum width and gutters'
    background: '{colors.ground}'
    borderBottom: '1px solid {colors.line}'
    segments: 'the frame and segments of {components.level-toggle}'
  failure-screen:
    replaces: 'the whole page: no header bar controls, no list'
    background: '{colors.ground}'
    frame: 'the page frame, padding-top 24px'
    eyebrow: '{typography.eyebrow}, uppercase, {colors.trust-broken}, led by the broken mark of {components.trust-mark}'
    title: '{typography.title} in {colors.text}'
    body: '{typography.line-text} in {colors.text-secondary}, at most 640px wide'
    retry: '{components.show-more}, under the body (fetch-failure variant only)'
---

## Brand & Style

This is one page for one player. It stays open on a second monitor for a whole
play session, beside a dark game. The player reads it at an angle, with the
pointer still in the game. The ground is dark charcoal, so the page sits beside
the game without glare. It is charcoal and not near-black, because a near-black
ground made the text burn.

The page speaks the game's language. A crafted Item Class prints in magic blue,
`{colors.rarity-magic}`. A Raw Base prints in normal grey,
`{colors.rarity-normal}`. The game and the trade site print magic and normal
items in the same way. That pair is the identity of Crafting Bases, and every
other colour serves it. The neutrals are greys with no warm cast. One bronze,
`{colors.accent}`, comes from the game's UI frame and marks what the player can
operate. Bronze stays apart from every rarity colour, so a control never reads as
an item.

**Silence means healthy** (EXPERIENCE.md, Epistemics). Colour other than identity
and bronze appears only when something needs attention. Thus most rows are quiet.
That quiet lets the player find a marked row from across the desk.

The page is not a dashboard. It has no tiles, no gauges and no status lights, and
nothing animates to draw the eye. It is not a spreadsheet either. It has no cell
borders, no zebra striping and no column chrome. A row is one line of names and
figures between two hairlines.

**Substrate.** Mantine v9 (`@mantine/core` + `@mantine/hooks` 9.6.1)
`[ASSUMPTION]`. Mantine supplies behaviour, layout primitives and the
CSS-variable mechanism. The page does not use its appearance. The tokens above
replace its palette, radii, shadows and type ramp, and a token wins over a Mantine
default. Point `theme.primaryColor` at a palette built from `{colors.accent}`.
Then carets, focus and selection use bronze. They never use Mantine's blue, which
would read as `{colors.rarity-magic}`.

**One theme.** The page has one dark theme. It has no light theme and does not
follow the OS colour scheme.

## Colors

Colour has three jobs on this page, and each colour has exactly one of them.

**Identity: the rarity colours**. `{colors.rarity-magic}` and `{colors.rarity-normal}` name
the rows of Crafting Bases, and `{colors.rarity-rare}` prints the Jewel Type in
*Rare Jewels mode*. These colours say what a row is. They
never say whether its figure is sound. `{colors.rarity-magic-dim}` prints mod text
in a ranked row one step quieter than the name beside it, so the name leads.

**Interactive: one accent.** `{colors.accent}` marks what the player can operate.
**It marks controls only**. It never marks a state of the data or a
label. For this reason the league row is `{colors.text-secondary}`.

**Attention: three colours, each always with a mark.**

| Colour | Marks | Also |
|---|---|---|
| `{colors.trust-rough}` | ◐ rough, ≈ estimated odds | the problem count when nothing counted is broken, and starved-pin and stale-patch lines in the sync report |
| `{colors.trust-pending}` | ○ pending | — |
| `{colors.trust-broken}` | ✕ broken | the problem count when anything counted is broken, and the failure-screen eyebrows |

One amber, `{colors.trust-rough}`, carries ◐ and ≈. Shape and
side tell them apart: ≈ sits before the figure and ◐ after it.
`{colors.trust-broken}` marks broken things only. It never marks age, odds or a
missing price. EXPERIENCE.md (Epistemics) decides which data state
takes which mark. Colour is never alone (EXPERIENCE.md, Accessibility Floor). ◐, ○
and ✕ differ in silhouette, and ≈ differs from all three.

**Neutrals carry no meaning.** Depth runs `{colors.ground}` → `{colors.surface}` →
`{colors.surface-raised}` (Elevation & Depth). Text has three steps.
`{colors.text}` is for what the player reads first. `{colors.text-secondary}` is
for labels, reasons and tiers. `{colors.text-tertiary}` is for what the player
reads last.

**Measured contrast.** EXPERIENCE.md sets the floor (Accessibility Floor): 4.5:1
for text on every surface it sits on. The figures below use WCAG relative
luminance:

| Colour | on ground | on surface | on surface-raised |
|---|---|---|---|
| `{colors.text}` | 12.30 | 11.23 | 9.84 |
| `{colors.text-secondary}` | 6.17 | 5.63 | 4.94 |
| `{colors.text-tertiary}` | 5.05 | 4.61 | 4.04 |
| `{colors.rarity-magic}` | 5.80 | 5.29 | 4.64 |
| `{colors.rarity-magic-dim}` | 5.60 | 5.11 | 4.48 |
| `{colors.rarity-normal}` | 10.38 | 9.47 | 8.30 |
| `{colors.accent}` | 7.46 | 6.81 | 5.97 |
| `{colors.trust-rough}` | 6.85 | 6.25 | 5.48 |
| `{colors.trust-pending}` | 6.06 | 5.54 | 4.85 |
| `{colors.trust-broken}` | 6.17 | 5.64 | 4.94 |

The active segment's `{colors.accent}` text on `{colors.accent-soft}` measures 5.80
over the ground and 5.24 over the surface. Two pairs fall under the floor:
`{colors.text-tertiary}` and `{colors.rarity-magic-dim}` on
`{colors.surface-raised}`. Neither colour goes on that step. Neither appears inside
a tooltip, and a pressed ranked row takes `{colors.surface}`, not the
raised step. Measure each new colour or new pairing against the floor
before it ships.

## Typography

One family: **Inter**, bundled with the static site and served from it.
PRD NFR-7 forbids a server, not a bundled font. Every figure that
aligns in a column uses tabular numerals (`font-feature-settings: "tnum"`). The
page uses the weights 400, 500, 600 and 650. The bundle ships the variable face or
each of those weights. The page sets no italic.

| Role | Use |
|---|---|
| `{typography.title}` | failure-screen title |
| `{typography.eyebrow}` | the league row, failure-screen eyebrow |
| `{typography.control}` | recipe and level segments, a single recipe's word |
| `{typography.control-figure}` | threshold figure |
| `{typography.craft-cost}` | Craft Cost beside the recipe |
| `{typography.label}` | control labels, the sync button, the threshold unit, the list statement |
| `{typography.column-header}` | column headers and the unit control, sync-report headings |
| `{typography.row-name}` | Item Class and Base Type names, the appendix title |
| `{typography.row-figure}` | EV |
| `{typography.row-rank}` | rank numerals |
| `{typography.chase}` | chase cells, the sell-as-is line |
| `{typography.tier}` | the tier inside any combination |
| `{typography.line-text}` | expansion lines, sync-report body, appendix rows, failure body |
| `{typography.trust}` | mark, word and reason on a line, and show-more |
| `{typography.mark}` | a mark that stands alone: the row's mark slot, ≈ |
| `{typography.tooltip}` | the EV tooltip |
| `{typography.note}` | context lines, the appendix lead and notes, the footer |

**Rank emphasis uses weight and the numeral's colour, never size**.
Thus a top-ranked row is never taller than the rest.

**Weight separates the tier from the mod**. The mod text keeps
its rarity colour. The tier is `{colors.text-secondary}` at 600. Its weight
separates it, and its tone keeps it from outshining the mod it qualifies. On a
below-threshold line the tier dims with the rest of the line. The middle dot that
joins two affixes echoes the in-game mod line. EXPERIENCE.md (Domain Vocabulary)
owns how a combination is written.

**The verbatim register**. `{typography.stack-mono.fontFamily}` sets
text that the page quotes out of a file, or that the player copies from the page to paste exactly, and nothing else. That text is the
fallback for a modifier with no short form or no declared Accepted Tier, the cross-file diagnosis in the sync report, and the folder path in `{components.filter-modal}`. Entry names, short forms and every other
string the page wrote stay in Inter. The register has no size,
weight, line height or colour of its own. It takes those of its line, so no row
height moves. It is system-resident and not bundled. It is a cue, not an attention
colour, because quoted text says nothing about whether a figure is sound.

**Marks are drawn, not typed**. ◐ ○ ✕ ≈ ▾ ↗ ■ and the ≥ of the
threshold label are inline SVG. Draw each one as `{components.trust-mark}` says:
a 1em box at the font size of the mark's line, painted in its token, the same on
every machine. Each component above names its mark's silhouette in words:

- ◐ ○ ✕ on `{components.trust-mark}`
- ≈ on `{components.estimate-mark}`
- ▾ on `{components.sync-button}`
- ↗ on `{components.trade-link}`
- ■ on `{components.footer-legend}`
- ≥ on `{components.threshold-control}`

A mark character in this document or in EXPERIENCE.md's copy is shorthand for its
drawing. Text stays text: − † * · — and – are Inter characters. At build, verify
that the bundled Inter holds each of them at every weight it renders at. Report
any that it does not hold.

**Every role declares a `lineHeight`**, except `{typography.tier}`. That inline
role is sized in em and takes its host's line height. Mantine's `Text` resolves
1.55 when no line height is given, and that value would change every row and line
height on the page. Replace `theme.lineHeights` and `theme.headings`. Pass font
sizes as literal px, so the rem conversion cannot round the 12.5 and 13.5px sizes.

## Layout & Spacing

[`mockups/key-redesign-dark.html`](mockups/key-redesign-dark.html) draws these
parts: the header bar, the ranked list with an open expansion, both tooltips, the
problem state of the sync button, rough and pending rows, the sync report panel,
the list-statement slot and the footer legend. Its dashed *State examples* box is
annotation, not product UI. The mockup sets the layout of the sync report and the
list statement, not their text. On-screen text comes from
EXPERIENCE.md's copy deck, and the mockup's sample lines do not ship. **Where a
mockup and a spine disagree, the spine wins.**

[`mockups/key-filter-modal.html`](mockups/key-filter-modal.html) draws the header
with `{components.filter-button}`, the open `{components.filter-modal}` over the
overlay, and specimens of its states. Its overlay covers the frame, not the
viewport, so the specimens below stay visible.

**The frame.** The page is one centred column between `{spacing.content-min}` and
`{spacing.content-max}`, with `{spacing.gutter}` inside each edge
(`box-sizing: border-box`). A narrower viewport scrolls sideways. The target
screen is a 1080×1920 portrait second monitor. With a vertical scrollbar, its
frame is about 1063px, and the content inside the gutters is about 1015px.
The page has no fixed height. The document scrolls, and the
footer comes after the content. `{components.header-bar}` is sticky.
`{components.sync-report-panel}` is the only region that scrolls inside itself.

**One width-dependent rule**: the number of chase cells, below.
Nothing else on the page changes with width.

**Order down the page:** header bar → sync report panel, when open → list
statement, when one applies → column header → ranked rows → list show-more →
Unrankable appendix → footer legend.

**The ranked-row grid.** Four columns, `{spacing.col-gap}` apart:

| Column | Width | Holds |
|---|---|---|
| rank | `{spacing.col-rank}` | numeral, right-aligned |
| name | `{spacing.col-name}` | Item Class or Base Type, cut with an ellipsis when too long |
| EV | `{spacing.col-ev}` | ≈ when it applies, the figure right-aligned, then `{spacing.mark-slot}` |
| best combinations | the remainder | three or two `{components.chase-cell}` cells, or one sell-as-is line |

The row always reserves the mark slot, so every figure ends at the same x.

**The chase column**. The chase column is the frame's inner width
less 390px (`{spacing.col-rank}`, `{spacing.col-name}`, `{spacing.col-ev}` and
three `{spacing.col-gap}`). It holds three cells when each of the three is at
least the measured cell budget *B* (*Measure at build*). Otherwise it holds two
cells, each wider. Three cells take two `{spacing.chase-gap}`, and two cells take
one.

| Frame | Inner width | Chase column | Three cells, each | Two cells, each |
|---|---|---|---|---|
| `{spacing.content-min}`, 1000px | 952px | 562px | 175px | 272px |
| target, about 1063px | about 1015px | about 625px | about 196px | about 303px |
| `{spacing.content-max}`, 1120px | 1072px | 682px | 215px | 332px |

Three cells show while (chase column − 36px) ÷ 3 ≥ *B*. That is, they show from a
frame width of 3*B* + 474px. EXPERIENCE.md (Responsive & Platform) owns what the
switch does.

**Measure at build.** Report an overrun. Never cut text to make it fit, except
where EXPERIENCE.md, *What may be cut*, allows it.

- The chase-cell budget *B*: the width of EXPERIENCE.md's short-form budget
  (Domain Vocabulary, *Combinations and short forms*) at `{typography.chase}` in
  Inter. *B* sets the switch above.
- The longest Item Class label, `Body Armours (Str/Dex/Int)`, at 15px and 600,
  against `{spacing.col-name}`.
- The longest hybrid combination led by `* pinned`, against an expansion line's
  combination cell at `{spacing.content-min}` (about 370px).
- The widest odds form, `1 in 990,000` (EXPERIENCE.md Copy Deck), against the
  80px odds cell. Tabular digits give every six-digit form one width, measured at
  77.2px in Inter.
- The longest reason (EXPERIENCE.md, *Price trust*) against
  `{spacing.expansion-trust-cell}`.
- The header's controls row against its width budget, below, at the target and
  at `{spacing.content-min}`.
- The unit control against `{spacing.col-name}`, uppercase in Inter.
- Each mark's drawing against its line: ◐ and ○ at one diameter.

**The header's width budget**. No control wraps, and the header has no title.
Measured in Inter in the browser, gaps included:

- **The league row**: `{components.filter-button}` (65px slot) and the sync
  button's 137px slot take 224px. The league takes the rest: about 791px at the
  target and 728px at `{spacing.content-min}`, against about 111px for
  `Forbidden Rites` and 380px for the frozen label of `Conquerors of Wraeclast`.
- **The controls row**: two recipes, `ilvl 79 82`, `Items worth ≥` and a 75px
  slider take 657px to 682px across the Craft Cost forms (`no figure yet` to
  `< 0.01 div / craft`; 670px at `0.25 div / craft`). The build's reserved slot
  widths, which hold each slot at its widest content while the page loads
  (state 22), sum to 686px. A third recipe segment adds about 70px.

| Frame (inside the gutters) | What gives way |
|---|---|
| target, 1063px (1015px) | nothing: the slider stays 75px |
| `{spacing.content-min}`, 1000px (952px) | nothing: the slider stays 75px |

The slider's floor (`threshold-control.slider`) stays as a guard: should the
controls row ever run short, the slider alone shrinks, and no other control does.
The floor is the smallest pointer target the page already has (the trade-link cell), and the typed figure stays the
exact input (EXPERIENCE.md, Interaction 1). Report an overrun if the slider
shrinks at either frame.

The sync button keeps one 137px slot across its age and problem forms, which
holds its widest form, `Synced 365d ago ▾` at 136.1px. The Craft Cost slot is the
only text that moves the controls. Re-measure the bar at build against these
forms.

**The expansion-line grid** gives the longest reason room to clear the trade link.
At `{spacing.content-min}` the combination cell is about 370px, and about 433px at
the target. The odds cell takes 94px of it, gap included.

**What may be cut:** EXPERIENCE.md (Domain Vocabulary) owns this. A cut looks like
a trailing ellipsis, and nothing else.

**Density.** Ranked rows and expansion lines are uniform. One `{colors.line}`
hairline separates each one from the next. There is no zebra striping. The last
row of a list has no rule below it, and neither does a row directly above
show-more. An open last row's expansion panel draws no rule either. Show-more
does not count as a row. When a raw branch is followed directly by the crafted
branch (state 35), the raw branch's last row keeps its rule. Only a pruned
line's reason line adds height.

**An open row does not move the grid.** The open-row bar is an inset box-shadow
inside the row. It takes no width, so no column moves when a row opens.

## Elevation & Depth

Depth is tonal, in three steps: `{colors.ground}` → `{colors.surface}` →
`{colors.surface-raised}`. A row that is hovered, pressed or open steps up to the
surface. An expansion is the surface, joined flush to its row. Only a tooltip
rests on the raised step. A pressed sync button or recipe segment takes the raised
step until release. A pressed level segment does the same.

**Shadows are for floating layers only.** The tooltips and `{components.filter-modal}`
carry a soft drop shadow, because they float over the rows and need an edge against
them. Nothing else has a shadow, and hover never lifts anything.

The open-row bar is a rule, not a shadow, even where an inset box-shadow draws it.
It is the page's one directional mark. It tells the player which row an open panel
belongs to.

## Shapes

Rows, panels, the expansion, the sync report and the appendix are square
(`{rounded.none}`). The page reads as a set list of rows, and a rounded row would
read as a card.

Controls and floating layers are rounded. Thus what the player can operate, and
what floats, reads as a different kind of thing from the content. Set Mantine's
`defaultRadius` to 0. Pass a radius to those components only.

A mark is a drawn shape, not a badge. No pill, chip or capsule appears anywhere.

## Components

The YAML above is the spec of each component. This section gives only what the
YAML cannot carry: the reasons, and how the parts relate. EXPERIENCE.md owns
behaviour, copy and when each case occurs, under the same component name.

### The interaction looks

There are four looks, plus the ranked row, and each look means one thing.
EXPERIENCE.md, Interaction Primitives, owns the meanings.
The YAML specifies the looks on these parts:

- the EV label of `{components.column-header}` and the odds of
  `{components.expansion-line}`: dotted underline, help cursor
- `{components.sync-button}` and `{components.filter-button}`: accent open sign,
  outline on hover
- the download and copy actions of `{components.filter-modal}`: accent text
- `{components.show-more}`: accent text
- the active segment of `{components.recipe-toggle}`, of
  `{components.level-toggle}` and of the unit control in
  `{components.column-header}`, and the slider of
  `{components.threshold-control}`: accent fill. The unit control borrows it and
  is reading state (EXPERIENCE.md, Interaction Primitives)
- `{components.ranked-row}`: hover tone, then the open-row bar

A mark takes the help cursor alone, with no underline under it.

### Header bar

The league row leads with the league, in the small uppercase eyebrow role, and
ends with the two actions, the filter button and the sync button. The controls
row below holds the settings the ranking reads, pushed right. Settings and
actions thus never share a row. The league row keeps its height while the league
is unknown, so nothing moves at ready. No control wraps (Layout & Spacing, *The
header's width budget*). Attribution and the sync time are not in the bar. They are in the sync
report.

### Recipe toggle

With one recipe, the word prints as plain text with no frame, because there is
nothing to choose. **Craft Cost** sits beside the recipe and nowhere
else. It is the recipe's orb price, not a row's figure: each crafted EV subtracts
its own Craft Cost (FR-26). An uncostable recipe prints a phrase in that
slot and never a number. A zero would look free and inflate every crafted EV.

### Level toggle

It takes the recipe toggle's look, because it is the same kind of setting. It has
no single, empty or Craft Cost form, because both levels are always offered.

### Threshold control

The unit sits inside the figure box but outside the editable text. Thus the player
never selects it with the figure and cannot type over it. A value clamped on blur
shows the clamped figure, with no separate error look. The thumb's
`{colors.ground}` ring separates it from the filled track. The mockup does not draw
the hover and editing states. The YAML specifies them.

### Sync button

The button keeps its hover border while its panel is open. Thus the player can
always identify the opener of an open panel. The problem state replaces the age and
does not add to it. This keeps the header inside its width budget.

### Filter button and filter modal

→ [`mockups/key-filter-modal.html`](mockups/key-filter-modal.html)

The filter button borrows the sync button's look because it means the same thing:
click to open. The modal is the page's one floating panel. It takes
the tooltip's radius and shadow, so it reads as a floating layer and not as a
region of the page. The folder path is in the verbatim register because the player
pastes it, so they must see its exact characters. The download is accent text, not
a filled button, because an accent fill means a setting (EXPERIENCE.md,
Interaction Primitives). The game-side look of the filter is not in this document
(EXPERIENCE.md, Foundation).

### Sync report panel

An absence line has no mark and no colour, because its file is absent-tolerable
(AD-24). The absence is a declared state, not a break. A missing
figure is a phrase and never `0`. Starved-pin and stale-patch lines
take the rough mark, not the broken one. They are unreliable, not broken.

### Column header

The EV label has `{spacing.mark-slot}` of padding on its right, so it sits over the
figures and not over the marks.

The name column's label is the unit control. It borrows the recipe toggle's
segmented look, because it too picks one segment whose state shows at rest. It is
reading state, not a setting (EXPERIENCE.md, *What survives a reload*). It is set in the column-header role, so it sits in the 30px
header and reads as the column's label. Weight, and not colour alone, marks the
active segment.

### EV tooltip

It is the one place that decodes every mark beside the figures it qualifies.
It is left-aligned and in sentence case, with no letter-spacing. This
holds although it hangs from a right-aligned, uppercase header label.

### Ranked row

Tone alone cannot mark the open row, because hover uses the same tone. The inset
bar identifies the open row while the pointer is on another row. A pressed row
stays on the surface, so its tertiary and dim text keeps the floor. A
negative EV is dimmed, not hidden, because it is still a real figure.
On a Raw Base row, the sell-as-is line in the chase area is the
non-colour cue that tells it from a crafted class. The skeleton
paints this grid in flat bars with no shimmer. EXPERIENCE.md, state
22, says when.

### Trust mark and mark tooltip

On a row the mark stands alone. Thus the verdict is visible without the pointer,
and only its reason waits for a hover. A current price renders no
element. The slot stays reserved, so the figures never shift.

### Estimate mark

≈ sits before the figure and the trust mark sits after it, so one amber can serve
both.

### Chase cell

A fallback entry changes face only. A cut cell shows its full text in the mark
tooltip's shell, the shared tooltip look. There the mod text is
`{colors.rarity-magic}`, and the tier and joiner are `{colors.text-secondary}`.
These colours replace the row's colours, because the row's dim mod text and
tertiary joiner fall under the floor on the raised step.

### Expansion panel and expansion line

The panel has no title and no sub-line, because the sticky header always shows the
threshold, the recipe and the item level. A below-threshold line is dimmed, tiers
included, and not hidden. The strike, the dagger and the tone
identify a pruned line. A pruned line carries no removal date.

**Pinned**. The pinned mark leads the combination cell at 600, because
it is a lookup key. A player who reads about starved pinned entries in the sync
report scans open panels for it. A curation status says nothing about a figure, so
it takes no attention colour and no accent.

**Odds**. The odds sit after the price, so the price stays next to the name.
They take the trust role and its secondary colour, quieter than the price. The
dotted underline is the EV header's: it marks the one hover inside a line.

### Show more

One look serves every show-more and act on the page.

### Trade link

*Its restraint is functional*. This is the page's only outbound link.
PRD SM-1 counts sessions in which the trade site stays shut. A prominent link would
invite the habit whose absence SM-1 measures. Do not promote it: no button, no
label, no wider cell, no larger click target.

### Unrankable appendix

It follows the list because it answers a question that comes after the list: what
did the ranking leave out? Its count never takes an attention colour, and its rows
carry no mark. The reason says why.

### Footer legend

It comes after the content and is never pinned. EXPERIENCE.md's copy
deck owns its items and their order.

### List statement

One quiet line above the column header. A sentence that is wider than the list wraps,
and nothing cuts it. While the old prices of a previous league show, their statement
stands first, and the statement of the ranking follows on its own line. EXPERIENCE.md
owns when each shows and what it says.

### Failure screen

It replaces the whole page and shows nothing old. Thus it has no card, no icon and
no illustration: only the frame, an eyebrow, a title and the body. Its two variants
share one shape, and the fetch-failure variant adds the retry action. EXPERIENCE.md,
states 26 and 28, owns the causes and the copy.

## Rare Jewels mode

`[ASSUMPTION]` This section is provisional. The owner did not confirm it.
EXPERIENCE.md, *Rare Jewels mode*, owns the words, states and controls.

The mode uses the tokens above. It adds one colour and one component. Both are in
the frontmatter, as `{colors.rarity-rare}` and `{components.mode-switch}`.

**One more identity colour.** `rarity-rare`, `#FFFF77`, is the game's colour for a rare
item. It prints the Jewel Type on a row, and nothing else. It measures 16.39 on ground,
14.96 on surface and 13.11 on surface-raised, so it clears the floor.

**The mode switch.** It borrows the segmented look of `{components.level-toggle}`. It sits
in its own bar above `{components.header-bar}`: the width of the frame, 40px high, on
`{colors.ground}`, with `{colors.line}` below it. The height leaves clear ground above
and below the control, so it does not touch the edge of the window. The bar is not
sticky, so `{spacing.header-height}` and the header's width budget do not change.

**Rows.** They keep `{spacing.row-height}`, the mark slot and the open-row bar. Modifiers
print in `{colors.rarity-magic-dim}`, as mod text does elsewhere. The word `inferred` and
the count `k/4` print as plain text in `{colors.text-secondary}`, with no badge or chip.

**Craft rows.** A row holds up to two modifiers to buy and three third modifiers, one on each
line. So it is the one row that grows with its content, and `{spacing.row-height}` is its
minimum. The first lines of all cells share a baseline. A hairline separates two rows, as elsewhere. The first
chance prints larger and bolder than the second, in `{colors.text}`, because it makes the
order. Both chances align right, under their headings. The words `at least` stand on the line
of the figure, in `{colors.text-secondary}`, so the figures still end at one x. Each chance and
each price of a third modifier keeps a `{spacing.mark-slot}` after it.

**The link of a Craft row.** It reads `Search ↗` in `{colors.accent}`. The bare mark of
`{components.trade-link}` is for a price that stands beside it. This link opens a search with no
price on the row, so it needs its word. The owner approved it in the mockup of 2027-01-01.

**Craft in a narrow window.** The page keeps its minimum width (*The frame*). As the stash search
strip does, the tab stays inside the window. So its texts wrap, and below its minimum width the
list scrolls sideways in its own frame. The frame takes the focus, so the arrow keys scroll it.

**Hover words of a mark.** In the lists of this mode they open above the mark, right edges
aligned, and not to its right as `{components.mark-tooltip}` says. To the right of a price or
a figure they would cover the next cell, and the last price stands at the edge of the list.

**The picker's text field.** It takes the figure box of `{components.threshold-control}`, at
280px and left-aligned, on `{colors.surface-raised}`, because the list sits on
`{colors.surface}`. Its label stands before it, so it has no placeholder.
`clear choices` has the look of `{components.show-more}`. It stands after the field, on a row
of one fixed height, so the first choice moves no name in the list.

**The stash search buttons.** They keep the look of `{components.filter-button}`, with no open
sign, and not the accent text of the copy action in `{components.filter-modal}`. Each has an
outline at rest: solid `{colors.line-strong}` when it is on, dashed `{colors.line}` when it is
off. An off button prints in `{colors.text-tertiary}` and has no hover look. Solid against
dashed is the cue without colour. The owner confirmed this look on 2027-01-01, so the note at
the top of this section does not apply to it.

## Do's and Don'ts

| Do | Don't |
|---|---|
| Leave the mark slot empty, but reserved, on a healthy row | Add a green tick, a success colour, a status dot or any "all good" mark |
| Raise the problem count on the sync button while a problem holds | Let a broken list render as a clean page |
| Use the rarity colours for identity: magic for a crafted Item Class, normal for a Raw Base, rare for a Jewel Type | Use a rarity colour on a control, a mark or a state |
| Keep `{colors.accent}` for what the player operates | Let bronze mark a data state or a label, or put it near a name where it reads as an item |
| Keep `{colors.trust-broken}` for broken things | Use red for age, estimated odds, a missing price or the appendix count |
| Pair every attention colour with its mark | Tell two states apart by hue alone |
| Put ◐ ○ ✕ after the figure and ≈ before it | Move ≈ into the mark slot, or treat estimated odds as a price verdict |
| Draw every mark as inline SVG at its line's size | Type a mark as a character and let it fall back to another face |
| Show the mark on the row and its reason in a hover tooltip | Hide the verdict itself behind the pointer |
| Spell out mark, word and reason on an expansion line | Leave an expansion line with a mark only |
| Use the four interaction looks for their four meanings | Give a hover explanation and a click-to-open the same look |
| Open the sync report and a ranked row in place, pushing the page down. Keep `{components.filter-modal}` as the one modal | Put the sync report or a ranked row in an overlay, a dropdown, a modal or a drawer |
| Keep tooltips for explanation only, left-aligned | Put an action, a link or a control in a tooltip |
| Carry rank emphasis with weight and the rank numeral's colour | Make a top-ranked row taller or its type larger |
| Hold every ranked row at `{spacing.row-height}` and every expansion line at `{spacing.line-height-expansion}`. A pruned line's reason line is the one addition. An appendix row is one exception: a wrapped note grows it past `{spacing.line-height-expansion}`. A Craft row is the other (*Rare Jewels mode*) | Vary row height by rank, content or state |
| Reserve `{spacing.mark-slot}` on every row | Let figures shift when a mark appears |
| Print `—` for a missing price only beside a mark | Print `0`, `0.00` or a blank where a figure is missing, or a `—` with no mark to explain it |
| Print the uncostable phrase in the Craft Cost slot | Cost an uncostable recipe at zero |
| Print Craft Cost once, beside the recipe | Repeat it on every row |
| Dim a negative EV and a below-threshold line, tiers included | Hide either one, or leave its tiers bright |
| Cut a name or a chase cell on the ranked row with an ellipsis | Cut anything inside an expansion line |
| Set the fallback and the cross-file diagnosis in the verbatim register | Give verbatim text a colour, a mark or a size of its own, or let mono spread to text the page wrote |
| Lead a pinned combination with its pinned mark at 600 | Quiet it to 400 or move it to the end of the cell |
| Leave the link cell empty where no trade link renders | Draw the link greyed |
| Keep ↗ a single mark, quiet at rest | Add a button, a label, a second icon or a wider click target |
| Round controls and tooltips. Keep rows and panels square | Round a row or a panel, or add a chip, a pill or a badge background |
| Give shadows to the tooltips and the filter modal only | Shadow a panel, a row or a control, or lift anything on hover |
| Declare a `lineHeight` on every type role but the inline tier | Let Mantine's 1.55 decide a row height |
| Keep one dark theme, centred between `{spacing.content-min}` and `{spacing.content-max}` | Add a light theme, an OS switch, or a width rule other than the chase-cell count |
| Let the page grow and the document scroll | Fix the page to a height, or shrink rows to fit a screen |
| Write copy, labels, behaviour and fixed values in EXPERIENCE.md and cite them here | Restate EXPERIENCE.md's copy, behaviour or thresholds in this document |

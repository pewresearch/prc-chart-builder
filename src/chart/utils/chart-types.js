/**
 * Chart type groupings for the Chart Builder.
 *
 * Single source of truth for chart type taxonomies used across controls,
 * data processing, and legend logic. A chart type may appear in multiple groups.
 */

/** All known layout types */
export const ALL_CHART_TYPES = [
	'bar',
	'stacked-bar',
	'diverging-bar',
	'exploded-bar',
	'line',
	'area',
	'stacked-area',
	'scatter',
	'bee-swarm',
	'dot-plot',
	'pie',
	'small-multiples',
	'waffle',
	'heat-map-table',
	'hemicycle',
	'treemap',
	'sankey',
	'marimekko',
	'map-usa',
	'map-usa-counties',
	'map-usa-cbsa',
	'map-usa-block',
	'map-usa-hex',
	'map-world',
	'map-world-orthographic',
];

/** Bar family: bar, stacked-bar, diverging-bar, exploded-bar */
export const BAR_CHART_TYPES = [
	'bar',
	'stacked-bar',
	'diverging-bar',
	'exploded-bar',
];

/** Line family: line, area, stacked-area */
export const LINE_CHART_TYPES = ['line', 'area', 'stacked-area'];

/**
 * Charts that can use a time X scale. Bar and stacked-bar qualify only as
 * columns (`layout.orientation === 'vertical'`); horizontal bars do not render
 * a time scale. Small multiples qualify for every panel type.
 */
export const TIME_SCALE_CHART_TYPES = [
	...LINE_CHART_TYPES,
	'bar',
	'stacked-bar',
];

/**
 * Geographic map chart types that support the bubble (proportional symbol)
 * render mode. Excludes block and hex maps — those are abstract grid layouts
 * with no continuous topology to place bubbles on.
 */
export const BUBBLE_MAP_CHART_TYPES = [
	'map-usa',
	'map-usa-counties',
	'map-usa-cbsa',
	'map-world',
];

/**
 * Map chart types that support the spike render mode: a linearly scaled
 * triangle at each feature's centroid. Flat maps only; the globe is excluded.
 */
export const SPIKE_MAP_CHART_TYPES = [
	'map-usa',
	'map-usa-counties',
	'map-usa-cbsa',
	'map-world',
];

/**
 * Whether a map draws one mark per feature (bubble or spike) instead of
 * filling shapes by value bin. Such a map's series are its group values, or
 * the mapped category, and its legend is a size key.
 *
 * @param {string} chartType Block chart type.
 * @param {string} mapStyle  `dataRender.mapStyle`.
 * @return {boolean} Whether a proportional-symbol map style is active.
 */
export function isSymbolMapStyle(chartType, mapStyle) {
	return (
		(BUBBLE_MAP_CHART_TYPES.includes(chartType) && mapStyle === 'bubble') ||
		(SPIKE_MAP_CHART_TYPES.includes(chartType) && mapStyle === 'spike')
	);
}

/**
 * Charts with PRC-17 animation primitives and the Inspector Animation panel.
 * Add a type here when its charting-library component consumes `animated/*`
 * and `config.animation` — keep in sync with `animation-controls.jsx`
 * `resolveFamily()` and the rollout plan (`.cursor/plans/prc-17_animation_rollout.plan.md`).
 */
export const ANIMATED_CHART_TYPES = [
	...BAR_CHART_TYPES,
	...LINE_CHART_TYPES,
	...BUBBLE_MAP_CHART_TYPES,
	'scatter',
	'bee-swarm',
	'dot-plot',
	'pie',
];

/** Charts that get node size/stroke controls */
export const NODE_CHART_TYPES = ['scatter', 'bee-swarm', 'dot-plot'];

/** Point-based charts: color-by-group via groupBreaksCategory (no visual break lines) */
export const POINT_CHART_TYPES = ['scatter', 'bee-swarm', 'bubble'];

/** Charts that support regression line overlay */
export const REGRESSION_CHART_TYPES = ['scatter', 'bubble'];

/** Map chart types */
export const MAP_CHART_TYPES = [
	'map-usa',
	'map-usa-counties',
	'map-usa-cbsa',
	'map-usa-block',
	'map-usa-hex',
	'map-world',
	'map-world-orthographic',
];

/**
 * Chart types that reuse mapScale / mapScaleDomain for value-based color scales
 * without using the map chart family.
 */
export const VALUE_SCALE_CHART_TYPES = ['heat-map-table'];

/** Charts that support visual group break lines between groups */
export const GROUP_BREAKS_CHART_TYPES = [
	...BAR_CHART_TYPES,
	'dot-plot',
	'heat-map-table',
];

/**
 * Charts that can partition data by a category field (groupBreaksCategory).
 * Superset of GROUP_BREAKS_CHART_TYPES — these charts support the underlying
 * group-by + group-order controls, but not all draw visual divider lines.
 * Pie uses angular explode offset (pie-controls.jsx) instead of break lines.
 * Small multiples facets one panel per group value (multi-series panels).
 */
export const GROUPABLE_CHART_TYPES = [
	...GROUP_BREAKS_CHART_TYPES,
	'treemap',
	'pie',
	'waffle',
	'heat-map-table',
	'small-multiples',
];

/** Charts that skip numeric coercion in formattedData (preserve raw values) */
export const FORMATTED_DATA_PASSTHROUGH_TYPES = [
	'bar',
	'stacked-bar',
	'pie',
	'dot-plot',
];

/** Charts that support sortable data rendering (sort key + sort order) */
export const SORTABLE_CHART_TYPES = [
	...BAR_CHART_TYPES,
	'dot-plot',
	'pie',
	'hemicycle',
	'treemap',
	'marimekko',
];

/**
 * Sortable charts that sort by their one value column, so the Sort Key control stays hidden.
 * A treemap sorts leaves by value. A hemicycle sorts parties by seat count.
 */
export const NO_SORT_KEY_CHART_TYPES = ['treemap', 'hemicycle'];

/**
 * Charts that support supplemental column features rendered alongside the chart
 * (Diff Column, Net Value Labels). Bar and dot-plot layouts only — not pie.
 */
export const SUPPLEMENTAL_COLUMN_CHART_TYPES = [...BAR_CHART_TYPES, 'dot-plot'];

/**
 * Resolve layout.type for inspector control gating.
 * Small multiples maps panelType → the equivalent full chart type
 * (`column` → `bar` so bar-family controls apply).
 *
 * @param {Object} attributes Chart block attributes
 * @return {string|undefined} Effective chart type for control gates
 */
export function effectiveChartTypeForControls(attributes = {}) {
	const type = attributes?.layout?.type;
	if (type !== 'small-multiples') {
		return type;
	}
	const panelType = attributes?.smallMultiples?.panelType || 'line';
	if (panelType === 'column') {
		return 'bar';
	}
	if (panelType === 'waffle') {
		return 'waffle';
	}
	return panelType;
}

/**
 * Whether the chart can use a time X scale (see TIME_SCALE_CHART_TYPES).
 *
 * @param {Object} attributes Chart block attributes
 * @param {Object} [layout]   Viewport-resolved layout; defaults to attributes.layout
 * @return {boolean} Whether the X scale and time input format controls apply.
 */
export function supportsTimeScale(
	attributes = {},
	layout = attributes?.layout
) {
	const type = layout?.type;
	if (type === 'small-multiples') {
		return true;
	}
	if (!TIME_SCALE_CHART_TYPES.includes(type)) {
		return false;
	}
	return (
		LINE_CHART_TYPES.includes(type) || layout?.orientation === 'vertical'
	);
}

/**
 * Whether the effective chart type is in a list (or matches a predicate).
 *
 * @param {Object}            attributes       Chart block attributes
 * @param {string[]|Function} typesOrPredicate Allowed types or predicate(effective)
 * @return {boolean} Whether the effective type matches.
 */
export function chartTypeMatches(attributes, typesOrPredicate) {
	const effective = effectiveChartTypeForControls(attributes);
	if (typeof typesOrPredicate === 'function') {
		return !!typesOrPredicate(effective);
	}
	return (
		Array.isArray(typesOrPredicate) && typesOrPredicate.includes(effective)
	);
}

/**
 * Bar types drawn as horizontal bars (independent axis on y) unless
 * `layout.orientation === 'vertical'` makes them columns (independent axis on x).
 */
export const ORIENTABLE_BAR_CHART_TYPES = [
	'bar',
	'stacked-bar',
	'diverging-bar',
	'marimekko',
];

/** Charts that always draw their independent axis vertically (y) */
export const Y_INDEPENDENT_AXIS_CHART_TYPES = ['exploded-bar', 'dot-plot'];

/**
 * Charts that draw only an independent axis. Bee swarm spreads points
 * vertically to avoid overlap, so its vertical position carries no value.
 */
export const NO_DEPENDENT_AXIS_CHART_TYPES = ['bee-swarm'];

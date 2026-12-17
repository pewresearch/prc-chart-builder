/**
 * Metadata and value formatters for displaying viewport-specific overrides in
 * the wizard's summary popover and inline override chips.
 */
import { __, _n, sprintf } from '@wordpress/i18n';

import { listViewportOverrides } from '../../chart/utils/viewport-overrides';

/** Human-readable names for the override viewports. */
export const VIEWPORT_LABELS = {
	tablet: __('Tablet', 'prc-chart-builder'),
	mobile: __('Mobile', 'prc-chart-builder'),
};

/** Ordered section definitions for grouping overrides in the summary popover. */
export const OVERRIDE_SECTIONS = [
	{ id: 'appearance', label: __('Appearance', 'prc-chart-builder') },
	{ id: 'text', label: __('Text', 'prc-chart-builder') },
	{ id: 'chart-type', label: __('Chart type', 'prc-chart-builder') },
	{ id: 'canvas', label: __('Canvas', 'prc-chart-builder') },
];

/**
 * Format a pixel value (`400` -> `400px`).
 *
 * @param {*} value
 * @return {string} Formatted pixel string or Auto.
 */
function formatPx(value) {
	if (value === null || value === undefined || value === '') {
		return __('Auto', 'prc-chart-builder');
	}
	return `${value}px`;
}

/**
 * Format a padding box (`{ top, right, bottom, left }` -> `20/0/25/60`).
 *
 * @param {*} value
 * @return {string} Formatted padding summary.
 */
function formatPadding(value) {
	if (!value || typeof value !== 'object') {
		return formatDefaultValue(value);
	}
	const { top = 0, right = 0, bottom = 0, left = 0 } = value;
	if (top === right && right === bottom && bottom === left) {
		return `${top}px`;
	}
	return `${top}/${right}/${bottom}/${left}px`;
}

/**
 * Format an axis domain pair (`[0, 100]` -> `0–100`, empty -> `Auto`).
 *
 * @param {*} value
 * @return {string} Formatted domain string or Auto.
 */
function formatDomain(value) {
	if (!Array.isArray(value) || value.length === 0) {
		return __('Auto', 'prc-chart-builder');
	}
	const [min, max] = value;
	if (min === undefined && max === undefined) {
		return __('Auto', 'prc-chart-builder');
	}
	return `${min ?? ''}–${max ?? ''}`;
}

/**
 * Format a keyed map (`customPositions`, `customLegendLabels`, etc.) by count.
 *
 * @param {*} value
 * @return {string} Formatted item count or None.
 */
function formatCustomMap(value) {
	if (!value || typeof value !== 'object') {
		return __('None', 'prc-chart-builder');
	}
	const count = Object.keys(value).length;
	if (count === 0) {
		return __('None', 'prc-chart-builder');
	}
	return sprintf(
		/* translators: %d: number of custom items. */
		_n('%d custom', '%d custom', count, 'prc-chart-builder'),
		count
	);
}

/**
 * Format any attribute value into a short human-readable string.
 *
 * @param {*} value
 * @return {string} Short display value.
 */
export function formatDefaultValue(value) {
	if (value === undefined || value === null || value === '') {
		return __('Unset', 'prc-chart-builder');
	}
	if (typeof value === 'boolean') {
		return value
			? __('On', 'prc-chart-builder')
			: __('Off', 'prc-chart-builder');
	}
	if (typeof value === 'number') {
		return String(value);
	}
	if (typeof value === 'string') {
		return value.length > 24 ? `${value.slice(0, 23)}…` : value;
	}
	if (Array.isArray(value)) {
		return sprintf(
			/* translators: %d: number of array items. */
			_n('%d item', '%d items', value.length, 'prc-chart-builder'),
			value.length
		);
	}
	if (typeof value === 'object') {
		return formatCustomMap(value);
	}
	return String(value);
}

/**
 * Convert camelCase / dot-separated paths to readable Title Case for unmapped keys.
 *
 * @param {string} raw
 * @return {string} Human-readable label.
 */
function humanizeKey(raw) {
	return raw
		.replace(/\./g, ' ')
		.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
		.replace(/^\w/, (ch) => ch.toUpperCase());
}

/**
 * Known curated & canvas attribute metadata keyed by `group.path` (or `group`
 * for whole-group keyed maps).
 */
const OVERRIDE_META = {
	// Layout (Appearance)
	'layout.width': {
		label: __('Chart width', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardLayout',
		format: formatPx,
	},
	'layout.height': {
		label: __('Chart height', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardLayout',
		format: formatPx,
	},
	'layout.padding': {
		label: __('Padding', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardLayout',
		format: formatPadding,
	},
	'layout.horizontalRules': {
		label: __('Horizontal rules', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'textFields',
	},

	// Independent axis (Appearance)
	'independentAxis.active': {
		label: __('Independent axis: Show axis', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.domain': {
		label: __('Independent axis: Domain', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
		format: formatDomain,
	},
	'independentAxis.tickCount': {
		label: __('Independent axis: Number of ticks', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.showZero': {
		label: __(
			'Independent axis: Show min domain label',
			'prc-chart-builder'
		),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.tickValues': {
		label: __('Independent axis: Specific ticks', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.tickUnit': {
		label: __('Independent axis: Tick units', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.tickUnitPosition': {
		label: __('Independent axis: Tick unit position', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.tickMarksActive': {
		label: __('Independent axis: Show tick marks', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.tickLabels.maxWidth': {
		label: __(
			'Independent axis: Tick label max width',
			'prc-chart-builder'
		),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
		format: formatPx,
	},
	'independentAxis.tickLabels.dx': {
		label: __('Independent axis: Tick offset X', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
		format: formatPx,
	},
	'independentAxis.tickLabels.dy': {
		label: __('Independent axis: Tick offset Y', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
		format: formatPx,
	},
	'independentAxis.tickLabels.verticalAnchor': {
		label: __(
			'Independent axis: Tick vertical anchor',
			'prc-chart-builder'
		),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.tickLabels.textAnchor': {
		label: __('Independent axis: Tick text anchor', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.tickLabels.fill': {
		label: __('Independent axis: Text fill', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.axis.stroke': {
		label: __('Independent axis: Axis stroke', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.grid.stroke': {
		label: __('Independent axis: Grid stroke', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	'independentAxis.grid.strokeOpacity': {
		label: __('Independent axis: Grid opacity', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},

	// Dependent axis (Appearance)
	'dependentAxis.active': {
		label: __('Dependent axis: Show axis', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.domain': {
		label: __('Dependent axis: Domain', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
		format: formatDomain,
	},
	'dependentAxis.tickCount': {
		label: __('Dependent axis: Number of ticks', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.showZero': {
		label: __('Dependent axis: Show min domain label', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.tickValues': {
		label: __('Dependent axis: Specific ticks', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.tickUnit': {
		label: __('Dependent axis: Tick units', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.tickUnitPosition': {
		label: __('Dependent axis: Tick unit position', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.tickMarksActive': {
		label: __('Dependent axis: Show tick marks', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.abbreviateTicks': {
		label: __('Dependent axis: Abbreviate ticks', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.abbreviateTicksDecimals': {
		label: __(
			'Dependent axis: Abbreviated tick decimals',
			'prc-chart-builder'
		),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.ticksToLocaleString': {
		label: __('Dependent axis: Locale tick format', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.tickLabels.maxWidth': {
		label: __('Dependent axis: Tick label max width', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
		format: formatPx,
	},
	'dependentAxis.tickLabels.dx': {
		label: __('Dependent axis: Tick offset X', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
		format: formatPx,
	},
	'dependentAxis.tickLabels.dy': {
		label: __('Dependent axis: Tick offset Y', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
		format: formatPx,
	},
	'dependentAxis.tickLabels.verticalAnchor': {
		label: __('Dependent axis: Tick vertical anchor', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.tickLabels.textAnchor': {
		label: __('Dependent axis: Tick text anchor', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.tickLabels.fill': {
		label: __('Dependent axis: Text fill', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.axis.stroke': {
		label: __('Dependent axis: Axis stroke', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.grid.stroke': {
		label: __('Dependent axis: Grid stroke', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	'dependentAxis.grid.strokeOpacity': {
		label: __('Dependent axis: Grid opacity', 'prc-chart-builder'),
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},

	// Text fields (Text)
	'metadata.active': {
		label: __('Text fields active', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'textFields',
	},
	'metadata.title': {
		label: __('Title', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'textFields',
	},
	'metadata.subtitle': {
		label: __('Subtitle', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'textFields',
	},
	'metadata.note': {
		label: __('Note', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'textFields',
	},
	'metadata.source': {
		label: __('Source', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'textFields',
	},
	'metadata.tag': {
		label: __('Tag', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'textFields',
	},
	'metadata.alt': {
		label: __('Alt text', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'textFields',
	},

	// Labels (Text)
	'labels.active': {
		label: __('Data labels active', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.labelCutoff': {
		label: __('Label cutoff', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.labelPositionDX': {
		label: __('Label offset X', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
		format: formatPx,
	},
	'labels.labelPositionDY': {
		label: __('Label offset Y', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
		format: formatPx,
	},
	'labels.labelPositionBar': {
		label: __('Bar label position', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.showFirstLastPointsOnly': {
		label: __('First and last labels only', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.autoDeclutter': {
		label: __('Prevent label overlap', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.fontSize': {
		label: __('Label font size', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
		format: formatPx,
	},
	'labels.color': {
		label: __('Label color', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.labelUnitPosition': {
		label: __('Label unit position', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.labelUnit': {
		label: __('Label unit', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.absoluteValue': {
		label: __('Absolute value', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.textOutline': {
		label: __('Text outline', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.textOutlineMode': {
		label: __('Outline color', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.declutterLeaderLines': {
		label: __('Show leader lines', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},
	'labels.firstLastLabelLayout': {
		label: __('First / last label layout', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'labels',
	},

	// Data tab supplemental & diverging controls
	'diffColumn.active': {
		label: __('Additional column', 'prc-chart-builder'),
		section: 'chart-type',
		tab: 'data',
		panelId: 'wizardSupplementalColumns',
	},
	'diffColumn.category': {
		label: __('Additional column category', 'prc-chart-builder'),
		section: 'chart-type',
		tab: 'data',
		panelId: 'wizardSupplementalColumns',
	},
	'netValues.active': {
		label: __('Net value labels', 'prc-chart-builder'),
		section: 'chart-type',
		tab: 'data',
		panelId: 'wizardSupplementalColumns',
	},
	'netValues.positive.category': {
		label: __('Net values positive column', 'prc-chart-builder'),
		section: 'chart-type',
		tab: 'data',
		panelId: 'wizardSupplementalColumns',
	},
	'netValues.negative.active': {
		label: __('Show negative value labels', 'prc-chart-builder'),
		section: 'chart-type',
		tab: 'data',
		panelId: 'wizardSupplementalColumns',
	},
	'netValues.negative.category': {
		label: __('Net values negative column', 'prc-chart-builder'),
		section: 'chart-type',
		tab: 'data',
		panelId: 'wizardSupplementalColumns',
	},
	'divergingBar.neutralBar.active': {
		label: __('Neutral column', 'prc-chart-builder'),
		section: 'chart-type',
		tab: 'data',
		panelId: 'wizardDataAccessors',
	},
	'divergingBar.neutralBar.category': {
		label: __('Neutral category', 'prc-chart-builder'),
		section: 'chart-type',
		tab: 'data',
		panelId: 'wizardDataAccessors',
	},

	// Legend (Text)
	'legend.active': {
		label: __('Legend active', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'legend',
	},
	'legend.alignment': {
		label: __('Legend alignment', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'legend',
	},
	'legend.orientation': {
		label: __('Legend orientation', 'prc-chart-builder'),
		section: 'text',
		tab: 'text',
		panelId: 'legend',
	},

	// Canvas-driven overrides
	'labels.customPositions': {
		label: __('Dragged label positions', 'prc-chart-builder'),
		section: 'canvas',
		tab: 'text',
		panelId: 'labels',
		format: formatCustomMap,
		isCanvasOverride: true,
	},
	customLegendLabels: {
		label: __('Custom legend labels', 'prc-chart-builder'),
		section: 'canvas',
		tab: 'text',
		panelId: 'legend',
		format: formatCustomMap,
		isCanvasOverride: true,
	},
	customTickLabels: {
		label: __('Custom tick labels', 'prc-chart-builder'),
		section: 'canvas',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
		format: formatCustomMap,
		isCanvasOverride: true,
	},
	customPanelTitles: {
		label: __('Custom panel titles', 'prc-chart-builder'),
		section: 'canvas',
		tab: 'chart-type',
		panelId: 'smallMultiples',
		format: formatCustomMap,
		isCanvasOverride: true,
	},
	'annotations.items': {
		label: __('Annotations', 'prc-chart-builder'),
		section: 'canvas',
		tab: 'text',
		panelId: 'annotations',
		isCanvasOverride: true,
	},
};

const GROUP_DEFAULT_SECTION = {
	layout: {
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardLayout',
	},
	independentAxis: {
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardIndependentAxis',
	},
	dependentAxis: {
		section: 'appearance',
		tab: 'appearance',
		panelId: 'wizardDependentAxis',
	},
	metadata: { section: 'text', tab: 'text', panelId: 'textFields' },
	labels: { section: 'text', tab: 'text', panelId: 'labels' },
	legend: { section: 'text', tab: 'text', panelId: 'legend' },
	annotations: { section: 'text', tab: 'text', panelId: 'annotations' },
};

/**
 * Enrich a raw override entry from `listViewportOverrides` with label, section,
 * navigation target, and formatted display values.
 *
 * @param {Object} entry Raw entry `{ id, viewport, group, path, value, desktopValue }`.
 * @return {Object} Enriched display entry.
 */
export function describeViewportOverride(entry) {
	const fullKey = entry.path ? `${entry.group}.${entry.path}` : entry.group;
	const exact = OVERRIDE_META[fullKey];
	const groupDefaults = GROUP_DEFAULT_SECTION[entry.group] || {
		section: 'chart-type',
		tab: 'chart-type',
		panelId: entry.group,
	};

	const formatter = exact?.format || formatDefaultValue;
	const label =
		exact?.label ||
		(entry.path
			? `${humanizeKey(entry.group)}: ${humanizeKey(entry.path)}`
			: humanizeKey(entry.group));

	return {
		...entry,
		label,
		section: exact?.section || groupDefaults.section,
		tab: exact?.tab || groupDefaults.tab,
		panelId: exact?.panelId || groupDefaults.panelId,
		isCanvasOverride: Boolean(exact?.isCanvasOverride),
		formattedValue: formatter(entry.value),
		formattedDesktopValue: formatter(entry.desktopValue),
	};
}

/**
 * Count override entries in `viewports` by one describe field (`tab`,
 * `panelId`, or `section`).
 *
 * @param {Object}   attributes Block attributes.
 * @param {string[]} viewports  Override viewports to include.
 * @param {string}   key        Describe field to bucket by.
 * @return {Record<string, number>} Count per bucket value.
 */
export function countOverridesBy(attributes, viewports, key) {
	return viewports.reduce((counts, viewport) => {
		listViewportOverrides(attributes, viewport).forEach((entry) => {
			const bucket = describeViewportOverride(entry)[key];
			counts[bucket] = (counts[bucket] || 0) + 1;
		});
		return counts;
	}, {});
}

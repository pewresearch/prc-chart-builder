/**
 * Series names that live in table cells: row labels for part-to-whole
 * charts, group values for grouped charts, node names for sankey.
 */
import { getGroupColorDomain } from '@prc/charting-library';

import { POINT_CHART_TYPES, VALUE_SCALE_CHART_TYPES } from './chart-types';
import {
	getAvailableLegendCategories,
	isBubbleMapLegendMode,
} from './get-available-legend-categories';

const CELL_NAMED_CHART_TYPES = [
	'pie',
	'waffle',
	'hemicycle',
	'treemap',
	'sankey',
];

/**
 * Grouped small multiples name each panel by a value of the group column.
 * Waffle panels are also the series; other panel types hold column series
 * inside each panel.
 *
 * @param {Object} attributes Chart block attributes.
 * @return {boolean} Whether panel names come from table cells.
 */
function namesPanelsByValue(attributes) {
	const dataRender = attributes.dataRender ?? {};
	return (
		attributes.layout?.type === 'small-multiples' &&
		attributes.smallMultiples?.panelType !== 'pie' &&
		Boolean(dataRender.groupBreaksActive && dataRender.groupBreaksCategory)
	);
}

function namesSeriesByValue(attributes) {
	const chartType = attributes.layout?.type;
	if (CELL_NAMED_CHART_TYPES.includes(chartType)) {
		return true;
	}
	if (chartType === 'small-multiples') {
		return (
			attributes.smallMultiples?.panelType === 'pie' ||
			namesPanelsByValue(attributes)
		);
	}
	const dataRender = attributes.dataRender ?? {};
	const grouped = Boolean(dataRender.groupBreaksCategory);
	if (isBubbleMapLegendMode(chartType, dataRender.mapStyle)) {
		return grouped;
	}
	if (
		attributes.io?.chartFamily === 'map' ||
		VALUE_SCALE_CHART_TYPES.includes(chartType)
	) {
		return dataRender.mapScale === 'ordinal';
	}
	return POINT_CHART_TYPES.includes(chartType) && grouped;
}

/**
 * The settings that decide where the names come from. When they change, the
 * names change for a reason other than an edit to the table.
 *
 * @param {Object} attributes Chart block attributes.
 * @return {string} Scope signature.
 */
function valueKeyScope(attributes) {
	const dataRender = attributes.dataRender ?? {};
	const { sourceKey, targetKey, valueKey } = attributes.sankey ?? {};
	// Heat maps use every selected value column; maps use the first.
	const categories = dataRender.categories ?? [];
	const valueColumns = VALUE_SCALE_CHART_TYPES.includes(
		attributes.layout?.type
	)
		? categories
		: categories.slice(0, 1);
	return JSON.stringify([
		attributes.layout?.type,
		attributes.io?.chartFamily,
		attributes.smallMultiples?.panelType,
		dataRender.groupBreaksActive,
		dataRender.groupBreaksCategory,
		dataRender.mapScale,
		dataRender.mapStyle,
		valueColumns,
		sourceKey,
		targetKey,
		valueKey,
	]);
}

/**
 * @param {Object} attributes Chart block attributes.
 * @return {{keys: string[], scope: string}|null} Cell-value series names and
 * the settings they depend on, or null when the chart names series by
 * column header.
 */
export function getSeriesValueKeys(attributes = {}) {
	if (!namesSeriesByValue(attributes)) {
		return null;
	}
	const io = attributes.io ?? {};
	const scope = valueKeyScope(attributes);
	if (namesPanelsByValue(attributes)) {
		const { groupBreaksCategory, groupBreaksCategoryValues } =
			attributes.dataRender;
		const panels = getGroupColorDomain(io.chartData, groupBreaksCategory, {
			groupOrder: groupBreaksCategoryValues,
		});
		return { keys: panels.map(String), scope };
	}
	const keys = getAvailableLegendCategories({
		chartType: attributes.layout?.type,
		chartFamily: io.chartFamily,
		io,
		dataRender: attributes.dataRender,
		sankey: attributes.sankey,
		smallMultiples: attributes.smallMultiples,
		legend: attributes.legend,
		orientation: attributes.layout?.orientation,
	});
	return { keys: keys.map(String), scope };
}

/**
 * Names a dropped series can be remapped onto: cell values for a series
 * that was a cell value, column headers otherwise.
 *
 * @param {Object}  attributes Chart block attributes.
 * @param {?string} source     `'value'` when the series was named by a cell.
 * @return {string[]} Target series names.
 */
export function getSeriesRemapTargets(attributes = {}, source = null) {
	if (source === 'value') {
		return getSeriesValueKeys(attributes)?.keys ?? [];
	}
	return attributes.io?.availableCategories ?? [];
}

/**
 * WordPress Dependencies
 */
import {
	SelectControl,
	__experimentalVStack as VStack,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

import {
	BUBBLE_MAP_CHART_TYPES,
	isSymbolMapStyle,
	SPIKE_MAP_CHART_TYPES,
} from '../utils/chart-types';
import { PanelDescription } from './control-ui';

/**
 * Map Style (choropleth, bubble, spike) and, for bubble and spike maps, the
 * column that groups and colors the marks. Rendered by the Data panel and by
 * the Map panel, which is the only place the Style Chart wizard offers these.
 *
 * @param {Object}   props
 * @param {string}   props.chartType     Block chart type.
 * @param {Object}   props.dataRender    `dataRender` attribute.
 * @param {Object}   props.io            `io` attribute: chart data and columns.
 * @param {Function} props.setAttributes Block `setAttributes`.
 * @param {string}   [props.styleHelp]   Text shown above the Map Style select.
 */
export default function MapStyleControls({
	chartType,
	dataRender = {},
	io = {},
	setAttributes,
	styleHelp,
}) {
	const { availableCategories = [], chartData } = io;
	const isSpike = dataRender.mapStyle === 'spike';

	const onGroupChange = (value) => {
		const categoryValues =
			value && chartData
				? [...new Set(chartData.map((d) => d[value]).filter(Boolean))]
				: [];
		setAttributes({
			dataRender: {
				...dataRender,
				groupBreaksCategory: value || '',
				groupBreaksActive: !!value,
				groupBreaksCategoryValues: categoryValues,
			},
		});
	};

	return (
		<>
			{BUBBLE_MAP_CHART_TYPES.includes(chartType) && (
				<VStack spacing={2}>
					{styleHelp && (
						<PanelDescription>{styleHelp}</PanelDescription>
					)}
					<SelectControl
						__next40pxDefaultSize
						label={__('Map Style')}
						value={dataRender.mapStyle || 'choropleth'}
						onChange={(value) =>
							setAttributes({
								dataRender: { ...dataRender, mapStyle: value },
							})
						}
						options={[
							{ value: 'choropleth', label: __('Choropleth') },
							{ value: 'bubble', label: __('Bubble') },
							...(SPIKE_MAP_CHART_TYPES.includes(chartType)
								? [{ value: 'spike', label: __('Spike') }]
								: []),
						]}
					/>
				</VStack>
			)}
			{isSymbolMapStyle(chartType, dataRender.mapStyle) && (
				<VStack spacing={2}>
					<SelectControl
						__next40pxDefaultSize
						label={
							isSpike
								? __('Color Spikes By Group')
								: __('Color Bubbles By Group')
						}
						help={
							isSpike
								? __(
										'Select a column to group and color spikes. Each unique value becomes a series in the color panel.'
									)
								: __(
										'Select a column to group and color bubbles. Each unique value becomes a series in the color panel.'
									)
						}
						value={dataRender.groupBreaksCategory || ''}
						onChange={onGroupChange}
						options={[
							{
								value: '',
								label: isSpike
									? __('— None (one spike color) —')
									: __('— None (one bubble color) —'),
							},
							...availableCategories.map((category) => ({
								label: category,
								value: category,
							})),
						]}
					/>
				</VStack>
			)}
		</>
	);
}

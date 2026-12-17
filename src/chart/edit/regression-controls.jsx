// V2
/**
 * WordPress dependencies
 */
import { computeRegressionStats } from '@prc/charting-library';
import {
	SelectControl,
	TextControl,
	ToggleControl,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalToolsPanelItem as ToolsPanelItem,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { useMemo } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import { formatNum } from '../utils/helpers';
import ChartPanelColorSettings from './chart-panel-color-settings';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

const REGRESSION_TYPE_OPTIONS = [
	{ label: 'Linear', value: 'linear' },
	{ label: 'Exponential', value: 'exponential' },
	{ label: 'Polynomial', value: 'polynomial' },
	{ label: 'Logarithmic', value: 'logarithmic' },
	{ label: 'Power', value: 'power' },
	{ label: 'Quadratic', value: 'quadratic' },
	{ label: 'LOESS (Smoothed)', value: 'loess' },
];

const STAT_STYLE = { fontSize: 11, color: '#757575' };

function hasRSquared(stats) {
	return stats?.rSquared !== null && stats?.rSquared !== undefined;
}

function FitStatistics({ regressionType, perGroupBreak, regressionStats }) {
	if ('loess' === regressionType) {
		return (
			<p
				style={{
					...STAT_STYLE,
					margin: '0 0 8px',
					fontStyle: 'italic',
				}}
			>
				{__(
					'No equation or R² — LOESS is a local smoothing algorithm with no closed-form expression.'
				)}
			</p>
		);
	}

	if (
		perGroupBreak &&
		typeof regressionStats === 'object' &&
		regressionStats !== null
	) {
		return Object.entries(regressionStats).map(([groupVal, stats]) => (
			<div key={groupVal} style={{ marginBottom: 8 }}>
				<p
					style={{
						fontSize: 11,
						fontWeight: 600,
						color: '#444',
						margin: '0 0 2px',
					}}
				>
					{groupVal}
				</p>
				{stats?.equation && (
					<p
						style={{
							...STAT_STYLE,
							margin: '0 0 2px',
							fontFamily: 'monospace',
						}}
					>
						{stats.equation}
					</p>
				)}
				{hasRSquared(stats) ? (
					<p style={{ ...STAT_STYLE, margin: 0 }}>
						{`R² = ${Number(stats.rSquared).toFixed(4)}`}
					</p>
				) : (
					<p
						style={{
							...STAT_STYLE,
							margin: 0,
							fontStyle: 'italic',
						}}
					>
						{__('Insufficient data.')}
					</p>
				)}
			</div>
		));
	}

	if (hasRSquared(regressionStats)) {
		return (
			<>
				{regressionStats?.equation && (
					<p
						style={{
							...STAT_STYLE,
							margin: '0 0 4px',
							fontFamily: 'monospace',
						}}
					>
						{regressionStats.equation}
					</p>
				)}
				<p style={{ ...STAT_STYLE, margin: '0 0 8px' }}>
					{`R² = ${Number(regressionStats.rSquared).toFixed(4)}`}
				</p>
			</>
		);
	}

	return (
		<p
			style={{
				...STAT_STYLE,
				margin: '0 0 8px',
				fontStyle: 'italic',
			}}
		>
			{__('Insufficient data to compute.')}
		</p>
	);
}

function RegressionControls({
	attributes,
	setAttributes,
	clientId,
	initialOpen,
}) {
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);
	const viewportChips = useViewportChips(attributes, setAttributes);

	const isActive = getCurrentValue('regression', 'active');
	const regressionType = getCurrentValue('regression', 'type') || 'linear';
	const perGroupBreak =
		getCurrentValue('regression', 'perGroupBreak') || false;

	// Group breaks — only relevant when the chart is in long/narrow format.
	const groupBreaksActive = getCurrentValue(
		'dataRender',
		'groupBreaksActive'
	);
	const groupBreaksCategory = getCurrentValue(
		'dataRender',
		'groupBreaksCategory'
	);
	const storedGroupBreaksCategoryValues = getCurrentValue(
		'dataRender',
		'groupBreaksCategoryValues'
	);
	const xKey = getCurrentValue('dataRender', 'x') || 'x';
	const chartData = getCurrentValue('io', 'chartData');

	// For scatter, the y-axis values live in the category columns (e.g. "y1"),
	// not in dataRender.y (which is a generic default of "y"). Use the first
	// active category column as the y-key.
	const categories = getCurrentValue('dataRender', 'categories') || [];
	const availableCategories =
		getCurrentValue('io', 'availableCategories') || [];
	const yKey = categories[0] || availableCategories[0] || 'y';

	// Use stored values when available, otherwise derive live from chartData
	// (matches how data-controls.jsx computes availableGroupValues).
	const groupBreaksCategoryValues = useMemo(() => {
		if (storedGroupBreaksCategoryValues?.length)
			return storedGroupBreaksCategoryValues;
		if (!groupBreaksActive || !groupBreaksCategory || !chartData?.length)
			return [];
		return [
			...new Set(
				chartData.map((d) => d[groupBreaksCategory]).filter(Boolean)
			),
		];
	}, [
		storedGroupBreaksCategoryValues,
		groupBreaksActive,
		groupBreaksCategory,
		chartData,
	]);

	// Compute regression fit statistics for display in the editor.
	// Only runs when groupBreaksActive, since that's when per-group lines are meaningful.
	// - perGroupBreak mode: returns { [groupValue]: RegressionStats }
	// - combined mode: returns a single RegressionStats object
	const regressionStats = useMemo(() => {
		if (!groupBreaksActive) return null;
		if (!chartData || chartData.length < 2) return null;

		if (perGroupBreak) {
			if (!groupBreaksCategoryValues?.length) return null;
			const statsByGroup = {};
			for (const groupVal of groupBreaksCategoryValues) {
				const points = chartData
					.filter((d) => d[groupBreaksCategory] === groupVal)
					.map((d) => {
						const xVal = parseFloat(d[xKey]);
						const yVal = parseFloat(d[yKey]);
						if (isNaN(xVal) || isNaN(yVal)) return null;
						return { x: xVal, y: yVal };
					})
					.filter(Boolean);
				statsByGroup[groupVal] = computeRegressionStats(
					points,
					regressionType
				);
			}
			return statsByGroup;
		}

		// Combined mode — all rows in one point set.
		const points = chartData
			.map((d) => {
				const xVal = parseFloat(d[xKey]);
				const yVal = parseFloat(d[yKey]);
				if (isNaN(xVal) || isNaN(yVal)) return null;
				return { x: xVal, y: yVal };
			})
			.filter(Boolean);

		if (points.length < 2) return null;
		return computeRegressionStats(points, regressionType);
	}, [
		regressionType,
		perGroupBreak,
		groupBreaksActive,
		groupBreaksCategory,
		groupBreaksCategoryValues,
		xKey,
		yKey,
		chartData,
	]);

	return (
		<FocusedPanelBody
			panelId="regression"
			title={__('Regression line')}
			initialOpen={initialOpen}
		>
			<ToolsPanel
				label={__('Attributes')}
				panelId={clientId}
				style={{
					paddingLeft: '0',
					paddingRight: '0',
				}}
			>
				<ToolsPanelItem
					hasValue={() => true}
					label={__('Active')}
					isShownByDefault
					panelId={clientId}
					style={{ gridColumn: 'span 2' }}
				>
					<ToggleControl
						label={__('Show regression line')}
						help={
							isActive
								? __('Regression line is visible on the chart.')
								: __('No regression line.')
						}
						checked={isActive}
						onChange={(newValue) =>
							updateAttributeForDevice('regression', {
								active: newValue,
							})
						}
					/>
					{viewportChips('regression', 'active')}
				</ToolsPanelItem>
				{/* Per-group options are only meaningful when group breaks are active */}
				{isActive && groupBreaksActive && (
					<>
						<ToolsPanelItem
							hasValue={() => true}
							label={__('Per Group Break')}
							isShownByDefault
							panelId={clientId}
							style={{ gridColumn: 'span 2' }}
						>
							<ToggleControl
								label={__('One line per group break')}
								help={
									perGroupBreak
										? __(
												'A separate regression line is drawn for each group of data points, using its chart color (e.g. Democrats, Republicans).'
											)
										: __(
												'A single regression line is drawn across all data points.'
											)
								}
								checked={perGroupBreak}
								onChange={(newValue) =>
									updateAttributeForDevice('regression', {
										perGroupBreak: newValue,
									})
								}
							/>
							{viewportChips('regression', 'perGroupBreak')}
						</ToolsPanelItem>
						<ToolsPanelItem
							hasValue={() => true}
							label={__('Fit Statistics')}
							isShownByDefault
							panelId={clientId}
							style={{ gridColumn: 'span 2' }}
						>
							<FitStatistics
								regressionType={regressionType}
								perGroupBreak={perGroupBreak}
								regressionStats={regressionStats}
							/>
						</ToolsPanelItem>
					</>
				)}
				<ToolsPanelItem
					hasValue={() => true}
					label={__('Regression Type')}
					isShownByDefault
					panelId={clientId}
					style={{ gridColumn: 'span 2' }}
				>
					<SelectControl
						__next40pxDefaultSize
						label={__('Regression Type')}
						options={REGRESSION_TYPE_OPTIONS}
						value={getCurrentValue('regression', 'type')}
						disabled={!isActive}
						onChange={(value) =>
							updateAttributeForDevice('regression', {
								type: value,
							})
						}
					/>
					{viewportChips('regression', 'type')}
				</ToolsPanelItem>
				<ToolsPanelItem
					hasValue={() => true}
					label={__('Line Color')}
					isShownByDefault
					panelId={clientId}
					style={{ gridColumn: 'span 2' }}
				>
					<ChartPanelColorSettings
						__experimentalHasMultipleOrigins
						__experimentalIsRenderedInSidebar
						title={__('Line Color')}
						initialOpen
						colorSettings={[
							{
								value: getCurrentValue('regression', 'stroke'),
								onChange: (value) =>
									updateAttributeForDevice('regression', {
										stroke: value ?? '#2a2a2a',
									}),
								label: __('Stroke color'),
							},
						]}
					/>
					{viewportChips('regression', 'stroke')}
				</ToolsPanelItem>
				<ToolsPanelItem
					hasValue={() => true}
					label={__('Line width')}
					isShownByDefault
					panelId={clientId}
					style={{ gridColumn: 'span 2' }}
				>
					<NumberControl
						isDragEnabled={false}
						min={1}
						label={__('Line width')}
						value={getCurrentValue('regression', 'strokeWidth')}
						disabled={!isActive}
						onChange={(value) =>
							updateAttributeForDevice('regression', {
								strokeWidth: formatNum(value, 'integer'),
							})
						}
					/>
					{viewportChips('regression', 'strokeWidth')}
				</ToolsPanelItem>
				<ToolsPanelItem
					hasValue={() => true}
					label={__('Dash pattern')}
					isShownByDefault
					panelId={clientId}
					style={{ gridColumn: 'span 2' }}
				>
					<TextControl
						__next40pxDefaultSize
						label={__('Dash pattern')}
						help={__(
							'Alternating dash and gap lengths, e.g. "4,2" or "5,3,2". Leave empty for a solid line.'
						)}
						value={getCurrentValue('regression', 'strokeDasharray')}
						placeholder=""
						disabled={!isActive}
						onChange={(val) =>
							updateAttributeForDevice('regression', {
								strokeDasharray: val,
							})
						}
					/>
					{viewportChips('regression', 'strokeDasharray')}
				</ToolsPanelItem>
			</ToolsPanel>
		</FocusedPanelBody>
	);
}

export default RegressionControls;

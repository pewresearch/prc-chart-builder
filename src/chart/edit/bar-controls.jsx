// V2
/**
 * WordPress dependencies
 */
import {
	ToggleControl,
	__experimentalVStack as VStack,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';
/**
 * Internal dependencies
 */
import {
	BAR_CHART_TYPES,
	effectiveChartTypeForControls,
} from '../utils/chart-types';
import { formatNum } from '../utils/helpers';
import { resolveColor } from '../utils/resolve-color';
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import ChartPanelColorSettings from './chart-panel-color-settings';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

function BarControls({ attributes, setAttributes, initialOpen }) {
	// Viewport-aware attribute management
	const { deviceType, getCurrentValue, updateAttributeForDevice } =
		useViewportAttributes(attributes, setAttributes);
	const viewportChips = useViewportChips(attributes, setAttributes);

	const layout = getCurrentValue('layout') || {};
	const { type: chartType } = layout;
	const effectiveType = effectiveChartTypeForControls(attributes);
	const isMarimekko = chartType === 'marimekko';
	const offersRectStroke =
		BAR_CHART_TYPES.includes(chartType) ||
		isMarimekko ||
		(chartType === 'small-multiples' && effectiveType === 'bar');
	const legacyHasStroke = Boolean(attributes.io?.elementHasStroke);
	const hasRectStroke = Boolean(
		getCurrentValue('bar', 'hasRectStroke') || legacyHasStroke
	);
	const rectStrokeColor = hasRectStroke
		? resolveColor(getCurrentValue('bar', 'rectStrokeColor') ?? 'white')
		: undefined;

	const applyBarStrokeUpdate = (strokeUpdate) => {
		if (!legacyHasStroke) {
			updateAttributeForDevice('bar', strokeUpdate);
			return;
		}

		// `io.elementHasStroke` turns the stroke on for every viewport and
		// cannot be cleared per viewport, so the first edit moves it into the
		// desktop `bar.hasRectStroke` before applying this viewport's change.
		const isDesktop = !deviceType || deviceType === 'desktop';
		setAttributes({
			io: { ...attributes.io, elementHasStroke: false },
			bar: {
				...attributes.bar,
				...(isDesktop ? strokeUpdate : { hasRectStroke: true }),
			},
			...(isDesktop
				? {}
				: {
						[deviceType]: {
							...attributes[deviceType],
							bar: {
								...attributes[deviceType]?.bar,
								...strokeUpdate,
							},
						},
					}),
		});
	};

	const onRectStrokeToggle = (enabled) => {
		applyBarStrokeUpdate({
			hasRectStroke: enabled,
			...(enabled && !getCurrentValue('bar', 'rectStrokeColor')
				? { rectStrokeColor: 'white' }
				: {}),
		});
	};

	const onRectStrokeColorChange = (value) => {
		if (!value) {
			applyBarStrokeUpdate({
				hasRectStroke: false,
				rectStrokeColor: undefined,
			});
			return;
		}

		applyBarStrokeUpdate({
			hasRectStroke: true,
			rectStrokeColor: value,
		});
	};

	return (
		<FocusedPanelBody
			panelId="bar"
			title={__('Bar configuration')}
			initialOpen={initialOpen}
		>
			<VStack spacing={4}>
				{effectiveType === 'bar' && (
					<VStack spacing={2}>
						<NumberControl
							isDragEnabled={false}
							label={__('Bar Group Padding')}
							withInputField
							min={0}
							max={10}
							step={0.05}
							value={parseFloat(
								getCurrentValue('bar', 'barGroupPadding') || 0,
								10
							)}
							onChange={(value) => {
								updateAttributeForDevice('bar', {
									barGroupPadding: formatNum(value, 'float'),
								});
							}}
						/>
						{viewportChips('bar', 'barGroupPadding')}
					</VStack>
				)}
				{!isMarimekko && (
					<VStack spacing={2}>
						<NumberControl
							isDragEnabled={false}
							label={__('Individual Bar Padding')}
							withInputField
							min={0}
							max={10}
							step={0.05}
							value={parseFloat(
								getCurrentValue('bar', 'barPadding') || 0,
								10
							)}
							onChange={(value) => {
								updateAttributeForDevice('bar', {
									barPadding: formatNum(value, 'float'),
								});
							}}
						/>
						{viewportChips('bar', 'barPadding')}
					</VStack>
				)}
				{offersRectStroke && (
					<>
						<ToggleControl
							label={__('Show bar stroke', 'prc-chart-builder')}
							help={__(
								'Adds a border around each bar. Turn this off to remove the stroke, or set per-series stroke under Colors when it is on.',
								'prc-chart-builder'
							)}
							checked={hasRectStroke}
							onChange={onRectStrokeToggle}
							__nextHasNoMarginBottom
						/>
						{viewportChips('bar', 'hasRectStroke')}
						{hasRectStroke && (
							<>
								<ChartPanelColorSettings
									__experimentalIsRenderedInSidebar
									title={__('Bar stroke')}
									colorSettings={[
										{
											label: __('Bar stroke'),
											contrast: false,
											value: rectStrokeColor,
											onChange: onRectStrokeColorChange,
										},
									]}
								/>
								{viewportChips('bar', 'rectStrokeColor')}
								<NumberControl
									isDragEnabled={false}
									__next40pxDefaultSize
									label={__(
										'Bar stroke width',
										'prc-chart-builder'
									)}
									min={0}
									step={0.5}
									value={
										getCurrentValue(
											'bar',
											'rectStrokeWidth'
										) ?? 1
									}
									onChange={(value) =>
										updateAttributeForDevice('bar', {
											rectStrokeWidth: formatNum(
												value,
												'float'
											),
										})
									}
								/>
								{viewportChips('bar', 'rectStrokeWidth')}
							</>
						)}
					</>
				)}
				{chartType === 'exploded-bar' && (
					<VStack spacing={2}>
						<NumberControl
							isDragEnabled={false}
							label={__('Exploded Bar Column Gap')}
							withInputField
							step={1}
							value={parseInt(
								getCurrentValue('explodedBar', 'columnGap') ||
									0,
								10
							)}
							onChange={(value) => {
								updateAttributeForDevice('explodedBar', {
									columnGap: formatNum(value, 'integer'),
								});
							}}
						/>
						{viewportChips('explodedBar', 'columnGap')}
					</VStack>
				)}
			</VStack>
		</FocusedPanelBody>
	);
}

export default BarControls;

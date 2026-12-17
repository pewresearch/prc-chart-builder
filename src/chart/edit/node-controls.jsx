// V2
/**
 * WordPress dependencies
 */
import {
	Flex,
	FlexItem,
	SelectControl,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { useMemo } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
/**
 * Internal dependencies
 */
import { LINE_CHART_TYPES } from '../utils/chart-types';
import { formatNum } from '../utils/helpers';
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import ChartPanelColorSettings from './chart-panel-color-settings';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

const NodeControls = ({
	attributes,
	setAttributes,
	chartType,
	initialOpen,
}) => {
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);
	const viewportChips = useViewportChips(attributes, setAttributes);
	const pointStroke = getCurrentValue('nodes', 'pointStroke') ?? 'inherit';
	const availableCategories = attributes?.io?.availableCategories;
	// Legacy `white` stroke was a dead template token; treat as series color.
	const strokePreset =
		pointStroke === 'inherit' || pointStroke === 'white'
			? 'inherit'
			: 'custom';

	const sizeCategory = getCurrentValue('nodes', 'sizeCategory') || '';
	const supportsVariableSize = ['scatter', 'bee-swarm'].includes(chartType);
	const hasVariableSize = supportsVariableSize && !!sizeCategory;

	const sizeCategoryOptions = useMemo(
		() => [
			{ value: '', label: __('— None (fixed size) —') },
			...(availableCategories || []).map((category) => ({
				label: category,
				value: category,
			})),
		],
		[availableCategories]
	);

	if (
		LINE_CHART_TYPES.includes(chartType) &&
		!getCurrentValue('line', 'showPoints')
	) {
		return null;
	}

	return (
		<FocusedPanelBody
			panelId="nodes"
			title={__('Node styles')}
			initialOpen={initialOpen}
		>
			{supportsVariableSize && (
				<>
					<SelectControl
						__next40pxDefaultSize
						label={__('Size by column')}
						help={__(
							'Scale each dot’s radius from values in a data column. Leave empty for a fixed node size.'
						)}
						value={sizeCategory}
						options={sizeCategoryOptions}
						onChange={(value) => {
							const currentNodes = getCurrentValue('nodes') || {};
							updateAttributeForDevice('nodes', {
								...currentNodes,
								sizeCategory: value || null,
							});
						}}
					/>
					{viewportChips('nodes', 'sizeCategory')}
					{hasVariableSize && (
						<Flex>
							<FlexItem style={{ width: '50%' }}>
								<NumberControl
									isDragEnabled={false}
									min={1}
									label={__('Min radius (px)')}
									value={
										getCurrentValue(
											'nodes',
											'minPointSize'
										) ?? 4
									}
									onChange={(value) => {
										const currentNodes =
											getCurrentValue('nodes') || {};
										updateAttributeForDevice('nodes', {
											...currentNodes,
											minPointSize:
												formatNum(value, 'integer') ||
												4,
										});
									}}
								/>
								{viewportChips('nodes', 'minPointSize')}
							</FlexItem>
							<FlexItem style={{ width: '50%' }}>
								<NumberControl
									isDragEnabled={false}
									min={1}
									label={__('Max radius (px)')}
									value={
										getCurrentValue(
											'nodes',
											'maxPointSize'
										) ?? 24
									}
									onChange={(value) => {
										const currentNodes =
											getCurrentValue('nodes') || {};
										updateAttributeForDevice('nodes', {
											...currentNodes,
											maxPointSize:
												formatNum(value, 'integer') ||
												24,
										});
									}}
								/>
								{viewportChips('nodes', 'maxPointSize')}
							</FlexItem>
						</Flex>
					)}
					{hasVariableSize && (
						<>
							<SelectControl
								__next40pxDefaultSize
								label={__('Scale type')}
								help={__(
									'Area (sqrt) keeps perceived circle area proportional to the value, matching bubble maps.'
								)}
								value={
									getCurrentValue('nodes', 'sizeScale') ||
									'sqrt'
								}
								options={[
									{ label: __('Area (sqrt)'), value: 'sqrt' },
									{ label: __('Linear'), value: 'linear' },
									{ label: __('Log'), value: 'log' },
								]}
								onChange={(value) => {
									const currentNodes =
										getCurrentValue('nodes') || {};
									updateAttributeForDevice('nodes', {
										...currentNodes,
										sizeScale: value,
									});
								}}
							/>
							{viewportChips('nodes', 'sizeScale')}
						</>
					)}
				</>
			)}
			<NumberControl
				isDragEnabled={false}
				min={1}
				label={
					hasVariableSize ? __('Fallback node size') : __('Node Size')
				}
				help={
					hasVariableSize
						? __('Used when a row is missing a numeric size value.')
						: undefined
				}
				value={getCurrentValue('nodes', 'pointSize')}
				onChange={(value) => {
					const currentNodes = getCurrentValue('nodes') || {};
					updateAttributeForDevice('nodes', {
						...currentNodes,
						pointSize: formatNum(value, 'integer'),
					});
				}}
			/>
			{viewportChips('nodes', 'pointSize')}
			<NumberControl
				isDragEnabled={false}
				min={1}
				label={__('Node Stroke Width')}
				value={getCurrentValue('nodes', 'pointStrokeWidth')}
				onChange={(value) => {
					const currentNodes = getCurrentValue('nodes') || {};
					updateAttributeForDevice('nodes', {
						...currentNodes,
						pointStrokeWidth: formatNum(value, 'integer'),
					});
				}}
			/>
			{viewportChips('nodes', 'pointStrokeWidth')}
			<SelectControl
				__next40pxDefaultSize
				label={__('Node Fill')}
				options={[
					{ label: 'Inherit', value: 'inherit' },
					{ label: 'White', value: 'white' },
				]}
				value={getCurrentValue('nodes', 'pointFill')}
				onChange={(value) => {
					const currentNodes = getCurrentValue('nodes') || {};
					updateAttributeForDevice('nodes', {
						...currentNodes,
						pointFill: value,
					});
				}}
			/>
			{viewportChips('nodes', 'pointFill')}
			<NumberControl
				isDragEnabled={false}
				min={0}
				max={1}
				step={0.1}
				label={__('Node Fill Opacity')}
				value={getCurrentValue('nodes', 'pointFillOpacity') ?? 1}
				onChange={(value) => {
					const currentNodes = getCurrentValue('nodes') || {};
					updateAttributeForDevice('nodes', {
						...currentNodes,
						pointFillOpacity: formatNum(value, 'float') ?? 1,
					});
				}}
			/>
			{viewportChips('nodes', 'pointFillOpacity')}
			<SelectControl
				__next40pxDefaultSize
				label={__('Node Stroke')}
				options={[
					{ label: __('Series color'), value: 'inherit' },
					{ label: __('Custom'), value: 'custom' },
				]}
				value={strokePreset}
				onChange={(value) => {
					const currentNodes = getCurrentValue('nodes') || {};
					let nextPointStroke = 'inherit';
					if (value === 'custom') {
						nextPointStroke = ['inherit', 'white'].includes(
							currentNodes.pointStroke
						)
							? '#2a2a2a'
							: currentNodes.pointStroke;
					}
					updateAttributeForDevice('nodes', {
						...currentNodes,
						pointStroke: nextPointStroke,
					});
				}}
				help={__(
					'Series color uses each category color (including highlight styling). Pick Custom to set any stroke color, including white.'
				)}
			/>
			{viewportChips('nodes', 'pointStroke')}
			{strokePreset === 'custom' && (
				<ChartPanelColorSettings
					__experimentalHasMultipleOrigins
					__experimentalIsRenderedInSidebar
					title={__('Custom Node Stroke')}
					colorSettings={[
						{
							value:
								pointStroke === 'white'
									? '#ffffff'
									: pointStroke,
							onChange: (value) => {
								const currentNodes =
									getCurrentValue('nodes') || {};
								updateAttributeForDevice('nodes', {
									...currentNodes,
									pointStroke: value ?? '#2a2a2a',
								});
							},
							label: __('Stroke'),
							contrast: false,
						},
					]}
				/>
			)}
		</FocusedPanelBody>
	);
};

export default NodeControls;

/* eslint-disable max-lines-per-function */
/**
 * WordPress dependencies
 */
import {
	__experimentalNumberControl as NumberControl,
	RangeControl,
	SelectControl,
	TextControl,
	ToggleControl,
	__experimentalToolsPanel as ToolsPanel,
} from '@wordpress/components';
import { useMemo } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { formatNum } from '../utils/helpers';
import ChartPanelColorSettings from './chart-panel-color-settings';
import { PanelDescription, StyledLabel, WidePanelItem } from './control-ui';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

function DotPlotControls({
	attributes,
	setAttributes,
	clientId,
	curated = false,
}) {
	// Viewport-aware attribute management
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);

	const io = attributes.io || {};
	const dataRender = attributes.dataRender || {};
	const categories = dataRender.categories || [];
	const availableCategories = io.availableCategories;

	// Column options for the low/high dropdowns — all table headers except 'x'
	const columnOptions = useMemo(
		() => [
			{ value: '', label: __('— Select column —') },
			...(availableCategories || []).map((col) => ({
				value: col,
				label: col,
			})),
		],
		[availableCategories]
	);

	return (
		<FocusedPanelBody
			panelId="dotPlot"
			title={__('Dot plot configuration')}
			initialOpen={false}
		>
			<ToolsPanel
				label={__('Attributes')}
				panelId={clientId}
				style={{
					paddingLeft: '0',
					paddingRight: '0',
				}}
			>
				<WidePanelItem
					hasValue={() => true}
					label={__('Connecting Line')}
					isShownByDefault
					panelId={clientId}
				>
					<ToggleControl
						label={__('Connect Points')}
						checked={getCurrentValue('dotPlot', 'connectPoints')}
						onChange={(newValue) =>
							updateAttributeForDevice('dotPlot', {
								connectPoints: newValue,
							})
						}
						help={__(
							'If active, a line will be drawn between the dots.'
						)}
					/>
					{!curated &&
						getCurrentValue('dotPlot', 'connectPoints') && (
							<>
								<ChartPanelColorSettings
									__experimentalHasMultipleOrigins
									__experimentalIsRenderedInSidebar
									title={__('Line Styles')}
									initialOpen
									colorSettings={[
										{
											value: getCurrentValue(
												'dotPlot',
												'connectingLine'
											)?.stroke,
											onChange: (value) => {
												const currentConnectingLine =
													getCurrentValue(
														'dotPlot',
														'connectingLine'
													) || {};
												updateAttributeForDevice(
													'dotPlot',
													{
														connectingLine: {
															...currentConnectingLine,
															stroke: value ?? '',
														},
													}
												);
											},
											label: __('Connecting line stroke'),
										},
									]}
								/>
								<NumberControl
									min={1}
									label={__('Connecting line width')}
									value={
										getCurrentValue(
											'dotPlot',
											'connectingLine'
										)?.strokeWidth
									}
									onChange={(value) => {
										const currentConnectingLine =
											getCurrentValue(
												'dotPlot',
												'connectingLine'
											) || {};
										updateAttributeForDevice('dotPlot', {
											connectingLine: {
												...currentConnectingLine,
												strokeWidth: formatNum(
													value,
													'integer'
												),
											},
										});
									}}
								/>
								<TextControl
									__next40pxDefaultSize
									label={__('Connecting line dash pattern')}
									help={__(
										'A list of comma and/or white space separated <length>s and <percentage>s that specify the lengths of alternating dashes and gaps. If an odd number of values is provided, then the list of values is repeated to yield an even number of values. Thus, 5,3,2 is equivalent to 5,3,2,5,3,2.'
									)}
									value={
										getCurrentValue(
											'dotPlot',
											'connectingLine'
										)?.strokeDasharray
									}
									placeholder=""
									onChange={(val) => {
										const currentConnectingLine =
											getCurrentValue(
												'dotPlot',
												'connectingLine'
											) || {};
										updateAttributeForDevice('dotPlot', {
											connectingLine: {
												...currentConnectingLine,
												strokeDasharray: val,
											},
										});
									}}
								/>
							</>
						)}
				</WidePanelItem>

				{/* Error Bars — full inspector only */}
				{!curated && (
					<WidePanelItem
						hasValue={() => true}
						label={__('Error Bars')}
						isShownByDefault
						panelId={clientId}
					>
						<ToggleControl
							label={__('Enable Error Bars')}
							checked={
								getCurrentValue('errorBars', 'enabled') || false
							}
							onChange={(newValue) =>
								updateAttributeForDevice('errorBars', {
									enabled: newValue,
								})
							}
							help={__(
								'Display confidence interval / error bar lines around each dot.'
							)}
						/>
						{getCurrentValue('errorBars', 'enabled') && (
							<>
								{/* Column mappings per active category */}
								<PanelDescription>
									<StyledLabel>
										{__('Column Mappings')}
									</StyledLabel>
								</PanelDescription>
								<PanelDescription>
									{__(
										'For each data category, select the table columns that contain the low and high values for the error bars.'
									)}
								</PanelDescription>
								{categories.map((category) => {
									const currentMapping =
										getCurrentValue(
											'errorBars',
											'categories'
										)?.[category] || {};

									const updateCategoryField = (fields) => {
										const allCategories =
											getCurrentValue(
												'errorBars',
												'categories'
											) || {};
										updateAttributeForDevice('errorBars', {
											categories: {
												...allCategories,
												[category]: {
													...allCategories[category],
													category,
													...fields,
												},
											},
										});
									};

									const updateCategoryStyle = (
										styleField,
										value
									) => {
										const currentStyles =
											currentMapping.styles || {};
										updateCategoryField({
											styles: {
												...currentStyles,
												[styleField]: value,
											},
										});
									};

									return (
										<div
											key={category}
											style={{
												marginBottom: '16px',
												padding: '8px',
												border: '1px solid #e0e0e0',
												borderRadius: '4px',
											}}
										>
											<StyledLabel>
												{category}
											</StyledLabel>
											<SelectControl
												__next40pxDefaultSize
												label={__('Low value column')}
												value={
													currentMapping.lowColumn ||
													''
												}
												options={columnOptions}
												onChange={(value) =>
													updateCategoryField({
														lowColumn: value,
													})
												}
											/>
											<SelectControl
												__next40pxDefaultSize
												label={__('High value column')}
												value={
													currentMapping.highColumn ||
													''
												}
												options={columnOptions}
												onChange={(value) =>
													updateCategoryField({
														highColumn: value,
													})
												}
											/>
											<ChartPanelColorSettings
												__experimentalHasMultipleOrigins
												__experimentalIsRenderedInSidebar
												title={__('Category Styles')}
												initialOpen={false}
												colorSettings={[
													{
														value:
															currentMapping
																.styles
																?.stroke || '',
														onChange: (value) =>
															updateCategoryStyle(
																'stroke',
																value ?? ''
															),
														label: __(
															'Stroke color'
														),
													},
												]}
											/>
											<NumberControl
												min={1}
												label={__('Stroke Width')}
												value={
													currentMapping.styles
														?.strokeWidth ?? ''
												}
												placeholder={__(
													'Inherit from default'
												)}
												onChange={(value) =>
													updateCategoryStyle(
														'strokeWidth',
														value !== ''
															? formatNum(
																	value,
																	'integer'
																)
															: undefined
													)
												}
											/>
											<RangeControl
												__next40pxDefaultSize
												label={__('Stroke Opacity')}
												value={
													currentMapping.styles
														?.strokeOpacity ?? 1
												}
												onChange={(value) =>
													updateCategoryStyle(
														'strokeOpacity',
														value
													)
												}
												min={0}
												max={1}
												step={0.05}
											/>
										</div>
									);
								})}
							</>
						)}
					</WidePanelItem>
				)}
			</ToolsPanel>
		</FocusedPanelBody>
	);
}

export default DotPlotControls;

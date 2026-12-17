/* eslint-disable max-lines-per-function */
/**
 * WordPress dependencies
 */
import {
	RangeControl,
	SelectControl,
	TextControl,
	ToggleControl,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalVStack as VStack,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { useMemo } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { resolveConnectorStyle } from '@prc/charting-library';
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import { formatNum } from '../utils/helpers';
import ChartPanelColorSettings from './chart-panel-color-settings';
import { PanelDescription, StyledLabel, WidePanelItem } from './control-ui';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

const LINE_DEFAULT_STROKE = '#E6E7E8';
const LINE_DEFAULT_STROKE_WIDTH = 6;
const ARROW_DEFAULT_STROKE = '#5C5C5C';
const ARROW_DEFAULT_STROKE_WIDTH = 2;

function DotPlotControls({
	attributes,
	setAttributes,
	clientId,
	curated = false,
	initialOpen,
}) {
	// Viewport-aware attribute management
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);
	const viewportChips = useViewportChips(attributes, setAttributes);

	const io = attributes.io || {};
	const dataRender = attributes.dataRender || {};
	const categories = dataRender.categories || [];

	// An arrow joins exactly two series. A chart saved as "arrow" or
	// "arrow-closed" that later gains a third series draws and edits as "line";
	// the saved value stays put so removing the extra series brings the arrow back.
	const arrowAvailable = categories.length <= 2;
	const connectorStyle = resolveConnectorStyle(
		getCurrentValue('dotPlot', 'connectorStyle'),
		categories.length
	);
	const isArrowStyle = connectorStyle !== 'line';
	const connectorStyleOptions = [
		{ value: 'line', label: __('Line') },
		{
			value: 'arrow',
			label: __('Arrow, open head'),
			disabled: !arrowAvailable,
		},
		{
			value: 'arrow-closed',
			label: __('Arrow, closed head'),
			disabled: !arrowAvailable,
		},
	];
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
			initialOpen={initialOpen}
		>
			<VStack spacing={4}>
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
							checked={getCurrentValue(
								'dotPlot',
								'connectPoints'
							)}
							onChange={(newValue) =>
								updateAttributeForDevice('dotPlot', {
									connectPoints: newValue,
								})
							}
							help={__(
								'If active, a line will be drawn between the dots.'
							)}
						/>
						{viewportChips('dotPlot', 'connectPoints')}
						{getCurrentValue('dotPlot', 'connectPoints') && (
							<>
								<SelectControl
									__next40pxDefaultSize
									label={__('Connector style')}
									value={connectorStyle}
									options={connectorStyleOptions}
									onChange={(newValue) => {
										const connectingLine =
											getCurrentValue(
												'dotPlot',
												'connectingLine'
											) || {};
										const stroke = connectingLine.stroke;
										const strokeWidth =
											connectingLine.strokeWidth;
										const isLineDefaults =
											(!stroke ||
												stroke.toUpperCase() ===
													LINE_DEFAULT_STROKE) &&
											(!strokeWidth ||
												strokeWidth ===
													LINE_DEFAULT_STROKE_WIDTH);
										const isArrowDefaults =
											stroke === ARROW_DEFAULT_STROKE &&
											strokeWidth ===
												ARROW_DEFAULT_STROKE_WIDTH;
										let nextConnectingLine = connectingLine;
										if (
											newValue !== 'line' &&
											isLineDefaults
										) {
											nextConnectingLine = {
												...connectingLine,
												stroke: ARROW_DEFAULT_STROKE,
												strokeWidth:
													ARROW_DEFAULT_STROKE_WIDTH,
											};
										} else if (
											newValue === 'line' &&
											isArrowDefaults
										) {
											nextConnectingLine = {
												...connectingLine,
												stroke: LINE_DEFAULT_STROKE,
												strokeWidth:
													LINE_DEFAULT_STROKE_WIDTH,
											};
										}
										updateAttributeForDevice('dotPlot', {
											connectorStyle: newValue,
											connectingLine: nextConnectingLine,
										});
									}}
									help={
										arrowAvailable
											? __(
													'An arrow shows how a value changed, from the first series to the last. Arrow direction follows series order.'
												)
											: __(
													'Arrows need exactly two series. This chart has more, so it draws a line.'
												)
									}
								/>
								{viewportChips('dotPlot', 'connectorStyle')}
							</>
						)}
						{getCurrentValue('dotPlot', 'connectPoints') &&
							isArrowStyle && (
								<>
									<ToggleControl
										label={__('Show start node')}
										checked={
											getCurrentValue(
												'dotPlot',
												'arrowShowStartNode'
											) ?? false
										}
										onChange={(newValue) =>
											updateAttributeForDevice(
												'dotPlot',
												{
													arrowShowStartNode:
														newValue,
												}
											)
										}
										help={__(
											'Draw a dot at the start of each arrow. The arrowhead end has no dot.'
										)}
									/>
									{viewportChips(
										'dotPlot',
										'arrowShowStartNode'
									)}
									<NumberControl
										isDragEnabled={false}
										min={1}
										label={__('Arrowhead length')}
										value={getCurrentValue(
											'dotPlot',
											'arrowHeadLength'
										)}
										onChange={(value) =>
											updateAttributeForDevice(
												'dotPlot',
												{
													arrowHeadLength: formatNum(
														value,
														'integer'
													),
												}
											)
										}
									/>
									{viewportChips(
										'dotPlot',
										'arrowHeadLength'
									)}
									<NumberControl
										isDragEnabled={false}
										min={1}
										label={__('Arrowhead width')}
										value={getCurrentValue(
											'dotPlot',
											'arrowHeadWidth'
										)}
										onChange={(value) =>
											updateAttributeForDevice(
												'dotPlot',
												{
													arrowHeadWidth: formatNum(
														value,
														'integer'
													),
												}
											)
										}
									/>
									{viewportChips('dotPlot', 'arrowHeadWidth')}
								</>
							)}
						{getCurrentValue('dotPlot', 'connectPoints') && (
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
								{viewportChips(
									'dotPlot',
									'connectingLine.stroke'
								)}
								<NumberControl
									isDragEnabled={false}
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
								{viewportChips(
									'dotPlot',
									'connectingLine.strokeWidth'
								)}
								{!curated && (
									<>
										<TextControl
											__next40pxDefaultSize
											label={__(
												'Connecting line dash pattern'
											)}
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
												updateAttributeForDevice(
													'dotPlot',
													{
														connectingLine: {
															...currentConnectingLine,
															strokeDasharray:
																val,
														},
													}
												);
											}}
										/>
										{viewportChips(
											'dotPlot',
											'connectingLine.strokeDasharray'
										)}
									</>
								)}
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
									getCurrentValue('errorBars', 'enabled') ||
									false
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

										const updateCategoryField = (
											fields
										) => {
											const allCategories =
												getCurrentValue(
													'errorBars',
													'categories'
												) || {};
											updateAttributeForDevice(
												'errorBars',
												{
													categories: {
														...allCategories,
														[category]: {
															...allCategories[
																category
															],
															category,
															...fields,
														},
													},
												}
											);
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
													label={__(
														'Low value column'
													)}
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
													label={__(
														'High value column'
													)}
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
													title={__(
														'Category Styles'
													)}
													initialOpen={false}
													colorSettings={[
														{
															value:
																currentMapping
																	.styles
																	?.stroke ||
																'',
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
													isDragEnabled={false}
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
			</VStack>
		</FocusedPanelBody>
	);
}

export default DotPlotControls;

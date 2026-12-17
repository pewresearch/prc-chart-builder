// V2
/* eslint-disable max-lines-per-function */
/**
 * WordPress dependencies
 */
import {
	Button,
	PanelBody,
	RangeControl,
	ToggleControl,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';
/**
 * Internal dependencies
 */
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import { formatNum } from '../utils/helpers';
import ChartPanelColorSettings from './chart-panel-color-settings';
import { PanelDescription, StyledLabel, WidePanelItem } from './control-ui';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

function DivergingBarControls({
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

	// Get viewport-aware divergingBar configuration
	const divergingBar = getCurrentValue('divergingBar') || {};
	const neutralBar = divergingBar.neutralBar || {};
	const layout = getCurrentValue('layout') || {};
	const showNeutralBar =
		layout.orientation !== 'vertical' && neutralBar.active;
	const zeroLineStroke = divergingBar.zeroLine?.stroke;

	return (
		<FocusedPanelBody
			panelId="divergingBar"
			title={__('Diverging bar')}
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
				<WidePanelItem
					hasValue={() => true}
					label={__('Bar Padding')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Bar Padding')}
						withInputField
						min={0}
						max={10}
						step={0.05}
						value={parseFloat(
							getCurrentValue('bar', 'barPadding'),
							10
						)}
						onChange={(value) => {
							const currentBar = getCurrentValue('bar') || {};
							updateAttributeForDevice('bar', {
								...currentBar,
								barPadding: formatNum(value, 'float'),
							});
						}}
					/>
					{viewportChips('bar', 'barPadding')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => !!zeroLineStroke}
					label={__('Dividing line')}
					isShownByDefault
					panelId={clientId}
				>
					<ChartPanelColorSettings
						__experimentalHasMultipleOrigins
						__experimentalIsRenderedInSidebar
						title={__('Dividing line')}
						initialOpen
						colorSettings={[
							{
								value:
									zeroLineStroke ||
									getCurrentValue('dependentAxis', 'axis')
										?.stroke,
								onChange: (value) =>
									updateAttributeForDevice('divergingBar', {
										zeroLine: { stroke: value ?? '' },
									}),
								label: __('Dividing line'),
							},
						]}
					/>
					{viewportChips('divergingBar', 'zeroLine.stroke')}
				</WidePanelItem>
				{showNeutralBar && (
					<>
						<WidePanelItem
							hasValue={() => true}
							label={__('Neutral Bar Separator')}
							isShownByDefault
							panelId={clientId}
						>
							<ToggleControl
								label={__('Neutral Bar Separator')}
								disabled={!neutralBar.active}
								checked={neutralBar.separator || false}
								onChange={(newValue) => {
									const currentNeutralBar =
										getCurrentValue(
											'divergingBar',
											'neutralBar'
										) || {};
									updateAttributeForDevice('divergingBar', {
										neutralBar: {
											...currentNeutralBar,
											separator: newValue,
										},
									});
								}}
								help={__(
									'If active, a separator will be added to the neutral bar.'
								)}
							/>
							{viewportChips(
								'divergingBar',
								'neutralBar.separator'
							)}
						</WidePanelItem>
						<WidePanelItem
							hasValue={() => neutralBar.offsetX}
							disabled={!neutralBar.active}
							label={__('Neutral Bar Positioning')}
							isShownByDefault
							panelId={clientId}
						>
							<PanelDescription>
								<StyledLabel>
									Neutral Bar Positioning
								</StyledLabel>
							</PanelDescription>
							<NumberControl
								isDragEnabled={false}
								label={__('Offset X')}
								value={neutralBar.offsetX}
								disabled={!neutralBar.active}
								onChange={(value) => {
									const currentNeutralBar =
										getCurrentValue(
											'divergingBar',
											'neutralBar'
										) || {};
									updateAttributeForDevice('divergingBar', {
										neutralBar: {
											...currentNeutralBar,
											offsetX: formatNum(
												value,
												'integer'
											),
										},
									});
								}}
							/>
							{viewportChips(
								'divergingBar',
								'neutralBar.offsetX'
							)}
						</WidePanelItem>
						<WidePanelItem
							hasValue={() => neutralBar.separatorOffsetX}
							disabled={!neutralBar.separator}
							label={__('Neutral Bar Positioning')}
							isShownByDefault
							panelId={clientId}
						>
							<PanelDescription>
								<StyledLabel>Separator Positioning</StyledLabel>
							</PanelDescription>
							<NumberControl
								isDragEnabled={false}
								label={__('Offset X')}
								value={neutralBar.separatorOffsetX}
								disabled={!neutralBar.separator}
								onChange={(value) => {
									const currentNeutralBar =
										getCurrentValue(
											'divergingBar',
											'neutralBar'
										) || {};
									updateAttributeForDevice('divergingBar', {
										neutralBar: {
											...currentNeutralBar,
											separatorOffsetX: formatNum(
												value,
												'integer'
											),
										},
									});
								}}
							/>
							{viewportChips(
								'divergingBar',
								'neutralBar.separatorOffsetX'
							)}
						</WidePanelItem>
						{neutralBar.separator && (
							<WidePanelItem
								hasValue={() => !!neutralBar.separatorStroke}
								label={__('Separator color')}
								isShownByDefault
								panelId={clientId}
							>
								<ChartPanelColorSettings
									__experimentalHasMultipleOrigins
									__experimentalIsRenderedInSidebar
									title={__('Separator color')}
									initialOpen
									colorSettings={[
										{
											value:
												neutralBar.separatorStroke ||
												'light-dark(#C6C8CA, #404345)',
											onChange: (value) => {
												const currentNeutralBar =
													getCurrentValue(
														'divergingBar',
														'neutralBar'
													) || {};
												updateAttributeForDevice(
													'divergingBar',
													{
														neutralBar: {
															...currentNeutralBar,
															separatorStroke:
																value ??
																'light-dark(#C6C8CA, #404345)',
														},
													}
												);
											},
											label: __('Separator color'),
											contrast: false,
										},
									]}
								/>
								{viewportChips(
									'divergingBar',
									'neutralBar.separatorStroke'
								)}
							</WidePanelItem>
						)}
						<WidePanelItem
							hasValue={() => divergingBar.percentOfInnerWidth}
							label={__('Diverging Bar Width')}
							isShownByDefault
							panelId={clientId}
						>
							<RangeControl
								__next40pxDefaultSize
								label={__('Percent of Inner Width')}
								help={__(
									'This calculates the percentage of the total chart area that the main bars (positive and negative) will occupy. This is useful for adjusting the width of the bars to ensure they fit within the chart area without overlapping.'
								)}
								withInputField
								disabled={!neutralBar.active}
								min={0}
								max={1}
								step={0.01}
								value={divergingBar.percentOfInnerWidth}
								onChange={(w) => {
									updateAttributeForDevice('divergingBar', {
										percentOfInnerWidth: formatNum(
											w,
											'float'
										),
									});
								}}
							/>
							{viewportChips(
								'divergingBar',
								'percentOfInnerWidth'
							)}
						</WidePanelItem>
					</>
				)}
			</ToolsPanel>
		</FocusedPanelBody>
	);
}

function SecondaryOverlayControls({ attributes, setAttributes, clientId }) {
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);

	const divergingBar = getCurrentValue('divergingBar') || {};
	const secondary = divergingBar.secondary || {};
	const secondaryActive = secondary.active || false;

	const allSecondaryCategories = [
		...(secondary.negativeCategories || []),
		...(secondary.positiveCategories || []),
	];

	const updateSecondary = (updates) => {
		const current = divergingBar.secondary || {};
		updateAttributeForDevice('divergingBar', {
			secondary: {
				...current,
				...updates,
			},
		});
	};

	const updateCategoryStyle = (cat, updates) => {
		const currentStyles = secondary.categoryStyles || {};
		const nextCatStyle = { ...(currentStyles[cat] || {}), ...updates };
		// Remove undefined and empty-string fields; preserve null (null fill = transparent).
		Object.keys(nextCatStyle).forEach((k) => {
			if (nextCatStyle[k] === undefined || nextCatStyle[k] === '') {
				delete nextCatStyle[k];
			}
		});
		const nextStyles = { ...currentStyles, [cat]: nextCatStyle };
		if (Object.keys(nextCatStyle).length === 0) {
			delete nextStyles[cat];
		}
		updateSecondary({ categoryStyles: nextStyles });
	};

	const resetCategoryStyle = (cat) => {
		const nextStyles = { ...(secondary.categoryStyles || {}) };
		delete nextStyles[cat];
		updateSecondary({ categoryStyles: nextStyles });
	};

	return (
		<FocusedPanelBody
			panelId="divergingBarOverlay"
			title={__('Secondary (Ghost) Overlay')}
			initialOpen={false}
		>
			<ToolsPanel
				label={__('Secondary Overlay')}
				panelId={`${clientId}-secondary`}
				style={{ paddingLeft: '0', paddingRight: '0' }}
			>
				<WidePanelItem
					hasValue={() =>
						secondary.fill !== undefined ||
						secondary.stroke !== undefined
					}
					label={__('Secondary Fill & Stroke')}
					isShownByDefault
					panelId={`${clientId}-secondary`}
				>
					<ChartPanelColorSettings
						__experimentalHasMultipleOrigins
						__experimentalIsRenderedInSidebar
						title={__('Secondary Colors')}
						initialOpen
						colorSettings={[
							{
								value: secondary.fill ?? '',
								onChange: (value) =>
									updateSecondary({
										fill: value ?? null,
									}),
								label: __('Fill (leave empty for transparent)'),
							},
							{
								value: secondary.stroke ?? '#000000',
								onChange: (value) =>
									updateSecondary({
										stroke: value ?? '#000000',
									}),
								label: __('Stroke'),
								contrast: false,
							},
						]}
					/>
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => secondary.strokeWidth !== undefined}
					label={__('Secondary Stroke Width')}
					isShownByDefault
					panelId={`${clientId}-secondary`}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Stroke Width')}
						value={secondary.strokeWidth ?? 0.5}
						disabled={!secondaryActive}
						min={0}
						max={10}
						step={0.1}
						onChange={(value) =>
							updateSecondary({
								strokeWidth: formatNum(value, 'float'),
							})
						}
					/>
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => secondary.opacity !== undefined}
					label={__('Secondary Opacity')}
					isShownByDefault
					panelId={`${clientId}-secondary`}
				>
					<RangeControl
						__next40pxDefaultSize
						label={__('Opacity')}
						value={secondary.opacity ?? 0.4}
						disabled={!secondaryActive}
						min={0}
						max={1}
						step={0.05}
						withInputField
						onChange={(value) =>
							updateSecondary({ opacity: value })
						}
					/>
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => secondary.showInLegend === true}
					label={__('Show in Legend')}
					isShownByDefault
					panelId={`${clientId}-secondary`}
				>
					<ToggleControl
						label={__('Show in legend')}
						checked={secondary.showInLegend ?? false}
						onChange={(v) => updateSecondary({ showInLegend: v })}
						disabled={!secondaryActive}
						help={__(
							'Adds secondary categories to the chart legend with their ghost fill colors.'
						)}
					/>
				</WidePanelItem>
			</ToolsPanel>

			{/* Per-category style overrides — rendered outside the ToolsPanel
			    so each category gets its own collapsible PanelBody. Only shown
			    when the overlay is active and at least one category is set. */}
			{secondaryActive && allSecondaryCategories.length > 0 && (
				<>
					<StyledLabel
						style={{ marginTop: '16px', display: 'block' }}
					>
						{__('Per-Category Overrides')}
					</StyledLabel>
					{allSecondaryCategories.map((cat) => {
						const catStyle =
							(secondary.categoryStyles || {})[cat] || {};
						const hasOverride = Object.keys(catStyle).length > 0;
						return (
							<PanelBody
								key={cat}
								title={cat}
								initialOpen={false}
							>
								<ChartPanelColorSettings
									__experimentalHasMultipleOrigins
									__experimentalIsRenderedInSidebar
									title={__('Colors')}
									initialOpen
									colorSettings={[
										{
											value: catStyle.fill ?? '',
											onChange: (value) =>
												updateCategoryStyle(cat, {
													fill: value ?? null,
												}),
											label: __(
												'Fill (empty = transparent)'
											),
										},
										{
											value: catStyle.stroke ?? '',
											onChange: (value) =>
												updateCategoryStyle(cat, {
													stroke: value ?? '',
												}),
											label: __('Stroke'),
											contrast: false,
										},
									]}
								/>
								<NumberControl
									isDragEnabled={false}
									label={__('Stroke Width')}
									value={catStyle.strokeWidth ?? ''}
									min={0}
									max={10}
									step={0.1}
									placeholder={String(
										secondary.strokeWidth ?? 0.5
									)}
									onChange={(value) =>
										updateCategoryStyle(cat, {
											strokeWidth:
												value !== '' &&
												value !== undefined
													? formatNum(value, 'float')
													: undefined,
										})
									}
								/>
								<RangeControl
									__next40pxDefaultSize
									label={__('Opacity')}
									value={
										catStyle.opacity ??
										secondary.opacity ??
										0.4
									}
									min={0}
									max={1}
									step={0.05}
									withInputField
									onChange={(value) =>
										updateCategoryStyle(cat, {
											opacity: value,
										})
									}
								/>
								{hasOverride && (
									<Button
										__next40pxDefaultSize
										variant="secondary"
										isDestructive
										onClick={() => resetCategoryStyle(cat)}
										style={{ marginTop: '8px' }}
									>
										{__('Reset to defaults')}
									</Button>
								)}
							</PanelBody>
						);
					})}
				</>
			)}
		</FocusedPanelBody>
	);
}

function DivergingBarPanel({
	attributes,
	setAttributes,
	clientId,
	curated = false,
	initialOpen,
}) {
	return (
		<>
			<DivergingBarControls
				attributes={attributes}
				setAttributes={setAttributes}
				clientId={clientId}
				initialOpen={initialOpen}
			/>
			{!curated && (
				<SecondaryOverlayControls
					attributes={attributes}
					setAttributes={setAttributes}
					clientId={clientId}
				/>
			)}
		</>
	);
}

export default DivergingBarPanel;

/**
 * WordPress dependencies
 */
import {
	SelectControl,
	ToggleControl,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { formatNum } from '../utils/helpers';
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import { PanelDescription, WidePanelItem } from './control-ui';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

function SmallMultiplesControls({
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

	const smallMultiples = getCurrentValue('smallMultiples') || {};
	const panelType = smallMultiples.panelType || 'line';
	const columns = smallMultiples.columns ?? 3;
	const panelHeight = smallMultiples.panelHeight ?? 184;
	const minPanelWidth = smallMultiples.minPanelWidth ?? 120;
	const sharedScale = smallMultiples.sharedScale ?? true;
	const axisTreatment = smallMultiples.axisTreatment || 'minimal';
	const emphasisMode = smallMultiples.emphasisMode || 'own-series';
	const panelTitleActive = smallMultiples.panelTitle?.active ?? true;
	const panelGapX = smallMultiples.panelGap?.x ?? 24;
	const panelGapY = smallMultiples.panelGap?.y ?? 32;

	return (
		<FocusedPanelBody
			panelId="smallMultiples"
			title={__('Small multiples')}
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
					label={__('Panel Type')}
					isShownByDefault
					panelId={clientId}
				>
					<SelectControl
						__next40pxDefaultSize
						label={__('Panel Type')}
						help={__(
							'Chart mark drawn in each panel. Line supports highlight/ghost; column and bar use bar settings; pie uses a shared legend.'
						)}
						value={panelType}
						options={[
							{ label: __('Line'), value: 'line' },
							{ label: __('Column'), value: 'column' },
							{ label: __('Bar (horizontal)'), value: 'bar' },
							{ label: __('Pie'), value: 'pie' },
							{ label: __('Waffle'), value: 'waffle' },
						]}
						onChange={(value) => {
							updateAttributeForDevice('smallMultiples', {
								panelType: value,
							});
						}}
					/>
					{viewportChips('smallMultiples', 'panelType')}
				</WidePanelItem>

				<WidePanelItem
					hasValue={() => true}
					label={__('Columns')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Columns')}
						help={__(
							'Desktop column count. Viewport overrides and narrow containers can restack to fewer columns.'
						)}
						withInputField
						min={1}
						max={8}
						step={1}
						value={columns}
						onChange={(value) => {
							updateAttributeForDevice('smallMultiples', {
								columns: formatNum(value, 'integer') || 1,
							});
						}}
					/>
					{viewportChips('smallMultiples', 'columns')}
				</WidePanelItem>

				<WidePanelItem
					hasValue={() => true}
					label={__('Panel Height')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Panel Height (px)')}
						help={__(
							'Height of each panel, title included. The chart grows by one panel height per row, so restacking on narrow screens keeps panels this tall.'
						)}
						withInputField
						min={80}
						max={600}
						step={1}
						value={panelHeight}
						onChange={(value) => {
							updateAttributeForDevice('smallMultiples', {
								panelHeight: formatNum(value, 'integer') || 184,
							});
						}}
					/>
					{viewportChips('smallMultiples', 'panelHeight')}
				</WidePanelItem>

				<WidePanelItem
					hasValue={() => true}
					label={__('Min Panel Width')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Min Panel Width (px)')}
						help={__(
							'When the chart is too narrow for the requested columns, restack until each panel is at least this wide. Lower it (e.g. 80) to fit more columns on a 640px chart.'
						)}
						withInputField
						min={40}
						max={400}
						step={1}
						value={minPanelWidth}
						onChange={(value) => {
							updateAttributeForDevice('smallMultiples', {
								minPanelWidth:
									formatNum(value, 'integer') || 120,
							});
						}}
					/>
					{viewportChips('smallMultiples', 'minPanelWidth')}
				</WidePanelItem>

				<WidePanelItem
					hasValue={() => panelGapX !== 24 || panelGapY !== 32}
					label={__('Panel Gap')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Horizontal gap (px)')}
						help={__(
							'Space between columns. Raise this when adjacent x-axes collide.'
						)}
						withInputField
						min={0}
						max={120}
						step={1}
						value={panelGapX}
						onChange={(value) => {
							updateAttributeForDevice('smallMultiples', {
								panelGap: {
									...(smallMultiples.panelGap || {}),
									x: formatNum(value, 'integer') ?? 24,
								},
							});
						}}
					/>
					{viewportChips('smallMultiples', 'panelGap.x')}
					<NumberControl
						isDragEnabled={false}
						label={__('Vertical gap (px)')}
						help={__('Space between rows of panels.')}
						withInputField
						min={0}
						max={120}
						step={1}
						value={panelGapY}
						onChange={(value) => {
							updateAttributeForDevice('smallMultiples', {
								panelGap: {
									...(smallMultiples.panelGap || {}),
									y: formatNum(value, 'integer') ?? 32,
								},
							});
						}}
					/>
					{viewportChips('smallMultiples', 'panelGap.y')}
				</WidePanelItem>

				{panelType !== 'pie' && panelType !== 'waffle' && (
					<>
						<WidePanelItem
							hasValue={() => true}
							label={__('Shared Scale')}
							isShownByDefault
							panelId={clientId}
						>
							<ToggleControl
								label={__('Shared Scale')}
								help={__(
									'Use one value domain across all panels. Turn off for per-panel domains.'
								)}
								checked={sharedScale}
								onChange={() => {
									updateAttributeForDevice('smallMultiples', {
										sharedScale: !sharedScale,
									});
								}}
							/>
							{viewportChips('smallMultiples', 'sharedScale')}
						</WidePanelItem>

						<WidePanelItem
							hasValue={() => true}
							label={__('Axis Treatment')}
							isShownByDefault
							panelId={clientId}
						>
							<SelectControl
								__next40pxDefaultSize
								label={__('Axis Treatment')}
								value={axisTreatment}
								options={[
									{
										label: __('Minimal'),
										value: 'minimal',
									},
									{ label: __('Full'), value: 'full' },
								]}
								onChange={(value) => {
									updateAttributeForDevice('smallMultiples', {
										axisTreatment: value,
									});
								}}
							/>
							{viewportChips('smallMultiples', 'axisTreatment')}
							<PanelDescription>
								{__(
									'Minimal densifies edge axes; full draws complete axes on every panel.'
								)}
							</PanelDescription>
						</WidePanelItem>
					</>
				)}

				{panelType === 'line' && (
					<WidePanelItem
						hasValue={() => true}
						label={__('Emphasis')}
						isShownByDefault
						panelId={clientId}
					>
						<SelectControl
							__next40pxDefaultSize
							label={__('Emphasis Mode')}
							help={__(
								'Highlight ghosts sibling series using Colors → Deselected (line panels only).'
							)}
							value={emphasisMode}
							options={[
								{
									label: __('Own series'),
									value: 'own-series',
								},
								{
									label: __('Highlight'),
									value: 'highlight',
								},
							]}
							onChange={(value) => {
								updateAttributeForDevice('smallMultiples', {
									emphasisMode: value,
								});
							}}
						/>
						{viewportChips('smallMultiples', 'emphasisMode')}
					</WidePanelItem>
				)}

				<WidePanelItem
					hasValue={() => true}
					label={__('Panel Titles')}
					isShownByDefault
					panelId={clientId}
				>
					<ToggleControl
						label={__('Show panel titles')}
						help={__(
							'Column or group name above each panel. Click a title to edit text; drag to reposition.'
						)}
						checked={panelTitleActive}
						onChange={() => {
							updateAttributeForDevice('smallMultiples', {
								panelTitle: {
									...(smallMultiples.panelTitle || {}),
									active: !panelTitleActive,
								},
							});
						}}
					/>
					{viewportChips('smallMultiples', 'panelTitle.active')}
				</WidePanelItem>
			</ToolsPanel>
		</FocusedPanelBody>
	);
}

export default SmallMultiplesControls;

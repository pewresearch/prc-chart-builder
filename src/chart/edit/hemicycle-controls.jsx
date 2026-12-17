/**
 * Election hemicycle (parliament) chart inspector controls.
 */
import {
	SelectControl,
	ToggleControl,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { formatNum } from '../utils/helpers';
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import { WidePanelItem } from './control-ui';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

const DEFAULT_STACKED_BAR = { active: false, height: 16, gap: 24 };

function HemicycleControls({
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

	const hemicycle = getCurrentValue('hemicycle') || {};
	const seatShape = hemicycle.seatShape || 'circle';
	const seatGap = hemicycle.seatGap ?? 0.15;
	const rows = hemicycle.rows ?? null;
	const innerRadiusRatio = hemicycle.innerRadiusRatio ?? 0.4;
	const totalSeats = hemicycle.totalSeats ?? null;
	const emptyFill = hemicycle.emptyFill || '#E6E7E8';
	const stackedBar = { ...DEFAULT_STACKED_BAR, ...hemicycle.stackedBar };

	const updateHemicycle = (updates) => {
		updateAttributeForDevice('hemicycle', updates);
	};

	const updateStackedBar = (updates) => {
		updateHemicycle({ stackedBar: { ...stackedBar, ...updates } });
	};

	return (
		<FocusedPanelBody
			panelId="hemicycle"
			title={__('Hemicycle configuration')}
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
					hasValue={() => totalSeats !== null}
					label={__('Total Seats')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Total Seats')}
						help={__(
							'Seats in the chamber. Leave empty to use the sum of party seats. Set higher than the sum to show vacant seats.'
						)}
						withInputField
						min={1}
						step={1}
						value={totalSeats ?? ''}
						placeholder={__('Auto (sum)')}
						onChange={(value) => {
							if (value === '' || value === null) {
								updateHemicycle({ totalSeats: null });
								return;
							}
							updateHemicycle({
								totalSeats: formatNum(value, 'integer') ?? null,
							});
						}}
					/>
					{viewportChips('hemicycle', 'totalSeats')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => rows !== null}
					label={__('Rows')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Rows')}
						help={__(
							'Number of semicircle rows. Leave empty to fit rows to the seat count.'
						)}
						withInputField
						min={1}
						max={40}
						step={1}
						value={rows ?? ''}
						placeholder={__('Auto')}
						onChange={(value) => {
							if (value === '' || value === null) {
								updateHemicycle({ rows: null });
								return;
							}
							updateHemicycle({
								rows: formatNum(value, 'integer') ?? null,
							});
						}}
					/>
					{viewportChips('hemicycle', 'rows')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => true}
					label={__('Inner Radius')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Inner Radius')}
						help={__(
							'Size of the empty center as a fraction of the outer radius (0–0.9).'
						)}
						withInputField
						min={0}
						max={0.9}
						step={0.05}
						value={innerRadiusRatio}
						onChange={(value) => {
							updateHemicycle({
								innerRadiusRatio:
									formatNum(value, 'float') ?? 0.4,
							});
						}}
					/>
					{viewportChips('hemicycle', 'innerRadiusRatio')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => true}
					label={__('Seat Shape')}
					isShownByDefault
					panelId={clientId}
				>
					<SelectControl
						__next40pxDefaultSize
						label={__('Seat Shape')}
						value={seatShape}
						options={[
							{ label: __('Circle'), value: 'circle' },
							{ label: __('Square'), value: 'square' },
						]}
						onChange={(value) => {
							updateHemicycle({ seatShape: value });
						}}
					/>
					{viewportChips('hemicycle', 'seatShape')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => true}
					label={__('Seat Gap')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Seat Gap')}
						help={__(
							'Space between seats as a fraction of seat size (0–0.9).'
						)}
						withInputField
						min={0}
						max={0.9}
						step={0.05}
						value={seatGap}
						onChange={(value) => {
							updateHemicycle({
								seatGap: formatNum(value, 'float') ?? 0.15,
							});
						}}
					/>
					{viewportChips('hemicycle', 'seatGap')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => true}
					label={__('Vacant Seat Color')}
					isShownByDefault
					panelId={clientId}
				>
					<SelectControl
						__next40pxDefaultSize
						label={__('Vacant Seat Color')}
						value={emptyFill}
						options={[
							{ label: __('Light Gray'), value: '#E6E7E8' },
							{ label: __('White'), value: '#FFFFFF' },
							{ label: __('Medium Gray'), value: '#CCCCCC' },
						]}
						onChange={(value) => {
							updateHemicycle({ emptyFill: value });
						}}
					/>
					{viewportChips('hemicycle', 'emptyFill')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => stackedBar.active}
					label={__('Stacked Bar')}
					isShownByDefault
					panelId={clientId}
				>
					<ToggleControl
						label={__('Show stacked bar')}
						help={__(
							'Draw a stacked bar under the arcs with the same seat totals.'
						)}
						checked={stackedBar.active}
						onChange={(value) => {
							updateStackedBar({ active: value });
						}}
					/>
					{viewportChips('hemicycle', 'stackedBar.active')}
				</WidePanelItem>
				{stackedBar.active && (
					<WidePanelItem
						hasValue={() => true}
						label={__('Bar Height')}
						isShownByDefault
						panelId={clientId}
					>
						<NumberControl
							isDragEnabled={false}
							label={__('Bar Height (px)')}
							withInputField
							min={4}
							max={60}
							step={1}
							value={stackedBar.height}
							onChange={(value) => {
								updateStackedBar({
									height: formatNum(value, 'integer') ?? 16,
								});
							}}
						/>
						{viewportChips('hemicycle', 'stackedBar.height')}
					</WidePanelItem>
				)}
				{stackedBar.active && (
					<WidePanelItem
						hasValue={() => true}
						label={__('Bar Gap')}
						isShownByDefault
						panelId={clientId}
					>
						<NumberControl
							isDragEnabled={false}
							label={__('Space Above Bar (px)')}
							withInputField
							min={0}
							max={80}
							step={1}
							value={stackedBar.gap}
							onChange={(value) => {
								updateStackedBar({
									gap: formatNum(value, 'integer') ?? 24,
								});
							}}
						/>
						{viewportChips('hemicycle', 'stackedBar.gap')}
					</WidePanelItem>
				)}
			</ToolsPanel>
		</FocusedPanelBody>
	);
}

export default HemicycleControls;

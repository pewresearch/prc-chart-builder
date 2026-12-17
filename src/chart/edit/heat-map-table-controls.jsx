/**
 * Heat map table inspector controls.
 */
import {
	SelectControl,
	__experimentalVStack as VStack,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

import { formatNum } from '../utils/helpers';
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

function HeatMapTableControls({ attributes, setAttributes, initialOpen }) {
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);
	const viewportChips = useViewportChips(attributes, setAttributes);

	const heatMapTable = getCurrentValue('heatMapTable') || {};
	const cellGap = heatMapTable.cellGap ?? 0;
	const cellRadius = heatMapTable.cellRadius ?? 0;
	const emptyFill = heatMapTable.emptyFill || '#F5F5F5';
	const minCellWidth = heatMapTable.minCellWidth ?? 40;
	const minCellHeight = heatMapTable.minCellHeight ?? 28;

	const updateHeatMapTable = (updates) => {
		updateAttributeForDevice('heatMapTable', updates);
	};

	return (
		<FocusedPanelBody
			panelId="heatMapTable"
			title={__('Heat map table configuration')}
			initialOpen={initialOpen}
		>
			<VStack spacing={4}>
				<VStack spacing={2}>
					<NumberControl
						isDragEnabled={false}
						label={__('Cell Gap (px)')}
						help={__('Space between cells.')}
						withInputField
						min={0}
						max={12}
						step={1}
						value={cellGap}
						onChange={(value) => {
							updateHeatMapTable({
								cellGap: formatNum(value, 'integer') ?? 0,
							});
						}}
					/>
					{viewportChips('heatMapTable', 'cellGap')}
				</VStack>
				<VStack spacing={2}>
					<NumberControl
						isDragEnabled={false}
						label={__('Cell Radius (px)')}
						help={__('Corner radius for each cell.')}
						withInputField
						min={0}
						max={12}
						step={1}
						value={cellRadius}
						onChange={(value) => {
							updateHeatMapTable({
								cellRadius: formatNum(value, 'integer') ?? 0,
							});
						}}
					/>
					{viewportChips('heatMapTable', 'cellRadius')}
				</VStack>
				<VStack spacing={2}>
					<SelectControl
						__next40pxDefaultSize
						label={__('Empty Cell Color')}
						value={emptyFill}
						options={[
							{ label: __('Light Gray'), value: '#F5F5F5' },
							{ label: __('White'), value: '#FFFFFF' },
							{ label: __('Medium Gray'), value: '#E6E7E8' },
						]}
						onChange={(value) => {
							updateHeatMapTable({ emptyFill: value });
						}}
					/>
					{viewportChips('heatMapTable', 'emptyFill')}
				</VStack>
				<VStack spacing={2}>
					<NumberControl
						isDragEnabled={false}
						label={__('Minimum Cell Width (px)')}
						withInputField
						min={20}
						max={120}
						step={4}
						value={minCellWidth}
						onChange={(value) => {
							updateHeatMapTable({
								minCellWidth: formatNum(value, 'integer') ?? 40,
							});
						}}
					/>
					{viewportChips('heatMapTable', 'minCellWidth')}
				</VStack>
				<VStack spacing={2}>
					<NumberControl
						isDragEnabled={false}
						label={__('Minimum Cell Height (px)')}
						withInputField
						min={16}
						max={80}
						step={4}
						value={minCellHeight}
						onChange={(value) => {
							updateHeatMapTable({
								minCellHeight:
									formatNum(value, 'integer') ?? 28,
							});
						}}
					/>
					{viewportChips('heatMapTable', 'minCellHeight')}
				</VStack>
			</VStack>
		</FocusedPanelBody>
	);
}

export default HeatMapTableControls;
